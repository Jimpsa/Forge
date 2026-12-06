import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.voimoapp.app',
  appName: 'Voimo',
  webDir: 'dist',
  android: { backgroundColor: '#0f1115' },
  ios: { backgroundColor: '#121014', contentInset: 'never' },
  plugins: {
    // Over-the-air updates in "manual" mode: the app checks GitHub Pages for a newer web bundle itself.
    // statsUrl '' = no telemetry to Capgo's servers; resetWhenUpdate = a newly installed APK clears old OTA bundles.
    CapacitorUpdater: { autoUpdate: false, statsUrl: '', resetWhenUpdate: true },
  },
};

export default config;
