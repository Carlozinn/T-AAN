import { TestBed } from '@angular/core/testing';

import { BASE, backend, error, escribir, proveedoresDePrueba, pulsar, texto } from '../../../../testing/utilidades';
import { Areas } from './areas';
import { Correspondencia } from './correspondencia';
import { Personal } from './personal';
import { SemaforoConfig } from './semaforo-config';

const AREAS = [
  { id: 3, nombre: 'Alumbrado', funciones: 'Lámparas', activa: true },
  { id: 4, nombre: 'Obras', activa: true },
  { id: 5, nombre: 'Antigua', activa: false },
];

const enviar = (fixture: { nativeElement: HTMLElement }, indice = 0) => {
  fixture.nativeElement.querySelectorAll('form')[indice].dispatchEvent(new Event('submit'));
  TestBed.tick();
};

function elegir(fixture: { nativeElement: HTMLElement }, selector: string, valor: string): void {
  const select = fixture.nativeElement.querySelector(selector) as HTMLSelectElement;
  select.value = valor;
  select.dispatchEvent(new Event('change'));
}

describe('Configuración de la coordinación', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: proveedoresDePrueba }));

  describe('Areas', () => {
    it('crea un área con sus funciones y la desactiva', async () => {
      const fixture = TestBed.createComponent(Areas);
      TestBed.tick();
      backend().expectOne(`${BASE}/organizacion/areas`).flush(AREAS);
      await fixture.whenStable();

      escribir(fixture, '#area-nombre', 'Limpia pública');
      escribir(fixture, '#area-funciones', 'Recolección de basura');
      enviar(fixture);
      const alta = backend().expectOne((r) => r.method === 'POST' && r.url === `${BASE}/organizacion/areas`);
      expect(alta.request.body).toEqual({
        nombre: 'Limpia pública',
        telefonoPublico: undefined,
        correoPublico: undefined,
        funciones: 'Recolección de basura',
      });
      alta.flush({ id: 6, nombre: 'Limpia pública', activa: true });
      TestBed.tick();
      backend().expectOne(`${BASE}/organizacion/areas`).flush(AREAS);
      await fixture.whenStable();

      pulsar(fixture, 'Desactivar');
      const baja = backend().expectOne(`${BASE}/organizacion/areas/3`);
      expect(baja.request.body).toEqual({ activa: false });
      const { cuerpo, opciones } = error(409, 'AREA_CON_PERSONAL', 'El área tiene personal activo.');
      baja.flush(cuerpo, opciones);
      await fixture.whenStable();
      expect(texto(fixture)).toContain('El área tiene personal activo.');
    });
  });

  describe('Areas: edición', () => {
    it('al vaciar el contacto envía cadena vacía para borrarlo (null no cambia el dato)', async () => {
      const fixture = TestBed.createComponent(Areas);
      TestBed.tick();
      backend()
        .expectOne(`${BASE}/organizacion/areas`)
        .flush([{ id: 2, nombre: 'Agua', telefonoPublico: 'string', correoPublico: 'user@example.com', activa: true }]);
      await fixture.whenStable();
      pulsar(fixture, 'Editar');
      await fixture.whenStable();
      escribir(fixture, '#area-telefono', '');
      escribir(fixture, '#area-correo', '');
      enviar(fixture);
      const cambio = backend().expectOne((r) => r.method === 'PATCH');
      expect(cambio.request.body).toEqual({ nombre: 'Agua', telefonoPublico: '', correoPublico: '', funciones: '' });
      cambio.flush({ id: 2, nombre: 'Agua', activa: true });
    });
  });

  describe('Personal', () => {
    async function crear() {
      const fixture = TestBed.createComponent(Personal);
      TestBed.tick();
      backend()
        .expectOne(`${BASE}/organizacion/usuarios`)
        .flush([{ id: 9, nombre: 'Ana', correo: 'ana@ixtac.gob.mx', rol: 'personal_area', areaId: 3, activo: true }]);
      backend().expectOne(`${BASE}/organizacion/areas`).flush(AREAS);
      await fixture.whenStable();
      return fixture;
    }

    it('el personal de área necesita un área; al crear la cuenta muestra la credencial temporal una vez', async () => {
      const fixture = await crear();
      expect(fixture.nativeElement.querySelectorAll('#usuario-area option').length).toBe(3);

      escribir(fixture, '#usuario-nombre', 'Luis');
      escribir(fixture, '#usuario-correo', 'luis@ixtac.gob.mx');
      enviar(fixture);
      await fixture.whenStable();
      backend().expectNone((r) => r.method === 'POST');
      expect(texto(fixture)).toContain('Este dato es obligatorio.');

      elegir(fixture, '#usuario-area', '4');
      enviar(fixture);
      const alta = backend().expectOne((r) => r.method === 'POST');
      expect(alta.request.body).toEqual({ nombre: 'Luis', correo: 'luis@ixtac.gob.mx', rol: 'personal_area', areaId: 4 });
      alta.flush({
        usuario: { id: 10, nombre: 'Luis', correo: 'luis@ixtac.gob.mx', rol: 'personal_area', activo: true },
        passwordTemporal: 'Tmp-9x8y',
      });
      TestBed.tick();
      backend().expectOne(`${BASE}/organizacion/usuarios`).flush([]);
      await fixture.whenStable();
      expect(texto(fixture)).toContain('Tmp-9x8y');
      expect(texto(fixture)).toContain('no se volverá a mostrar');
    });

    it('restablece la credencial de un miembro', async () => {
      const fixture = await crear();
      pulsar(fixture, 'Restablecer credencial');
      backend()
        .expectOne(`${BASE}/organizacion/usuarios/9/credencial-temporal`)
        .flush({ usuario: { id: 9, nombre: 'Ana', correo: 'ana@ixtac.gob.mx', rol: 'personal_area', activo: true }, passwordTemporal: 'Nueva-1' });
      await fixture.whenStable();
      expect(texto(fixture)).toContain('Nueva-1');
    });
  });

  describe('SemaforoConfig', () => {
    it('envía solo los estados con horas y exige rojo mayor que amarillo', async () => {
      const fixture = TestBed.createComponent(SemaforoConfig);
      TestBed.tick();
      backend().expectOne(`${BASE}/organizacion/semaforo`).flush([{ estado: 'recibido', horasAmarillo: 24, horasRojo: 48 }]);
      await fixture.whenStable();
      const entradas = fixture.nativeElement.querySelectorAll('input') as NodeListOf<HTMLInputElement>;
      expect(entradas[0].value).toBe('24');

      // asignado: rojo menor que amarillo
      entradas[4].value = '10';
      entradas[4].dispatchEvent(new Event('input'));
      entradas[5].value = '5';
      entradas[5].dispatchEvent(new Event('input'));
      enviar(fixture);
      await fixture.whenStable();
      expect(texto(fixture)).toContain('Debe ser mayor que «Por vencer».');
      backend().expectNone((r) => r.method === 'PUT');

      entradas[5].value = '20';
      entradas[5].dispatchEvent(new Event('input'));
      enviar(fixture);
      const peticion = backend().expectOne((r) => r.method === 'PUT');
      expect(peticion.request.body).toEqual([
        { estado: 'recibido', horasAmarillo: 24, horasRojo: 48 },
        { estado: 'asignado', horasAmarillo: 10, horasRojo: 20 },
      ]);
      peticion.flush(peticion.request.body);
    });
  });

  describe('Correspondencia', () => {
    it('pide la propuesta de la IA, la marca como pendiente y la confirma', async () => {
      const fixture = TestBed.createComponent(Correspondencia);
      TestBed.tick();
      backend()
        .expectOne(`${BASE}/organizacion/correspondencia`)
        .flush([{ categoriaId: 1, categoria: 'Alumbrado público', areaId: null, origen: 'plantilla' }]);
      backend().expectOne(`${BASE}/organizacion/areas`).flush(AREAS);
      await fixture.whenStable();

      pulsar(fixture, 'Pedir propuesta a la IA');
      backend()
        .expectOne(`${BASE}/organizacion/correspondencia/propuesta`)
        .flush([{ categoriaId: 1, categoria: 'Alumbrado público', areaId: 3, area: 'Alumbrado', origen: 'ia' }]);
      await fixture.whenStable();
      expect(texto(fixture)).toContain('La propuesta de la IA aún no se aplica');
      expect((fixture.nativeElement.querySelector('select') as HTMLSelectElement).value).toBe('3');
      expect(fixture.nativeElement.querySelectorAll('select option').length).toBe(3);

      enviar(fixture);
      const confirmacion = backend().expectOne((r) => r.method === 'PUT');
      expect(confirmacion.request.body).toEqual({ elementos: [{ categoriaId: 1, areaId: 3 }] });
      confirmacion.flush([{ categoriaId: 1, categoria: 'Alumbrado público', areaId: 3, origen: 'coordinacion' }]);
      await fixture.whenStable();
      expect(texto(fixture)).toContain('Correspondencia confirmada.');
    });

    it('sin funciones en las áreas, la IA no propone y se informa', async () => {
      const fixture = TestBed.createComponent(Correspondencia);
      TestBed.tick();
      backend().expectOne(`${BASE}/organizacion/correspondencia`).flush([]);
      backend().expectOne(`${BASE}/organizacion/areas`).flush([]);
      pulsar(fixture, 'Pedir propuesta a la IA');
      const { cuerpo, opciones } = error(422, 'SIN_FUNCIONES', 'Captura las funciones de al menos un área.');
      backend().expectOne(`${BASE}/organizacion/correspondencia/propuesta`).flush(cuerpo, opciones);
      await fixture.whenStable();
      expect(texto(fixture)).toContain('Captura las funciones de al menos un área.');
    });
  });
});
