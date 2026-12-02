package mx.uv.taan.archivos.infraestructura;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;

/**
 * Guarda y lee archivos en el disco del servidor (taan.archivos.directorio). Los nombres los
 * genera el backend (UUID), nunca el usuario: así no hay forma de escribir fuera del directorio
 * ni de sobrescribir otro archivo. Si después se migra a un almacenamiento en la nube, solo
 * cambia esta clase.
 */
@Component
public class AlmacenArchivos {

    private final Path raiz;

    public AlmacenArchivos(@Value("${taan.archivos.directorio}") String directorio) {
        this.raiz = Path.of(directorio).toAbsolutePath().normalize();
    }

    /** Guarda los bytes y regresa la ruta relativa, p. ej. reportes/2026/11/3f2a….jpg. */
    public String guardar(byte[] datos, String extension) {
        LocalDate hoy = LocalDate.now();
        String relativa = "reportes/%d/%02d/%s.%s".formatted(hoy.getYear(), hoy.getMonthValue(),
                UUID.randomUUID(), extension);
        Path destino = resolver(relativa);
        try {
            Files.createDirectories(destino.getParent());
            Files.write(destino, datos);
        } catch (IOException e) {
            throw new UncheckedIOException("No se pudo guardar el archivo.", e);
        }
        return relativa;
    }

    public Resource leer(String rutaRelativa) {
        return new FileSystemResource(resolver(rutaRelativa));
    }

    private Path resolver(String rutaRelativa) {
        Path ruta = raiz.resolve(rutaRelativa).normalize();
        if (!ruta.startsWith(raiz)) {
            throw new IllegalArgumentException("Ruta fuera del directorio de archivos.");
        }
        return ruta;
    }
}
