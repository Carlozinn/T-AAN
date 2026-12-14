import { TestBed } from '@angular/core/testing';

import { Logo } from './logo';

describe('Logo', () => {
  function crear(variante?: 'completo' | 'encabezado') {
    const fixture = TestBed.createComponent(Logo);
    if (variante) {
      fixture.componentRef.setInput('variante', variante);
    }
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('img') as HTMLImageElement;
  }

  it('por omisión muestra el logo completo con su texto alternativo', () => {
    const img = crear();
    expect(img.getAttribute('src')).toBe('marca/logo-taan.png');
    expect(img.alt).toBe("T'AAN");
  });

  it('en el encabezado usa el logo sin eslogan', () => {
    const img = crear('encabezado');
    expect(img.getAttribute('src')).toBe('marca/logo-taan-sin-eslogan.png');
    expect(img.alt).toBe("T'AAN");
  });
});
