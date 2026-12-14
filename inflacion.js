// ============================================================
//  MÓDULO INFLACIÓN — Mayorista Emanuel
//  Resumen (último dato + 12 meses) + Tabla histórica +
//  Calculadora acumulada + Simulador precio
// ============================================================

let inflacionData = [];

// ── Cargar datos ─────────────────────────────────────────────
async function cargarInflacion() {
  if (inflacionData.length) return inflacionData;
  const r = await fetch("inflacion.json?v=" + Date.now());
  inflacionData = await r.json();
  return inflacionData;
}

// ── Abrir modal ───────────────────────────────────────────────
async function abrirModalInflacion() {
  const modal = document.getElementById("modalInflacion");
  modal.style.display = "flex";
  const data = await cargarInflacion();
  renderResumenInflacion(data);
  renderTablaInflacion(data);
  poblarSelects(data);
}

document.getElementById("btnInflacion")
  .addEventListener("click", abrirModalInflacion);

document.getElementById("btnCerrarInflacion")
  .addEventListener("click", () => {
    document.getElementById("modalInflacion").style.display = "none";
  });

// ── Tabs ──────────────────────────────────────────────────────
document.querySelectorAll(".tab-inf").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-inf").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".inf-panel").forEach(p => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById("panel-" + btn.dataset.panel).classList.add("active");
  });
});

// ── 1. RESUMEN: ÚLTIMO DATO + 12 MESES ────────────────────────
const MESES_CORTO = ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
const MESES_LARGO = ["enero","febrero","marzo","abril","mayo","junio","julio",
                     "agosto","septiembre","octubre","noviembre","diciembre"];

const fmtInf  = v => v.toFixed(1).replace(".", ",");
const signoInf = v => (v > 0.04 ? "+" : v < -0.04 ? "−" : "") + fmtInf(Math.abs(v));
const compInf = arr => (arr.reduce((x, v) => x * (1 + v / 100), 1) - 1) * 100;

const ICONO_BAJA = `<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 10L1.5 3h9z" fill="currentColor"/></svg>`;
const ICONO_SUBE = `<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 2l4.5 7h-9z" fill="currentColor"/></svg>`;

let infSerie   = [];     // [{ i: índice de mes 0-11, y: "2026", v: 1.7 }]
let infVista   = "ult";  // "ult" = últimos 12 meses, o un año: "2025"
let infVentana = [];     // índices de infSerie que muestra el gráfico

// "Ago-26" / "may-26" → { i: 7, y: "2026" }
function prepararSerie(data) {
  return data
    .map(({ mes, ipc }) => {
      const [m, a] = String(mes).trim().toLowerCase().split("-");
      return { i: MESES_CORTO.indexOf((m || "").slice(0, 3)), y: "20" + String(a || "").slice(-2), v: Number(ipc) };
    })
    .filter(d => d.i >= 0 && !isNaN(d.v));
}

const valoresAnio = (y, hastaMes = 11) =>
  infSerie.filter(d => d.y === y && d.i <= hastaMes).map(d => d.v);

function renderResumenInflacion(data) {
  infSerie = prepararSerie(data);
  const cont = document.getElementById("infResumen");

  if (infSerie.length < 2) {
    cont.innerHTML = `<p class="infd-vacio">Cargá al menos dos meses en inflacion.json para ver el resumen.</p>`;
    return;
  }

  cont.innerHTML = `
    <div class="infd-hero">
      <h3 class="infd-titulo" id="infdTitulo"></h3>
      <div class="infd-valor" id="infdValor"></div>
      <div class="infd-meta">
        <span class="infd-chip" id="infdChip"></span>
        <span class="infd-sub" id="infdSub"></span>
      </div>
    </div>
    <div class="infd-chart" id="infdChart"></div>
    <div class="infd-stats" id="infdStats"></div>
  `;

  // Un solo listener para barras, años y botones de vista
  document.getElementById("infdChart").addEventListener("click", e => {
    const col = e.target.closest(".infd-col");
    if (col) { seleccionarMesInflacion(Number(col.dataset.idx)); return; }
    const vista = e.target.closest("[data-vista]");
    if (vista && vista.dataset.vista !== infVista) cambiarVistaInflacion(vista.dataset.vista);
  });

  cambiarVistaInflacion("ult");
}

