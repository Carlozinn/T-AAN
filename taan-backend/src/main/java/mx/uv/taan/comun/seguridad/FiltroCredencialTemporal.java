package mx.uv.taan.comun.seguridad;

import java.io.IOException;
import java.util.function.Consumer;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Mientras la credencial institucional sea temporal (claim credencial_temporal), solo se permiten
 * las operaciones de /auth (cambiar la contraseña, cerrar o refrescar la sesión): CU-04, RF-003.
 * Lee el claim del token, sin consultar la base de datos.
 */
public class FiltroCredencialTemporal extends OncePerRequestFilter {

    private final Consumer<HttpServletResponse> responderBloqueo;

    public FiltroCredencialTemporal(Consumer<HttpServletResponse> responderBloqueo) {
        this.responderBloqueo = responderBloqueo;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest peticion, HttpServletResponse respuesta, FilterChain cadena)
            throws ServletException, IOException {
        if (conCredencialTemporal() && !esDeAutenticacion(peticion)) {
            responderBloqueo.accept(respuesta);
            return;
        }
        cadena.doFilter(peticion, respuesta);
    }

    private static boolean conCredencialTemporal() {
        Authentication autenticacion = SecurityContextHolder.getContext().getAuthentication();
        return autenticacion instanceof JwtAuthenticationToken jwt
                && Boolean.TRUE.equals(jwt.getToken().getClaimAsBoolean(JwtTaan.CLAIM_CREDENCIAL_TEMPORAL));
    }

    private static boolean esDeAutenticacion(HttpServletRequest peticion) {
        String ruta = peticion.getRequestURI().substring(peticion.getContextPath().length());
        return ruta.startsWith("/auth/");
    }
}
