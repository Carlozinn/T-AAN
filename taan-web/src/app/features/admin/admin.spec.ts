import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Senalamiento } from '@taan/comun/api';
import { BASE, backend, error, escribir, proveedoresDePrueba, pulsar, texto } from '../../../testing/utilidades';
import { Canales } from './canales';
import { Categorias } from './categorias';
import { Organizaciones } from './organizaciones';
import { Reglas } from './reglas';
import { Senalamientos } from './senalamientos';

const ORGANIZACIONES = [
  { id: 1, nombre: 'Ayuntamiento de Ixtaczoquitlán', nivelParticipacion: 'integrada', plazoReaperturaDias: 7, activa: true },
  { id: 2, nombre: 'CFE', nivelParticipacion: 'externa', plazoReaperturaDias: 7, activa: true },
];

const enviar = (fixture: ComponentFixture<unknown>, indice = 0) => {
  (fixture.nativeElement as HTMLElement).querySelectorAll('form')[indice].dispatchEvent(new Event('submit'));
  TestBed.tick();
};

function elegir(fixture: ComponentFixture<unknown>, selector: string, valor: string): void {
  const select = (fixture.nativeElement as HTMLElement).querySelector(selector) as HTMLSelectElement;
  select.value = valor;
  select.dispatchEvent(new Event('change'));
}

