import { ReporteDetalleInstitucional } from '@taan/comun/api';
import { accionesDisponibles } from './acciones';

const reporte = (cambios: Partial<ReporteDetalleInstitucional>): ReporteDetalleInstitucional => ({
  folio: 'F-1',
  estado: 'recibido',
  creadoEn: '',
  fechaUltimoEstado: '',
  semaforo: 'verde',
  posibleContenidoNoValido: false,
  contadorDuplicados: 0,
  reabierto: false,
  ciudadano: { nombre: 'Ana', telefono: '2721234567' },
  ...cambios,
});

describe('accionesDisponibles', () => {
  it('Recibido con área: el personal valida, rechaza, marca duplicado o redirige', () => {
    expect(accionesDisponibles(reporte({ area: 'Alumbrado' }), 'personal_area')).toEqual([
      'validar',
      'rechazar',
      'duplicado',
      'redirigir',
      'senalar',
    ]);
  });

  it('Recibido sin área: solo la coordinación valida', () => {
    expect(accionesDisponibles(reporte({ area: null }), 'personal_area')).not.toContain('validar');
    expect(accionesDisponibles(reporte({ area: null }), 'coordinacion')).toContain('validar');
  });

  it('Validado: solo la coordinación asigna', () => {
    expect(accionesDisponibles(reporte({ estado: 'validado' }), 'personal_area')).toEqual(['senalar']);
    expect(accionesDisponibles(reporte({ estado: 'validado' }), 'coordinacion')).toEqual(['asignar', 'senalar']);
  });

  it('Asignado, Reabierto, En atención y Resuelto', () => {
    expect(accionesDisponibles(reporte({ estado: 'asignado' }), 'personal_area')).toEqual(['reasignar', 'iniciar', 'senalar']);
    expect(accionesDisponibles(reporte({ estado: 'reabierto' }), 'personal_area')).toEqual(['iniciar', 'senalar']);
    expect(accionesDisponibles(reporte({ estado: 'en_atencion' }), 'personal_area')).toEqual([
      'resolver',
      'evidencia',
      'senalar',
    ]);
    expect(accionesDisponibles(reporte({ estado: 'resuelto' }), 'personal_area')).toEqual(['evidencia', 'senalar']);
  });

  it('estados finales sin acciones; sin ciudadano no se puede señalar', () => {
    expect(accionesDisponibles(reporte({ estado: 'rechazado', ciudadano: null }), 'coordinacion')).toEqual([]);
    expect(accionesDisponibles(reporte({ estado: 'duplicado' }), 'coordinacion')).toEqual(['senalar']);
  });
});
