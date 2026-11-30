// Plantilla de claves locales: npm install la copia como environment.local.ts si no existe (ese archivo no se sube).
// Son claves públicas de navegador, restringidas por dominio en cada servicio; aquí nunca van secretos.
export const claves = {
  // Site key de Cloudflare Turnstile. Va la real, pareja de TURNSTILE_SECRETO en el backend (la de prueba solo pasa con la secret de prueba).
  turnstileSiteKey: '0x4AAAAAAGX565wobO41u1Nz',
  // Client ID de Google (OAuth, tipo «Aplicación web»). Vacío = sin «Continuar con Google»; el backend usa el mismo en GOOGLE_CLIENT_ID.
  googleClientId: '861427582068-453f6lljg20bit72mqvcjo7unfr6o2sl.apps.googleusercontent.com',
};
