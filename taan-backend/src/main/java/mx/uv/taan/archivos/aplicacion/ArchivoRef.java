package mx.uv.taan.archivos.aplicacion;

/** Esquema ArchivoRef del contrato: url es la ruta de GET /archivos/{id}. */
public record ArchivoRef(long id, String url, String tipoMime) {

    static ArchivoRef de(long id, String tipoMime) {
        return new ArchivoRef(id, "/archivos/" + id, tipoMime);
    }
}
