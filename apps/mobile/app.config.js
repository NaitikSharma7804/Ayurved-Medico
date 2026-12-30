module.exports = ({ config }) => {
  if (process.env.EXPO_PUBLIC_SMS_PROVIDER !== 'firebase') return config;
  return {
    ...config,
    android: { ...config.android, googleServicesFile: './google-services.json' },
    ios: { ...config.ios, googleServicesFile: './GoogleService-Info.plist' },
    plugins: [...config.plugins, '@react-native-firebase/app', '@react-native-firebase/auth'],
  };
};
