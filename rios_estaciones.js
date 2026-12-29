/**
 * Estaciones hidrométricas + umbrales + último nivel INA
 * Fuente: NIVELES RIOS.xlsx + HISTORIAL_INA (actualizado 28/12/2026)
 */
const RIOS_ESTACIONES = [
  // Paraná
  { id: 15, nombre: "Ituzaingó", rio: "Paraná", depto: "Ituzaingó", alerta: 3.5, evac: 4.0, aguasBajas: 0.81, lat: -27.287, lng: -56.688, nivel: 4.70, fecha: "2026-12-28", tendencia: "baja" },
  { id: 16, nombre: "Itá Ibaté", rio: "Paraná", depto: "General Paz", alerta: 7.0, evac: 7.5, aguasBajas: 1.34, lat: -27.425, lng: -57.337, nivel: 7.02, fecha: "2026-12-28", tendencia: "estable" },
  { id: 17, nombre: "Itatí", rio: "Paraná", depto: "Itatí", alerta: 6.8, evac: 7.5, aguasBajas: 2.7, lat: -27.270, lng: -58.244, nivel: 8.98, fecha: "2026-12-28", tendencia: "sube" },
  { id: 18, nombre: "Paso de la Patria", rio: "Paraná", depto: "San Cosme", alerta: 6.5, evac: 7.0, aguasBajas: 2.2, lat: -27.317, lng: -58.572, nivel: 8.84, fecha: "2026-12-28", tendencia: "sube" },
  { id: 19, nombre: "Corrientes", rio: "Paraná", depto: "Capital", alerta: 6.5, evac: 7.0, aguasBajas: 1.83, lat: -27.469, lng: -58.830, nivel: 8.27, fecha: "2026-12-28", tendencia: "sube" },
  { id: 21, nombre: "Empedrado", rio: "Paraná", depto: "Empedrado", alerta: 6.5, evac: 6.7, aguasBajas: 2.8, lat: -27.952, lng: -58.807, nivel: 6.81, fecha: "2026-12-28", tendencia: "sube" },
  { id: 22, nombre: "Bella Vista", rio: "Paraná", depto: "Bella Vista", alerta: 6.0, evac: 6.4, aguasBajas: 3.0, lat: -28.508, lng: -59.046, nivel: 7.13, fecha: "2026-12-28", tendencia: "sube" },
  { id: 23, nombre: "Goya", rio: "Paraná", depto: "Goya", alerta: 5.2, evac: 5.7, aguasBajas: 2.23, lat: -29.140, lng: -59.263, nivel: 6.63, fecha: "2026-12-28", tendencia: "sube" },
  { id: 25, nombre: "Esquina", rio: "Paraná", depto: "Esquina", alerta: 5.0, evac: 5.4, aguasBajas: 1.2, lat: -30.014, lng: -59.527, nivel: 5.90, fecha: "2026-12-28", tendencia: "sube" },
  // Uruguay
  { id: 1679, nombre: "Santo Tomé", rio: "Uruguay", depto: "Santo Tomé", alerta: 11.5, evac: 12.5, aguasBajas: 1.32, lat: -28.549, lng: -56.041, nivel: 4.98, fecha: "2026-12-28", tendencia: "baja" },
  { id: 69, nombre: "Alvear", rio: "Uruguay", depto: "General Alvear", alerta: 9.5, evac: 11.0, aguasBajas: 1.2, lat: -29.097, lng: -56.550, nivel: 6.43, fecha: "2026-12-28", tendencia: "baja" },
  { id: 71, nombre: "Yapeyú", rio: "Uruguay", depto: "San Martín", alerta: 9.5, evac: 10.5, aguasBajas: 1.0, lat: -29.469, lng: -56.818, nivel: 6.34, fecha: "2026-12-28", tendencia: "baja" },
  { id: 72, nombre: "Paso de los Libres", rio: "Uruguay", depto: "Paso de los Libres", alerta: 7.5, evac: 8.5, aguasBajas: 0.9, lat: -29.712, lng: -57.088, nivel: 6.34, fecha: "2026-12-28", tendencia: "baja" },
  { id: 74, nombre: "Monte Caseros", rio: "Uruguay", depto: "San Martín", alerta: 7.5, evac: 8.5, aguasBajas: 0.8, lat: -30.253, lng: -57.636, nivel: 6.25, fecha: "2026-12-28", tendencia: "sube" }
];

/** Devuelve estado semafórico */
function estadoRio(est) {
  if (est.nivel >= est.evac) return "evac";
  if (est.nivel >= est.alerta) return "alerta";
  return "normal";
}
