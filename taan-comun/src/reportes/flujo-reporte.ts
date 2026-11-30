import { DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, Validators } from '@angular/forms';
import { finalize, switchMap, tap, timer } from 'rxjs';

import { CuentaCiudadanaService, DatosNuevoReporte, ReporteCreado, ReportesCiudadanosService, Ubicacion } from '../api';
import { PerfilCiudadano } from '../cuenta/perfil-ciudadano';
import { leerApiError } from '../errores/api-error';
import { marcarErroresDeCampo } from '../errores/errores-formulario';
import { mensajeDeError } from '../errores/mensajes-error';

/** Mismos límites que el backend (RNF-022 punto 4, RNF-017). */
export const MAX_FOTOS = 3;
const MAX_BYTES_FOTO = 5 * 1024 * 1024;
const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp'];
const TELEFONO = /^[0-9]{10}$/;
/**
 * Precisión mínima aceptable de la ubicación del dispositivo. En computadoras el navegador suele
 * estimarla por IP, con errores de kilómetros: entonces se pide marcar el lugar en el mapa.
 */
const PRECISION_MAXIMA_M = 500;
/** Espera tras mover el marcador antes de consultar la cobertura. */
export const ESPERA_COBERTURA_MS = 400;

/** Posición que da el dispositivo, con su margen de error en metros. */
export interface Posicion extends Ubicacion {
  precision: number;
}

export interface Foto {
  archivo: Blob;
  vistaPrevia: string;
}

/**
 * Registrar un reporte en una sola pantalla (CU-01, RNF-001), igual en la web y en la app: qué pasa,
 * dónde (con aviso de cobertura, EX-05), fotos opcionales, el teléfono si la cuenta aún no lo tiene
 * (EX-08) y la verificación adicional al superar el límite (EX-06). Cada pantalla aporta cómo obtiene
 * la posición y las fotos. Se crea en un inicializador de campo del componente.
 */
export class FlujoReporte {
  private readonly reportes = inject(ReportesCiudadanosService);
  private readonly cuenta = inject(CuentaCiudadanaService);
  readonly perfil = inject(PerfilCiudadano);

  readonly formulario = inject(NonNullableFormBuilder).group({
    descripcion: ['', [Validators.required, Validators.minLength(15), Validators.maxLength(2000)]],
    telefono: ['', Validators.pattern(TELEFONO)],
    campoAuxiliar: [''],
  });
  readonly ubicacion = signal<Ubicacion | null>(null);
  readonly buscandoUbicacion = signal(false);
  readonly avisoUbicacion = signal<string | null>(null);
  readonly fotos = signal<Foto[]>([]);
  readonly avisoFotos = signal<string | null>(null);
  readonly intentoEnvio = signal(false);
  readonly enviando = signal(false);
  readonly error = signal<string | null>(null);
  readonly correoSinVerificar = signal(false);
  readonly creado = signal<ReporteCreado | null>(null);
  readonly verificacionRequerida = signal(false);
  readonly captchaToken = signal<string | null>(null);

  /** El backend también puede pedir el teléfono (TELEFONO_REQUERIDO) aunque el perfil no haya cargado. */
  private readonly telefonoPedido = signal(false);
  readonly requiereTelefono = computed(() => {
    const perfil = this.perfil.perfil();
    return this.telefonoPedido() || (!!perfil && !perfil.telefono);
  });

  readonly cobertura = rxResource({
    params: () => this.ubicacion() ?? undefined,
    stream: ({ params: u }) =>
      timer(ESPERA_COBERTURA_MS).pipe(switchMap(() => this.reportes.verificarCobertura(u.latitud, u.longitud))),
  });
  readonly fueraDeCobertura = computed(
    () => this.cobertura.hasValue() && this.cobertura.value().dentroDeCobertura === false,
  );

  /**
   * @param origen canal del reporte.
   * @param alFallar se llama tras cada envío fallido: cada token de verificación sirve una sola vez.
   */
  constructor(
    private readonly origen: DatosNuevoReporte.OrigenEnum,
    private readonly alFallar: () => void,
  ) {
    effect(() => {
      const telefono = this.formulario.controls.telefono;
      telefono.setValidators(
        this.requiereTelefono() ? [Validators.required, Validators.pattern(TELEFONO)] : Validators.pattern(TELEFONO),
      );
      telefono.updateValueAndValidity();
    });
    inject(DestroyRef).onDestroy(() => this.liberarFotos());
  }

