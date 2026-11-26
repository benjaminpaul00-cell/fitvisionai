# Deploying the FitVision API on Cloudflare Workers

FitVision keeps the same `POST /meal-plan`, `POST /catalog`, `POST /food`, and `POST /coach` routes in Node and Cloudflare. Both runtimes share Firebase token verification, request validation and provider adapters. The Cloudflare entry point uses the Fetch API and SQLite-backed Durable Objects. `GET /health` and `HEAD /health` report whether the required configuration is present without contacting providers or exposing their configuration.

The separate MonGusto V2.3 Worker is an HTTPS upstream. FitVision only sends the locale, meal count and nutrient targets to it. Configure the production API with a Firebase API key for the same project the app uses. Keep `MONGUSTO_API_KEY`, `FIREBASE_API_KEY`, and optional `FDC_API_KEY` and `GEMINI_API_KEY` on the server. Only the FitVision HTTPS origin goes in `EXPO_PUBLIC_FITVISION_AI_URL`. Gemini remains optional. Its absence disables remote food analysis and remote coach classification. The app's local Coach, manual food logging, and normal diary remain available.

## Development

Run these commands in PowerShell. Wrangler uses `fitvision-api-dev` and keeps its SQLite quota data separate from production. For real development authentication and meal generation, put the development values in the git-ignored `.dev.vars.development` file with `KEY=value` lines. Use separate development provider credentials when available.

```powershell
Set-Location C:\Users\benji\FitVisionAI
npm test
npx expo lint
npx tsc --noEmit
npx --yes wrangler@4.168.0 dev --env development --local --ip 127.0.0.1 --port 8787
```

From a second terminal, confirm `GET /health` reports `ok` once the development Firebase key is present. The app requires an HTTPS server URL. For mobile testing, use an approved HTTPS development host and a signed development build or an appropriate Expo Go sign-in flow. Android native Google sign-in requires a development build.

```powershell
Invoke-RestMethod http://127.0.0.1:8787/health
npx --yes wrangler@4.168.0 deploy --dry-run --env production --outdir .wrangler/dry-run-production
```

## Production commands after approval

The deployment uploads the required credentials as Cloudflare Secrets, using a temporary file in the current user's temp directory. The script removes the file in `finally`. It reuses the current PowerShell session's keys if present and prompts with masked input otherwise. The command deploys only the Worker named `fitvision-api` from this repository. For a browser deployment, enter one or more approved, exact HTTPS origins separated by commas. Leave this list blank for a native-only deployment.

```powershell
Set-Location C:\Users\benji\FitVisionAI
npx --yes wrangler@4.168.0 login

$fitSecrets = @{}
foreach ($fitName in @('FIREBASE_API_KEY', 'MONGUSTO_API_KEY')) {
    $fitValue = [Environment]::GetEnvironmentVariable($fitName, 'Process')
    if ([string]::IsNullOrWhiteSpace($fitValue)) {
        $fitSecure = Read-Host $fitName -AsSecureString
        $fitValue = [System.Net.NetworkCredential]::new('', $fitSecure).Password
        Remove-Variable fitSecure
    }
    if ([string]::IsNullOrWhiteSpace($fitValue)) { throw "Missing $fitName" }
    $fitSecrets[$fitName] = $fitValue
    Remove-Variable fitValue
}
foreach ($fitName in @('FDC_API_KEY', 'GEMINI_API_KEY')) {
    $fitValue = [Environment]::GetEnvironmentVariable($fitName, 'Process')
    if ($fitValue) { $fitSecrets[$fitName] = $fitValue }
    Remove-Variable fitValue
}
$fitOrigins = Read-Host 'Approved HTTPS web origins, comma-separated (leave blank for native only)'
$fitSecretFile = New-TemporaryFile
try {
    [IO.File]::WriteAllText($fitSecretFile.FullName, ($fitSecrets | ConvertTo-Json -Compress), [Text.UTF8Encoding]::new($false))
    $fitDeployArgs = @('deploy', '--env', 'production', '--secrets-file', $fitSecretFile.FullName)
    if ($fitOrigins) { $fitDeployArgs += @('--var', "ALLOWED_WEB_ORIGINS:$fitOrigins") }
    if ($env:GEMINI_MODEL) { $fitDeployArgs += @('--var', "GEMINI_MODEL:$env:GEMINI_MODEL") }
    npx --yes wrangler@4.168.0 @fitDeployArgs
    if ($LASTEXITCODE -ne 0) { throw 'FitVision deployment failed' }
} finally {
    Remove-Item -LiteralPath $fitSecretFile.FullName -Force
    Remove-Variable fitSecrets
}
```

