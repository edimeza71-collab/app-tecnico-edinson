// ==========================================
// 1. SERVICE WORKER Y ESTADO OFFLINE
// ==========================================
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((err) => {
      console.warn("Service Worker no registrado:", err);
    });
  });
}

function updateOnlineStatus() {
  const badge = document.getElementById("offline-badge");
  if (!badge) return;
  if (navigator.onLine) {
    badge.textContent = "Offline Ready";
    badge.style.color = "#22c55e";
  } else {
    badge.textContent = "Modo Offline";
    badge.style.color = "#f59e0b";
  }
}

window.addEventListener("online", updateOnlineStatus);
window.addEventListener("offline", updateOnlineStatus);

// ==========================================
// 2. NAVEGACIÓN ENTRE LOS 3 BLOQUES
// ==========================================
function initNavigation() {
  const buttons = document.querySelectorAll(".nav-btn");
  const views = document.querySelectorAll(".view");

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.dataset.target;

      buttons.forEach((b) => b.classList.remove("active"));
      views.forEach((v) => v.classList.remove("active"));

      btn.classList.add("active");
      document.getElementById(targetId).classList.add("active");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });
}

// ==========================================
// 3. BLOQUE 1: CHECKLIST UNIVERSAL
// ==========================================
const CHECKLIST_STORAGE_KEY = "edinson_checklist_state";

async function initChecklist() {
  try {
    const res = await fetch("data/checklist.json");
    const data = await res.json();

    const select = document.getElementById("select-arquitectura");
    select.innerHTML = data.arquitecturas
      .map((a) => `<option value="${a.id}">${a.nombre}</option>`)
      .join("");

    const saved = JSON.parse(localStorage.getItem(CHECKLIST_STORAGE_KEY) || "{}");
    const container = document.getElementById("checklist-container");

    function updateProgress() {
      const total = data.pasos.length;
      const done = data.pasos.filter((p) => saved[p.id]).length;
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;

      document.getElementById("checklist-progress").style.width = `${pct}%`;
      document.getElementById("checklist-counter").textContent = `${done} / ${total} completados`;
    }

    function renderSteps() {
      container.innerHTML = data.pasos
        .map((paso) => {
          const isChecked = !!saved[paso.id];
          return `
            <label class="check-item ${isChecked ? "done" : ""}" data-id="${paso.id}">
              <input type="checkbox" ${isChecked ? "checked" : ""} />
              <div>
                <div class="check-title">${paso.titulo}</div>
                <div class="check-detail">${paso.detalle}</div>
                <div class="alert-box">⚠ ${paso.alerta}</div>
              </div>
            </label>
          `;
        })
        .join("");

      container.querySelectorAll(".check-item").forEach((item) => {
        const checkbox = item.querySelector('input[type="checkbox"]');
        checkbox.addEventListener("change", () => {
          const id = item.dataset.id;
          saved[id] = checkbox.checked;
          item.classList.toggle("done", checkbox.checked);
          localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(saved));
          updateProgress();
        });
      });

      updateProgress();
    }

    document.getElementById("btn-reset-checklist").addEventListener("click", () => {
      Object.keys(saved).forEach((k) => delete saved[k]);
      localStorage.removeItem(CHECKLIST_STORAGE_KEY);
      renderSteps();
    });

    renderSteps();
  } catch (err) {
    console.error("Error cargando checklist:", err);
  }
}

// ==========================================
// 4. BLOQUE 2: BASE DE DATOS POR MARCAS
// ==========================================
let marcasIndex = [];
let selectedMarca = "Todas";

function formatLabel(key) {
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (l) => l.toUpperCase());
}

async function initMarcas() {
  try {
    const res = await fetch("data/marcas/index.json");
    marcasIndex = await res.json();

    renderMarcaFolders();
    applyMarcasFilter();

    const searchInput = document.getElementById("search-marcas");
    searchInput.addEventListener("input", applyMarcasFilter);

    document.getElementById("btn-back-marcas").addEventListener("click", () => {
      document.getElementById("marca-detail-view").classList.add("hidden");
      document.getElementById("marcas-list-view").classList.remove("hidden");
    });
  } catch (err) {
    console.error("Error cargando índice de marcas:", err);
  }
}

function renderMarcaFolders() {
  const container = document.getElementById("marcas-container");
  let folderBar = document.getElementById("marcas-folder-bar");

  if (!folderBar) {
    folderBar = document.createElement("div");
    folderBar.id = "marcas-folder-bar";
    folderBar.className = "chip-row";
    folderBar.style.marginBottom = "12px";
    container.parentNode.insertBefore(folderBar, container);
  }

  const marcasUnicas = ["Todas", ...new Set(marcasIndex.map((m) => m.marca))];

  folderBar.innerHTML = marcasUnicas
    .map((marca) => {
      const count =
        marca === "Todas"
          ? marcasIndex.length
          : marcasIndex.filter((m) => m.marca === marca).length;
      const activeClass = selectedMarca === marca ? "active" : "";
      return `<button type="button" class="chip ${activeClass}" data-marca="${marca}">📁 ${marca} (${count})</button>`;
    })
    .join("");

  folderBar.querySelectorAll(".chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedMarca = btn.dataset.marca;
      renderMarcaFolders();
      applyMarcasFilter();
    });
  });
}

