import { claves } from './environment.local';

// Producción: dirección pública del backend desplegado (Azure).
export const environment = {
  production: true,
  apiUrl: 'https://reporta-taan.duckdns.org/api/v1',
  ...claves,
};
