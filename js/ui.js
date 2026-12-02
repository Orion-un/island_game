// Интерфейс пользователя: ресурсы и люди, колонизация, переработка и события

let audioCtx = null;

function playTone(freq = 440, dur = 0.14, type = "sine", vol = 0.04) {
  if (!state.sound) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch (_) {}
}

function toast(msg, color = "#1f8a7c") {
  const logEl = document.getElementById("log-strip");
  if (logEl) logEl.textContent = msg;
  const stack = document.getElementById("toast-stack");
  if (!stack) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.style.borderLeftColor = color;
  el.textContent = msg;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    setTimeout(() => el.remove(), 300);
  }, 3800);
}

function formatResList(costObj) {
  if (!costObj) return "Бесплатно";
  const parts = Object.entries(costObj)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => `${v} ${RES_META[k]?.icon || k}`);
  return parts.length ? parts.join(", ") : "Бесплатно";
}

function updateEnvironmentVisuals() {
  const timeBadge = document.getElementById("time-badge") || document.getElementById("clock-badge");
  const weatherBadge = document.getElementById("weather-badge");
  const t = state.timeOfDay || 0;
  if (timeBadge) {
    if (t >= 0.14 && t < 0.58) {
      timeBadge.textContent = t < 0.25 ? "🌅 Рассвет" : "☀️ День";
    } else if (t >= 0.58 && t <= 0.72) {
      timeBadge.textContent = "🌇 Закат";
    } else {
      timeBadge.textContent = "🌙 Ночь";
    }
  }
  if (weatherBadge) {
    const names = { clear: "🌤️ Ясно", fog: "🌫️ Туман", rain: "🌧️ Дождь" };
    weatherBadge.textContent = names[state.weather] || "🌤️ Ясно";
  }
}

function renderTopBar() {
  const bar = document.getElementById("res-bar") || document.getElementById("resource-bar");
  if (!bar) return;
  const rates = calcRates();

  const peoplePill = `
    <span class="res-pill currency" title="Свободные люди для колонизации">
      👥 Свободно: ${state.freePeople || 0}
    </span>`;

  const resPills = Object.entries(RES_META).map(([key, meta]) => {
    const val = Math.floor((state.resources[key] || 0) + 1e-6);
    const rate = rates[key] || 0;
    const sign = rate >= 0 ? "+" : "";
    return `
      <span class="res-pill ${meta.isCurrency ? "currency" : ""}" title="${meta.label}">
        ${meta.icon} ${meta.label}: ${val} (${sign}${rate.toFixed(2)}/с)
      </span>`;
  }).join("");

  bar.innerHTML = peoplePill + resPills;
}