describe('Consola del administrador', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: proveedoresDePrueba }));

  describe('Organizaciones', () => {
    async function crear() {
      const fixture = TestBed.createComponent(Organizaciones);
      TestBed.tick();
      backend().expectOne(`${BASE}/admin/organizaciones`).flush(ORGANIZACIONES);
      await fixture.whenStable();
      return fixture;
    }

    it('registra una organización', async () => {
      const fixture = await crear();
      escribir(fixture, '#org-nombre', 'Comisión del Agua');
      elegir(fixture, '#org-nivel', 'externa');
      enviar(fixture);
      const alta = backend().expectOne((r) => r.method === 'POST');
      expect(alta.request.body).toEqual({ nombre: 'Comisión del Agua', nivelParticipacion: 'externa', plazoReaperturaDias: 7 });
      alta.flush({ ...ORGANIZACIONES[1], id: 3, nombre: 'Comisión del Agua' });
    });

    it('crea la cuenta de coordinación y muestra la credencial temporal', async () => {
      const fixture = await crear();
      pulsar(fixture, 'Crear coordinación');
      await fixture.whenStable();
      escribir(fixture, '#coord-nombre', 'Coordinación Ixtac');
      escribir(fixture, '#coord-correo', 'coord@ixtac.gob.mx');
      enviar(fixture, 1);
      const alta = backend().expectOne(`${BASE}/admin/organizaciones/1/coordinacion`);
      expect(alta.request.body).toEqual({ nombre: 'Coordinación Ixtac', correo: 'coord@ixtac.gob.mx' });
      alta.flush({
        usuario: { id: 5, nombre: 'Coordinación Ixtac', correo: 'coord@ixtac.gob.mx', rol: 'coordinacion', activo: true },
        passwordTemporal: 'Tmp-abc',
      });
      await fixture.whenStable();
      expect(texto(fixture)).toContain('Tmp-abc');
    });

    it('carga la plantilla municipal y lo informa; las externas no ofrecen plantilla', async () => {
      const fixture = await crear();
      expect(fixture.nativeElement.querySelectorAll('tbody tr')[1].textContent).not.toContain('Cargar plantilla');
      pulsar(fixture, 'Cargar plantilla municipal');
      backend()
        .expectOne(`${BASE}/admin/organizaciones/1/plantilla`)
        .flush([{ id: 1, nombre: 'Alumbrado', activa: true }, { id: 2, nombre: 'Obras', activa: true }]);
      await fixture.whenStable();
      expect(texto(fixture)).toContain('2 área(s) creadas');
    });
  });

  describe('Categorias', () => {
    it('muestra el árbol y crea una subcategoría', async () => {
      const fixture = TestBed.createComponent(Categorias);
      TestBed.tick();
      backend()
        .expectOne(`${BASE}/admin/categorias`)
        .flush([
          { id: 1, nombre: 'Alumbrado público', activa: true },
          { id: 2, nombre: 'Lámpara apagada', categoriaPadreId: 1, activa: true },
        ]);
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector('.arbol ul').textContent).toContain('Lámpara apagada');

      escribir(fixture, '#cat-nombre', 'Poste dañado');
      elegir(fixture, '#cat-padre', '1');
      enviar(fixture);
      const alta = backend().expectOne((r) => r.method === 'POST');
      expect(alta.request.body).toEqual({ nombre: 'Poste dañado', categoriaPadreId: 1 });
      alta.flush({ id: 3, nombre: 'Poste dañado', categoriaPadreId: 1, activa: true });
    });
  });

  describe('Reglas', () => {
    it('crea una regla con zona, categoría y organización', async () => {
      const fixture = TestBed.createComponent(Reglas);
      TestBed.tick();
      backend().expectOne(`${BASE}/admin/zonas`).flush([{ id: 1, nombre: 'Cabecera', organizacionReceptoraId: 1, organizacionesConCobertura: [1], activa: true }]);
      backend().expectOne(`${BASE}/admin/categorias`).flush([{ id: 7, nombre: 'Alumbrado público', activa: true }]);
      backend().expectOne(`${BASE}/admin/organizaciones`).flush(ORGANIZACIONES);
      backend().expectOne(`${BASE}/admin/reglas`).flush([]);
      await fixture.whenStable();

      elegir(fixture, '#regla-zona', '1');
      elegir(fixture, '#regla-categoria', '7');
      elegir(fixture, '#regla-org', '1');
      enviar(fixture);
      const alta = backend().expectOne((r) => r.method === 'POST');
      expect(alta.request.body).toEqual({
        zonaId: 1,
        categoriaId: 7,
        organizacionId: 1,
        prioridad: 0,
        vigenteDesde: undefined,
        vigenteHasta: undefined,
      });
      alta.flush({ id: 1, zonaId: 1, categoriaId: 7, organizacionId: 1, prioridad: 0, vigenteDesde: '2026-11-28', activa: true });
    });
  });

  describe('Canales', () => {
    it('solo las organizaciones externas pueden tener canales', async () => {
      const fixture = TestBed.createComponent(Canales);
      TestBed.tick();
      backend().expectOne(`${BASE}/admin/canales-externos`).flush([]);
      backend().expectOne(`${BASE}/admin/organizaciones`).flush(ORGANIZACIONES);
      await fixture.whenStable();
      const opciones = [...fixture.nativeElement.querySelectorAll('#canal-org option')].map((o) => (o as HTMLOptionElement).textContent);
      expect(opciones).toEqual(['Elige una organización', 'CFE']);

      elegir(fixture, '#canal-org', '2');
      escribir(fixture, '#canal-valor', '071');
      escribir(fixture, '#canal-fuente', 'cfe.mx/contacto');
      enviar(fixture);
      const alta = backend().expectOne((r) => r.method === 'POST');
      expect(alta.request.body).toEqual({ organizacionId: 2, tipo: 'telefono', valor: '071', fuenteVerificacion: 'cfe.mx/contacto' });
      alta.flush({ id: 1, organizacionId: 2, tipo: 'telefono', valor: '071', fuenteVerificacion: 'cfe.mx/contacto', activo: true });
    });
  });

  describe('Senalamientos', () => {
    const senalamiento = (cambios: Partial<Senalamiento> = {}): Senalamiento => ({
      id: 4,
      folio: 'F-1',
      ciudadano: { id: 77, nombre: 'Ana' },
      organizacion: 'Ayuntamiento',
      senaladoPor: 'Coord',
      motivo: 'Reportes falsos',
      estado: 'pendiente',
      senalamientosPrevios: 0,
      suspensionesPrevias: 0,
      creadoEn: '2026-11-20T10:00:00Z',
      ...cambios,
    });
    const pagina = (contenido: Senalamiento[]) => ({ contenido, pagina: 0, tamano: 20, totalElementos: contenido.length, totalPaginas: 1 });

    async function crear(lista: Senalamiento[]) {
      const fixture = TestBed.createComponent(Senalamientos);
      TestBed.tick();
      backend().expectOne(`${BASE}/admin/senalamientos?estado=pendiente&pagina=0&tamano=20`).flush(pagina(lista));
      await fixture.whenStable();
      return fixture;
    }

    it('la primera suspensión exige los días; luego registra la decisión', async () => {
      const fixture = await crear([senalamiento()]);
      pulsar(fixture, 'Suspender la cuenta');
      await fixture.whenStable();
      escribir(fixture, '#motivo-4', 'Envió varios reportes falsos.');
      enviar(fixture);
      await fixture.whenStable();
      backend().expectNone((r) => r.method === 'POST');
      expect(texto(fixture)).toContain('Obligatorio en la primera suspensión.');

      escribir(fixture, '#dias-4', '15');
      enviar(fixture);
      const decision = backend().expectOne(`${BASE}/admin/senalamientos/4/resolucion`);
      expect(decision.request.body).toEqual({ decision: 'suspender', motivo: 'Envió varios reportes falsos.', diasSuspension: 15 });
      decision.flush(senalamiento({ estado: 'aceptado' }));
      TestBed.tick();
      backend().expectOne((r) => r.url === `${BASE}/admin/senalamientos`).flush(pagina([]));
    });

    it('con suspensiones previas permite una suspensión indefinida', async () => {
      const fixture = await crear([senalamiento({ suspensionesPrevias: 1 })]);
      pulsar(fixture, 'Suspender la cuenta');
      await fixture.whenStable();
      escribir(fixture, '#motivo-4', 'Reincide con reportes falsos.');
      enviar(fixture);
      const decision = backend().expectOne(`${BASE}/admin/senalamientos/4/resolucion`);
      expect(decision.request.body).toEqual({ decision: 'suspender', motivo: 'Reincide con reportes falsos.', diasSuspension: null });
      decision.flush(senalamiento({ estado: 'aceptado' }));
    });

    it('levanta la suspensión con el id del ciudadano e informa si ya no estaba vigente', async () => {
      const fixture = await crear([]);
      (fixture.componentInstance as unknown as { filtroEstado: { setValue(v: string): void } }).filtroEstado.setValue('aceptado');
      TestBed.tick();
      backend()
        .expectOne(`${BASE}/admin/senalamientos?estado=aceptado&pagina=0&tamano=20`)
        .flush(pagina([senalamiento({ estado: 'aceptado' })]));
      await fixture.whenStable();

      pulsar(fixture, 'Levantar suspensión');
      await fixture.whenStable();
      escribir(fixture, '#motivo-4', 'Aclaró la situación con el ayuntamiento.');
      enviar(fixture);
      const peticion = backend().expectOne(`${BASE}/admin/ciudadanos/77/suspension/levantamiento`);
      expect(peticion.request.body).toEqual({ motivo: 'Aclaró la situación con el ayuntamiento.' });
      const { cuerpo, opciones } = error(409, 'CUENTA_NO_SUSPENDIDA', 'La cuenta ya no tiene una suspensión vigente.');
      peticion.flush(cuerpo, opciones);
      TestBed.tick();
      backend()
        .expectOne(`${BASE}/admin/senalamientos?estado=aceptado&pagina=0&tamano=20`)
        .flush(pagina([senalamiento({ estado: 'aceptado' })]));
      await fixture.whenStable();
      expect(texto(fixture)).toContain('La cuenta ya no tiene una suspensión vigente.');
    });
  });
});
