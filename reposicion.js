// ============================================================
// MAYORISTA EMANUEL — reposicion.js
// Abre el panel de Faltantes (sucursales y centro de distribución) dentro de un modal.
// El panel pide su propia clave: cada persona entra con la suya.
// ============================================================

(function () {
  // #faltantes abre la pantalla de Faltantes. Otras opciones:
  //   #faltantes-cd (centro de distribución), #faltantes-comprar, #faltantes-tucuman, etc.
  const PANEL_URL = "https://panel-df.ferreyradaniel052.workers.dev/#faltantes";

  const btnAbrir  = document.getElementById("btnReposicion");
  const modal     = document.getElementById("modalReposicion");
  const btnCerrar = document.getElementById("btnCerrarReposicion");
  const iframe    = document.getElementById("iframeReposicion");
  const loading   = document.getElementById("repoLoading");

  if (!btnAbrir || !modal || !iframe) return; // por si el HTML todavía no se agregó

  let cargado = false;

  function abrir() {
    // Se carga una sola vez: al cerrar y volver a abrir queda donde estaba,
    // sin pedir la clave de nuevo. El panel siempre trae la última versión.
    if (!cargado) {
      loading.style.display = "flex";
      iframe.src = PANEL_URL;
      cargado = true;
    }
    modal.style.display = "flex";
    document.body.style.overflow = "hidden";
  }

  function cerrar() {
    modal.style.display = "none";
    document.body.style.overflow = "";
  }

  // El panel avisa de cuándo son sus datos (solo se acepta si viene del panel)
  const PANEL_ORIGEN = new URL(PANEL_URL).origin;
  const actualizado = document.getElementById("repoActualizado");
  window.addEventListener("message", (e) => {
    if (e.origin !== PANEL_ORIGEN || !e.data || e.data.tipo !== "panel-actualizado" || !actualizado) return;
    const stock = new Date(e.data.stock);
    const fecha = isNaN(stock) ? "" : stock.toLocaleString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit" });
    const hasta = /^\d{4}-\d{2}-\d{2}$/.test(e.data.ventasHasta || "") ? e.data.ventasHasta.split("-").reverse().join("/") : "";
    actualizado.textContent = [fecha && `Última actualización: ${fecha}`, hasta && `Ventas hasta el ${hasta}`].filter(Boolean).join(" · ");
  });

  iframe.addEventListener("load", () => {
    loading.style.display = "none";
  });

  btnAbrir.addEventListener("click", abrir);
  btnCerrar.addEventListener("click", cerrar);

  // Cerrar al hacer click fuera del contenido
  modal.addEventListener("click", (e) => {
    if (e.target === modal) cerrar();
  });

  // Cerrar con Escape
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal.style.display === "flex") cerrar();
  });
})();