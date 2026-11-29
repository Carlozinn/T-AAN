package mx.uv.taan.cuentas.aplicacion;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import mx.uv.taan.comun.error.ReglaNegocioException;
import mx.uv.taan.cuentas.dominio.Ciudadano;
import mx.uv.taan.cuentas.dominio.Rol;
import mx.uv.taan.cuentas.infraestructura.CiudadanoRepository;
import mx.uv.taan.cuentas.infraestructura.RegistroIntentosAcceso;
import mx.uv.taan.cuentas.infraestructura.ServicioTokens;

/** Cambio de contraseña ciudadana (CU-25): distinta de la actual y sin cerrar la sesión propia. */
class ServicioAccesoCiudadanoTest {

    private PasswordEncoder passwordEncoder;
    private ServicioTokens tokens;
    private ServicioAccesoCiudadano servicio;
    private Ciudadano ana;

    @BeforeEach
    void preparar() {
        CiudadanoRepository ciudadanos = mock(CiudadanoRepository.class);
        passwordEncoder = mock(PasswordEncoder.class);
        tokens = mock(ServicioTokens.class);
        servicio = new ServicioAccesoCiudadano(ciudadanos, passwordEncoder, tokens, mock(RegistroIntentosAcceso.class),
                mock(VerificadorGoogle.class), mock(VerificadorCaptcha.class));
        ana = Ciudadano.conCorreo("Ana", "ana@correo.mx", "[hash]");
        ReflectionTestUtils.setField(ana, "id", 7L);
        when(ciudadanos.findById(7L)).thenReturn(Optional.of(ana));
        when(passwordEncoder.matches("actual-123", "[hash]")).thenReturn(true);
    }

    @Test
    void cambiaLaPasswordYEntregaTokensNuevosDeLaMismaSesion() {
        when(passwordEncoder.encode("nueva-456")).thenReturn("[hash-nuevo]");
        when(tokens.renovarSesion(7L, Rol.ciudadano, false, "sid-1"))
                .thenReturn(new ServicioTokens.ParDeTokens("acceso-2", "refresco-2", 900));

        SesionEmitida sesion = servicio.cambiarPassword(7L, "sid-1", "actual-123", "nueva-456");

        assertEquals("acceso-2", sesion.accessToken());
        assertEquals("[hash-nuevo]", ana.getPasswordHash());
        assertNotNull(ana.getCredencialesCambiadasEn());
        verify(tokens).renovarSesion(7L, Rol.ciudadano, false, "sid-1");
    }

    @Test
    void laNuevaPasswordNoPuedeSerIgualALaActual() {
        ReglaNegocioException error = assertThrows(ReglaNegocioException.class,
                () -> servicio.cambiarPassword(7L, "sid-1", "actual-123", "actual-123"));

        assertEquals("PASSWORD_IGUAL_ACTUAL", error.getCodigo());
        assertEquals("[hash]", ana.getPasswordHash());
        assertNull(ana.getCredencialesCambiadasEn());
    }
}
