# FitVision AI

FitVision AI is an Expo SDK 58 mobile app for food logging, training, and tracking body measurements and photos. It runs in English, French, and Latin American Spanish. The first launch opens the language selector. The journal is scoped to the account on the current device.

## Run locally

```shell
npm ci
npm start
npx expo lint
npx tsc --noEmit
npm test
```

Use Expo Go or the local web preview to open the explicitly labeled development preview. The preview account uses local test storage and is compiled out of production builds. Choose a language and select **Get started** to reach the sign-in screen. If testing web, press **w** from the Expo CLI.

Run `npm run start:dev-client` when testing integrations that require a native development build.

## Native authentication and builds

1. Configure Firebase Authentication with Google and Apple enabled. Create an Android OAuth client with the app package and signing certificate fingerprints for each build. Set the public Google Web OAuth client ID used for Firebase. Configure Apple Sign In for the iOS App ID and provision Apple OAuth code flow in Firebase for token revocation.
2. Fill in the public build values in `.env.local` and in the EAS development and production environments. Use the Android app's Firebase key for `EXPO_PUBLIC_FIREBASE_API_KEY`, the iOS app's key for `EXPO_PUBLIC_FIREBASE_IOS_API_KEY`, the Firebase Auth domain without a URL scheme, and the Google Web OAuth client ID for Android. The downloaded configurations are referenced from `app.json` as `google-services.json` and `GoogleService-Info.plist`. Verify the Android signing fingerprints match Firebase before testing Google sign-in. The Apple key and MonGusto key stay out of EAS public variables.
3. Link the project to the intended Expo account with EAS and create a development build. Enabling native ad integration also requires a new native build.

```shell
npx eas-cli@latest build --profile development --platform android
npx eas-cli@latest build --profile development --platform ios
```

On supported native builds, Android exchanges a Google ID token with Firebase and iOS exchanges a nonce-bound Apple ID token. Firebase refresh credentials and the encryption key for the native journal are stored in SecureStore. A previously signed-in account can open its local journal if Firebase is temporarily unreachable. Requests to the AI service still require a valid online token. Body photos are stored as files in the app’s private documents directory. Android application backups are disabled. The app keeps journal and photo data on the current device. Signing into an account on a second device starts a separate journal. Account deletion requires fresh provider authentication and deletes the local journal and photos.

Users can enable step and sleep summaries separately in Settings. iOS reads steps from Core Motion and sleep from HealthKit. Android reads both from Health Connect on supported devices. HealthKit and Health Connect require a native development or release build. The dashboard displays the selected calendar day's totals and keeps the readings on the device. Declare the requested read permissions in Play Console and verify both providers on physical devices before release.

## Food data and AI

For a Cloudflare Workers deployment of the FitVision server, see [the Wrangler setup, secret configuration and release checks](docs/cloudflare-fitvision.md).

Open Food Facts provides product searches and barcode nutrition. Optionally set the server's `FDC_API_KEY` to add USDA FoodData Central results for generic foods. Search results link to the underlying provider. Product values are scaled from amounts per 100 g. The app leaves unavailable optional nutrients blank, and users can enter a portion from a label manually. Data from labels and photos should always be reviewed. [Open Food Facts API](https://openfoodfacts.github.io/openfoodfacts-server/api/) [USDA FoodData Central API](https://fdc.nal.usda.gov/api-guide)

Deploy `server/fitvision.mjs` with Node 24 behind HTTPS, then set `EXPO_PUBLIC_FITVISION_AI_URL` to the public service origin. Set `FIREBASE_API_KEY` for token validation and configure each provider separately on the host. Weekly meal planning uses `MONGUSTO_API_KEY`. Food photo and text analysis and remote Coach topic classification use optional `GEMINI_API_KEY` and `GEMINI_MODEL`. With Gemini disabled, manual food logging and the local Coach rules remain available. USDA food search uses optional `FDC_API_KEY`. Set `PORT` if required by the host.

