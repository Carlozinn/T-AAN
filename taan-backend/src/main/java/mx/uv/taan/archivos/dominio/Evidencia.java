package mx.uv.taan.archivos.dominio;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Archivo guardado de un reporte (tabla evidencia; RNF-017). El archivo vive en disco; aquí
 * queda su ruta relativa, su tipo real y su tamaño ya limpio de metadatos. creado_en lo pone
 * la base. El reporte se guarda por id porque su entidad pertenece al módulo de reportes.
 */
@Entity
@Table(name = "evidencia")
public class Evidencia {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "reporte_id", nullable = false, updatable = false)
    private Long reporteId;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(nullable = false, updatable = false, columnDefinition = "tipo_evidencia")
    private TipoEvidencia tipo;

    @Column(name = "ruta_archivo", nullable = false, updatable = false)
    private String rutaArchivo;

    @Column(name = "tipo_mime", nullable = false, updatable = false)
    private String tipoMime;

    @Column(name = "tamano_bytes", nullable = false, updatable = false)
    private int tamanoBytes;

    /** Nulo si la subió el ciudadano. */
    @Column(name = "usuario_id", updatable = false)
    private Long usuarioId;

    protected Evidencia() {
        // Requerido por JPA.
    }

    public Evidencia(Long reporteId, TipoEvidencia tipo, String rutaArchivo, String tipoMime,
                     int tamanoBytes, Long usuarioId) {
        this.reporteId = reporteId;
        this.tipo = tipo;
        this.rutaArchivo = rutaArchivo;
        this.tipoMime = tipoMime;
        this.tamanoBytes = tamanoBytes;
        this.usuarioId = usuarioId;
    }

    public Long getId() {
        return id;
    }

    public Long getReporteId() {
        return reporteId;
    }

    public TipoEvidencia getTipo() {
        return tipo;
    }

    public String getRutaArchivo() {
        return rutaArchivo;
    }

    public String getTipoMime() {
        return tipoMime;
    }

    public int getTamanoBytes() {
        return tamanoBytes;
    }

    public Long getUsuarioId() {
        return usuarioId;
    }
}