function applyMarcasFilter() {
  const searchInput = document.getElementById("search-marcas");
  const q = (searchInput ? searchInput.value : "").toLowerCase().trim();

  const filtered = marcasIndex.filter((m) => {
    const matchMarca = selectedMarca === "Todas" || m.marca === selectedMarca;
    const matchText =
      (m.marca || "").toLowerCase().includes(q) ||
      (m.modelo || "").toLowerCase().includes(q) ||
      (m.arquitectura || "").toLowerCase().includes(q);
    return matchMarca && matchText;
  });

  renderMarcasList(filtered);
}

function renderMarcasList(lista) {
  const container = document.getElementById("marcas-container");

  if (!lista.length) {
    container.innerHTML = `<div class="card">No se encontraron modelos con ese filtro.</div>`;
    return;
  }

  container.innerHTML = lista
    .map((item) => {
      const subInfo = [item.arquitectura, item.refrigerante].filter(Boolean).join(" · ");
      return `
      <div class="marca-card" data-file="${item.archivo}">
        <span class="marca-tag">${item.marca}</span>
        <div class="check-title">${item.modelo}</div>
        ${subInfo ? `<div class="check-detail">${subInfo}</div>` : ""}
      </div>
    `;
    })
    .join("");

  container.querySelectorAll(".marca-card").forEach((card) => {
    card.addEventListener("click", () => openMarcaDetail(card.dataset.file));
  });
}

async function openMarcaDetail(filePath) {
  const container = document.getElementById("marca-detail-content");
  try {
    const res = await fetch(filePath);
    if (!res.ok) throw new Error(`No se encontró el archivo (${res.status})`);
    const data = await res.json();

    document.getElementById("marcas-list-view").classList.add("hidden");
    document.getElementById("marca-detail-view").classList.remove("hidden");

    const placasHtml = data.placas
      ? Object.entries(data.placas)
          .map(
            ([k, v]) =>
              `<div class="spec-box"><small>Placa ${formatLabel(k)}</small><strong>${v}</strong></div>`
          )
          .join("")
      : "";

    const modosHtml = data.modos_servicio
      ? `
        <div class="card">
          <div class="check-title">Modos de Servicio</div>
          ${Object.entries(data.modos_servicio)
            .map(
              ([k, v]) =>
                `<div class="info-box"><strong>${formatLabel(k)}:</strong> ${v}</div>`
            )
            .join("")}
        </div>
      `
      : "";

    const pruebasHtml =
      Array.isArray(data.pruebas) && data.pruebas.length > 0
        ? `
          <h3 class="sub-title">Puntos de Prueba en Tarjeta</h3>
          <div id="prueba-chips" class="chip-row"></div>
          <div id="prueba-detail-box" class="card"></div>
        `
        : "";

    const componentesHtml = data.componentes_clave
      ? `
        <div class="card">
          <div class="check-title">Componentes Clave</div>
          ${Object.entries(data.componentes_clave)
            .map(
              ([k, v]) =>
                `<div class="info-box"><strong>${formatLabel(k)}:</strong> ${v}</div>`
            )
            .join("")}
        </div>
      `
      : "";

    const erroresHtml = data.codigos_error
      ? `
        <div class="card">
          <div class="check-title">Códigos de Error</div>
          ${Object.entries(data.codigos_error)
            .map(
              ([k, v]) =>
                `<div class="point-row"><div style="font-weight:700;">${k}</div><div class="point-val">${v}</div></div>`
            )
            .join("")}
        </div>
      `
      : "";

    const ledHtml = data.led_inverter_compresor
      ? `
        <div class="card">
          <div class="check-title">Parpadeos LED Inverter (Compresor)</div>
          ${Object.entries(data.led_inverter_compresor)
            .map(
              ([k, v]) =>
                `<div class="point-row"><div style="font-weight:700;">${formatLabel(k)}</div><div class="point-val">${v}</div></div>`
            )
            .join("")}
        </div>
      `
      : "";

    container.innerHTML = `
      <div class="card">
        <span class="marca-tag">${data.marca || ""}</span>
        <h3 style="margin-bottom: 8px;">${data.modelo || ""}</h3>
        <div class="spec-grid">
          ${placasHtml}
          ${data.compresor ? `<div class="spec-box"><small>Compresor</small><strong>${data.compresor}</strong></div>` : ""}
          ${data.refrigerante ? `<div class="spec-box"><small>Refrigerante</small><strong>${data.refrigerante}</strong></div>` : ""}
        </div>
        ${data.sensor_tipo ? `<div class="info-box"><strong>Sensores:</strong> ${data.sensor_tipo}</div>` : ""}
      </div>

      ${modosHtml}
      ${pruebasHtml}
      ${componentesHtml}
      ${erroresHtml}
      ${ledHtml}
    `;

    if (Array.isArray(data.pruebas) && data.pruebas.length > 0) {
      const chipsBox = document.getElementById("prueba-chips");
      const detailBox = document.getElementById("prueba-detail-box");

      function renderPrueba(index) {
        const prueba = data.pruebas[index];
        chipsBox.querySelectorAll(".chip").forEach((c, i) => {
          c.classList.toggle("active", i === index);
        });

        detailBox.innerHTML = `
          <div class="check-title">${prueba.titulo}</div>
          <div class="spec-grid">
            <div class="spec-box"><small>Escala Multímetro</small><strong>${prueba.escala}</strong></div>
            <div class="spec-box"><small>Rango Normal</small><strong>${prueba.lectura_normal}</strong></div>
          </div>
          <div style="margin: 10px 0;">
            ${prueba.puntos
              .map(
                (pt) => `
              <div class="point-row">
                <div style="font-weight: 700; font-size: 0.9rem;">${pt.nombre}</div>
                <div class="point-pin">Pines: ${pt.pines}</div>
                <div class="point-val">Esperado: ${pt.esperado}</div>
              </div>
            `
              )
              .join("")}
          </div>
          <div class="alert-box">⚠ ${prueba.alerta}</div>
        `;
      }

      chipsBox.innerHTML = data.pruebas
        .map(
          (p, i) =>
            `<button type="button" class="chip ${i === 0 ? "active" : ""}" data-idx="${i}">${p.titulo.split("(")[0].trim()}</button>`
        )
        .join("");

      chipsBox.querySelectorAll(".chip").forEach((chip) => {
        chip.addEventListener("click", () => renderPrueba(Number(chip.dataset.idx)));
      });

      renderPrueba(0);
    }
  } catch (err) {
    console.error("Error cargando detalle de marca:", err);
    document.getElementById("marcas-list-view").classList.add("hidden");
    document.getElementById("marca-detail-view").classList.remove("hidden");
    container.innerHTML = `<div class="card"><div class="alert-box">⚠ Error al abrir la ficha: ${err.message}</div></div>`;
  }
}

