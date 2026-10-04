# Capacitor Integration for Looking Glass

## Prerequisites
- Node.js and npm installed
- Looking Glass web app built with Vite

## Installation
Install Capacitor and platform dependencies:
```bash
npm install -D @capacitor/cli
npm install @capacitor/core @capacitor/android @capacitor/ios
```

## Adding Platforms
Add Android and/or iOS platforms:
```bash
npx cap add android
npx cap add ios
```

## Syncing Web Assets
After building the web app with `pnpm build`, sync the assets to the native projects:
```bash
npx cap sync
```
Alternatively, use the provided script:
```bash
./scripts/capacitor-sync.sh
```

## Opening in IDEs
Open Android Studio or Xcode:
```bash
npx cap open android
npx cap open ios
```

## Important Notes for Looking Glass

### Vite Base Configuration
The app uses `base: '/'` in `vite.config.js`, which is correct for Capacitor's `file://` webview loading.

### Safe Area and Status Bar
Looking Glass already uses `env(safe-area-inset-*)` for bottom-docked UI (see `src/styles/responsive.css`). The Capacitor configuration includes:
- StatusBar plugin with `overlaysWebView: true` and `style: 'DARK'`
- SplashScreen plugin with full-screen splash

### Asset Validation
The `scripts/capacitor-assets.mjs` script validates that referenced icons and splash images exist in `public/` or `resources/`.

### Native Parity
When running in a Capacitor webview, the app must:
- Use `100dvh` (not `100vh`) for viewport height
- Provide touch equivalents for hover-only affordances
- Handle hardware back button (via Capacitor App plugin)
- Adjust for keyboard opening/closing (via Keyboard plugin with `resize: 'native'`)

## Build and Run
1. Build the web app: `pnpm build`
2. Sync with Capacitor: `npx cap sync`
3. Run on Android Studio or Xcode, or use:
   ```bash
   npx cap run android
   npx cap run ios
   ```

## Environment
**NOTE:** This repository does not include the Capacitor toolchain (Node modules for Capacitor are not installed) nor the native SDKs (Android Studio, Xcode). The files in this directory are correct-by-configuration and must be used in an environment where:
- `@capacitor/cli` is installed locally or via npx
- Android SDK and/or Xcode are available for building native projects

See `package.json` for the web app dependencies; Capacitor dependencies are added as described above when setting up the native wrapper.