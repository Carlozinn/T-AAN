package mx.uv.taan.archivos.infraestructura;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import mx.uv.taan.archivos.dominio.Evidencia;
import mx.uv.taan.archivos.dominio.TipoEvidencia;

/** Acceso a los archivos de los reportes. Solo lo usan los servicios del módulo archivos. */
public interface EvidenciaRepository extends JpaRepository<Evidencia, Long> {

    List<Evidencia> findByReporteIdAndTipoOrderById(Long reporteId, TipoEvidencia tipo);
}
