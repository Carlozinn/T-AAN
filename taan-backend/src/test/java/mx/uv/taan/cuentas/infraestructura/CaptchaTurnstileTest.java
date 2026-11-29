package mx.uv.taan.cuentas.infraestructura;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import com.sun.net.httpserver.HttpServer;

/** Verificación de Turnstile sin salir a internet (RNF-022). */
class CaptchaTurnstileTest {

    private static final String URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

    @Test
    void sinSecretoSeAceptaSoloEnDesarrollo() {
        assertTrue(new CaptchaTurnstile(RestClient.create(), "").esValido("cualquiera"));
    }

    @Test
    void respetaLaRespuestaDeTurnstile() {
        assertTrue(conRespuesta("{\"success\":true}").esValido("token"));
        assertFalse(conRespuesta("{\"success\":false}").esValido("token"));
    }

    @Test
    void unaLibreriaNativaQueNoCargaSeTrataComoCaptchaNoVerificadoSinUn500() {
        RestClient falla = RestClient.builder()
                .requestFactory((uri, metodo) -> {
                    throw new UnsatisfiedLinkError("DecoderJNI.nativeCreate");
                })
                .build();

        assertFalse(new CaptchaTurnstile(falla, "secreto").esValido("token"));
    }

    @Test
    void unErrorDeRedSeTrataComoCaptchaNoVerificado() {
        RestClient sinRed = RestClient.builder()
                .requestFactory((uri, metodo) -> {
                    throw new IOException("sin conexión");
                })
                .build();

        assertFalse(new CaptchaTurnstile(sinRed, "secreto").esValido("token"));
    }

    /**
     * El RestClient por defecto (el que usa Turnstile) va por httpclient5: comprime con gzip, pero ya
     * no debe anunciar Brotli, cuya librería nativa no carga en Windows.
     */
    @Test
    void elClienteHttpPorDefectoNoPideBrotli() throws IOException {
        AtomicReference<String> aceptaCodificacion = new AtomicReference<>();
        HttpServer servidor = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        servidor.createContext("/", intercambio -> {
            aceptaCodificacion.set(intercambio.getRequestHeaders().getFirst("Accept-Encoding"));
            byte[] cuerpo = "ok".getBytes(StandardCharsets.UTF_8);
            intercambio.sendResponseHeaders(200, cuerpo.length);
            intercambio.getResponseBody().write(cuerpo);
            intercambio.close();
        });
        servidor.start();
        try {
            RestClient.create().get().uri("http://127.0.0.1:" + servidor.getAddress().getPort() + "/")
                    .retrieve().body(String.class);
        } finally {
            servidor.stop(0);
        }

        assertNotNull(aceptaCodificacion.get(), "httpclient5 debería anunciar las codificaciones que acepta");
        assertTrue(aceptaCodificacion.get().contains("gzip"));
        assertFalse(aceptaCodificacion.get().contains("br"), "No debe pedir Brotli: " + aceptaCodificacion.get());
    }

    private static CaptchaTurnstile conRespuesta(String json) {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer.bindTo(builder).build()
                .expect(requestTo(URL))
                .andRespond(withSuccess(json, MediaType.APPLICATION_JSON));
        return new CaptchaTurnstile(builder.build(), "secreto");
    }
}
