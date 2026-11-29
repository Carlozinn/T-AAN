import { EstadoReporte, MotivoRechazo, Semaforo } from '../api';

/** Nombre de cada estado del Anexo G para el personal institucional. */
export const ESTADOS: Record<EstadoReporte, string> = {
  pendiente_canalizacion: 'Pendiente de canalización',
  recibido: 'Recibido',
  validado: 'Validado',
  asignado: 'Asignado',
  en_atencion: 'En atención',
  resuelto: 'Resuelto',
  reabierto: 'Reabierto',
  rechazado: 'Rechazado',
  duplicado: 'Duplicado',
  canalizacion_externa: 'Canalización externa',
};

/** Texto del semáforo de antigüedad: el estado nunca se comunica solo con color (RNF-004). */
export const SEMAFOROS: Record<Semaforo, string> = {
  verde: 'En tiempo',
  amarillo: 'Por vencer',
  rojo: 'Atrasado',
  sin_tiempo: 'Sin tiempo objetivo',
};

export const MOTIVOS_RECHAZO: Record<MotivoRechazo, string> = {
  no_corresponde: 'El reporte no corresponde a los servicios de esta institución.',
  informacion_insuficiente: 'La información no fue suficiente para atenderlo.',
  ya_atendido: 'El problema ya había sido atendido.',
  no_servicio_publico: 'El problema no corresponde a un servicio público.',
};
