package mx.uv.taan.reportes.aplicacion;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import mx.uv.taan.administracion.aplicacion.ServicioCanalesExternos;
import mx.uv.taan.administracion.aplicacion.ServicioCategorias;
import mx.uv.taan.administracion.aplicacion.ServicioOrganizaciones;
import mx.uv.taan.archivos.aplicacion.ArchivoRef;
import mx.uv.taan.archivos.aplicacion.ServicioArchivos;
import mx.uv.taan.comun.error.ReglaNegocioException;
import mx.uv.taan.configuracion.aplicacion.ServicioAreas;
import mx.uv.taan.reportes.dominio.EstadoReporte;
import mx.uv.taan.reportes.dominio.MotivoCanalizacion;
import mx.uv.taan.reportes.dominio.OrigenReporte;
import mx.uv.taan.reportes.dominio.Reporte;
import mx.uv.taan.reportes.infraestructura.HistorialReporteRepository;
import mx.uv.taan.reportes.infraestructura.ReporteRepository;

class ServicioConsultaCiudadanaTest {

    private static final long CIUDADANO = 7L;
    private static final String FOLIO = "TAAN-2026-000001";
    private static final ArchivoRef FOTO = new ArchivoRef(1L, "/archivos/1", "image/jpeg");
    private static final ArchivoRef EVIDENCIA = new ArchivoRef(2L, "/archivos/2", "image/webp");

    private ReporteRepository reportes;
    private ServicioArchivos archivos;
    private ServicioConsultaCiudadana servicio;

    @BeforeEach
    void preparar() {
        reportes = mock(ReporteRepository.class);
        archivos = mock(ServicioArchivos.class);
        servicio = new ServicioConsultaCiudadana(reportes, mock(HistorialReporteRepository.class),
                mock(ServicioCategorias.class), mock(ServicioOrganizaciones.class), mock(ServicioAreas.class),
                mock(ServicioCanalesExternos.class), archivos);
    }

    @Test
    void elDetalleTraeLaEvidenciaDeAtencionSeparadaDeLasFotosDelCiudadano() {
        when(reportes.findByFolioAndCiudadanoId(FOLIO, CIUDADANO)).thenReturn(Optional.of(resuelto()));
        when(archivos.fotosCiudadanas(100L)).thenReturn(List.of(FOTO));
        when(archivos.evidenciasAtencion(100L)).thenReturn(List.of(EVIDENCIA));

        ReporteDetalleCiudadano detalle = servicio.detalle(CIUDADANO, FOLIO);

        assertEquals(EstadoReporte.RESUELTO.valorBd(), detalle.estado());
        assertEquals(List.of(FOTO), detalle.fotos());
        assertEquals(List.of(EVIDENCIA), detalle.evidenciasAtencion());
    }

    @Test
    void sinEvidenciaLaListaLlegaVacia() {
        when(reportes.findByFolioAndCiudadanoId(FOLIO, CIUDADANO)).thenReturn(Optional.of(resuelto()));

        assertEquals(List.of(), servicio.detalle(CIUDADANO, FOLIO).evidenciasAtencion());
    }

    @Test
    void unFolioDeOtraCuentaRespondeNoEncontrado() {
        when(reportes.findByFolioAndCiudadanoId(FOLIO, CIUDADANO)).thenReturn(Optional.empty());

        assertEquals(404, assertThrows(ReglaNegocioException.class,
                () -> servicio.detalle(CIUDADANO, FOLIO)).getEstadoHttp());
    }

    private static Reporte resuelto() {
        Reporte r = new Reporte(FOLIO, CIUDADANO, "La lámpara de la esquina no enciende", 18.85, -97.06,
                OrigenReporte.app);
        ReflectionTestUtils.setField(r, "id", 100L);
        r.canalizar(12L, false, 1L, 4L, MotivoCanalizacion.regla, EstadoReporte.RECIBIDO);
        r.validar();
        r.iniciarAtencion();
        r.resolver();
        return r;
    }
}
