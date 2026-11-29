import { ReporteDetalleInstitucional, Rol } from '@taan/comun/api';

export type AccionReporte =
  | 'validar'
  | 'rechazar'
  | 'duplicado'
  | 'redirigir'
  | 'asignar'
  | 'reasignar'
  | 'iniciar'
  | 'resolver'
  | 'evidencia'
  | 'senalar';

export const ETIQUETAS_ACCION: Record<AccionReporte, string> = {
  validar: 'Validar',
  rechazar: 'Rechazar',
  duplicado: 'Marcar como duplicado',
  redirigir: 'Redirigir a otra organización',
  asignar: 'Asignar a un área',
  reasignar: 'Reasignar a otra área',
  iniciar: 'Iniciar atención',
  resolver: 'Registrar resolución',
  evidencia: 'Adjuntar evidencia',
  senalar: 'Señalar posible abuso de la cuenta',
};

export const EXITOS: Record<AccionReporte, string> = {
  validar: 'El reporte se validó.',
  rechazar: 'El reporte se rechazó. El ciudadano verá el motivo.',
  duplicado: 'El reporte se marcó como duplicado.',
  redirigir: 'El reporte se redirigió.',
  asignar: 'El reporte se asignó al área.',
  reasignar: 'El reporte se reasignó.',
  iniciar: 'El reporte pasó a En atención.',
  resolver: 'El reporte quedó resuelto.',
  evidencia: 'La evidencia se adjuntó.',
  senalar: 'El señalamiento se envió al administrador para su revisión.',
};

/**
 * Acciones que se ofrecen según el estado (Estados_TAAN) y el rol. Es una guía para la interfaz:
 * el backend valida cada transición y responde 409 TRANSICION_INVALIDA si ya no aplica.
 * - Recibido: el personal de área solo valida si una regla ya determinó el área.
 * - Validado: solo la coordinación asigna.
 * - Señalar no cambia el estado; requiere que el reporte conserve a su ciudadano.
 */
export function accionesDisponibles(reporte: ReporteDetalleInstitucional, rol: Rol | null): AccionReporte[] {
  const coordinacion = rol === 'coordinacion';
  const porEstado: Partial<Record<ReporteDetalleInstitucional['estado'], AccionReporte[]>> = {
    recibido: [...(reporte.area || coordinacion ? (['validar'] as const) : []), 'rechazar', 'duplicado', 'redirigir'],
    validado: coordinacion ? ['asignar'] : [],
    asignado: ['reasignar', 'iniciar'],
    reabierto: ['iniciar'],
    en_atencion: ['resolver', 'evidencia'],
    resuelto: ['evidencia'],
  };
  const acciones = porEstado[reporte.estado] ?? [];
  return reporte.ciudadano ? [...acciones, 'senalar'] : acciones;
}

/** Nombre de cada acción registrada en el historial. */
export const ACCIONES_HISTORIAL: Record<string, string> = {
  registro: 'Registro',
  clasificacion: 'Clasificación',
  canalizacion: 'Canalización',
  validacion: 'Validación',
  rechazo: 'Rechazo',
  justificacion_rechazo: 'Justificación del rechazo',
  duplicado: 'Marcado como duplicado',
  observaciones_duplicado: 'Observaciones del duplicado',
  asignacion: 'Asignación',
  observaciones_asignacion: 'Observaciones de la asignación',
  reasignacion: 'Reasignación',
  justificacion_reasignacion: 'Justificación de la reasignación',
  inicio_atencion: 'Inicio de atención',
  resolucion: 'Resolución',
  evidencia_atencion: 'Evidencia de atención',
  reapertura: 'Reapertura',
  confirmacion: 'Confirmación del ciudadano',
  redireccion: 'Redirección',
  justificacion_redireccion: 'Justificación de la redirección',
  senalamiento_cuenta: 'Señalamiento de la cuenta',
};
