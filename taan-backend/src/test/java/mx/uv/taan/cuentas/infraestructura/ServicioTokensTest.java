package mx.uv.taan.cuentas.infraestructura;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;

import javax.crypto.spec.SecretKeySpec;

import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;

import mx.uv.taan.comun.seguridad.JwtTaan;
import mx.uv.taan.cuentas.dominio.Rol;

/** Ida y vuelta real de los tokens: emitir con Nimbus y validar firma, tipo y claims. */
class ServicioTokensTest {

    private static final SecretKeySpec CLAVE = new SecretKeySpec(
            "clave-de-pruebas-con-al-menos-32-caracteres!".getBytes(StandardCharsets.UTF_8), "HmacSHA256");

    private final ServicioTokens tokens = new ServicioTokens(CLAVE, 15, 30, 24, 60);

    @Test
    void elAccesoYElRefrescoConservanIdentidadYRol() {
        ServicioTokens.ParDeTokens par = tokens.emitirSesion(42, Rol.coordinacion);

        ServicioTokens.TokenValido acceso = tokens.validar(par.accessToken(), JwtTaan.TIPO_ACCESO).orElseThrow();
        ServicioTokens.TokenValido refresco = tokens.validar(par.refreshToken(), JwtTaan.TIPO_REFRESCO).orElseThrow();

        assertEquals(42, acceso.id());
        assertEquals(Rol.coordinacion, acceso.rol());
        assertEquals(42, refresco.id());
        assertEquals(15 * 60, par.expiraEn());
    }

    @Test
    void unTokenDeOtroTipoNoSeAcepta() {
        ServicioTokens.ParDeTokens par = tokens.emitirSesion(7, Rol.ciudadano);

        // Un refresco no sirve como acceso ni al revés; una verificación tampoco renueva sesión.
        assertTrue(tokens.validar(par.refreshToken(), JwtTaan.TIPO_ACCESO).isEmpty());
        assertTrue(tokens.validar(par.accessToken(), JwtTaan.TIPO_REFRESCO).isEmpty());
        assertTrue(tokens.validar(tokens.emitirVerificacion(7), JwtTaan.TIPO_REFRESCO).isEmpty());
    }

    @Test
    void unTokenAjenoOCorruptoSeRechazaSinExcepcion() {
        assertTrue(tokens.validar("no-es-un-jwt", JwtTaan.TIPO_ACCESO).isEmpty());

        ServicioTokens otraClave = new ServicioTokens(new SecretKeySpec(
                "otra-clave-distinta-tambien-de-32-caracteres".getBytes(StandardCharsets.UTF_8), "HmacSHA256"),
                15, 30, 24, 60);
        String ajeno = otraClave.emitirSesion(1, Rol.ciudadano).accessToken();
        assertTrue(tokens.validar(ajeno, JwtTaan.TIPO_ACCESO).isEmpty());
    }

    @Test
    void accesoYRefrescoCompartenLaSesionYRenovarLaConserva() {
        ServicioTokens.ParDeTokens par = tokens.emitirSesion(42, Rol.ciudadano);
        ServicioTokens.TokenSesion refresco = tokens.validarRefresco(par.refreshToken()).orElseThrow();
        assertNotNull(refresco.sid());
        assertNotNull(refresco.emitidoEn());

        ServicioTokens.ParDeTokens renovado = tokens.renovarSesion(42, Rol.ciudadano, false, refresco.sid());
        assertEquals(refresco.sid(), tokens.validarRefresco(renovado.refreshToken()).orElseThrow().sid());
        assertEquals(refresco.sid(), decodificar(renovado.accessToken()).getClaimAsString(JwtTaan.CLAIM_SESION));
    }

    @Test
    void cadaInicioDeSesionAbreUnaSesionDistinta() {
        String uno = tokens.validarRefresco(tokens.emitirSesion(1, Rol.ciudadano).refreshToken()).orElseThrow().sid();
        String otro = tokens.validarRefresco(tokens.emitirSesion(1, Rol.ciudadano).refreshToken()).orElseThrow().sid();
        assertNotEquals(uno, otro);
    }

    @Test
    void laCredencialTemporalViajaSoloEnElAccesoYSoloCuandoAplica() {
        Jwt temporal = decodificar(tokens.emitirSesion(5, Rol.coordinacion, true).accessToken());
        Jwt normal = decodificar(tokens.emitirSesion(5, Rol.coordinacion, false).accessToken());

        assertEquals(Boolean.TRUE, temporal.getClaimAsBoolean(JwtTaan.CLAIM_CREDENCIAL_TEMPORAL));
        assertNull(normal.getClaimAsBoolean(JwtTaan.CLAIM_CREDENCIAL_TEMPORAL));
    }

    @Test
    void unAccesoNoSirveComoRefrescoNiUnaVerificacionTampoco() {
        assertTrue(tokens.validarRefresco(tokens.emitirSesion(7, Rol.ciudadano).accessToken()).isEmpty());
        assertTrue(tokens.validarRefresco(tokens.emitirVerificacion(7)).isEmpty());
    }

    private static Jwt decodificar(String token) {
        return NimbusJwtDecoder.withSecretKey(CLAVE).macAlgorithm(MacAlgorithm.HS256).build().decode(token);
    }

    @Test
    void elEnlaceDeRecuperacionConservaSuHuellaYNoSirveComoOtroTipo() {
        String enlace = tokens.emitirRecuperacion(3, "huella-abc");

        ServicioTokens.TokenRecuperacion valido = tokens.validarRecuperacion(enlace).orElseThrow();
        assertEquals(3, valido.id());
        assertEquals("huella-abc", valido.huella());
        assertTrue(tokens.validar(enlace, JwtTaan.TIPO_ACCESO).isEmpty());
        assertTrue(tokens.validarRecuperacion(tokens.emitirVerificacion(3)).isEmpty());
    }
}