  /** Centra el marcador en la posición del dispositivo si es precisa (RF-005); si no, pide marcar el lugar. */
  async ubicar(obtener: () => Promise<Posicion>): Promise<void> {
    this.buscandoUbicacion.set(true);
    this.avisoUbicacion.set(null);
    try {
      const { latitud, longitud, precision } = await obtener();
      if (precision > PRECISION_MAXIMA_M) {
        const distancia = precision >= 1000 ? `${Math.round(precision / 1000)} km` : `${Math.round(precision)} m`;
        this.avisoUbicacion.set(
          `Tu dispositivo solo dio una ubicación aproximada (con un margen de ${distancia}). Marca en el mapa el lugar exacto del problema.`,
        );
        return;
      }
      this.ubicacion.set({ latitud, longitud });
    } catch {
      this.avisoUbicacion.set('No pudimos obtener tu ubicación. Marca en el mapa dónde está el problema.');
    } finally {
      this.buscandoUbicacion.set(false);
    }
  }

  agregarFotos(elegidas: Blob[]): void {
    const validas = elegidas.filter((f) => TIPOS_FOTO.includes(f.type) && f.size <= MAX_BYTES_FOTO);
    const espacio = MAX_FOTOS - this.fotos().length;
    const agregadas = validas.slice(0, espacio).map((archivo) => ({ archivo, vistaPrevia: URL.createObjectURL(archivo) }));
    this.fotos.update((actuales) => [...actuales, ...agregadas]);

    if (validas.length < elegidas.length) {
      this.avisoFotos.set('Algunas fotos no se agregaron: usa JPG, PNG o WebP de hasta 5 MB.');
    } else if (agregadas.length < validas.length) {
      this.avisoFotos.set(`Puedes adjuntar hasta ${MAX_FOTOS} fotos.`);
    } else {
      this.avisoFotos.set(null);
    }
  }

  quitarFoto(indice: number): void {
    URL.revokeObjectURL(this.fotos()[indice].vistaPrevia);
    this.fotos.update((actuales) => actuales.filter((_, i) => i !== indice));
    this.avisoFotos.set(null);
  }

  enviar(): void {
    this.intentoEnvio.set(true);
    const ubicacion = this.ubicacion();
    if (this.formulario.invalid || !ubicacion || this.fueraDeCobertura()) {
      this.formulario.markAllAsTouched();
      return;
    }
    if (this.verificacionRequerida() && !this.captchaToken()) {
      return;
    }
    const { descripcion, telefono, campoAuxiliar } = this.formulario.getRawValue();
    const registrar = this.reportes.crearReporte(
      { descripcion, ubicacion, origen: this.origen, campoAuxiliar, captchaToken: this.captchaToken() ?? undefined },
      this.fotos().map((f) => f.archivo),
    );
    const envio = this.requiereTelefono()
      ? this.cuenta.actualizarPerfil({ telefono }).pipe(
          tap((perfil) => {
            this.perfil.actualizar(perfil);
            this.telefonoPedido.set(false);
          }),
          switchMap(() => registrar),
        )
      : registrar;

    this.enviando.set(true);
    this.error.set(null);
    this.correoSinVerificar.set(false);
    envio.pipe(finalize(() => this.enviando.set(false))).subscribe({
      next: (creado) => {
        this.creado.set(creado);
        this.verificacionRequerida.set(false);
        this.captchaToken.set(null);
        this.liberarFotos();
      },
      // Lo capturado se conserva siempre (RNF-011, RNF-022).
      error: (e) => {
        const error = leerApiError(e);
        marcarErroresDeCampo(this.formulario, error);
        this.telefonoPedido.set(error.codigo === 'TELEFONO_REQUERIDO');
        this.correoSinVerificar.set(error.codigo === 'CORREO_NO_VERIFICADO');
        if (error.codigo === 'VERIFICACION_REQUERIDA' || error.codigo === 'CAPTCHA_INVALIDO') {
          this.verificacionRequerida.set(true);
        }
        this.alFallar();
        this.error.set(mensajeDeError(error));
      },
    });
  }

  otroReporte(): void {
    this.creado.set(null);
    this.intentoEnvio.set(false);
    this.formulario.reset();
  }

  private liberarFotos(): void {
    this.fotos().forEach((f) => URL.revokeObjectURL(f.vistaPrevia));
    this.fotos.set([]);
  }
}
