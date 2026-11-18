const { withAndroidManifest } = require('expo/config-plugins');

// The app is locked to portrait ("orientation": "portrait" in app.json). Google
// Play reads that lock as a hard requirement for android.hardware.screen.portrait
// and hides the app from devices without it (many tablets, Chromebooks, Google
// Play Games on PC, Android XR) - and now blocks review over it. Declaring the
// feature as not required keeps the portrait lock but lets every device install.
const FEATURE = 'android.hardware.screen.portrait';

const withOptionalPortraitFeature = (config) =>
  withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    if (!Array.isArray(manifest['uses-feature'])) manifest['uses-feature'] = [];
    const existing = manifest['uses-feature'].find((f) => f.$?.['android:name'] === FEATURE);
    if (existing) existing.$['android:required'] = 'false';
    else manifest['uses-feature'].push({ $: { 'android:name': FEATURE, 'android:required': 'false' } });
    return config;
  });

module.exports = withOptionalPortraitFeature;
