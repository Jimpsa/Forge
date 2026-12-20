# Voimo – working rules

## Before every release (merge to `main`)
Every release gets a language check and a bug check first, whatever the change.

1. **Types and unit tests:** `npx tsc --noEmit -p . && npx vitest run`
2. **End-to-end:** `npm run test:e2e` (builds the app and runs every suite in `tests/e2e`). Don't rebuild `dist/` while it runs.
3. **Full UI audit:** with the app served (`npx vite preview --port 4173`), run `tests/audit/audit.cjs` in several setups:
   ```
   node tests/audit/audit.cjs tests/e2e/seeds <outdir> fi-dark-390-bulk fi dark 390 844 seed-bulk.json
   node tests/audit/audit.cjs tests/e2e/seeds <outdir> sv-dark-430-female sv dark 430 932 seed-female.json
   node tests/audit/audit.cjs tests/e2e/seeds <outdir> fi-light-375-cut fi light 375 667 seed-cut.json
   node tests/audit/audit.cjs tests/e2e/seeds <outdir> en-light-320-hist en light 320 640 seed-hist.json
   node tests/audit/audit.cjs tests/e2e/seeds <outdir> sv-light-390-new sv light 390 844 new
   ```
   Read `<outdir>/<config>/issues.json` and look through the screenshots. Known harmless flags: the scientific references in the histamine guide are English on purpose, and "clipped" on a button that just opened a sheet is measured mid-animation.
4. **Language review:** read every Finnish and Swedish string added since the last release (diff `src/i18n/fi.json` and `sv.json`). Write natural, catchy wording for each language, not word-for-word translation. Use typographic quotes and never glue an English plural "s" onto a translated word.
5. Only then merge to `main`.

## Security check (with every change)
Whenever code or dependencies change, check security as part of the work and fix what can be fixed:

1. **Dependencies:** `npm audit` and `npm audit --omit=dev`. The app's own runtime dependencies must have 0 known vulnerabilities (CI enforces this in `tests.yml`). Run `npm audit fix` (never `--force` without checking what it breaks), then re-run the tests. For build-only tools, fix what has a safe update; anything that can't be fixed yet gets noted in the release summary with its real exposure.
   Known open item: `tar` inside `@capacitor/cli` (build machine only, used for Capacitor's own templates). Fixed only in tar 8, which Capacitor doesn't support yet; recheck on each Capacitor update.
2. **Secrets:** no keys or tokens in the code, commits or chat. API keys live only in GitHub secrets or Supabase secrets. Never ask for or accept the Supabase `service_role` key. Scan the diff for anything that looks like a key before committing.
3. **Data access:** every Supabase table has row level security, and policies only let people reach their own rows (`supabase/*.sql`). Edge functions require a signed-in user and keep usage limits.
4. **App code:** no `dangerouslySetInnerHTML` with user or network content (only our own bundled files, like the exercise figures). Validate user input, keep external fetches to known hosts, and don't log personal data.
5. **Updates:** when touching an area, update its outdated libraries if the update is safe and the tests pass.

## Other rules
- **App Store guideline 2.5.2:** the iPhone app must never download or run code after review. Over-the-air updates (`@capgo/capacitor-updater`) are Android only: keep it out of `ios.includePlugins` in `capacitor.config.ts`, gate update code on `OTA` (`src/lib/app.ts`), and never load remote scripts, `eval`, or call `dlopen`/`performSelector`/method swizzling in native iOS code. After `npx cap sync ios`, `ios/App/CapApp-SPM/Package.swift` must not mention Capgo.
- New features go to the preview branch first; nothing is released until Jimmy has seen it and said so.
- English text is the translation key; every user-facing string needs Finnish and Swedish (`src/i18n/fi.json`, `sv.json`).
- Exercise figures: edit poses in `design/exercise-figures/3d`, check them with `stick2d.html?check=1`, then export to the app with `node design/exercise-figures/3d/export-app.cjs` (serve that folder on port 8765) and bump `V` in `src/lib/figures.ts`.