function cambiarVistaInflacion(vista) {
  const n = infSerie.length;
  const ventana = vista === "ult"
    ? Array.from({ length: Math.min(12, n) }, (_, k) => n - Math.min(12, n) + k)
    : infSerie.map((d, i) => (d.y === vista ? i : -1)).filter(i => i >= 0);
  if (!ventana.length) return;

  infVista = vista;
  infVentana = ventana;

  const win  = ventana.map(i => infSerie[i]);
  const top  = Math.max(4, Math.ceil(Math.max(...win.map(d => d.v))));
  const prom = win.reduce((a, d) => a + d.v, 0) / win.length;
  const cols = `grid-template-columns: repeat(${win.length}, minmax(0, 1fr))`;

  // Botones de vista: últimos 12 meses + cada año (del más nuevo al más viejo)
  const anios = [...new Set(infSerie.map(d => d.y))].reverse();
  const vistas = [{ id: "ult", txt: "Últimos 12 meses" }, ...anios.map(y => ({ id: y, txt: y }))]
    .map(v => `<button type="button" class="infd-vista${v.id === vista ? " activa" : ""}"
                 data-vista="${v.id}" aria-pressed="${v.id === vista}">${v.txt}</button>`).join("");

  // Eje Y y líneas de fondo
  let ticks = "", lineas = "";
  for (let t = 0; t <= top; t++) {
    const p = 1 - t / top;
    ticks  += `<span class="infd-tick" style="--p:${p}">${t}</span>`;
    lineas += `<span class="infd-linea" style="--p:${p}"></span>`;
  }

  const barras = win.map((d, k) => `
    <button type="button" class="infd-col" data-idx="${ventana[k]}" aria-pressed="false"
            aria-label="${MESES_LARGO[d.i]} ${d.y}: ${fmtInf(d.v)}%">
      <span class="infd-val">${fmtInf(d.v)}</span>
      <span class="infd-barra" style="--p:${Math.max(d.v / top, 0.02)}; animation-delay:${k * 45}ms"></span>
    </button>`).join("");

  const meses = win.map((d, k) =>
    `<span class="infd-mes" data-idx="${ventana[k]}">${MESES_CORTO[d.i].toUpperCase()}</span>`).join("");

  // Franjas de año (clicables: abren la vista de ese año)
  const grupos = [];
  win.forEach(d => {
    const g = grupos[grupos.length - 1];
    if (g && g.y === d.y) g.n++; else grupos.push({ y: d.y, n: 1 });
  });
  const franjas = grupos.map(g => `
    <button type="button" class="infd-anio" data-y="${g.y}" data-vista="${g.y}"
            style="grid-column: span ${g.n}" title="Ver ${g.y} completo">${g.y}</button>`).join("");

  const tituloProm = vista === "ult" ? "Promedio 12 meses" : "Promedio " + vista;

  document.getElementById("infdChart").innerHTML = `
    <div class="infd-chart-head">
      <div class="infd-vistas">${vistas}</div>
      <span class="infd-prom-ley"><i></i>${tituloProm} ${fmtInf(prom)}%</span>
    </div>
    <div class="infd-plot">
      <div class="infd-eje">${ticks}</div>
      <div class="infd-area">
        <div class="infd-barras">
          ${lineas}
          <span class="infd-prom" style="--p:${1 - prom / top}"></span>
          ${barras}
        </div>
        <div class="infd-meses" style="${cols}">${meses}</div>
        <div class="infd-anios" style="${cols}">${franjas}</div>
      </div>
    </div>
  `;

  seleccionarMesInflacion(ventana[ventana.length - 1]);
}