function renderInspector() {
  const panel = document.getElementById("inspector");
  if (!panel) return;
  const isl = ISLAND_DEFS.find(i => i.id === state.selectedIsland);
  if (!isl) {
    panel.classList.add("hidden");
    return;
  }

  const st = state.islands[isl.id];
  const specMeta = RES_META[isl.specialty];
  const proc = SPECIALTY_PROCESSOR[isl.specialty];
  panel.classList.remove("hidden");

  if (!st.unlocked) {
    const idleShip = state.ships.find(s => !s.to);
    panel.innerHTML = `
      <div class="insp-head">
        <div class="insp-title">🌫️ ${isl.name}</div>
        <button class="insp-close" id="btn-close-insp" type="button">✕</button>
      </div>
      <div class="insp-sub">Профиль: <b>${specMeta.icon} ${specMeta.label}</b> · Цех: <b>${proc.icon} ${proc.name}</b>. Отправьте корабль на разведку.</div>
      <div class="action-row">
        <button class="btn btn-accent" id="btn-recon-isl" type="button" ${idleShip && canAfford(isl.unlockCost) ? "" : "disabled"}>
          🧭 Разведать (${formatResList(isl.unlockCost)})
        </button>
      </div>
    `;
    document.getElementById("btn-close-insp")?.addEventListener("click", () => {
      state.selectedIsland = null;
      renderInspector();
    });
    document.getElementById("btn-recon-isl")?.addEventListener("click", () => {
      const shipToSend = state.ships.find(s => !s.to);
      if (!shipToSend || !spend(isl.unlockCost)) return;
      shipToSend.to = isl.id;
      shipToSend.isRecon = true;
      shipToSend.reconTarget = isl.id;
      shipToSend.progress = 0;
      toast(`🧭 ${shipToSend.name} отправился на разведку «${isl.name}»!`);
      saveState();
      renderAll();
    });
    return;
  }

  const livingScore = getIslandLivingScore(isl.id);
  const extCost = getExtractionUpgradeCost(st);
  const livCost = getLivingUpgradeCost(st);
  const procCost = getProcessorUpgradeCost(isl, st);
  const otherColonies = ISLAND_DEFS.filter(o => o.id !== isl.id && state.islands[o.id]?.colonized);
  const growthHint = livingScore < 55
    ? "Рост населения начнётся при уровне жизни от 55% и наличии рыбы"
    : ((st.population || 0) >= 25 ? "Достигнут предел колонии (25 жит.)" : "Население растёт при хорошем уровне жизни");

  panel.innerHTML = `
    <div class="insp-head">
      <div class="insp-title">${specMeta.icon} ${isl.name}</div>
      <button class="insp-close" id="btn-close-insp" type="button">✕</button>
    </div>
    <div class="insp-sub">Добыча: <b>${specMeta.label}</b> · Переработка: <b>${proc.icon} ${proc.name}</b> (${proc.outputLabel})</div>
    <div class="stats-grid">
      <div class="stat-box">Жители<strong>👥 ${st.population || 0} чел.</strong></div>
      <div class="stat-box">Уровень жизни<strong>💚 ${livingScore}% (ур. ${st.livingLv || 1})</strong></div>
      <div class="stat-box">Добыча<strong>${specMeta.icon} Ур. ${st.extractionLv || 1}</strong></div>
      <div class="stat-box">Рост населения<strong>📈 ${Math.floor(st.growthProgress || 0)}%</strong></div>
    </div>
    <div class="section-note">${growthHint}</div>
    <div class="section-block">
      <div class="section-label">Колонизация и переселение (свободно: 👥 ${state.freePeople || 0})</div>
      <div class="action-row">
        <button class="btn btn-accent" id="insp-send-3" type="button" ${(state.freePeople || 0) > 0 ? "" : "disabled"}>+3 жителя</button>
        <button class="btn" id="insp-send-6" type="button" ${(state.freePeople || 0) > 0 ? "" : "disabled"}>+6 жителей</button>
      </div>
      ${otherColonies.length ? `
        <div class="transfer-controls">
          <select id="insp-transfer-sel">${otherColonies.map(o => `<option value="${o.id}">${o.name}</option>`).join("")}</select>
          <button class="btn" id="insp-transfer-2" type="button" ${(st.population || 0) > 1 ? "" : "disabled"}>2 жит. ➔</button>
        </div>` : ""}
    </div>
    <div class="section-block">
      <div class="section-label">Показатели и цех переработки</div>
      <div class="action-row">
        <button class="btn" id="insp-up-ext" type="button" ${st.colonized && canAfford(extCost) ? "" : "disabled"}>⛏️ Добыча (${formatResList(extCost)})</button>
        <button class="btn" id="insp-up-liv" type="button" ${st.colonized && canAfford(livCost) ? "" : "disabled"}>🏡 Жизнь (${formatResList(livCost)})</button>
      </div>
      <div class="action-row">
        <button class="btn btn-accent" id="insp-up-proc" type="button" ${st.colonized && canAfford(procCost) ? "" : "disabled"}>
          ${proc.icon} ${(st.processorLv || 0) === 0 ? "Построить" : "Улучшить"} ${proc.name} ур. ${(st.processorLv || 0) + 1} (${formatResList(procCost)})
        </button>
      </div>
    </div>
    <div class="section-block">
      <div class="section-label">Руины и самоцветы</div>
      <div class="action-row">
        <button class="btn" id="insp-ruin" type="button" ${!st.ruinExcavated && (state.resources.gems || 0) >= 1 ? "" : "disabled"}>
          ${st.ruinExcavated ? "💎 Руины исследованы" : "💎 Исследовать (1 💎 ➔ +2 💎)"}
        </button>
      </div>
    </div>
  `;

  document.getElementById("btn-close-insp")?.addEventListener("click", () => {
    state.selectedIsland = null;
    renderInspector();
  });
  document.getElementById("insp-send-3")?.addEventListener("click", () => sendColonistsToIsland(isl.id, 3));
  document.getElementById("insp-send-6")?.addEventListener("click", () => sendColonistsToIsland(isl.id, 6));
  document.getElementById("insp-transfer-2")?.addEventListener("click", () => {
    const targetId = document.getElementById("insp-transfer-sel")?.value;
    if (targetId) transferPopulation(isl.id, targetId, 2);
  });
  document.getElementById("insp-up-ext")?.addEventListener("click", () => upgradeIslandExtraction(isl.id));
  document.getElementById("insp-up-liv")?.addEventListener("click", () => upgradeIslandLiving(isl.id));
  document.getElementById("insp-up-proc")?.addEventListener("click", () => buildOrUpgradeProcessor(isl.id));
  document.getElementById("insp-ruin")?.addEventListener("click", () => excavateIslandRuin(isl.id));
}

function handleSeaEventClick(ev) {
  state.seaEvents = state.seaEvents.filter(x => x.id !== ev.id);

  if (ev.kind === "bottle") {
    gainRes({ gems: 1, gold: 8 });
    state.atlas.discoveries = (state.atlas.discoveries || 0) + 1;
    toast(`🍾 Расшифрована карта: +1 💎 и +8 🪙!`, "#e69d24");
  } else if (ev.kind === "whale" || ev.kind === "shoal") {
    gainRes({ fish: 10, pearl: 2 });
    if (!state.atlas.fauna.includes("whale")) state.atlas.fauna.push("whale");
    toast(`🐋 Богатый улов: +10 🐟 и +2 🦪!`, "#1f8a7c");
  } else {
    gainRes({ wood: 8, stone: 6, fish: 5, gems: 1 });
    toast(`🧰 Находка в море: +8 🪵, +6 🪨, +5 🐟 и +1 💎!`, "#26783a");
  }

  saveState();
  renderAll();
}

function renderAll() {
  syncIslandLabels();
  renderTopBar();
  updateEnvironmentVisuals();
  applyCamera();
  renderInspector();
}
