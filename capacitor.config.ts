import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.voimoapp.app',
  appName: 'Voimo',
  webDir: 'dist',
  android: { backgroundColor: '#0f1115' },
  // The iPhone app never downloads code after App Review (App Store guideline 2.5.2): the over-the-air
  // updater is left out of the iOS build, and iPhone updates come only through the App Store.
  ios: { backgroundColor: '#121014', contentInset: 'never', includePlugins: ['@capacitor/app', '@capacitor/haptics', '@capacitor/share'] },
  plugins: {
    // Android only. Over-the-air updates in "manual" mode: the app checks GitHub Pages for a newer web bundle itself.
    // statsUrl '' = no telemetry to Capgo's servers; resetWhenUpdate = a newly installed APK clears old OTA bundles.
    CapacitorUpdater: { autoUpdate: false, statsUrl: '', resetWhenUpdate: true },
  },
};

export default config;
