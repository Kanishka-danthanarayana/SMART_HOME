// Capacitor configuration for building the universal AURA Smart Home Android/iOS app.
// Allows local cleartext ws://192.168.x.x (no internet) alongside remote wss:// tunnels.
const config = {
  appId: 'com.aurasmart.home',
  appName: 'AURA Smart Home',
  webDir: 'dist',
  server: {
    androidScheme: 'http',
    cleartext: true,
  },
  android: {
    allowMixedContent: true,
  },
};

export default config;
