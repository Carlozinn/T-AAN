package mx.uv.taan.archivos.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.security.oauth2.jwt.Jwt;

import mx.uv.taan.archivos.aplicacion.ServicioArchivos;
import mx.uv.taan.atencion.aplicacion.ServicioBandeja;
import mx.uv.taan.comun.error.ReglaNegocioException;
import mx.uv.taan.comun.seguridad.JwtTaan;
import mx.uv.taan.cuentas.aplicacion.ServicioCuentasInstitucionales;
import mx.uv.taan.reportes.aplicacion.ServicioConsultaCiudadana;

class ArchivosControllerTest {

    private static final long CIUDADANO = 7L;
    private static final long EVIDENCIA = 2L;
    private static final long REPORTE = 100L;

    private ServicioArchivos archivos;
    private ServicioConsultaCiudadana consulta;
    private ArchivosController controlador;

    @BeforeEach
    void preparar() {
        archivos = mock(ServicioArchivos.class);
        consulta = mock(ServicioConsultaCiudadana.class);
        controlador = new ArchivosController(archivos, consulta, mock(ServicioBandeja.class),
                mock(ServicioCuentasInstitucionales.class));
        when(archivos.obtener(EVIDENCIA)).thenReturn(Optional.of(
                new ServicioArchivos.Descarga(REPORTE, new ByteArrayResource(new byte[] {1}), "image/jpeg")));
    }

    @Test
    void elCiudadanoDescargaLaEvidenciaDeAtencionDeSuReporte() {
        when(consulta.esDelCiudadano(REPORTE, CIUDADANO)).thenReturn(true);

        assertEquals(200, controlador.descargar(EVIDENCIA, sesion("ciudadano")).getStatusCode().value());
    }

    @Test
    void laEvidenciaDeUnReporteAjenoRespondeNoEncontrado() {
        when(consulta.esDelCiudadano(REPORTE, CIUDADANO)).thenReturn(false);

        assertEquals(404, assertThrows(ReglaNegocioException.class,
                () -> controlador.descargar(EVIDENCIA, sesion("ciudadano"))).getEstadoHttp());
    }

    @Test
    void elAdministradorNoVeArchivosDeReportes() {
        assertEquals(403, assertThrows(ReglaNegocioException.class,
                () -> controlador.descargar(EVIDENCIA, sesion("administrador"))).getEstadoHttp());
    }

    private static Jwt sesion(String rol) {
        return Jwt.withTokenValue("token").header("alg", "none").subject(String.valueOf(CIUDADANO))
                .claim(JwtTaan.CLAIM_ROL, rol).build();
    }
}
