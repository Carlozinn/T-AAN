import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { provideApi } from '../api';
import { ImgProtegida } from './img-protegida';

const BASE = 'http://api';

describe('ImgProtegida', () => {
  beforeEach(() => {
    // jsdom no implementa object URLs.
    URL.createObjectURL = vi.fn(() => 'blob:foto-7');
    URL.revokeObjectURL = vi.fn();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideApi(BASE)] });
  });

  it('descarga la imagen con el cliente HTTP y la muestra; libera el object URL al destruirse', async () => {
    const fixture = TestBed.createComponent(ImgProtegida);
    fixture.componentRef.setInput('archivoId', 7);
    fixture.componentRef.setInput('alt', 'Fotografía 1 del reporte');
    TestBed.tick();

    TestBed.inject(HttpTestingController).expectOne(`${BASE}/archivos/7`).flush(new Blob(['x'], { type: 'image/png' }));
    await fixture.whenStable();

    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('blob:foto-7');
    expect(img.alt).toBe('Fotografía 1 del reporte');

    fixture.destroy();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:foto-7');
  });

  it('avisa si la imagen no se pudo cargar', async () => {
    const fixture = TestBed.createComponent(ImgProtegida);
    fixture.componentRef.setInput('archivoId', 8);
    fixture.componentRef.setInput('alt', 'Foto');
    TestBed.tick();

    TestBed.inject(HttpTestingController)
      .expectOne(`${BASE}/archivos/8`)
      .flush(new Blob(), { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('No pudimos cargar la imagen.');
  });
});
