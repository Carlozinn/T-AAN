package mx.uv.taan.archivos.aplicacion;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import mx.uv.taan.archivos.dominio.Evidencia;
import mx.uv.taan.archivos.dominio.TipoEvidencia;
import mx.uv.taan.archivos.infraestructura.AlmacenArchivos;
import mx.uv.taan.archivos.infraestructura.EvidenciaRepository;
import mx.uv.taan.archivos.infraestructura.LimpiadorImagenes;
import mx.uv.taan.archivos.infraestructura.LimpiadorImagenes.ImagenLimpia;

/**
 * Fotografías de los reportes (RNF-017, CU-01 paso 4). Cada archivo se valida y se limpia de
 * metadatos antes de tocar el disco. Una fotografía inválida se descarta sin afectar al
 * reporte (CU-01 EX-02). Este servicio no decide quién puede ver qué: eso lo comprueba quien
 * lo llama con el reporte al que pertenece el archivo.
 */
@Service
public class ServicioArchivos {

    private static final Logger log = LoggerFactory.getLogger(ServicioArchivos.class);

    private final EvidenciaRepository evidencias;
    private final AlmacenArchivos almacen;
    private final LimpiadorImagenes limpiador;

    public ServicioArchivos(EvidenciaRepository evidencias, AlmacenArchivos almacen, LimpiadorImagenes limpiador) {
        this.evidencias = evidencias;
        this.almacen = almacen;
        this.limpiador = limpiador;
    }

    /** Archivo listo para descargar, con el reporte al que pertenece (para verificar permisos). */
    public record Descarga(long reporteId, Resource contenido, String tipoMime) {
    }

    /** Guarda las fotografías válidas del ciudadano; regresa las que se aceptaron. */
    @Transactional
    public List<ArchivoRef> guardarFotosCiudadanas(long reporteId, List<MultipartFile> fotos) {
        List<ArchivoRef> aceptadas = new ArrayList<>();
        for (MultipartFile foto : fotos) {
            if (foto == null || foto.isEmpty()) {
                continue;
            }
            Optional<ImagenLimpia> limpia = leer(foto).flatMap(limpiador::limpiar);
            if (limpia.isEmpty()) {
                log.info("Reporte {}: se descartó una fotografía inválida ({}).", reporteId, foto.getOriginalFilename());
                continue;
            }
            ImagenLimpia imagen = limpia.get();
            String ruta = almacen.guardar(imagen.datos(), imagen.extension());
            Evidencia guardada = evidencias.save(new Evidencia(reporteId, TipoEvidencia.ciudadana, ruta,
                    imagen.tipoMime(), imagen.datos().length, null));
            aceptadas.add(ArchivoRef.de(guardada.getId(), guardada.getTipoMime()));
        }
        return aceptadas;
    }

    /** Evidencia de atención que sube el personal (CU-18): misma limpieza que las fotos ciudadanas. */
    @Transactional
    public Optional<ArchivoRef> guardarEvidenciaAtencion(long reporteId, MultipartFile archivo, long usuarioId) {
        if (archivo == null || archivo.isEmpty()) {
            return Optional.empty();
        }
        return leer(archivo).flatMap(limpiador::limpiar).map(imagen -> {
            String ruta = almacen.guardar(imagen.datos(), imagen.extension());
            Evidencia guardada = evidencias.save(new Evidencia(reporteId, TipoEvidencia.atencion, ruta,
                    imagen.tipoMime(), imagen.datos().length, usuarioId));
            return ArchivoRef.de(guardada.getId(), guardada.getTipoMime());
        });
    }

    @Transactional(readOnly = true)
    public List<ArchivoRef> evidenciasAtencion(long reporteId) {
        return evidencias.findByReporteIdAndTipoOrderById(reporteId, TipoEvidencia.atencion).stream()
                .map(e -> ArchivoRef.de(e.getId(), e.getTipoMime()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ArchivoRef> fotosCiudadanas(long reporteId) {
        return evidencias.findByReporteIdAndTipoOrderById(reporteId, TipoEvidencia.ciudadana).stream()
                .map(e -> ArchivoRef.de(e.getId(), e.getTipoMime()))
                .toList();
    }

    @Transactional(readOnly = true)
    public Optional<Descarga> obtener(long archivoId) {
        return evidencias.findById(archivoId)
                .map(e -> new Descarga(e.getReporteId(), almacen.leer(e.getRutaArchivo()), e.getTipoMime()))
                .filter(d -> d.contenido().exists());
    }

    private static Optional<byte[]> leer(MultipartFile foto) {
        try {
            return Optional.of(foto.getBytes());
        } catch (IOException e) {
            return Optional.empty();
        }
    }
}
