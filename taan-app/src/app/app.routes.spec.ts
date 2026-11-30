import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideIonicAngular } from '@ionic/angular';

import { provideApi } from '@taan/comun/api';
import { SesionService } from '@taan/comun/sesion/sesion.service';
import { routes } from './app.routes';

describe('Rutas de la app', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes, withComponentInputBinding()), provideHttpClient(), provideHttpClientTesting(), provideApi('http://api'), provideIonicAngular()],
    });
  });

  it('sin sesión lleva al acceso', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/');
    expect(TestBed.inject(Router).url).toBe('/acceso');
  });

  it('una sesión institucional no entra a la app ciudadana', async () => {
    TestBed.inject(SesionService).iniciar({ accessToken: 'a', refreshToken: 'r', expiraEn: 1, rol: 'coordinacion' });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/perfil');
    expect(TestBed.inject(Router).url).toBe('/acceso');
  });

  it('con sesión ciudadana entra a las pestañas, empezando por reportar', async () => {
    TestBed.inject(SesionService).iniciar({ accessToken: 'a', refreshToken: 'r', expiraEn: 1, rol: 'ciudadano' });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/');
    expect(TestBed.inject(Router).url).toBe('/reportar');
  });

  it('el enlace del correo /mis-reportes/:folio abre el detalle', async () => {
    TestBed.inject(SesionService).iniciar({ accessToken: 'a', refreshToken: 'r', expiraEn: 1, rol: 'ciudadano' });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/mis-reportes/TAAN-2026-000123');
    expect(TestBed.inject(Router).url).toBe('/mis-reportes/TAAN-2026-000123');
    expect(harness.routeNativeElement?.textContent).toContain('Folio TAAN-2026-000123');
  });

  it('el registro y la recuperación son públicos', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/registro');
    expect(TestBed.inject(Router).url).toBe('/registro');
    await harness.navigateByUrl('/recuperacion');
    expect(TestBed.inject(Router).url).toBe('/recuperacion');
  });
});
