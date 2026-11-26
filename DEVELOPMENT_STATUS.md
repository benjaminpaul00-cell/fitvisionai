# FitVision AI — Development Status

Last reviewed: 2026-11-24

## Current state

The repository contains a working Expo SDK 58 / React Native application with Expo Router, TypeScript, English/French/Latin American Spanish localization, a persistent encrypted on-device journal for signed-in accounts, development preview mode, onboarding, nutrition logging, safety-gated workouts, progress tracking, and an optional authenticated AI service.

The app is **not production-ready**. Native provider credentials, AdMob setup, an AI service deployment, device verification, and several product areas from the master directive remain outstanding. Account data is stored on the current device; cross-device synchronization is not implemented.

## Directive sections

| # | Area | Status | Notes |
|---|---|---|---|
| 1 | Project requirements | Implemented | Expo, TypeScript, Expo Router, shared iOS/Android project, portrait layout, tablet-aware layouts. |
| 2 | Design reference | Implemented, needs device review | Reference asset is in `design-reference/`; screens use reusable dark-theme components and original artwork. |
| 3 | Localization | Implemented | `en`, `fr`, `es-419`; language is persisted and can be changed in Settings. |
| 4 | Authentication | Integration ready; credentials/device checks pending | Google on Android and Apple on iOS, secure session restoration, offline access for a previously signed-in account, and deletion flows. Requires provider configuration and native-build verification. Development preview is explicitly dev-only. |
| 5 | Onboarding | Implemented | Multi-step profile, goals, health/safety screening, preferences, optional photos, progress persistence and plan completion. |
| 6 | Personal profile | Implemented | Adult profile, metric/imperial conversion and measurement history. |
| 7 | Fitness goals | Implemented, partial | Multiple goals, target values, timeline and conservative deterministic projections. Goal achievement tracking remains in section 18. |
| 8 | Medical safety | Implemented, partial | Deterministic screening gates and injury-aware filtering exist. Exercise coverage and clinical/device validation are incomplete. |
| 9 | Dashboard | Implemented | Diary-derived nutrition, water, workout, streak and optional health readings; empty states and quick actions are present. |
| 10 | AI food scanner | Implemented, service dependent | Camera/import, barcode and food search, manual fallback, editable estimates, Open Food Facts and optional USDA catalog. AI requires configured backend/provider. |
| 11 | Nutrition tracker | Implemented | Diary, meal planning, favorites/recent foods, portion scaling, targets, hydration and weekly/monthly charts. |
| 12 | Body scanner | Partial | Private local photo history, framing guidance, comparisons and measurement charts. No AI body analysis; no posture analysis. |
| 13 | AI workout planner | Partial | Safety-gated plans, a searchable exercise library with details, equipment-aware substitutions, loads, rest timer, sessions, personal records and last session dates by muscle group. Broader exercise coverage, individualized recovery estimates and generative planning remain pending. |
| 14 | AI nutrition planner | Integrated, live verification pending | Manual planning and built-in recipes remain available. The weekly planner uses existing nutrition targets, supports three to six meals per day, and saves the program locally. Provider validation for dietary restrictions, substitutions and expanded budget and time filters remains pending. |
| 15 | Weekly meal planner | V2.3 verified upstream | The owner measured six successful authenticated production calls at 0.21–0.33 seconds. FitVision validates daily targets, stores the plan and checklist locally, and keeps the manual planner available. FitVision proxy deployment and end-to-end device verification remain pending. |
| 16 | AI personal coach | Partial | Localized rules, optional authenticated topic classification, question starters, a 50-turn history in the account journal, local seven-day activity summaries and contextual navigation. Generative chat remains pending. |
| 17 | AI cost optimization | Partial | Provider configuration, compressed food images, a 15-minute in-memory food-catalog cache and backend per-user/IP rate limits. Deployment budgets and shared multi-instance limits remain pending. |
| 18 | Achievements | Implemented locally | Daily and configurable weekly/monthly logging targets, five challenge types in 7/14/30-day windows, badges, trophy animation, levels, challenge history, streaks, and 7/30-day reports. Workout personal records appear in Workout. |
| 19 | Health platforms | Partial | Optional steps and sleep reads are isolated behind platform files and require native builds. Other health data types are not integrated; verify permissions and readings on devices. |
| 20 | AdMob | Native verification pending | Adaptive banners, capped workout interstitials and an opt-in 90-day report reward, test IDs, SDK-earned reward handling and UMP. Owner IDs, consent setup and device tests remain. |
| 21 | Notifications | Native verification pending | Localized category switches, daily or three-times-weekly meal, water and goal reminders, workout and weekly schedules, and challenge-completion alerts. Verify permissions, delivery and language changes on each platform. |
| 22 | Settings | Partial | Profile, language, units, goals, targets, health permissions, reminders, advertising privacy, JSON export, photo removal, account deletion, help, and About. Legal links require approved URLs. |
| 23 | Navigation | Implemented, partial coverage | Five tabs plus supporting screens and panels. Exercise details/history, recorded muscle-group activity, groceries, achievements and reports are reachable. Provider-backed recipe flows remain pending. |
| 24 | Database/storage | Partial | Native Expo SQLite stores one AES-GCM-encrypted journal per signed-in account with SecureStore keys. Storage upgrades migrate legacy AsyncStorage records. Journal fields are typed. Normalized entity repositories and physical-device verification remain pending. |
| 25 | Backend | Partial | `server/fitvision.mjs` validates Firebase tokens and provides food, coach classification and USDA catalog routes with rate limits. No recipe integration, synchronization or multi-instance shared limiter. |
| 26 | Project structure | Implemented, adapted | Presentation, business logic, providers, storage and localization are separated under `src/`; the project does not mirror every proposed folder name. |
| 27 | Expo Go | Implemented, partial | Development preview and web adapters prevent unsupported native modules from blocking preview. Google sign-in, ads and health providers need development builds. |
| 28 | Testing | Partial | Node business-logic and SQLite repository checks, lint, TypeScript, Expo Doctor and platform bundle export. Native authentication, permissions, advertising callbacks and device UI still require validation. |
| 29 | Development phases | In progress | Foundation, onboarding, dashboard/nutrition are substantially implemented. Workout, recipes, progress, AI and native integrations are partial. |
| 30 | Final quality | In progress | No paid memberships or public Mongusto branding. Production credentials, device QA, remaining modules and release review are outstanding. |

