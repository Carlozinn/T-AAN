-- Cierre de sesión en el servidor (RF-031). Los tokens siguen siendo autocontenidos: solo se
-- recuerdan las sesiones cerradas (sid) hasta que vence su último refresco posible.
CREATE TABLE sesion_cerrada (
  sid        varchar(64) PRIMARY KEY,
  expira_en  timestamptz NOT NULL
);
CREATE INDEX ix_sesion_cerrada_expira ON sesion_cerrada (expira_en);
COMMENT ON TABLE sesion_cerrada IS
  'Sesiones cerradas explícitamente (RF-031). Sus tokens de acceso y refresco se rechazan hasta expira_en.';

-- Último cambio de contraseña, recuperación o restablecimiento de credencial: al refrescar se
-- rechazan los tokens emitidos antes, así cambiar la contraseña cierra las demás sesiones.
ALTER TABLE usuario ADD COLUMN credenciales_cambiadas_en timestamptz;
ALTER TABLE ciudadano ADD COLUMN credenciales_cambiadas_en timestamptz;
COMMENT ON COLUMN usuario.credenciales_cambiadas_en IS 'Último cambio o restablecimiento de la contraseña (RF-031).';
COMMENT ON COLUMN ciudadano.credenciales_cambiadas_en IS 'Último cambio o recuperación de la contraseña (RF-031).';

-- Verificación adicional al superar el límite de envíos (CU-01 EX-06, RNF-022).
ALTER TYPE resultado_envio ADD VALUE IF NOT EXISTS 'rechazado_captcha';