```shell
node server/fitvision.mjs
```

The service authenticates each caller with Firebase and limits requests in memory. Use a shared rate limiter if deploying more than one instance. The service accepts the meal photo or text, catalog search, or coach message submitted by the user, along with the selected locale. Food analysis returns names and estimated grams. The user matches each item to a food database result or enters nutrition values from a known source before saving. The AI coach classifies supported wellness questions and returns localized, curated guidance from the app. A different service can implement the same `POST /food`, `POST /coach`, and `POST /catalog` contracts.

## Calculations and safety

The personalized seven-day meal plan is available under Nutrition → Meal Plan. Set `MONGUSTO_API_KEY` in the FitVision server host's private environment and point `EXPO_PUBLIC_FITVISION_AI_URL` to the FitVision server origin. The app sends a Firebase token to the FitVision server and the server supplies the provider credential. The saved program remains in the local journal. See [the private provider contract](docs/recipe-provider-contract.md) for deployment verification.

Run `node server/check-meal-plan.mjs` in the terminal that already has `MONGUSTO_API_KEY` to make one real Worker request and validate the response with the production adapter. The check does not print the credential or meal contents.

- Resting energy estimate uses the Mifflin–St Jeor equation. Multiply weight in kg by 10 and height in cm by 6.25, subtract five times age in years, then add 5 or subtract 161 depending on the coefficient selected during onboarding. [Original equation](https://pubmed.ncbi.nlm.nih.gov/2305711/)
- Estimated TDEE multiplies resting energy by 1.20, 1.375, 1.55 or 1.725 according to the selected activity level. Suggested intake uses TDEE, with an adjustment of up to −250 kcal for eligible weight-loss goals or +150 kcal for muscle-building goals. Suggested intake has a floor of 1,600 kcal. The app skips automatic targets when the screening requires caution or the user skips the energy coefficient.
- Suggested protein is the lower of 1.2 g/kg or 30% of estimated energy using 4 kcal/g. Fat uses 30% of estimated energy at 9 kcal/g. Carbohydrates use remaining energy at 4 kcal/g. Macronutrients are rounded to whole grams.
- A short-term energy-equivalent estimate divides the daily calorie adjustment times seven by 7,700 kcal/kg. Individual weight change varies with time and physiology.
- Body weight and measurements are recorded in kg and cm. One pound equals 0.45359237 kg and one inch equals 2.54 cm. Imported database nutrition quantities are multiplied by portion grams divided by 100.
- Editing a saved portion rescales its nutrition using the recorded quantities as the reference. Daily fiber, sugar, and sodium totals are available when every food entry includes that value.
- The workout gate uses reported symptoms, conditions and limitations before offering exercise. Users with incomplete or flagged exercise screening receive a clearance message. For supported historical injuries with no current movement restrictions, the plan filters exercises by body region and limits duration and repetitions. Other limitations can pause automated workouts. The app is for adults. [PAR-Q+ reference](https://eparmedx.com/wp-content/uploads/2022/01/ParQPlus2022.pdf)

## Advertising and release verification

Set both AdMob App IDs at build time and configure a banner, interstitial, and rewarded unit for each platform. Configure UMP privacy messages in AdMob. If the owner enables an iOS tracking prompt, set `ADMOB_IOS_TRACKING_DESCRIPTION` before building and verify the UMP and ATT flow with a test device. Development builds use the SDK test IDs. Ads wait for the consent result. Adaptive banners appear in Home, the food diary, recipes, the exercise library, and Progress statistics. An interstitial can appear after a successfully saved standard workout, with at least three eligible completions and a 15-minute interval between impressions in one process. The optional rewarded ad unlocks the 90-day report for the current view after the SDK emits its earned reward event.

The EAS production profile requires the Firebase and AdMob values from `.env.example` and an HTTPS `EXPO_PUBLIC_FITVISION_AI_URL` at build time. Configure these in the production EAS environment before building. Set `EXPO_PUBLIC_FITVISION_TERMS_URL` and `EXPO_PUBLIC_FITVISION_PRIVACY_URL` to owner-approved HTTPS pages for Settings. Manual food logging remains available during a provider outage.

Run native-device checks for provider sign-in, account deletion, camera permissions, barcode scanning, consent, all three ad formats, HealthKit and Health Connect, localized reminders, and the encrypted journal before release. An AI service and AdMob project need their own deployment, credentials, and privacy settings. The Node 24 test suite exercises business logic and the SQLite repository with in-memory SQLite and substitute native storage and encryption modules.

### Local MonGusto Nutrition catalogue

The catalogue Worker and its D1 database are independent of meal-plan V2.3. From the repository root, seed a local database using the USDA SR Legacy CSV release:

```powershell
curl.exe -fL 'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip' -o "$env:TEMP/fitvision-usda-sr-2018.zip"
python backend/mongusto-nutrition/import-usda.py "$env:TEMP/fitvision-usda-sr-2018.zip" "$env:TEMP/mongusto-nutrition-seed.sql"
npx --yes wrangler@4.168.0 d1 execute mongusto-nutrition-local --local --config backend/mongusto-nutrition/wrangler.toml --persist-to .wrangler/nutrition --file backend/mongusto-nutrition/schema.sql
npx --yes wrangler@4.168.0 d1 execute mongusto-nutrition-local --local --config backend/mongusto-nutrition/wrangler.toml --persist-to .wrangler/nutrition --file "$env:TEMP/mongusto-nutrition-seed.sql"
npx --yes wrangler@4.168.0 dev --local --config backend/mongusto-nutrition/wrangler.toml --persist-to .wrangler/nutrition --port 8797 --var CATALOG_TOKEN:local-catalog-test
```

In the FitVision API shell, set `MONGUSTO_NUTRITION_URL=http://127.0.0.1:8797` and `MONGUSTO_NUTRITION_TOKEN=local-catalog-test` for the local Node server. Firebase authentication remains required. A real deployment should use a Worker service binding named `MONGUSTO_NUTRITION` and a private service credential, with separate configuration for staging and production. Local example credentials are only for loopback testing.

The 871 reference exercise records are from the [Free Exercise DB dataset](https://github.com/yuhonas/free-exercise-db/tree/f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5), published under the Unlicense. The import carries exercise data and text; it does not bundle upstream imagery.

### Illustrated training catalogue

[Exercise data by RepDB (repdb.co)](https://repdb.co). The pinned [Free Tier license](https://huggingface.co/datasets/RepDB/exercise-dataset/blob/f0347a22f309cfef33139a273f2391b69e0254a5/LICENSE.md) permits commercial use within FitVisionAI. Generate the catalogue and the French translations before lint, tests, Metro or an export on a fresh checkout. The [bulk catalogue guide](docs/sport-catalogue-bulk.md) lists the sources, checks and Samsung procedure.

```powershell
python -m pip install Pillow ctranslate2 sentencepiece
python scripts/import-exercise-media.py
New-Item -ItemType Directory -Force .expo/translation | Out-Null
curl.exe -fLsS https://data.argosopentech.com/argospm/v1/translate-en_fr-1_9.argosmodel -o .expo/translation/en-fr.argosmodel
python scripts/translate-exercise-catalogue.py .expo/translation/en-fr.argosmodel
npm test
npx expo lint
npx tsc --noEmit
npx expo start --dev-client
```

The [Gym visual integration guide](docs/gym-visual-integration.md) covers the additional licensed media import required before bundling.

On a fresh checkout, restore the project's Android `google-services.json` and iOS `GoogleService-Info.plist` to the repository root. Copy `.env.example` to `.env.local` and fill in the settings for the target environment. Firebase configuration files and licensed catalogue build inputs are kept outside Git.
