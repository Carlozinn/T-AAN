package mx.uv.taan.comun.seguridad;

/**
 * Sesiones cerradas explícitamente (RF-031). Los tokens siguen siendo autocontenidos: solo se
 * recuerdan los sid de las sesiones cerradas, hasta que vence su último refresco.
 */
public interface SesionesCerradas {

    boolean estaCerrada(String sid);
}
