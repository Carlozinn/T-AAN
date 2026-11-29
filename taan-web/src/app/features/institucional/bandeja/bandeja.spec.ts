import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { ReporteResumenInstitucional } from '@taan/comun/api';
import { SesionService } from '@taan/comun/sesion/sesion.service';
import { BASE, backend, escribir, proveedoresDePrueba, pulsar, texto } from '../../../../testing/utilidades';
import { Bandeja } from './bandeja';

const resumen = (cambios: Partial<ReporteResumenInstitucional> = {}): ReporteResumenInstitucional => ({
  folio: 'F-1',
  estado: 'asignado',
  categoria: 'Alumbrado público',
  area: 'Alumbrado',
  creadoEn: '2026-11-20T10:00:00Z',
  fechaUltimoEstado: '2026-11-21T10:00:00Z',
  semaforo: 'rojo',
  posibleContenidoNoValido: true,
  contadorDuplicados: 2,
  reabierto: true,
  ...cambios,
});
const pagina = (contenido: ReporteResumenInstitucional[], totalPaginas = 1, numero = 0) => ({
  contenido,
  pagina: numero,
  tamano: 20,
  totalElementos: contenido.length,
  totalPaginas,
});

describe('Bandeja', () => {
  let fixture: ComponentFixture<Bandeja>;

  async function crear(rol: 'coordinacion' | 'personal_area', filtros: Record<string, string> = {}) {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: proveedoresDePrueba });
    TestBed.inject(SesionService).iniciar({ accessToken: 'a', refreshToken: 'r', expiraEn: 1, rol });
    fixture = TestBed.createComponent(Bandeja);
    for (const [clave, valor] of Object.entries(filtros)) {
      fixture.componentRef.setInput(clave, valor);
    }
    TestBed.tick();
    backend().expectOne(`${BASE}/institucional/areas`).flush([{ id: 3, nombre: 'Alumbrado', activa: true }]);
    backend().expectOne(`${BASE}/institucional/categorias`).flush([{ id: 7, nombre: 'Alumbrado público', activa: true }]);
  }

  it('lista los reportes con enlace al detalle, semáforo con texto y marcas', async () => {
    await crear('coordinacion');
    backend().expectOne(`${BASE}/institucional/reportes?pagina=0&tamano=20`).flush(pagina([resumen()]));
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('a[href="/institucional/reportes/F-1"]')).not.toBeNull();
    expect(texto(fixture)).toContain('Asignado');
    expect(fixture.nativeElement.querySelector('taan-semaforo').textContent).toContain('Atrasado');
    expect(texto(fixture)).toContain('Posible contenido no válido');
    expect(texto(fixture)).toContain('Reabierto');
    expect(texto(fixture)).toContain('2 duplicado(s)');
  });

  it('los filtros de la URL llegan a la búsqueda', async () => {
    await crear('coordinacion', { estado: 'recibido', semaforo: 'rojo', areaId: '3', texto: 'lampara', pagina: '1' });
    const peticion = backend().expectOne((r) => r.url === `${BASE}/institucional/reportes`);
    const p = peticion.request.params;
    expect(p.getAll('estado')).toEqual(['recibido']);
    expect(p.get('semaforo')).toBe('rojo');
    expect(p.get('areaId')).toBe('3');
    expect(p.get('texto')).toBe('lampara');
    expect(p.get('pagina')).toBe('1');
    peticion.flush(pagina([], 0));
  });

  it('filtrar pasa los valores a la URL', async () => {
    await crear('coordinacion');
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    backend().expectOne(`${BASE}/institucional/reportes?pagina=0&tamano=20`).flush(pagina([]));
    await fixture.whenStable();

    escribir(fixture, '#filtro-texto', 'bache');
    const estado = fixture.nativeElement.querySelector('#filtro-estado') as HTMLSelectElement;
    estado.value = 'en_atencion';
    estado.dispatchEvent(new Event('change'));
    pulsar(fixture, 'Filtrar');

    expect(navegar).toHaveBeenCalledWith([], {
      queryParams: {
        estado: 'en_atencion',
        semaforo: null,
        areaId: null,
        categoriaId: null,
        desde: null,
        hasta: null,
        texto: 'bache',
        pagina: null,
      },
    });
  });

  it('el personal de área no tiene filtro por área (solo ve la suya)', async () => {
    await crear('personal_area');
    backend().expectOne(`${BASE}/institucional/reportes?pagina=0&tamano=20`).flush(pagina([]));
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('#filtro-area')).toBeNull();
    expect(texto(fixture)).toContain('No hay reportes con estos filtros.');
  });
});
