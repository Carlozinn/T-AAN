package mx.uv.taan.archivos.infraestructura;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.geom.AffineTransform;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
import java.util.Optional;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.ImageOutputStream;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Valida una fotografía y le quita todos los metadatos, incluida la ubicación GPS, antes de
 * guardarla (RNF-017). El tipo se reconoce por el contenido real del archivo, nunca por el
 * nombre ni por el Content-Type que manda el cliente.
 *
 * <ul>
 *   <li><b>JPEG y PNG</b>: se decodifican y se vuelven a codificar. La imagen nueva solo lleva
 *       los píxeles, así que ningún metadato sobrevive. Antes se aplica la orientación EXIF
 *       (para que las fotos del celular no queden de lado) y se reduce a 2048 px por lado.</li>
 *   <li><b>WebP</b>: Java no decodifica WebP sin librerías extra, así que se quitan del contenedor
 *       los bloques EXIF y XMP, que son los que guardan los metadatos.</li>
 * </ul>
 * Todo lo que no sea una imagen válida de esos tres tipos se descarta.
 */
@Component
public class LimpiadorImagenes {

    private static final Logger log = LoggerFactory.getLogger(LimpiadorImagenes.class);

    /** Lado máximo de la imagen guardada: suficiente para ver el problema y ahorra espacio. */
    private static final int LADO_MAXIMO = 2048;

    /** Protección contra «bombas» de descompresión: no se decodifica nada mayor que esto. */
    private static final int LADO_MAXIMO_ENTRADA = 10_000;

    public record ImagenLimpia(byte[] datos, String tipoMime, String extension) {
    }

    /** Vacío si el archivo no es una imagen JPEG, PNG o WebP válida. */
    public Optional<ImagenLimpia> limpiar(byte[] datos) {
        try {
            if (esJpeg(datos)) {
                return Optional.of(recodificar(datos, orientacionExif(datos), "jpg", "image/jpeg"));
            }
            if (esPng(datos)) {
                return Optional.of(recodificar(datos, 1, "png", "image/png"));
            }
            if (esWebp(datos)) {
                return quitarMetadatosWebp(datos).map(b -> new ImagenLimpia(b, "image/webp", "webp"));
            }
        } catch (IOException | RuntimeException e) {
            log.info("Fotografía descartada: {}", e.getMessage());
        }
        return Optional.empty();
    }

    // ---------------------------------------------------------------- JPEG y PNG

    private ImagenLimpia recodificar(byte[] datos, int orientacion, String extension, String mime) throws IOException {
        BufferedImage original = leerConLimite(datos);
        boolean conAlfa = "png".equals(extension) && original.getColorModel().hasAlpha();
        BufferedImage lista = orientarYReducir(original, orientacion, conAlfa);
        ByteArrayOutputStream salida = new ByteArrayOutputStream();
        if ("jpg".equals(extension)) {
            escribirJpeg(lista, salida);
        } else {
            ImageIO.write(lista, "png", salida);
        }
        return new ImagenLimpia(salida.toByteArray(), mime, extension);
    }

    private static BufferedImage leerConLimite(byte[] datos) throws IOException {
        try (ImageInputStream entrada = ImageIO.createImageInputStream(new ByteArrayInputStream(datos))) {
            Iterator<ImageReader> lectores = ImageIO.getImageReaders(entrada);
            if (!lectores.hasNext()) {
                throw new IOException("formato no reconocido");
            }
            ImageReader lector = lectores.next();
            try {
                lector.setInput(entrada, true, true);
                int ancho = lector.getWidth(0);
                int alto = lector.getHeight(0);
                if (ancho <= 0 || alto <= 0 || ancho > LADO_MAXIMO_ENTRADA || alto > LADO_MAXIMO_ENTRADA) {
                    throw new IOException("dimensiones no permitidas: " + ancho + "x" + alto);
                }
                return lector.read(0);
            } finally {
                lector.dispose();
            }
        }
    }

