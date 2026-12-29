/**
 * Monitoreo Territorial de Evacuados — MDS Corrientes
 * Ríos (INA en vivo) + Centros de Evacuados + Stock de Sueros
 */

// ⚠️ PEGÁ ACÁ la URL de tu Web App de Apps Script (después de "Implementar → Aplicación web")
const URL_RIOS = "https://script.google.com/macros/s/AKfycbxBChuMZDS7qSj6fPJAjntT1A2HjzmMh2dUB-zy7AnlESo1GdlZsSSpdOscdsP2WpTzPw/exec";

let map = null;
let markersCentros = L.layerGroup();
let markersRios = L.layerGroup();
let markersSueros = L.layerGroup();
let regionesLayer = null;
let deptosLayer = null;
let regionesVisibles = true;
let deptosVisibles = false;
let suerosVisibles = false;

// Datos de ríos en memoria (se llenan desde el endpoint o fallback estático)
let RIOS_DATA = [];

const ICON_RIO = L.icon({ iconUrl: 'assets/Rio-removebg-preview.png', iconSize: [32, 32], iconAnchor: [16, 32], popupAnchor: [0, -28] });
const ICON_CENTRO = L.icon({ iconUrl: 'assets/3304549.png', iconSize: [36, 36], iconAnchor: [18, 36], popupAnchor: [0, -32] });
const ICON_SUERO = L.icon({ iconUrl: 'assets/3304549.png', iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28] });

document.addEventListener('DOMContentLoaded', async () => {
  initMap();
  actualizarKPIs();
  poblarFiltros();
  await cargarRiosEnVivo();   // ← carga automática desde Apps Script
  aplicarFiltros();
  bindEventos();
});

function initMap() {
  map = L.map('map', { center: [-28.5, -57.8], zoom: window.innerWidth < 640 ? 6 : 7 });
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap | MDS Corrientes', maxZoom: 18
  }).addTo(map);
  markersCentros.addTo(map);
  markersRios.addTo(map);
  cargarCapaRegiones();
  cargarCapaDepartamentos();
  setTimeout(() => map.invalidateSize(), 200);
}

