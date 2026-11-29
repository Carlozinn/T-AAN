import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable, concatMap, from, last, map, of, switchMap } from 'rxjs';

import {
  EstadoReporte,
  MotivoRechazo,
  OrganizacionResumen,
  ReporteDetalleInstitucional,
  ReportesInstitucionalesService,
} from '@taan/comun/api';
import { ImgProtegida } from '@taan/comun/archivos/img-protegida';
import { leerApiError } from '@taan/comun/errores/api-error';
import { mensajeDeError } from '@taan/comun/errores/mensajes-error';
import { SesionService } from '@taan/comun/sesion/sesion.service';
import { ESTADOS, MOTIVOS_RECHAZO } from '@taan/comun/textos/catalogos';
import { Accion } from '../../../compartido/accion';
import { ErrorCampo } from '../../../compartido/error-campo';
import { agruparCategorias } from '../../../compartido/categorias';
import { Semaforo } from '../../../compartido/semaforo';
import { ACCIONES_HISTORIAL, AccionReporte, ETIQUETAS_ACCION, EXITOS, accionesDisponibles } from './acciones';

const TIPOS_IMAGEN = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

/** Validadores del campo de texto libre según la acción (mismos límites que el contrato). */
const TEXTO: Partial<Record<AccionReporte, ValidatorFn[]>> = {
  rechazar: [Validators.required, Validators.minLength(10), Validators.maxLength(2000)],
  duplicado: [Validators.required, Validators.minLength(5), Validators.maxLength(2000)],
  redirigir: [Validators.required, Validators.minLength(10), Validators.maxLength(2000)],
  asignar: [Validators.maxLength(2000)],
  reasignar: [Validators.required, Validators.maxLength(2000)],
  resolver: [Validators.required, Validators.minLength(5), Validators.maxLength(2000)],
  senalar: [Validators.required, Validators.minLength(10), Validators.maxLength(2000)],
};

export const ETIQUETAS_TEXTO: Partial<Record<AccionReporte, string>> = {
  rechazar: 'Justificación interna (no la ve el ciudadano)',
  duplicado: 'Observaciones',
  redirigir: 'Justificación (nota interna)',
  asignar: 'Observaciones (opcional)',
  reasignar: 'Justificación de la reasignación',
  resolver: 'Observación de cierre (la verá el ciudadano)',
  senalar: 'Motivo del señalamiento',
};

/**
 * Detalle institucional (CU-05 a CU-09, CU-17, CU-18, CU-21, CU-26): datos del ciudadano, fotos,
 * evidencias, historial con notas internas y las acciones que permiten el estado y el rol.
 * Ante 409 (p. ej. TRANSICION_INVALIDA) se recarga el reporte para mostrar su situación actual.
 */
@Component({
  selector: 'taan-detalle-institucional',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, ImgProtegida, ErrorCampo, Semaforo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './detalle-institucional.html',
  styleUrl: './detalle-institucional.scss',
})
export class DetalleInstitucional {
  /** Parámetro de ruta :folio. */
  readonly folio = input.required<string>();

  private readonly api = inject(ReportesInstitucionalesService);
  private readonly sesion = inject(SesionService);

  protected readonly ESTADOS = ESTADOS;
  protected readonly ETIQUETAS_ACCION = ETIQUETAS_ACCION;
  protected readonly ETIQUETAS_TEXTO = ETIQUETAS_TEXTO;
  protected readonly motivosRechazo = Object.entries(MOTIVOS_RECHAZO) as [MotivoRechazo, string][];

  protected readonly reporte = rxResource({
    params: () => this.folio(),
    stream: ({ params: folio }) => this.api.obtenerReporteInstitucional(folio),
  });
  protected readonly errorCarga = computed(() => {
    const error = this.reporte.error();
    return error ? mensajeDeError(leerApiError(error)) : null;
  });
  private readonly actual = computed(() => (this.reporte.hasValue() ? this.reporte.value() : undefined));

  /** Tras redirigir, el reporte ya pertenece a otra organización: no se ofrecen más acciones. */
  protected readonly redirigido = signal<string | null>(null);
  protected readonly acciones = computed(() => {
    const reporte = this.actual();
    return reporte && !this.redirigido() ? accionesDisponibles(reporte, this.sesion.rol()) : [];
  });

  protected readonly categorias = rxResource({ stream: () => this.api.listarCategoriasInstitucional() });
  protected readonly gruposCategorias = computed(() => agruparCategorias(this.categorias.value() ?? [], true));
  protected readonly areas = rxResource({ stream: () => this.api.listarAreasInstitucional() });
  protected readonly destinos = signal<OrganizacionResumen[]>([]);

