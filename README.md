# Monitoreo Territorial de Evacuados — MDS Corrientes

Panel de vigilancia epidemiológica para el Fenómeno del Niño 2026/27.

## Contenido

- **KPIs globales**: Familias y personas evacuadas, distribución etaria, población vulnerable y stock de sueros antiponzoñosos.
- **Mapa interactivo** (Leaflet):
  - Niveles de ríos Paraná y Uruguay (datos INA) con semáforo (normal / alerta / evacuación).
  - Centros de evacuados con detalle al clic.
  - Hospitales con stock de sueros (bivalentes, polivalentes, antiescorpiónicos).
  - Capas de Regiones Sanitarias y Departamentos.
- **Filtros**: búsqueda, localidad, región sanitaria y tipo de suero.
- **Exportación** a Excel.

## Estructura

```
├── index.html
├── app.js
├── data/
│   ├── rios_estaciones.js
│   ├── evacuados_data.js
│   └── sueros_data.js
├── assets/          (iconos e imágenes institucionales)
├── corrientes.json
└── regiones_sanitarias.json
```

## Cómo publicar (GitHub Pages)

1. Crear repositorio en GitHub.
2. Subir todos los archivos manteniendo la estructura.
3. Settings → Pages → Source: branch `main` / root.
4. La URL será `https://<usuario>.github.io/<repo>/`.

## Actualización de datos

- **Ríos**: editar `data/rios_estaciones.js` (o conectar un Apps Script / Cloud Function que lea la planilla INA).
- **Evacuados**: editar `data/evacuados_data.js`.
- **Sueros**: editar `data/sueros_data.js`.

Los botones de “Actualizar” y “Exportar Excel” ya están implementados en el frontend.

## Stack

- HTML + Tailwind CSS + Leaflet
- Datos estáticos en JS (fácil de reemplazar por fetch a Google Apps Script o Supabase)
- SheetJS para exportación Excel

---
Ministerio de Desarrollo Social — Dirección de Asistencia y Tratamiento — Provincia de Corrientes
