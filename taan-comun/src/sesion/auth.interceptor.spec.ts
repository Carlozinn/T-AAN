import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { AccesoService, CuentaCiudadanaService, Perfil, Sesion } from '../api';
import { AL_EXPIRAR_SESION, authInterceptor, provideApiTaan } from './auth.interceptor';
import { SesionService } from './sesion.service';

const BASE = 'http://api';
const SESION: Sesion = { accessToken: 'acceso-1', refreshToken: 'refresco-1', expiraEn: 900, rol: 'ciudadano' };
const NO_AUTORIZADO = { status: 401, statusText: 'Unauthorized' };
const PERFIL = { nombre: 'Ana' } as Perfil;

describe('authInterceptor y provideApiTaan', () => {
  let backend: HttpTestingController;
  let sesion: SesionService;
  let cuenta: CuentaCiudadanaService;
  const alExpirar = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    alExpirar.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideApiTaan(BASE),
        { provide: AL_EXPIRAR_SESION, useValue: alExpirar },
      ],
    });
    backend = TestBed.inject(HttpTestingController);
    sesion = TestBed.inject(SesionService);
    cuenta = TestBed.inject(CuentaCiudadanaService);
  });

  afterEach(() => backend.verify());

  it('el token va solo en las operaciones protegidas del contrato, nunca en las públicas', () => {
    sesion.iniciar(SESION);
    cuenta.obtenerPerfil().subscribe();
    TestBed.inject(AccesoService).iniciarSesionInstitucional({ correo: 'a@b.mx', password: 'x' }).subscribe();
    TestBed.inject(HttpClient).get('https://otro.mx/recurso').subscribe();

    expect(backend.expectOne(`${BASE}/ciudadano/perfil`).request.headers.get('Authorization')).toBe('Bearer acceso-1');
    expect(backend.expectOne(`${BASE}/auth/institucional/sesion`).request.headers.has('Authorization')).toBe(false);
    expect(backend.expectOne('https://otro.mx/recurso').request.headers.has('Authorization')).toBe(false);
  });

  it('ante 401 renueva una sola vez (sin token en el refresco) y reintenta con el token nuevo', () => {
    sesion.iniciar(SESION);
    const respuestas: unknown[] = [];
    cuenta.obtenerPerfil().subscribe((r) => respuestas.push(r));
    cuenta.obtenerPerfil().subscribe((r) => respuestas.push(r));
    for (const peticion of backend.match(`${BASE}/ciudadano/perfil`)) {
      peticion.flush(null, NO_AUTORIZADO);
    }

    const refresco = backend.expectOne(`${BASE}/auth/refresco`);
    expect(refresco.request.headers.has('Authorization')).toBe(false);
    refresco.flush({ ...SESION, accessToken: 'acceso-2' });

    const reintentos = backend.match(`${BASE}/ciudadano/perfil`);
    expect(reintentos.map((r) => r.request.headers.get('Authorization'))).toEqual(['Bearer acceso-2', 'Bearer acceso-2']);
    reintentos.forEach((r) => r.flush(PERFIL));
    expect(respuestas).toEqual([PERFIL, PERFIL]);
  });

  it('si el refreshToken se rechaza, borra la sesión, avisa y entrega el 401 original', () => {
    sesion.iniciar(SESION);
    let error: HttpErrorResponse | undefined;
    cuenta.obtenerPerfil().subscribe({ error: (e) => (error = e) });
    backend.expectOne(`${BASE}/ciudadano/perfil`).flush(null, NO_AUTORIZADO);
    backend
      .expectOne(`${BASE}/auth/refresco`)
      .flush({ codigo: 'REFRESCO_INVALIDO', mensaje: '' }, { status: 422, statusText: 'Unprocessable' });

    expect(sesion.autenticado()).toBe(false);
    expect(alExpirar).toHaveBeenCalledOnce();
    expect(error?.status).toBe(401);
  });

  it('regresión: si el refresco también responde 401 no se queda esperando para siempre', () => {
    sesion.iniciar(SESION);
    let error: HttpErrorResponse | undefined;
    cuenta.obtenerPerfil().subscribe({ error: (e) => (error = e) });
    backend.expectOne(`${BASE}/ciudadano/perfil`).flush(null, NO_AUTORIZADO);
    backend.expectOne(`${BASE}/auth/refresco`).flush(null, NO_AUTORIZADO);

    expect(error?.status).toBe(401);
    expect(sesion.autenticado()).toBe(false);
    expect(alExpirar).toHaveBeenCalledOnce();
  });

  it('con una sesión vencida guardada, el inicio de sesión sigue funcionando', () => {
    sesion.iniciar(SESION);
    let nueva: Sesion | undefined;
    TestBed.inject(AccesoService)
      .iniciarSesionInstitucional({ correo: 'coord@ixtac.gob.mx', password: 'x' })
      .subscribe((s) => (nueva = s));
    backend.expectOne(`${BASE}/auth/institucional/sesion`).flush({ ...SESION, rol: 'coordinacion' });
    expect(nueva?.rol).toBe('coordinacion');
  });

  it('sin sesión no manda token ni intenta renovar', () => {
    let error: HttpErrorResponse | undefined;
    cuenta.obtenerPerfil().subscribe({ error: (e) => (error = e) });
    const peticion = backend.expectOne(`${BASE}/ciudadano/perfil`);
    expect(peticion.request.headers.has('Authorization')).toBe(false);
    peticion.flush(null, NO_AUTORIZADO);
    expect(error?.status).toBe(401);
    expect(alExpirar).not.toHaveBeenCalled();
  });
});
