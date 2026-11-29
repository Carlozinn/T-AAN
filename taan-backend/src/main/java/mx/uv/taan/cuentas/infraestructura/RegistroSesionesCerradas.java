package mx.uv.taan.cuentas.infraestructura;

import java.sql.Timestamp;
import java.time.Instant;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import mx.uv.taan.comun.seguridad.SesionesCerradas;

/**
 * Lista de sesiones cerradas (tabla sesion_cerrada). Cada cierre agrega un sid y borra los que ya
 * vencieron, así la tabla no crece sin límite y no hace falta una tarea programada.
 */
@Component
public class RegistroSesionesCerradas implements SesionesCerradas {

    private final JdbcTemplate jdbc;

    public RegistroSesionesCerradas(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public boolean estaCerrada(String sid) {
        Boolean cerrada = jdbc.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM sesion_cerrada WHERE sid = ?)", Boolean.class, sid);
        return Boolean.TRUE.equals(cerrada);
    }

    /** Recuerda la sesión cerrada hasta que vence el último refresco que pudo emitirse. */
    public void cerrar(String sid, Instant expiraEn) {
        jdbc.update("DELETE FROM sesion_cerrada WHERE expira_en < now()");
        jdbc.update("INSERT INTO sesion_cerrada (sid, expira_en) VALUES (?, ?) ON CONFLICT (sid) DO NOTHING",
                sid, Timestamp.from(expiraEn));
    }
}