## Latest verification

- `npx expo lint` — passed.
- `npx tsc --noEmit` — passed.
- `npx expo-doctor` — 20/20 checks passed.
- `npm test` — 12 tests passed, including offline session restoration, journal migration and account isolation through a test harness.
- `npx expo export --platform all` — Android, iOS and web bundles exported.
- Edge development preview — opened a seeded local journal, saved a seven-day challenge, switched reports, opened Coach.
- `git diff --check` — no whitespace errors; Git emitted only LF/CRLF conversion warnings for existing working-copy files.
- Native Android/iOS builds and physical-device checks — not completed in this review.

## Required owner configuration

- Firebase project and enabled Google/Apple providers; Android OAuth client and signing fingerprints; Apple Sign In configuration.
- AdMob Android/iOS App IDs and banner, interstitial and rewarded unit IDs, UMP privacy message, and review of any tracking permission requirements.
- Optional HTTPS AI service deployment with Firebase API key, Gemini key/model; optional USDA FoodData Central key.
- Mongusto API contract, authentication method, allowed fields, rate limits and licensing/attribution requirements before recipe integration.
- EAS project/account configuration and development build credentials.
- Terms of service and privacy policy URLs/content before public release.

## Current build/run instructions

```sh
npm ci
npm start
npx expo lint
npx tsc --noEmit
npm test
```

For native-module verification, configure the environment and EAS project, then build a development client using the commands in `README.md`. Expo Go is a development preview and does not validate native Google sign-in, AdMob, Health Connect or HealthKit.

## Known release blockers

- Native provider, AdMob and EAS credentials are external and not configured in this repository.
- V2.3 passed authenticated upstream checks. The deployed FitVision server and signed device flow still require verification.
- Sections 12–25 have the partial or unimplemented items listed above.
- Physical-device verification is pending for both platforms.
- No cross-device account synchronization is provided.
