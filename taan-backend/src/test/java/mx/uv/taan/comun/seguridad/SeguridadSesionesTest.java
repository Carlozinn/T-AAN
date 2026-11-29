package mx.uv.taan.comun.seguridad;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Set;

import javax.crypto.spec.SecretKeySpec;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

import mx.uv.taan.cuentas.dominio.Rol;
import mx.uv.taan.cuentas.infraestructura.ServicioTokens;

/** Cierre de sesión en el servidor (RF-031) y bloqueo con credencial temporal (CU-04). */
class SeguridadSesionesTest {

    private static final SecretKeySpec CLAVE = new SecretKeySpec(
            "clave-de-pruebas-con-al-menos-32-caracteres!".getBytes(StandardCharsets.UTF_8), "HmacSHA256");

    private final ServicioTokens tokens = new ServicioTokens(CLAVE, 15, 30, 24, 60);
    private final Set<String> cerradas = new java.util.HashSet<>();
    private final JwtDecoder decoder = new ConfiguracionSeguridad().jwtDecoder(CLAVE, cerradas::contains);

    @AfterEach
    void limpiar() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void unAccesoDeUnaSesionAbiertaSeAcepta() {
        Jwt jwt = decoder.decode(tokens.emitirSesion(1, Rol.ciudadano).accessToken());
        assertEquals("1", jwt.getSubject());
    }

    @Test
    void alCerrarLaSesionSuAccesoDejaDeServirDeInmediato() {
        String acceso = tokens.emitirSesion(1, Rol.ciudadano).accessToken();
        cerradas.add(decoder.decode(acceso).getClaimAsString(JwtTaan.CLAIM_SESION));

        assertThrows(JwtException.class, () -> decoder.decode(acceso));
    }

    @Test
    void unRefrescoNuncaAutenticaUnaPeticion() {
        String refresco = tokens.emitirSesion(1, Rol.ciudadano).refreshToken();
        assertThrows(JwtException.class, () -> decoder.decode(refresco));
    }

    @Test
    void conCredencialTemporalSoloSePermiteAuth() throws Exception {
        autenticar(tokens.emitirSesion(5, Rol.coordinacion, true).accessToken());

        MockHttpServletResponse bloqueada = filtrar("/institucional/reportes");
        assertEquals(403, bloqueada.getStatus());
        assertTrue(bloqueada.getContentAsString().contains("CREDENCIAL_TEMPORAL"));

        assertEquals(200, filtrar("/auth/institucional/password").getStatus());
        assertEquals(200, filtrar("/auth/cierre").getStatus());
    }

    @Test
    void sinCredencialTemporalNoBloqueaNada() throws Exception {
        autenticar(tokens.emitirSesion(5, Rol.coordinacion, false).accessToken());
        assertEquals(200, filtrar("/institucional/reportes").getStatus());
    }

    private void autenticar(String acceso) {
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(decoder.decode(acceso), List.of()));
    }

    private static MockHttpServletResponse filtrar(String ruta) throws Exception {
        MockHttpServletRequest peticion = new MockHttpServletRequest("GET", "/api/v1" + ruta);
        peticion.setContextPath("/api/v1");
        MockHttpServletResponse respuesta = new MockHttpServletResponse();
        new FiltroCredencialTemporal(r -> {
            r.setStatus(403);
            try {
                r.getWriter().write("{\"codigo\":\"CREDENCIAL_TEMPORAL\"}");
            } catch (java.io.IOException e) {
                throw new java.io.UncheckedIOException(e);
            }
        }).doFilter(peticion, respuesta, new MockFilterChain());
        return respuesta;
    }
}
