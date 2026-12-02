package mx.uv.taan.archivos.api;

import java.time.Duration;

import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import mx.uv.taan.archivos.aplicacion.ServicioArchivos;
import mx.uv.taan.atencion.aplicacion.ServicioBandeja;
import mx.uv.taan.comun.error.ReglaNegocioException;
import mx.uv.taan.comun.seguridad.JwtTaan;
import mx.uv.taan.cuentas.aplicacion.ServicioCuentasInstitucionales;
import mx.uv.taan.cuentas.aplicacion.UsuarioActual;
import mx.uv.taan.cuentas.dominio.Rol;
import mx.uv.taan.reportes.aplicacion.ServicioConsultaCiudadana;

/**
 * Descarga controlada de fotografías y evidencias (RNF-017). Un archivo se entrega solo a quien
 * puede ver su reporte: el ciudadano, los suyos; el personal, los de su área o su organización
 * (la misma regla de la bandeja). El administrador no ve reportes. Lo ajeno responde 404.
 */
@RestController
public class ArchivosController {

    private final ServicioArchivos archivos;
    private final ServicioConsultaCiudadana consultaCiudadana;
    private final ServicioBandeja bandeja;
    private final ServicioCuentasInstitucionales cuentas;

    public ArchivosController(ServicioArchivos archivos, ServicioConsultaCiudadana consultaCiudadana,
                              ServicioBandeja bandeja, ServicioCuentasInstitucionales cuentas) {
        this.archivos = archivos;
        this.consultaCiudadana = consultaCiudadana;
        this.bandeja = bandeja;
        this.cuentas = cuentas;
    }

    @GetMapping("/archivos/{id}")
    public ResponseEntity<Resource> descargar(@PathVariable long id, @AuthenticationPrincipal Jwt sesion) {
        Rol rol = Rol.valueOf(sesion.getClaimAsString(JwtTaan.CLAIM_ROL));
        if (rol == Rol.administrador) {
            throw new ReglaNegocioException(403, "PROHIBIDO", "Tu cuenta no puede realizar esta operación.");
        }
        long sujeto = Long.parseLong(sesion.getSubject());
        ServicioArchivos.Descarga descarga = archivos.obtener(id)
                .filter(d -> rol == Rol.ciudadano
                        ? consultaCiudadana.esDelCiudadano(d.reporteId(), sujeto)
                        : puedeVerPersonal(sujeto, d.reporteId()))
                .orElseThrow(ReglaNegocioException::noEncontrado);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(descarga.tipoMime()))
                .cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePrivate())
                .header("X-Content-Type-Options", "nosniff")
                .body(descarga.contenido());
    }

    private boolean puedeVerPersonal(long usuarioId, long reporteId) {
        UsuarioActual usuario = cuentas.identidadActiva(usuarioId);
        return bandeja.puedeVer(usuario, reporteId);
    }
}