function seleccionarMesInflacion(idx) {
  const s    = infSerie[idx];
  const prev = infSerie[idx - 1];
  const esUltimo = idx === infSerie.length - 1;
  const cont = document.getElementById("infResumen");

  // Marcar barra, mes y año seleccionados
  cont.querySelectorAll(".infd-col").forEach(b => {
    const on = Number(b.dataset.idx) === idx;
    b.classList.toggle("activa", on);
    b.setAttribute("aria-pressed", on);
  });
  cont.querySelectorAll(".infd-mes").forEach(m =>
    m.classList.toggle("activa", Number(m.dataset.idx) === idx));
  cont.querySelectorAll(".infd-anio").forEach(a =>
    a.classList.toggle("activa", a.dataset.y === s.y));

  // Encabezado grande
  const mesCorto = MESES_CORTO[s.i].charAt(0).toUpperCase() + MESES_CORTO[s.i].slice(1);
  document.getElementById("infdTitulo").textContent =
    "Inflación de " + MESES_LARGO[s.i] + (esUltimo ? "" : " " + s.y);
  document.getElementById("infdValor").textContent = fmtInf(s.v) + "%";
  document.getElementById("infdSub").textContent =
    esUltimo ? "Último dato cargado" : "Dato de " + mesCorto + "-" + s.y.slice(2);

  // Variación contra el mes anterior
  const chip = document.getElementById("infdChip");
  if (prev) {
    const diff = s.v - prev.v;
    chip.style.display = "";
    chip.className = "infd-chip " + (diff > 0.04 ? "sube" : diff < -0.04 ? "baja" : "");
    chip.innerHTML = Math.abs(diff) <= 0.04
      ? `Igual que ${MESES_LARGO[prev.i]}`
      : `${diff > 0 ? ICONO_SUBE : ICONO_BAJA} ${fmtInf(Math.abs(diff))} pp vs ${MESES_LARGO[prev.i]}`;
  } else {
    chip.style.display = "none";
  }

  // Tarjetas
  const py  = String(Number(s.y) - 1);
  const ppy = String(Number(s.y) - 2);

  const ytd    = compInf(valoresAnio(s.y, s.i));
  const pyVals = valoresAnio(py, s.i);
  const pyYtd  = pyVals.length === s.i + 1 ? compInf(pyVals) : null;

  const inter     = idx >= 11 ? compInf(infSerie.slice(idx - 11, idx + 1).map(d => d.v)) : null;
  const interPrev = idx >= 12 ? compInf(infSerie.slice(idx - 12, idx).map(d => d.v)) : null;

  const pyTodo  = valoresAnio(py);
  const ppyTodo = valoresAnio(ppy);

  const tarjeta = (label, valor, clsValor, nota, clsNota) => `
    <div class="infd-card">
      <div class="infd-card-label">${label}</div>
      <div class="infd-card-valor ${clsValor}">${valor}</div>
      ${nota ? `<div class="infd-card-nota ${clsNota}">${nota}</div>` : ""}
    </div>`;

  document.getElementById("infdStats").innerHTML =
    tarjeta(
      s.i === 11 ? `Total ${s.y}` : `Acumulado ${s.y} a ${MESES_LARGO[s.i]}`,
      fmtInf(ytd) + "%", "oro",
      pyYtd === null ? "" : `${signoInf(ytd - pyYtd)} pp vs mismo período ${py}`,
      pyYtd !== null && ytd > pyYtd ? "mal" : "bien"
    ) +
    tarjeta(
      "Interanual (12 meses)",
      inter === null ? "—" : fmtInf(inter) + "%", "",
      interPrev === null ? "" : `${signoInf(inter - interPrev)} pp vs mes anterior`,
      interPrev !== null && inter > interPrev ? "mal" : "bien"
    ) +
    tarjeta(
      pyTodo.length === 12 ? `Total ${py}` : pyTodo.length ? `${py} (${pyTodo.length} meses)` : `Año ${py}`,
      pyTodo.length ? fmtInf(compInf(pyTodo)) + "%" : "Sin datos", "suave",
      ppyTodo.length === 12 ? `En ${ppy} fue ${fmtInf(compInf(ppyTodo))}%` : "",
      ""
    );
}

// ── 2. TABLA HISTÓRICA (detalle mes a mes) ────────────────────
function renderTablaInflacion(data) {
  const tbody = document.getElementById("infTablaBody");
  tbody.innerHTML = "";

  let acum = 1;
  let anioActual = null;

  data.forEach(({ mes, ipc }, i) => {
    const anio = mes.split("-")[1];

    // Reinicia el acumulado cuando cambia el año (cada enero)
    if (anio !== anioActual) {
      acum = 1;
      anioActual = anio;
    }
    acum *= (1 + ipc / 100);

    // Diciembre (o el último mes cargado) muestra el total del año en negrita
    const esCierre = mes.toLowerCase().startsWith("dic") || i === data.length - 1;

    const tr = document.createElement("tr");
    const cls = ipc >= 5 ? "inf-alta" : ipc >= 3 ? "inf-media" : "inf-baja";
    tr.innerHTML = `
      <td class="mes-label">${mes}</td>
      <td class="${cls}">${ipc.toFixed(1)}%</td>
      <td${esCierre ? ' style="font-weight:700"' : ""}>${((acum - 1) * 100).toFixed(1)}%</td>
    `;
    tbody.appendChild(tr);
  });
}

