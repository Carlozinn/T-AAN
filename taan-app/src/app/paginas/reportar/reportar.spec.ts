import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { Perfil } from '@taan/comun/api';
import { PerfilCiudadano } from '@taan/comun/cuenta/perfil-ciudadano';
import { ESPERA_COBERTURA_MS, FlujoReporte } from '@taan/comun/reportes/flujo-reporte';
import { Captcha } from '@taan/comun/ui/captcha';
import { CamaraService } from '../../core/nativo/camara.service';
import { UbicacionService } from '../../core/nativo/ubicacion.service';
import { BASE, backend, enviarFormulario, error, proveedoresDePrueba, pulsar, texto } from '../../../testing/utilidades';
import { Reportar } from './reportar';

const PERFIL: Perfil = {
  nombre: 'Ana',
  correo: 'ana@correo.mx',
  metodoAcceso: 'google',
  telefono: '2721234567',
  avisosCorreo: true,
  estado: 'activa',
};
const URL_COBERTURA = `${BASE}/cobertura?latitud=18.85&longitud=-97.06`;
const DESCRIPCION = 'La lámpara de la esquina no enciende desde hace una semana.';
const esperarCobertura = () => new Promise((r) => setTimeout(r, ESPERA_COBERTURA_MS + 50));
/** Deja correr las promesas de los servicios nativos simulados y el render. */
const asentar = async (fixture: ComponentFixture<unknown>) => {
  await new Promise((r) => setTimeout(r));
  await fixture.whenStable();
};

