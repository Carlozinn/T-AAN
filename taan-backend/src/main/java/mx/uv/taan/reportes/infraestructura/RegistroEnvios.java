package mx.uv.taan.reportes.infraestructura;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;


/**
 * Registro técnico antiabuso de cada envío de reporte (tabla registro_envio; RNF-022):
 * origen, cuenta, agente de usuario y resultado. No lo ve el personal.
 *
 * <p>Los rechazos se guardan en su propia transacción (REQUIRES_NEW), porque la petición
 * termina en error y su transacción se revierte. El envío aceptado, en cambio, se guarda en
 * la misma transacción que el reporte, con su reporte_id.</p>
 */
@Component
public class RegistroEnvios {

    /** Nivel de envíos de la cuenta y del origen en la ventana del límite (CU-01 EX-06, RNF-022). */
    public enum Nivel { LIBRE, VERIFICAR, BLOQUEADO }

    public record Situacion(Nivel nivel, long reintentarEnSegundos) {
    }

    private final JdbcTemplate jdbc;
    private final int porHora;
    private final int porDia;
    private final int factorBloqueo;

    public RegistroEnvios(JdbcTemplate jdbc,
                          @Value("${taan.limites.reportes-por-hora:5}") int porHora,
                          @Value("${taan.limites.reportes-por-dia:20}") int porDia,
                          @Value("${taan.limites.factor-bloqueo:2}") int factorBloqueo) {
        this.jdbc = jdbc;
        this.porHora = porHora;
        this.porDia = porDia;
        this.factorBloqueo = factorBloqueo;
    }

    /**
     * Límite configurable por cuenta y por origen (sugerido: 5 por hora y 20 por día). Al superarlo
     * se pide una verificación adicional (VERIFICAR); al llegar a factorBloqueo veces el límite se
     * bloquea (BLOQUEADO) aunque la verificación sea válida.
     */
    public Situacion situacion(String origenIp, long ciudadanoId) {
        int hora = Math.max(aceptados("ciudadano_id = ?", ciudadanoId, 1), aceptados("origen_ip = ?::inet", origenIp, 1));
        int dia = Math.max(aceptados("ciudadano_id = ?", ciudadanoId, 24), aceptados("origen_ip = ?::inet", origenIp, 24));
        long espera = dia >= porDia ? 24 * 3600 : 3600;
        if (hora >= porHora * factorBloqueo || dia >= porDia * factorBloqueo) {
            return new Situacion(Nivel.BLOQUEADO, espera);
        }
        return hora >= porHora || dia >= porDia ? new Situacion(Nivel.VERIFICAR, espera) : new Situacion(Nivel.LIBRE, 0);
    }

    /** rechazado_honeypot, rechazado_verificacion, rechazado_suspension, rechazado_limite o rechazado_captcha. */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void registrarRechazo(String origenIp, long ciudadanoId, String agente, String resultado) {
        insertar(origenIp, ciudadanoId, agente, resultado, null);
    }

    /** Dentro de la transacción del reporte: si el reporte no se guarda, tampoco esto. */
    public void registrarAceptado(String origenIp, long ciudadanoId, String agente, long reporteId) {
        insertar(origenIp, ciudadanoId, agente, "aceptado", reporteId);
    }

    private int aceptados(String condicion, Object valor, int horas) {
        Integer total = jdbc.queryForObject("""
                SELECT count(*) FROM registro_envio
                WHERE resultado = 'aceptado' AND creado_en > now() - make_interval(hours => ?) AND %s"""
                .formatted(condicion), Integer.class, horas, valor);
        return total == null ? 0 : total;
    }

    private void insertar(String origenIp, long ciudadanoId, String agente, String resultado, Long reporteId) {
        String agenteRecortado = agente == null ? null : agente.substring(0, Math.min(agente.length(), 500));
        jdbc.update("""
                INSERT INTO registro_envio (origen_ip, ciudadano_id, agente_usuario, resultado, reporte_id)
                VALUES (?::inet, ?, ?, ?::resultado_envio, ?)""",
                origenIp, ciudadanoId, agenteRecortado, resultado, reporteId);
    }
}
