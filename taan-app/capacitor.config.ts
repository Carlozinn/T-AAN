import type { CapacitorConfig } from '@capacitor/cli';

/**
 * TAAN_APP_DESARROLLO=1 al sincronizar permite llamar al backend local por http (cleartext y contenido
 * mixto): la app corre en https://localhost. La compilación de producción no lo lleva.
 */
const desarrollo = process.env['TAAN_APP_DESARROLLO'] === '1';

const config: CapacitorConfig = {
  appId: 'mx.uv.taan',
  appName: "T'AAN",
  webDir: 'dist/taan-app/browser',
  server: desarrollo ? { cleartext: true } : undefined,
  android: { allowMixedContent: desarrollo },
  plugins: {
    SocialLogin: {
      providers: { google: true, facebook: false, apple: false, twitter: false },
      logLevel: 1,
    },
  },
};

export default config;