describe('Reportar (app)', () => {
  let fixture: ComponentFixture<Reportar>;
  let actual: ReturnType<typeof vi.fn>;
  let tomarOElegir: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:vista-previa');
    URL.revokeObjectURL = vi.fn();
    actual = vi.fn().mockResolvedValue({ latitud: 18.85, longitud: -97.06, precision: 15 });
    tomarOElegir = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        ...proveedoresDePrueba,
        PerfilCiudadano,
        { provide: UbicacionService, useValue: { actual } },
        { provide: CamaraService, useValue: { tomarOElegir } },
      ],
    });
  });

  /** Crea la pantalla; si el GPS responde, contesta la consulta de cobertura. */
  async function crear(perfil: Perfil = PERFIL, { gps = true } = {}) {
    if (!gps) {
      actual.mockRejectedValue(new Error('Permiso denegado'));
    }
    fixture = TestBed.createComponent(Reportar);
    TestBed.tick();
    backend().expectOne(`${BASE}/ciudadano/perfil`).flush(perfil);
    if (gps) {
      await vi.waitFor(() => backend().expectOne(URL_COBERTURA), { timeout: 2000 }).then((r) =>
        r.flush({ dentroDeCobertura: true, zona: 'Cabecera' }),
      );
    }
    await asentar(fixture);
  }

  const flujo = () => fixture.componentInstance['flujo'] as FlujoReporte;
  const describir = () => flujo().formulario.controls.descripcion.setValue(DESCRIPCION);

  async function datosEnviados(): Promise<{ datos: Record<string, unknown>; fotos: Blob[] }> {
    const cuerpo = backend().expectOne(`${BASE}/ciudadano/reportes`).request.body as FormData;
    return { datos: JSON.parse(await (cuerpo.get('datos') as Blob).text()), fotos: cuerpo.getAll('fotos') as Blob[] };
  }

  it('con el GPS del celular y una foto de la cámara envía el reporte como «app» y muestra el folio', async () => {
    await crear();
    expect(actual).toHaveBeenCalled();
    expect(texto(fixture)).toContain('Ubicación dentro de la zona de atención: Cabecera');

    tomarOElegir.mockResolvedValue(new Blob(['x'], { type: 'image/jpeg' }));
    pulsar(fixture, 'Tomar o elegir una foto');
    await asentar(fixture);
    expect(fixture.nativeElement.querySelectorAll('.fotos img').length).toBe(1);

    describir();
    enviarFormulario(fixture);
    const peticion = backend().expectOne(`${BASE}/ciudadano/reportes`);
    const cuerpo = peticion.request.body as FormData;
    expect(JSON.parse(await (cuerpo.get('datos') as Blob).text())).toEqual({
      descripcion: DESCRIPCION,
      ubicacion: { latitud: 18.85, longitud: -97.06 },
      origen: 'app',
      campoAuxiliar: '',
    });
    expect(cuerpo.getAll('fotos').length).toBe(1);
    peticion.flush({ folio: 'F-2026-000045', estado: 'pendiente_canalizacion', estadoTexto: 'En revisión', creadoEn: '' });
    await fixture.whenStable();

    expect(texto(fixture)).toContain('Tu folio es F-2026-000045');
    expect(texto(fixture)).toContain('Ver mi reporte');
  });

  it('sin permiso de ubicación pide marcar el lugar en el mapa y no envía', async () => {
    await crear(PERFIL, { gps: false });
    expect(texto(fixture)).toContain('No pudimos obtener tu ubicación.');
    describir();
    enviarFormulario(fixture);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Marca en el mapa dónde está el problema.');
    backend().expectNone(`${BASE}/ciudadano/reportes`);
  });

  it('una ubicación imprecisa no se usa', async () => {
    actual.mockResolvedValue({ latitud: 18.85, longitud: -97.06, precision: 2_000 });
    fixture = TestBed.createComponent(Reportar);
    TestBed.tick();
    backend().expectOne(`${BASE}/ciudadano/perfil`).flush(PERFIL);
    await esperarCobertura();
    backend().expectNone((r) => r.url.includes('/cobertura'));
    await asentar(fixture);
    expect(texto(fixture)).toContain('con un margen de 2 km');
  });

  it('si se cancela la cámara no agrega nada; si falla lo explica', async () => {
    await crear();
    tomarOElegir.mockResolvedValue(null);
    pulsar(fixture, 'Tomar o elegir una foto');
    await asentar(fixture);
    expect(fixture.nativeElement.querySelectorAll('.fotos img').length).toBe(0);
    expect(texto(fixture)).not.toContain('No pudimos abrir la cámara');

    tomarOElegir.mockRejectedValue(new Error('Permiso de cámara denegado'));
    pulsar(fixture, 'Tomar o elegir una foto');
    await asentar(fixture);
    expect(texto(fixture)).toContain('No pudimos abrir la cámara');
  });

  it('sin teléfono en el perfil lo pide, lo guarda y luego envía el reporte', async () => {
    await crear({ ...PERFIL, telefono: null });
    expect(texto(fixture)).toContain('Solo se usa si el área necesita más datos');
    describir();
    flujo().formulario.controls.telefono.setValue('2729876543');
    enviarFormulario(fixture);
    const perfil = backend().expectOne((r) => r.method === 'PATCH' && r.url === `${BASE}/ciudadano/perfil`);
    expect(perfil.request.body).toEqual({ telefono: '2729876543' });
    perfil.flush({ ...PERFIL, telefono: '2729876543' });
    const { datos } = await datosEnviados();
    expect(datos).toMatchObject({ descripcion: DESCRIPCION, origen: 'app' });
  });

  it('al llegar al límite pide la verificación y reenvía con el token, sin perder lo escrito', async () => {
    await crear();
    describir();
    enviarFormulario(fixture);
    const { cuerpo, opciones } = error(429, 'VERIFICACION_REQUERIDA');
    backend().expectOne(`${BASE}/ciudadano/reportes`).flush(cuerpo, opciones);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('completa esta verificación');
    expect(flujo().formulario.controls.descripcion.value).toBe(DESCRIPCION);

    (fixture.debugElement.query(By.directive(Captcha)).componentInstance as Captcha).token.emit('captcha-ok');
    enviarFormulario(fixture);
    const { datos } = await datosEnviados();
    expect(datos).toMatchObject({ captchaToken: 'captcha-ok' });
  });

  it('con la cuenta suspendida no muestra el formulario', async () => {
    await crear({ ...PERFIL, estado: 'suspendida', suspension: { motivo: 'x', hasta: null } }, { gps: false });
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    expect(texto(fixture)).toContain('no puedes enviar reportes');
  });
});
