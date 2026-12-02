package mx.uv.taan.archivos.dominio;

/** Origen de un archivo (tipo tipo_evidencia de PostgreSQL). */
public enum TipoEvidencia {

    /** Fotografía que adjunta el ciudadano al reportar (CU-01). */
    ciudadana,

    /** Evidencia de atención que sube el personal (CU-18, incremento 4). */
    atencion
}