    /** Aplica la orientación EXIF (3 = 180°, 6 = 90° horario, 8 = 90° antihorario) y reduce. */
    static BufferedImage orientarYReducir(BufferedImage original, int orientacion, boolean conAlfa) {
        int grados = switch (orientacion) {
            case 3 -> 180;
            case 6 -> 90;
            case 8 -> 270;
            default -> 0;
        };
        int ancho = original.getWidth();
        int alto = original.getHeight();
        boolean girada = grados == 90 || grados == 270;
        int anchoGirado = girada ? alto : ancho;
        int altoGirado = girada ? ancho : alto;
        double escala = Math.min(1.0, (double) LADO_MAXIMO / Math.max(anchoGirado, altoGirado));
        int anchoFinal = Math.max(1, (int) Math.round(anchoGirado * escala));
        int altoFinal = Math.max(1, (int) Math.round(altoGirado * escala));

        BufferedImage destino = new BufferedImage(anchoFinal, altoFinal,
                conAlfa ? BufferedImage.TYPE_INT_ARGB : BufferedImage.TYPE_INT_RGB);
        Graphics2D g = destino.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            if (!conAlfa) {
                g.setColor(Color.WHITE);
                g.fillRect(0, 0, anchoFinal, altoFinal);
            }
            AffineTransform t = new AffineTransform();
            t.scale(escala, escala);
            switch (grados) {
                case 90 -> { t.translate(alto, 0); t.rotate(Math.PI / 2); }
                case 180 -> { t.translate(ancho, alto); t.rotate(Math.PI); }
                case 270 -> { t.translate(0, ancho); t.rotate(-Math.PI / 2); }
                default -> { }
            }
            g.drawImage(original, t, null);
        } finally {
            g.dispose();
        }
        return destino;
    }

    private static void escribirJpeg(BufferedImage imagen, ByteArrayOutputStream salida) throws IOException {
        ImageWriter escritor = ImageIO.getImageWritersByFormatName("jpeg").next();
        try (ImageOutputStream destino = ImageIO.createImageOutputStream(salida)) {
            ImageWriteParam parametros = escritor.getDefaultWriteParam();
            parametros.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            parametros.setCompressionQuality(0.85f);
            escritor.setOutput(destino);
            // Sin metadatos de entrada: el escritor solo agrega el encabezado JFIF estándar.
            escritor.write(null, new IIOImage(imagen, null, null), parametros);
        } finally {
            escritor.dispose();
        }
    }

    /** Lee la etiqueta Orientation (0x0112) del bloque EXIF del JPEG; 1 si no hay. */
    static int orientacionExif(byte[] d) {
        int i = 2;
        while (i + 4 <= d.length && (d[i] & 0xFF) == 0xFF) {
            int marca = d[i + 1] & 0xFF;
            if (marca == 0xDA || marca == 0xD9) {
                break;
            }
            int largo = ((d[i + 2] & 0xFF) << 8) | (d[i + 3] & 0xFF);
            if (largo < 2) {
                break;
            }
            if (marca == 0xE1 && i + 10 <= d.length
                    && "Exif\0\0".equals(new String(d, i + 4, 6, StandardCharsets.ISO_8859_1))) {
                return orientacionTiff(d, i + 10, Math.min(d.length, i + 2 + largo));
            }
            i += 2 + largo;
        }
        return 1;
    }

    private static int orientacionTiff(byte[] d, int inicio, int fin) {
        if (inicio + 8 > fin) {
            return 1;
        }
        boolean littleEndian = d[inicio] == 'I' && d[inicio + 1] == 'I';
        long desplazamiento = leer32(d, inicio + 4, littleEndian);
        if (desplazamiento < 8 || inicio + desplazamiento + 2 > fin) {
            return 1;
        }
        int ifd = inicio + (int) desplazamiento;
        int entradas = leer16(d, ifd, littleEndian);
        for (int k = 0; k < entradas; k++) {
            int e = ifd + 2 + k * 12;
            if (e + 12 > fin) {
                break;
            }
            if (leer16(d, e, littleEndian) == 0x0112) {
                int valor = leer16(d, e + 8, littleEndian);
                return valor >= 1 && valor <= 8 ? valor : 1;
            }
        }
        return 1;
    }

    // ---------------------------------------------------------------- WebP

    /** Copia el contenedor RIFF sin los bloques EXIF y XMP; apaga sus banderas en VP8X. */
    static Optional<byte[]> quitarMetadatosWebp(byte[] d) {
        ByteArrayOutputStream salida = new ByteArrayOutputStream(d.length);
        salida.write(d, 0, 12);
        boolean tieneImagen = false;
        int pos = 12;
        while (pos + 8 <= d.length) {
            String bloque = new String(d, pos, 4, StandardCharsets.ISO_8859_1);
            long tamano = leer32(d, pos + 4, true);
            long fin = pos + 8 + tamano + (tamano & 1);
            if (fin > d.length) {
                return Optional.empty();
            }
            int largo = (int) (fin - pos);
            if (bloque.equals("EXIF") || bloque.equals("XMP ")) {
                pos = (int) fin;
                continue;
            }
            byte[] copia = new byte[largo];
            System.arraycopy(d, pos, copia, 0, largo);
            if (bloque.equals("VP8X") && largo > 8) {
                copia[8] = (byte) (copia[8] & ~(0x08 | 0x04)); // banderas EXIF y XMP
            }
            if (bloque.startsWith("VP8") || bloque.equals("ANIM")) {
                tieneImagen = true;
            }
            salida.write(copia, 0, largo);
            pos = (int) fin;
        }
        if (!tieneImagen) {
            return Optional.empty();
        }
        byte[] resultado = salida.toByteArray();
        int tamanoRiff = resultado.length - 8;
        resultado[4] = (byte) tamanoRiff;
        resultado[5] = (byte) (tamanoRiff >>> 8);
        resultado[6] = (byte) (tamanoRiff >>> 16);
        resultado[7] = (byte) (tamanoRiff >>> 24);
        return Optional.of(resultado);
    }

    // ---------------------------------------------------------------- utilidades

    private static boolean esJpeg(byte[] d) {
        return d.length > 3 && (d[0] & 0xFF) == 0xFF && (d[1] & 0xFF) == 0xD8 && (d[2] & 0xFF) == 0xFF;
    }

    private static boolean esPng(byte[] d) {
        return d.length > 8 && (d[0] & 0xFF) == 0x89 && d[1] == 'P' && d[2] == 'N' && d[3] == 'G';
    }

    private static boolean esWebp(byte[] d) {
        return d.length > 20 && new String(d, 0, 4, StandardCharsets.ISO_8859_1).equals("RIFF")
                && new String(d, 8, 4, StandardCharsets.ISO_8859_1).equals("WEBP");
    }

    private static int leer16(byte[] d, int i, boolean littleEndian) {
        return littleEndian
                ? (d[i] & 0xFF) | ((d[i + 1] & 0xFF) << 8)
                : ((d[i] & 0xFF) << 8) | (d[i + 1] & 0xFF);
    }

    private static long leer32(byte[] d, int i, boolean littleEndian) {
        long valor = littleEndian
                ? (d[i] & 0xFFL) | ((d[i + 1] & 0xFFL) << 8) | ((d[i + 2] & 0xFFL) << 16) | ((d[i + 3] & 0xFFL) << 24)
                : ((d[i] & 0xFFL) << 24) | ((d[i + 1] & 0xFFL) << 16) | ((d[i + 2] & 0xFFL) << 8) | (d[i + 3] & 0xFFL);
        return valor;
    }
}
