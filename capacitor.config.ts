const config = {
  appId: 'app.lookingglass.mobile',
  appName: 'Looking Glass',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
    cleartext: false
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 3000,
      backgroundColor: '#0A0A0A',
      showSpinner: false,
      androidSplashResourceName: 'splash',
      splashFullScreen: true
    },
    StatusBar: {
      overlaysWebView: true,
      style: 'DARK',
      backgroundColor: '#0A0A0A'
    },
    Keyboard: {
      resize: 'native'
    }
  }
};

export default config;