package mx.uv.taan.cuentas.aplicacion;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import mx.uv.taan.comun.error.ReglaNegocioException;
import mx.uv.taan.cuentas.dominio.Ciudadano;
import mx.uv.taan.cuentas.dominio.Rol;
import mx.uv.taan.cuentas.dominio.Usuario;
import mx.uv.taan.cuentas.infraestructura.CiudadanoRepository;
import mx.uv.taan.cuentas.infraestructura.RegistroSesionesCerradas;
import mx.uv.taan.cuentas.infraestructura.ServicioTokens;
import mx.uv.taan.cuentas.infraestructura.UsuarioRepository;

/**
 * Renovación y cierre de sesión (CU-04; RF-002, RF-031, RF-034).
 *
 * <p>Al refrescar se vuelve a consultar la cuenta: una cuenta ciudadana eliminada o un
 * usuario desactivado dejan de renovarse aunque su refresco siga firmado y vigente.</p>
 */
@Service
public class ServicioSesion {

    private final ServicioTokens tokens;
    private final CiudadanoRepository ciudadanos;
    private final UsuarioRepository usuarios;
    private final ServicioDispositivos dispositivos;
    private final RegistroSesionesCerradas sesionesCerradas;

    public ServicioSesion(ServicioTokens tokens, CiudadanoRepository ciudadanos, UsuarioRepository usuarios,
                          ServicioDispositivos dispositivos, RegistroSesionesCerradas sesionesCerradas) {
        this.tokens = tokens;
        this.ciudadanos = ciudadanos;
        this.usuarios = usuarios;
        this.dispositivos = dispositivos;
        this.sesionesCerradas = sesionesCerradas;
    }

    /**
     * Renueva la sesión conservando su sid. Se rechaza si la sesión se cerró, si la cuenta ya no
     * existe o está inactiva, o si el refresco es anterior al último cambio de credenciales (así
     * cambiar o restablecer la contraseña cierra las demás sesiones). Solo aquí se consulta la cuenta.
     */
    @Transactional(readOnly = true)
    public SesionEmitida refrescar(String refreshToken) {
        ServicioTokens.TokenSesion token = tokens.validarRefresco(refreshToken)
                .filter(t -> !sesionesCerradas.estaCerrada(t.sid()))
                .orElseThrow(ServicioSesion::refrescoInvalido);
        if (token.rol() == Rol.ciudadano) {
            Ciudadano cuenta = ciudadanos.findById(token.id())
                    .filter(c -> vigenteTrasCambio(token, c.getCredencialesCambiadasEn()))
                    .orElseThrow(ServicioSesion::refrescoInvalido);
            return SesionEmitida.paraCiudadano(
                    tokens.renovarSesion(cuenta.getId(), Rol.ciudadano, false, token.sid()), cuenta.requiereTelefono());
        }
        Usuario usuario = usuarios.findById(token.id())
                .filter(Usuario::isActivo)
                .filter(u -> vigenteTrasCambio(token, u.getCredencialesCambiadasEn()))
                .orElseThrow(ServicioSesion::refrescoInvalido);
        return SesionEmitida.paraInstitucional(
                tokens.renovarSesion(usuario.getId(), usuario.getRol(), usuario.isCredencialTemporal(), token.sid()),
                usuario.getRol(), usuario.isCredencialTemporal());
    }

    /**
     * Cierre de sesión (RF-031): la sesión queda cerrada en el servidor, así que su token de acceso
     * y su refresco dejan de servir. Si llega tokenDispositivo, se elimina además la suscripción de
     * avisos push de ese dispositivo (RF-034).
     */
    @Transactional
    public void cerrar(long id, Rol rol, String sid, String tokenDispositivo) {
        sesionesCerradas.cerrar(sid, Instant.now().plus(tokens.vigenciaRefresco()));
        if (rol == Rol.ciudadano && tokenDispositivo != null && !tokenDispositivo.isBlank()) {
            dispositivos.darDeBaja(id, tokenDispositivo);
        }
    }

    /** El iat va en segundos: se compara con el cambio truncado para no rechazar lo emitido en ese segundo. */
    private static boolean vigenteTrasCambio(ServicioTokens.TokenSesion token, Instant cambio) {
        return cambio == null || !token.emitidoEn().isBefore(cambio.truncatedTo(ChronoUnit.SECONDS));
    }

    private static ReglaNegocioException refrescoInvalido() {
        return new ReglaNegocioException(422, "REFRESCO_INVALIDO", "Vuelve a iniciar sesión.");
    }
}