  protected readonly accionAbierta = signal<AccionReporte | null>(null);
  protected readonly archivos = signal<File[]>([]);
  protected readonly avisoArchivos = signal<string | null>(null);
  protected readonly ejecucion = new Accion();
  protected readonly exito = signal<string | null>(null);

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    categoriaFinalId: [''],
    areaId: [''],
    organizacionDestinoId: [''],
    motivoPublico: [''],
    textoPublico: ['', Validators.maxLength(500)],
    folioPrincipal: [''],
    texto: [''],
  });

  protected etiquetaHistorial(accion: string): string {
    return ACCIONES_HISTORIAL[accion] ?? accion.replaceAll('_', ' ');
  }

  protected estado(estado: EstadoReporte | null | undefined): string {
    return estado ? ESTADOS[estado] : '';
  }

  protected abrir(accion: AccionReporte): void {
    this.accionAbierta.set(accion);
    this.ejecucion.limpiar();
    this.exito.set(null);
    this.archivos.set([]);
    this.avisoArchivos.set(null);
    this.formulario.reset();
    const c = this.formulario.controls;
    c.texto.setValidators(TEXTO[accion] ?? null);
    c.motivoPublico.setValidators(accion === 'rechazar' ? Validators.required : null);
    c.folioPrincipal.setValidators(accion === 'duplicado' ? Validators.required : null);
    c.organizacionDestinoId.setValidators(accion === 'redirigir' ? Validators.required : null);
    c.areaId.setValidators(accion === 'asignar' || accion === 'reasignar' ? Validators.required : null);
    Object.values(c).forEach((control) => control.updateValueAndValidity());
    if (accion === 'redirigir') {
      this.api.listarDestinosRedireccion(this.folio()).subscribe({
        next: (destinos) => this.destinos.set(destinos),
        error: (e) => this.ejecucion.error.set(mensajeDeError(leerApiError(e))),
      });
    }
  }

  protected cerrar(): void {
    this.accionAbierta.set(null);
  }

  protected elegirArchivos(evento: Event): void {
    const entrada = evento.target as HTMLInputElement;
    const elegidos = Array.from(entrada.files ?? []);
    const validos = elegidos.filter((f) => TIPOS_IMAGEN.includes(f.type) && f.size <= MAX_BYTES);
    this.archivos.set(validos);
    this.avisoArchivos.set(
      validos.length < elegidos.length ? 'Algunos archivos no se agregaron: usa JPG, PNG o WebP de hasta 5 MB.' : null,
    );
  }

  protected confirmar(): void {
    const accion = this.accionAbierta();
    if (!accion) {
      return;
    }
    if (this.formulario.invalid || (accion === 'evidencia' && !this.archivos().length)) {
      this.formulario.markAllAsTouched();
      this.avisoArchivos.set(accion === 'evidencia' && !this.archivos().length ? 'Elige al menos una imagen.' : null);
      return;
    }
    const peticion = this.peticion(accion);
    this.ejecucion.ejecutar(
      peticion,
      null,
      (resultado) => {
        this.accionAbierta.set(null);
        this.exito.set(EXITOS[accion]);
        if (accion === 'redirigir') {
          this.redirigido.set('El reporte se redirigió y ya no forma parte de la bandeja de tu organización.');
        }
        if (resultado) {
          this.reporte.set(resultado);
        } else {
          this.reporte.reload();
        }
      },
      (error) => {
        if (error.estado === 409) {
          this.accionAbierta.set(null);
          this.reporte.reload();
        }
      },
    );
  }

  /** La petición de cada acción; devuelve el detalle actualizado o null si hay que recargarlo. */
  private peticion(accion: AccionReporte): Observable<ReporteDetalleInstitucional | null> {
    const folio = this.folio();
    const v = this.formulario.getRawValue();
    const numero = (valor: string) => (valor ? Number(valor) : undefined);
    const texto = v.texto.trim();
    switch (accion) {
      case 'validar':
        return this.api.validarReporte(folio, { categoriaFinalId: numero(v.categoriaFinalId) });
      case 'rechazar':
        return this.api.rechazarReporte(folio, {
          motivoPublico: v.motivoPublico as MotivoRechazo,
          textoPublico: v.textoPublico.trim() || undefined,
          justificacion: texto,
        });
      case 'duplicado':
        return this.api.marcarDuplicado(folio, { folioPrincipal: v.folioPrincipal.trim(), observaciones: texto });
      case 'redirigir':
        return this.api.redirigirReporte(folio, {
          organizacionDestinoId: Number(v.organizacionDestinoId),
          categoriaFinalId: numero(v.categoriaFinalId),
          justificacion: texto,
        });
      case 'asignar':
      case 'reasignar':
        return this.api.asignarReporte(folio, { areaId: Number(v.areaId), justificacion: texto || undefined });
      case 'iniciar':
        return this.api.iniciarAtencion(folio);
      case 'resolver':
        // La evidencia solo se admite En atención o Resuelto: se sube antes de resolver.
        return this.subirEvidencias().pipe(
          last(),
          switchMap(() => this.api.resolverReporte(folio, { observacionCierre: texto })),
        );
      case 'evidencia':
        return this.subirEvidencias().pipe(last(), map(() => null));
      case 'senalar':
        return this.api.senalarCuenta(folio, { motivo: texto }).pipe(map(() => null));
    }
  }

  private subirEvidencias(): Observable<unknown> {
    const archivos = this.archivos();
    return archivos.length
      ? from(archivos).pipe(concatMap((archivo) => this.api.adjuntarEvidencia(this.folio(), archivo)))
      : of(null);
  }
}
