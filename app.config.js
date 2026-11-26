module.exports = ({ config }) => {
  const androidAppId = process.env.ADMOB_ANDROID_APP_ID;
  const iosAppId = process.env.ADMOB_IOS_APP_ID;
  const ads = Boolean(androidAppId && iosAppId);
  if (process.env.EAS_BUILD_PROFILE === 'production') {
    const required = [
      'EXPO_PUBLIC_FIREBASE_API_KEY',
      'EXPO_PUBLIC_FIREBASE_IOS_API_KEY',
      'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
      'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID',
      'EXPO_PUBLIC_FITVISION_AI_URL',
      'ADMOB_ANDROID_APP_ID',
      'ADMOB_IOS_APP_ID',
      'EXPO_PUBLIC_ADMOB_ANDROID_BANNER',
      'EXPO_PUBLIC_ADMOB_IOS_BANNER',
      'EXPO_PUBLIC_ADMOB_ANDROID_INTERSTITIAL',
      'EXPO_PUBLIC_ADMOB_IOS_INTERSTITIAL',
      'EXPO_PUBLIC_ADMOB_ANDROID_REWARDED',
      'EXPO_PUBLIC_ADMOB_IOS_REWARDED',
    ];
    const missing = required.filter(name => !process.env[name]?.trim());
    if (missing.length) throw new Error(`Missing FitVision AI production configuration: ${missing.join(', ')}`);
    const backend = URL.canParse(process.env.EXPO_PUBLIC_FITVISION_AI_URL)
      ? new URL(process.env.EXPO_PUBLIC_FITVISION_AI_URL) : undefined;
    if (backend?.protocol !== 'https:' || backend.username || backend.password || backend.search || backend.hash) {
      throw new Error('EXPO_PUBLIC_FITVISION_AI_URL must be an HTTPS server URL without credentials, a query, or a fragment');
    }
  }
  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []),
      'expo-sqlite',
      'expo-notifications',
      'expo-sharing',
      ['react-native-google-mobile-ads', {
        androidAppId: ads ? androidAppId : 'ca-app-pub-3940256099942544~3347511713',
        iosAppId: ads ? iosAppId : 'ca-app-pub-3940256099942544~1458002511',
        delayAppMeasurementInit: true,
        ...(process.env.ADMOB_IOS_TRACKING_DESCRIPTION?.trim()
          ? { userTrackingUsageDescription: process.env.ADMOB_IOS_TRACKING_DESCRIPTION.trim() }
          : {}),
      }],
    ],
    extra: { ...config.extra, ads },
  };
};
