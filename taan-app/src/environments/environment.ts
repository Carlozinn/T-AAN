import { claves } from './environment.local';

// Desarrollo (convención de Ionic). Con «adb reverse tcp:8080 tcp:8080» el emulador y el celular por USB
// ven el backend de la computadora en localhost:8080.
export const environment = {
  production: false,
  apiUrl: 'http://localhost:8080/api/v1',
  ...claves,
};
