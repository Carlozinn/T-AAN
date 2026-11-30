import { claves } from './environment.local';

// Producción: dirección pública del backend desplegado (Oracle Cloud). Reemplazar el dominio.
export const environment = {
  production: true,
  apiUrl: 'https://taan.example.mx/api/v1',
  ...claves,
};
