// Capacitor configuration for building the AURA Smart Home Android/iOS app.
// Production defaults enforce HTTPS/WSS. For isolated local LAN testing only,
// explicitly set CAPACITOR_ALLOW_CLEARTEXT=1 at build time.
const allowCleartext = process.env.CAPACITOR_ALLOW_CLEARTEXT === '1';

const config = {
  appId: 'com.aurasmart.home',
  appName: 'AURA Smart Home',
  webDir: 'dist',
  server: {
    androidScheme: allowCleartext ? 'http' : 'https',
    cleartext: allowCleartext,
  },
  android: {
    allowMixedContent: allowCleartext,
    adjustMarginsForEdgeToEdge: 'force',
    backgroundColor: '#050609',
  },
};

export default config;
