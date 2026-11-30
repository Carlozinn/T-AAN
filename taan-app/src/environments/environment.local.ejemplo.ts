// Plantilla de claves locales: npm install la copia como environment.local.ts si no existe (ese archivo no se sube).
// Son claves públicas, restringidas en cada servicio; aquí nunca van secretos.
export const claves = {
  // Site key REAL de Cloudflare Turnstile, la misma de la web y pareja de TURNSTILE_SECRETO en el backend
  // (la de prueba 1x00…AA solo pasa con la secret de prueba). El widget debe permitir el hostname «localhost».
  turnstileSiteKey: '0x4AAAAAAGX565wobO41u1Nz',
  // Client ID WEB de Google (el mismo de taan-web y de GOOGLE_CLIENT_ID). Vacío = sin «Continuar con Google».
  googleClientId: '',
};