// ── Poblar selects ────────────────────────────────────────────
function poblarSelects(data) {
  ["calcDesde","calcHasta","simDesde"].forEach(id => {
    const sel = document.getElementById(id);
    sel.innerHTML = "";
    data.forEach(({ mes }, i) => {
      const opt = document.createElement("option");
      opt.value = i;
      opt.textContent = mes;
      sel.appendChild(opt);
    });
  });
  document.getElementById("calcDesde").value = 0;
  document.getElementById("calcHasta").value = inflacionData.length - 1;
  document.getElementById("simDesde").value  = inflacionData.length - 1;
}

// ── 3. CALCULADORA ACUMULADA ──────────────────────────────────
document.getElementById("btnCalcular").addEventListener("click", () => {
  const desde = parseInt(document.getElementById("calcDesde").value);
  const hasta  = parseInt(document.getElementById("calcHasta").value);
  if (desde >= hasta) {
    document.getElementById("calcResultado").innerHTML =
      `<span style="color:#ff1744">⚠️ El mes de inicio debe ser anterior al mes final.</span>`;
    return;
  }
  const slice = inflacionData.slice(desde, hasta + 1);
  const acum  = slice.reduce((acc, { ipc }) => acc * (1 + ipc / 100), 1) - 1;
  const meses = slice.length;
  const d = inflacionData[desde].mes;
  const h = inflacionData[hasta].mes;

  document.getElementById("calcResultado").innerHTML = `
    <div class="calc-result-box">
      <div class="calc-result-row">
        <span>Período</span>
        <strong>${d} → ${h} (${meses} meses)</strong>
      </div>
      <div class="calc-result-row">
        <span>Inflación acumulada</span>
        <strong class="inf-alta">${(acum * 100).toFixed(2)}%</strong>
      </div>
      <div class="calc-result-row">
        <span>Promedio mensual</span>
        <strong>${(acum * 100 / meses).toFixed(2)}%</strong>
      </div>
      <div class="calc-result-row">
        <span>Ejemplo: $1.000 en ${d}</span>
        <strong>→ $${(1000 * (1 + acum)).toLocaleString("es-AR", {minimumFractionDigits:2})} en ${h}</strong>
      </div>
    </div>
  `;
});

// ── 4. SIMULADOR DE PRECIO ────────────────────────────────────
document.getElementById("btnSimular").addEventListener("click", () => {
  const precio  = parseFloat(document.getElementById("simPrecio").value.replace(",","."));
  const desde   = parseInt(document.getElementById("simDesde").value);
  const meses3  = parseInt(document.getElementById("simMeses").value) || 3;

  if (!precio || isNaN(precio)) {
    document.getElementById("simResultado").innerHTML =
      `<span style="color:#ff1744">⚠️ Ingresá un precio válido.</span>`;
    return;
  }

  // Promedio de los últimos N meses disponibles como base
  const ultimos = inflacionData.slice(-6);
  const promMensual = ultimos.reduce((a, d) => a + d.ipc, 0) / ultimos.length;

  // Proyección compuesta
  let rows = "";
  let precioAcum = precio;
  for (let i = 1; i <= meses3; i++) {
    precioAcum *= (1 + promMensual / 100);
    const mesLabel = i === 1 ? "1 mes" : `${i} meses`;
    rows += `
      <div class="calc-result-row">
        <span>En ${mesLabel}</span>
        <strong>$${precioAcum.toLocaleString("es-AR", {minimumFractionDigits:2})}</strong>
      </div>`;
  }

  const aumento = ((precioAcum / precio - 1) * 100).toFixed(1);
  document.getElementById("simResultado").innerHTML = `
    <div class="calc-result-box">
      <div class="calc-result-row">
        <span>Precio actual</span>
        <strong>$${precio.toLocaleString("es-AR", {minimumFractionDigits:2})}</strong>
      </div>
      <div class="calc-result-row">
        <span>Inflación mensual promedio (últ. 6 meses)</span>
        <strong>${promMensual.toFixed(2)}%</strong>
      </div>
      ${rows}
      <div class="calc-result-row">
        <span>Aumento total estimado</span>
        <strong class="inf-alta">+${aumento}%</strong>
      </div>
    </div>
  `;
});