// ==========================================
// 5. BLOQUE 3: GASES Y SISTEMA SELLADO
// ==========================================
async function initGases() {
  try {
    const res = await fetch("data/gases.json");
    const data = await res.json();

    const selector = document.getElementById("gases-selector");
    const detailCard = document.getElementById("gas-detail-card");
    const matrizBox = document.getElementById("matriz-container");

    function renderGas(index) {
      const gas = data.refrigerantes[index];
      selector.querySelectorAll(".chip").forEach((c, i) => {
        c.classList.toggle("active", i === index);
      });

      detailCard.innerHTML = `
        <div class="check-title">${gas.nombre}</div>
        <div class="check-detail">${gas.uso}</div>
        <div class="spec-grid">
          <div class="spec-box"><small>Presión Estática</small><strong>${gas.estatica}</strong></div>
          <div class="spec-box"><small>Presión de Baja</small><strong>${gas.baja}</strong></div>
          <div class="spec-box"><small>Aceite</small><strong>${gas.aceite}</strong></div>
          <div class="spec-box"><small>Método de Carga</small><strong>${gas.carga}</strong></div>
        </div>
        <div class="alert-box">⚠ ${gas.alerta}</div>
      `;
    }

    selector.innerHTML = data.refrigerantes
      .map(
        (g, i) =>
          `<button type="button" class="chip ${i === 0 ? "active" : ""}" data-idx="${i}">${g.id}</button>`
      )
      .join("");

    selector.querySelectorAll(".chip").forEach((chip) => {
      chip.addEventListener("click", () => renderGas(Number(chip.dataset.idx)));
    });

    if (data.refrigerantes.length > 0) {
      renderGas(0);
    }

    matrizBox.innerHTML = data.matriz_fallas
      .map(
        (f) => `
      <div class="card">
        <div class="check-title">${f.falla}</div>
        <div class="spec-grid">
          <div class="spec-box"><small>Presión</small><strong>${f.presion}</strong></div>
          <div class="spec-box"><small>Amperaje</small><strong>${f.amperaje}</strong></div>
        </div>
        <div class="check-detail" style="margin-bottom:0;"><strong>Síntoma:</strong> ${f.sintoma}</div>
      </div>
    `
      )
      .join("");
  } catch (err) {
    console.error("Error cargando gases:", err);
  }
}

// ==========================================
// INICIO DE LA APP
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  updateOnlineStatus();
  initNavigation();
  initChecklist();
  initMarcas();
  initGases();
});
