package mx.uv.taan.archivos.infraestructura;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

import javax.imageio.ImageIO;

import org.junit.jupiter.api.Test;

/** RNF-017: ninguna fotografía se guarda con metadatos ni con ubicación GPS. */
class LimpiadorImagenesTest {

    private final LimpiadorImagenes limpiador = new LimpiadorImagenes();

    @Test
    void quitaElExifConGpsYAplicaLaOrientacion() throws IOException {
        byte[] entrada = jpegConExif(100, 50, 6);
        assertTrue(contiene(entrada, "GPSLatitude"));

        LimpiadorImagenes.ImagenLimpia limpia = limpiador.limpiar(entrada).orElseThrow();

        assertFalse(contiene(limpia.datos(), "Exif"));
        assertFalse(contiene(limpia.datos(), "GPS"));
        BufferedImage salida = ImageIO.read(new ByteArrayInputStream(limpia.datos()));
        assertEquals(50, salida.getWidth());
        assertEquals(100, salida.getHeight());
        assertEquals("image/jpeg", limpia.tipoMime());
    }

    @Test
    void reduceLasImagenesGrandesA2048Pixeles() throws IOException {
        LimpiadorImagenes.ImagenLimpia limpia = limpiador.limpiar(jpegConExif(4000, 3000, 1)).orElseThrow();

        BufferedImage salida = ImageIO.read(new ByteArrayInputStream(limpia.datos()));
        assertEquals(2048, salida.getWidth());
        assertEquals(1536, salida.getHeight());
    }

    @Test
    void quitaLosBloquesExifDeUnWebp() throws IOException {
        ByteArrayOutputStream w = new ByteArrayOutputStream();
        w.write("RIFF".getBytes(StandardCharsets.ISO_8859_1));
        w.write(new byte[4]);
        w.write("WEBP".getBytes(StandardCharsets.ISO_8859_1));
        w.write("VP8X".getBytes(StandardCharsets.ISO_8859_1));
        w.write(new byte[]{10, 0, 0, 0, 0x08, 0, 0, 0, 0, 0, 0, 0, 0, 0});
        w.write("VP8 ".getBytes(StandardCharsets.ISO_8859_1));
        w.write(new byte[]{4, 0, 0, 0, 1, 2, 3, 4});
        byte[] gps = "GPSLatitude!".getBytes(StandardCharsets.ISO_8859_1);
        w.write("EXIF".getBytes(StandardCharsets.ISO_8859_1));
        w.write(new byte[]{(byte) gps.length, 0, 0, 0});
        w.write(gps);

        byte[] limpio = limpiador.limpiar(w.toByteArray()).orElseThrow().datos();

        assertFalse(contiene(limpio, "GPS"));
        assertEquals(0, limpio[20] & 0x08, "bandera EXIF de VP8X apagada");
        int tamanoRiff = (limpio[4] & 0xFF) | ((limpio[5] & 0xFF) << 8);
        assertEquals(limpio.length - 8, tamanoRiff);
    }

    @Test
    void rechazaLoQueNoEsUnaImagen() {
        assertTrue(limpiador.limpiar("esto es texto, no una foto".getBytes(StandardCharsets.UTF_8)).isEmpty());
        assertTrue(limpiador.limpiar(new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 1, 2, 3}).isEmpty());
    }

    /** JPEG con un bloque EXIF (orientación y texto GPS) insertado después del SOI. */
    private static byte[] jpegConExif(int ancho, int alto, int orientacion) throws IOException {
        ByteArrayOutputStream base = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(ancho, alto, BufferedImage.TYPE_INT_RGB), "jpg", base);
        byte[] jpeg = base.toByteArray();
        ByteArrayOutputStream tiff = new ByteArrayOutputStream();
        tiff.write(new byte[]{'M', 'M', 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1,
                0, (byte) orientacion, 0, 0, 0, 0, 0, 0});
        tiff.write("GPSLatitude 18.85 GPSLongitude -97.06".getBytes(StandardCharsets.ISO_8859_1));
        byte[] t = tiff.toByteArray();
        int largo = 2 + 6 + t.length;
        ByteArrayOutputStream r = new ByteArrayOutputStream();
        r.write(jpeg, 0, 2);
        r.write(new byte[]{(byte) 0xFF, (byte) 0xE1, (byte) (largo >> 8), (byte) largo});
        r.write("Exif\0\0".getBytes(StandardCharsets.ISO_8859_1));
        r.write(t);
        r.write(jpeg, 2, jpeg.length - 2);
        return r.toByteArray();
    }

    private static boolean contiene(byte[] datos, String texto) {
        return new String(datos, StandardCharsets.ISO_8859_1).contains(texto);
    }
}