function actualizarKPIs() {
  const k = EVACUADOS_KPIS;
  setText('kpiFamilias', k.familias);
  setText('kpiPersonas', k.personas);
  setText('kpiNinos05', k.ninos05);
  setText('kpiNinosAdol', k.ninosAdol617);
  setText('kpiAdultos', k.adultos1859);
  setText('kpiMayores', k.mayores60);
  setText('kpiEmbarazadas', k.embarazadas);
  setText('kpiDiscapacidad', k.discapacidad);
  setText('kpiTratamiento', k.tratamientoSuspendido);
  setText('kpiMedicacion', k.medicacionHabitual);
  setText('kpiFecha', k.ultimaActualizacion);
  setText('kpiCentrosActivos', CENTROS_EVACUADOS.length);
  setText('kpiBiv', SUEROS_TOTALES.bivalentes);
  setText('kpiPol', SUEROS_TOTALES.polivalentes);
  setText('kpiEsc', SUEROS_TOTALES.escorpionicos);
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function poblarFiltros() {
  const sel = document.getElementById('filtroLocalidad');
  const locs = [...new Set(CENTROS_EVACUADOS.map(c => c.localidad).filter(Boolean))].sort((a,b) => a.localeCompare(b,'es'));
  locs.forEach(l => {
    const opt = document.createElement('option');
    opt.value = l; opt.textContent = l;
    sel.appendChild(opt);
  });
}

function estadoRio(est) {
  const nivel = Number(est.nivel ?? est.altura ?? 0);
  if (nivel >= est.evac) return 'evac';
  if (nivel >= est.alerta) return 'alerta';
  return 'normal';
}

/**
 * Carga niveles de ríos desde el endpoint de Apps Script.
 * Si falla (sin URL, sin red, error), usa el fallback estático de rios_estaciones.js.
 */
async function cargarRiosEnVivo() {
  const cont = document.getElementById('listaRios');
  if (cont) cont.innerHTML = '<p class="text-center text-slate-400 text-xs py-3">Cargando niveles INA…</p>';

  // Si la URL todavía es el placeholder, usar estático de una
  if (!URL_RIOS || URL_RIOS.includes('PEGAR_AQUI')) {
    console.warn('[Ríos] URL_RIOS no configurada → usando datos estáticos');
    RIOS_DATA = (typeof RIOS_ESTACIONES !== 'undefined') ? RIOS_ESTACIONES : [];
    renderRios();
    return;
  }

  try {
    const res = await fetch(URL_RIOS, { method: 'GET', cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();

    if (!Array.isArray(data) || data.length === 0) {
      throw new Error('Respuesta vacía o inválida');
    }

    // Normalizar al formato que espera renderRios
    RIOS_DATA = data.map(est => ({
      id: est.id,
      nombre: est.nombre,
      rio: est.rio,
      depto: est.depto,
      alerta: Number(est.alerta),
      evac: Number(est.evac),
      aguasBajas: Number(est.aguasBajas ?? est.bajas ?? 0),
      lat: est.lat,
      lng: est.lng,
      nivel: Number(est.nivel ?? est.altura ?? 0),
      fecha: est.fecha || (est.historico && est.historico.length
        ? est.historico[est.historico.length - 1].fecha
        : '—'),
      tendencia: est.tendencia || 'estable'
    }));

    console.log('[Ríos] Datos en vivo cargados:', RIOS_DATA.length, 'estaciones');
    renderRios();
  } catch (err) {
    console.warn('[Ríos] Error al cargar en vivo → fallback estático:', err.message);
    RIOS_DATA = (typeof RIOS_ESTACIONES !== 'undefined') ? RIOS_ESTACIONES : [];
    renderRios();
  }
}

function renderRios() {
  const cont = document.getElementById('listaRios');
  if (!cont) return;
  cont.innerHTML = '';
  markersRios.clearLayers();

  if (!RIOS_DATA.length) {
    cont.innerHTML = '<p class="text-center text-slate-400 text-xs py-3">Sin datos de ríos</p>';
    return;
  }

  RIOS_DATA.forEach(est => {
    const nivel = Number(est.nivel ?? 0);
    const st = estadoRio(est);
    const badge = st === 'evac' ? 'badge-evac' : st === 'alerta' ? 'badge-alerta' : 'badge-normal';
    const label = st === 'evac' ? 'EVACUACIÓN' : st === 'alerta' ? 'ALERTA' : 'Normal';
    const flecha = est.tendencia === 'sube' ? '↑' : est.tendencia === 'baja' ? '↓' : '→';

    const card = document.createElement('div');
    card.className = `rounded-lg border border-slate-200 p-2.5 text-sm cursor-pointer hover:bg-slate-50 rio-${st}`;
    card.innerHTML = `
      <div class="flex justify-between items-start">
        <div>
          <p class="font-bold text-slate-900">${est.nombre}</p>
          <p class="text-xs text-slate-500">${est.rio} · ${est.depto}</p>
        </div>
        <span class="text-[10px] font-bold px-1.5 py-0.5 rounded ${badge}">${label}</span>
      </div>
      <div class="mt-1 flex items-baseline gap-2">
        <span class="text-lg font-extrabold ${st==='evac'?'text-rose-600':st==='alerta'?'text-amber-600':'text-emerald-600'}">${nivel.toFixed(2)} m</span>
        <span class="text-xs text-slate-500">${flecha} · Alerta ${est.alerta} / Evac ${est.evac}</span>
      </div>
    `;
    card.onclick = () => {
      if (est.lat && est.lng) map.flyTo([est.lat, est.lng], 11);
    };
    cont.appendChild(card);

    if (est.lat && est.lng) {
      const marker = L.marker([est.lat, est.lng], { icon: ICON_RIO, zIndexOffset: 500 });
      marker.bindPopup(`
        <div style="min-width:180px">
          <b style="font-size:1rem">${est.nombre}</b><br>
          <span style="color:#64748b">${est.rio}</span><br>
          <div style="margin-top:6px;font-size:1.2rem;font-weight:800;color:${st==='evac'?'#dc2626':st==='alerta'?'#d97706':'#16a34a'}">
            ${nivel.toFixed(2)} m ${flecha}
          </div>
          <div style="font-size:0.75rem;margin-top:4px">
            Alerta: ${est.alerta} m · Evacuación: ${est.evac} m<br>
            Actualizado: ${est.fecha || '—'}
          </div>
        </div>
      `);
      markersRios.addLayer(marker);
    }
  });
}

function aplicarFiltros() {
  const q = (document.getElementById('filtroBusqueda')?.value || '').toLowerCase().trim();
  const loc = document.getElementById('filtroLocalidad')?.value || '';
  const reg = document.getElementById('filtroRegion')?.value || '';
  const tipoSuero = document.getElementById('filtroSuero')?.value || '';

  let centros = CENTROS_EVACUADOS.filter(c => {
    if (loc && c.localidad !== loc) return false;
    if (reg && c.region !== reg) return false;
    if (q) {
      const match = (c.nombre||'').toLowerCase().includes(q) ||
                    (c.localidad||'').toLowerCase().includes(q) ||
                    (c.responsable||'').toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  // Orden por personas desc
  centros.sort((a,b) => (b.personas||0) - (a.personas||0));

  renderCentros(centros);
  renderSueros(tipoSuero);
}

function renderCentros(centros) {
  const cont = document.getElementById('listaCentros');
  cont.innerHTML = '';
  markersCentros.clearLayers();
  setText('contadorCentros', centros.length + ' centros');

  if (!centros.length) {
    cont.innerHTML = '<p class="text-center text-slate-400 text-sm py-6">Sin centros con los filtros actuales</p>';
    return;
  }

  centros.forEach(c => {
    const card = document.createElement('div');
    card.className = 'rounded-xl border border-slate-200 bg-slate-50/50 p-3 cursor-pointer hover:border-sky-400 hover:bg-white transition';
    card.innerHTML = `
      <p class="font-bold text-sm text-slate-900 truncate">${c.nombre}</p>
      <p class="text-xs text-slate-500">${c.localidad}</p>
      <div class="flex flex-wrap gap-1.5 mt-2">
        <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-100 text-rose-800">${c.familias} flías</span>
        <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-100 text-sky-800">${c.personas} pers.</span>
        ${c.discapacidad ? `<span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">${c.discapacidad} disc.</span>` : ''}
      </div>
    `;
    card.onclick = () => seleccionarCentro(c);
    cont.appendChild(card);

    if (c.lat && c.lng) {
      const marker = L.marker([c.lat, c.lng], { icon: ICON_CENTRO, zIndexOffset: 800 });
      marker.bindPopup(`
        <div style="min-width:200px">
          <div style="font-size:0.7rem;font-weight:700;color:#0ea5e9;text-transform:uppercase">Centro de Evacuados</div>
          <div style="font-size:1.05rem;font-weight:800;margin:2px 0 6px">${c.nombre}</div>
          <div style="font-size:0.8rem;color:#475569">${c.localidad}</div>
          <div style="margin-top:6px;background:#fff3cd;padding:5px 8px;border-radius:5px;font-size:0.8rem">
            <b>${c.familias}</b> familias · <b>${c.personas}</b> personas
          </div>
          <button onclick="seleccionarCentroPorId('${c.id}')"
            style="margin-top:8px;width:100%;background:#0ea5e9;color:#fff;border:none;padding:7px;border-radius:6px;font-weight:700;font-size:0.78rem;cursor:pointer">
            Ver detalle completo
          </button>
        </div>
      `);
      markersCentros.addLayer(marker);
    }
  });
}

function renderSueros(filtroTipo) {
  markersSueros.clearLayers();
  if (!suerosVisibles && !filtroTipo) return;

  SUEROS_CENTROS.forEach(s => {
    if (filtroTipo) {
      if (filtroTipo === 'bivalentes' && !(s.bivalentes > 0)) return;
      if (filtroTipo === 'polivalentes' && !(s.polivalentes > 0)) return;
      if (filtroTipo === 'escorpionicos' && !(s.escorpionicos > 0)) return;
    }
    if (!s.lat || !s.lng) return;

    const marker = L.marker([s.lat, s.lng], { icon: ICON_SUERO, zIndexOffset: 600 });
    marker.bindPopup(`
      <div style="min-width:210px">
        <div style="font-size:0.7rem;font-weight:700;color:#d97706;text-transform:uppercase">Stock de Sueros</div>
        <div style="font-size:1rem;font-weight:800;margin:2px 0 6px">${s.nombre}</div>
        <div style="font-size:0.8rem;color:#475569">${s.localidad} · ${s.telefono||''}</div>
        <div style="margin-top:8px;font-size:0.8rem;line-height:1.5">
          <b>Bivalentes:</b> ${s.bivalentes || 0}<br>
          <b>Polivalentes:</b> ${s.polivalentes || 0}<br>
          <b>Antiescorpiónicos:</b> ${s.escorpionicos || 0}
        </div>
      </div>
    `);
    markersSueros.addLayer(marker);
  });

  if (suerosVisibles || filtroTipo) {
    if (!map.hasLayer(markersSueros)) map.addLayer(markersSueros);
  } else {
    map.removeLayer(markersSueros);
  }
}

function seleccionarCentro(c) {
  const sec = document.getElementById('detalleCentro');
  sec.classList.remove('hidden');
  setText('detalleTitulo', c.nombre);
  setText('detalleSubtitulo', `${c.localidad} · Responsable: ${c.responsable || '—'} · Parte ${c.fechaParte || '—'}`);

  const cont = document.getElementById('detalleContenido');
  cont.innerHTML = `
    <div class="bg-slate-50 rounded-xl p-3 border border-slate-100">
      <p class="text-xs text-slate-500 uppercase font-semibold">Familias</p>
      <p class="text-2xl font-extrabold">${c.familias}</p>
    </div>
    <div class="bg-slate-50 rounded-xl p-3 border border-slate-100">
      <p class="text-xs text-slate-500 uppercase font-semibold">Personas</p>
      <p class="text-2xl font-extrabold">${c.personas}</p>
    </div>
    <div class="bg-slate-50 rounded-xl p-3 border border-slate-100">
      <p class="text-xs text-slate-500 uppercase font-semibold">Niños 0-5 / 6-17</p>
      <p class="text-xl font-bold">${c.ninos || 0} / ${c.adolescentes || 0}</p>
    </div>
    <div class="bg-slate-50 rounded-xl p-3 border border-slate-100">
      <p class="text-xs text-slate-500 uppercase font-semibold">Adultos / Mayores</p>
      <p class="text-xl font-bold">${c.adultos || 0} / ${c.mayores || 0}</p>
    </div>
    <div class="bg-slate-50 rounded-xl p-3 border border-slate-100 col-span-2">
      <p class="text-xs text-slate-500 uppercase font-semibold">Atención sanitaria</p>
      <p class="text-sm mt-1">Consultas: <b>${c.consultas||0}</b> · Enfermería: <b>${c.enfermeria||0}</b> · Urgencias: <b>${c.urgencias||0}</b> · Traslados: <b>${c.traslados||0}</b></p>
    </div>
    <div class="bg-slate-50 rounded-xl p-3 border border-slate-100 col-span-2">
      <p class="text-xs text-slate-500 uppercase font-semibold">Problemas de salud detectados</p>
      <p class="text-sm mt-1">${c.problemas || 'Sin registrar'}</p>
      ${c.observaciones ? `<p class="text-xs text-slate-500 mt-1">${c.observaciones}</p>` : ''}
    </div>
  `;

  if (c.lat && c.lng) {
    map.flyTo([c.lat, c.lng], 13, { duration: 0.7 });
  }
}

function seleccionarCentroPorId(id) {
  const c = CENTROS_EVACUADOS.find(x => x.id === id);
  if (c) seleccionarCentro(c);
}
window.seleccionarCentroPorId = seleccionarCentroPorId;

async function cargarCapaRegiones() {
  try {
    const res = await fetch('regiones_sanitarias.json');
    if (!res.ok) return;
    const geo = await res.json();
    regionesLayer = L.geoJSON(geo, {
      style: { color: '#0ea5e9', weight: 2, opacity: 0.7, fillOpacity: 0.04, dashArray: '4 4' }
    });
    if (regionesVisibles) regionesLayer.addTo(map);
  } catch(e) {}
}

async function cargarCapaDepartamentos() {
  try {
    const res = await fetch('corrientes.json');
    if (!res.ok) return;
    const geo = await res.json();
    deptosLayer = L.geoJSON(geo, {
      style: { color: '#64748b', weight: 1, opacity: 0.5, fillOpacity: 0.03 },
      onEachFeature: (f, layer) => {
        const name = f.properties?.nam || f.properties?.fna || '';
        if (name) layer.bindTooltip(name, { permanent: false, direction: 'center', className: 'dept-tooltip' });
      }
    });
  } catch(e) {}
}

function exportarExcel() {
  if (typeof XLSX === 'undefined') {
    alert('No se pudo cargar la librería de exportación.');
    return;
  }
  const filas = CENTROS_EVACUADOS.map(c => ({
    'Centro': c.nombre,
    'Localidad': c.localidad,
    'Región': c.region,
    'Familias': c.familias,
    'Personas': c.personas,
    'Niños 0-5': c.ninos,
    'Adolescentes 6-17': c.adolescentes,
    'Adultos 18-59': c.adultos,
    'Mayores +60': c.mayores,
    'Embarazadas': c.embarazadas,
    'Discapacidad': c.discapacidad,
    'Consultas': c.consultas,
    'Enfermería': c.enfermeria,
    'Urgencias': c.urgencias,
    'Traslados': c.traslados,
    'Problemas de salud': c.problemas,
    'Responsable': c.responsable,
    'Contacto': c.contacto,
    'Fecha parte': c.fechaParte
  }));
  const ws = XLSX.utils.json_to_sheet(filas);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Centros Evacuados');
  XLSX.writeFile(wb, `Evacuados_Corrientes_${new Date().toISOString().slice(0,10)}.xlsx`);
}

function bindEventos() {
  ['filtroBusqueda','filtroLocalidad','filtroRegion','filtroSuero'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const evt = id === 'filtroBusqueda' ? 'input' : 'change';
    el.addEventListener(evt, () => {
      if (id === 'filtroBusqueda') {
        clearTimeout(window._t);
        window._t = setTimeout(aplicarFiltros, 220);
      } else aplicarFiltros();
    });
  });

  document.getElementById('btnLimpiarFiltros')?.addEventListener('click', () => {
    document.getElementById('filtroBusqueda').value = '';
    document.getElementById('filtroLocalidad').value = '';
    document.getElementById('filtroRegion').value = '';
    document.getElementById('filtroSuero').value = '';
    aplicarFiltros();
  });

  document.getElementById('btnCerrarDetalle')?.addEventListener('click', () => {
    document.getElementById('detalleCentro')?.classList.add('hidden');
  });

  document.getElementById('btnVerTodo')?.addEventListener('click', () => {
    map.flyTo([-28.5, -57.8], window.innerWidth < 640 ? 6 : 7);
  });

  document.getElementById('btnToggleRegiones')?.addEventListener('click', () => {
    regionesVisibles = !regionesVisibles;
    if (regionesLayer) {
      if (regionesVisibles) map.addLayer(regionesLayer);
      else map.removeLayer(regionesLayer);
    }
    document.getElementById('btnToggleRegiones')?.classList.toggle('layer-active', regionesVisibles);
  });

  document.getElementById('btnToggleDeptos')?.addEventListener('click', () => {
    deptosVisibles = !deptosVisibles;
    if (deptosLayer) {
      if (deptosVisibles) map.addLayer(deptosLayer);
      else map.removeLayer(deptosLayer);
    }
    document.getElementById('btnToggleDeptos')?.classList.toggle('layer-active', deptosVisibles);
  });

  document.getElementById('btnToggleSueros')?.addEventListener('click', () => {
    suerosVisibles = !suerosVisibles;
    renderSueros(document.getElementById('filtroSuero')?.value || '');
    document.getElementById('btnToggleSueros')?.classList.toggle('layer-active', suerosVisibles);
  });

  document.getElementById('btnExportExcel')?.addEventListener('click', exportarExcel);
  document.getElementById('btnRefresh')?.addEventListener('click', async () => {
    actualizarKPIs();
    await cargarRiosEnVivo();   // vuelve a pedir datos en vivo a Apps Script
    aplicarFiltros();
  });

  // Estado inicial botones
  document.getElementById('btnToggleRegiones')?.classList.toggle('layer-active', regionesVisibles);
}
