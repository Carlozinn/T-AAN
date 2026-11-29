package mx.uv.taan.cuentas.aplicacion;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

import mx.uv.taan.comun.error.ReglaNegocioException;
import mx.uv.taan.cuentas.dominio.Rol;
import mx.uv.taan.cuentas.dominio.Usuario;
import mx.uv.taan.cuentas.infraestructura.CiudadanoRepository;
import mx.uv.taan.cuentas.infraestructura.RegistroSesionesCerradas;
import mx.uv.taan.cuentas.infraestructura.ServicioTokens;
import mx.uv.taan.cuentas.infraestructura.UsuarioRepository;

class ServicioSesionTest {

    private static final Instant HACE_UNA_HORA = Instant.now().minus(Duration.ofHours(1));

    private ServicioTokens tokens;
    private UsuarioRepository usuarios;
    private ServicioDispositivos dispositivos;
    private RegistroSesionesCerradas sesionesCerradas;
    private ServicioSesion servicio;
    private Usuario coordinacion;

    @BeforeEach
    void preparar() {
        tokens = mock(ServicioTokens.class);
        usuarios = mock(UsuarioRepository.class);
        dispositivos = mock(ServicioDispositivos.class);
        sesionesCerradas = mock(RegistroSesionesCerradas.class);
        servicio = new ServicioSesion(tokens, mock(CiudadanoRepository.class), usuarios, dispositivos, sesionesCerradas);
        when(tokens.vigenciaRefresco()).thenReturn(Duration.ofDays(30));
        when(tokens.renovarSesion(eq(5L), eq(Rol.coordinacion), any(Boolean.class), eq("sid-1")))
                .thenReturn(new ServicioTokens.ParDeTokens("acceso-2", "refresco-2", 900));

        coordinacion = Usuario.conCredencialTemporal("Coord", "coord@ixtac.gob.mx", "[hash]", Rol.coordinacion, 1L, null);
        ReflectionTestUtils.setField(coordinacion, "id", 5L);
        when(usuarios.findById(5L)).thenReturn(Optional.of(coordinacion));
    }

    private void conRefresco(Instant emitidoEn) {
        when(tokens.validarRefresco("refresco"))
                .thenReturn(Optional.of(new ServicioTokens.TokenSesion(5L, Rol.coordinacion, "sid-1", emitidoEn)));
    }

    @Test
    void alRefrescarConservaLaSesionYReflejaLaCredencialTemporalVigente() {
        conRefresco(HACE_UNA_HORA);

        SesionEmitida sesion = servicio.refrescar("refresco");

        assertEquals("acceso-2", sesion.accessToken());
        assertTrue(sesion.requiereCambioPassword());
        verify(tokens).renovarSesion(5L, Rol.coordinacion, true, "sid-1");
    }

    @Test
    void unaSesionCerradaNoSePuedeRefrescar() {
        conRefresco(HACE_UNA_HORA);
        when(sesionesCerradas.estaCerrada("sid-1")).thenReturn(true);

        ReglaNegocioException error = assertThrows(ReglaNegocioException.class, () -> servicio.refrescar("refresco"));

        assertEquals("REFRESCO_INVALIDO", error.getCodigo());
    }

    @Test
    void unRefrescoEmitidoAntesDelUltimoCambioDeCredencialesSeRechaza() {
        conRefresco(HACE_UNA_HORA);
        coordinacion.cambiarPassword("[hash-nuevo]");

        ReglaNegocioException error = assertThrows(ReglaNegocioException.class, () -> servicio.refrescar("refresco"));

        assertEquals("REFRESCO_INVALIDO", error.getCodigo());
    }

    @Test
    void unRefrescoEmitidoDespuesDelCambioSigueSirviendo() {
        coordinacion.cambiarPassword("[hash-nuevo]");
        conRefresco(Instant.now().plusSeconds(1));

        assertEquals("acceso-2", servicio.refrescar("refresco").accessToken());
    }

    @Test
    void alCerrarSesionLaRecuerdaHastaQueVenceSuUltimoRefresco() {
        servicio.cerrar(5L, Rol.coordinacion, "sid-1", null);

        ArgumentCaptor<Instant> expira = ArgumentCaptor.forClass(Instant.class);
        verify(sesionesCerradas).cerrar(eq("sid-1"), expira.capture());
        assertTrue(expira.getValue().isAfter(Instant.now().plus(Duration.ofDays(29))));
    }

    @Test
    void alCerrarSesionConTokenElCiudadanoDejaDeRecibirAvisosEnEseDispositivo() {
        servicio.cerrar(4L, Rol.ciudadano, "sid-2", "token-fcm");

        verify(dispositivos).darDeBaja(4L, "token-fcm");
    }

    @Test
    void sinTokenOSiendoPersonalNoTocaLosDispositivos() {
        servicio.cerrar(4L, Rol.ciudadano, "sid-2", " ");
        servicio.cerrar(4L, Rol.ciudadano, "sid-3", null);
        servicio.cerrar(2L, Rol.coordinacion, "sid-4", "token-fcm");

        verifyNoInteractions(dispositivos);
    }
}
