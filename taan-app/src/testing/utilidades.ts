import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';

import { provideApi } from '@taan/comun/api';

export const BASE = 'http://api';

/** HTTP simulado, cliente de la API, router e Ionic. */
export const proveedoresDePrueba = [
  provideHttpClient(),
  provideHttpClientTesting(),
  provideApi(BASE),
  provideRouter([]),
  provideIonicAngular(),
];

export const backend = () => TestBed.inject(HttpTestingController);

export const texto = (fixture: ComponentFixture<unknown>) => (fixture.nativeElement as HTMLElement).textContent ?? '';

export function enviarFormulario(fixture: ComponentFixture<unknown>, selector = 'form'): void {
  (fixture.nativeElement as HTMLElement).querySelector(selector)!.dispatchEvent(new Event('submit'));
  TestBed.tick();
}

/** Pulsa el botón (ion-button) con ese texto. */
export function pulsar(fixture: ComponentFixture<unknown>, texto: string): void {
  const botones = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('ion-button'));
  const boton = botones.find((b) => b.textContent?.trim() === texto);
  if (!boton) {
    throw new Error(`No hay un botón «${texto}»`);
  }
  (boton as HTMLElement).click();
  TestBed.tick();
}

export const error = (status: number, codigo: string, mensaje = '') => ({
  cuerpo: { codigo, mensaje },
  opciones: { status, statusText: codigo },
});