For a later secret rotation, `npx --yes wrangler@4.168.0 secret put MONGUSTO_API_KEY --env production` prompts securely and deploys the change immediately. To prepare a version without activating it, use `versions secret put` on an existing Worker.

## Limits and production checks

The IP gate allows approximately 180 requests/min per Cloudflare location before Firebase lookup. An authenticated account has a durable 20 requests/min across routes. Provider calls also have separate durable per-account and global limits. The global counters count attempted calls, including provider failures, and reset on UTC day and month boundaries.

| Route | Per user per minute | Per user per day | Across accounts per day | Across accounts per month |
| --- | ---: | ---: | ---: | ---: |
| Meal plan | 3 | 20 | 1,000 | 10,000 |
| Food analysis | 4 | 25 | 400 | 4,000 |
| Coach | 6 | 30 | 600 | 6,000 |
| Optional conversation | 3 | 12 | 200 | 3,000 |
| USDA catalog | 12 | 100 | 2,000 | 20,000 |

A per-account Durable Object lease rejects overlapping generations with HTTP 409 on Cloudflare. The Node adapter continues to share an identical request already in progress. These controls cap outbound calls. Set account billing alerts and upstream quotas separately for infrastructure and provider charges. The public health route makes no provider calls. Production observability is disabled in the checked-in configuration.

After deployment, verify `/health`, confirm unauthenticated `POST /meal-plan` returns 401, then generate a plan from a signed build using a Firebase account. Check CORS from any allowlisted web origin. Set the deployed FitVision URL in EAS before generating release builds. Verify Android and iOS sign-in and offline journal reopening on devices.

The optional `POST /conversation` route uses the existing Firebase authentication and quotas. It requires both a Workers AI binding named `AI` and `FITVISION_CONVERSATION_ENABLED=true`. The checked-in configuration leaves it disabled. The request includes `consent: true`, `locale`, up to seven alternating `user` and `assistant` messages, and optional short context strings. The response is read-only and returns a `reply` string. The mobile Coach obtains consent before using this route and limits the training and nutrition context sent. Keep conversation contents out of logs.

The proposed photo integration uses separate food and progress-photo routes with individual consent, quotas, size limits and verified image decoding. Remove location metadata before sending an image. Keep image bytes out of logs and caches and avoid storing them on the server. Return food names and estimated portions for review. Resolve nutrients from a food source after the user confirms the matching items and quantities. Limit progress-photo feedback to user-requested descriptive comparisons and keep the timeline local. The progress-photo route remains a proposal.

The mobile Coach uses the conversation route only when `EXPO_PUBLIC_FITVISION_CONVERSATION=true` and the user opts in for the session. The server also requires its AI binding and `FITVISION_CONVERSATION_ENABLED=true`. The default local Coach continues to work without AI.

An optional Workers AI food-photo path is available behind `FITVISION_FOOD_VISION_ENABLED=true` and the same AI binding. It requires explicit image consent, a bounded single-scan JPEG, and the existing authenticated food-analysis quota. The route strips JPEG application and comment segments before contacting the model. It returns food candidates and estimated grams for confirmation, while nutrient values come from the catalogue. Provider validation and licence acceptance are pending. Body-photo comparison stays on the device.
