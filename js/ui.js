// Интерфейс пользователя: ресурсы и люди, колонизация, переработка, события и маяк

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
  const timeBadge = document.getElementById("time-badge");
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
  const bar = document.getElementById("res-bar");
  if (!bar) return;
  const rates = calcRates();

  const peoplePill = `
    <div class="res-pill" title="Свободные люди для колонизации">
      <span>👥 ${state.freePeople || 0}</span>
      <span class="rate">запас</span>
    </div>`;

  const resPills = Object.entries(RES_META).map(([key, meta]) => {
    const val = Math.floor((state.resources[key] || 0) + 1e-6);
    const rate = rates[key] || 0;
    const sign = rate >= 0 ? "+" : "";
    return `
      <div class="res-pill" title="${meta.label}">
        <span>${meta.icon} ${val}</span>
        <span class="rate">${sign}${rate.toFixed(2)}/с</span>
      </div>`;
  }).join("");

  bar.innerHTML = peoplePill + resPills;
}

function refreshPanelAffordability() {
  if (!state.panelOpen) return;
  const bodyEl = document.getElementById("panel-body");
  if (!bodyEl) return;

  bodyEl.querySelectorAll("[data-cost]").forEach(el => {
    try {
      const cost = JSON.parse(el.dataset.cost);
      const extraDisabled = el.dataset.extraDisabled === "1";
      el.disabled = extraDisabled || !canAfford(cost);
    } catch (_) {}
  });

  bodyEl.querySelectorAll("[data-cost-key]").forEach(tag => {
    const k = tag.dataset.costKey;
    const v = Number(tag.dataset.costVal);
    const ok = Math.floor((state.resources[k] || 0) + 1e-6) >= v;
    tag.classList.toggle("ok", ok);
    tag.classList.toggle("no", !ok);
  });
}

function formatCostInteractiveHtml(cost) {
  return `<div class="cost-row">` + Object.entries(cost).filter(([, v]) => v > 0).map(([k, v]) => {
    const ok = Math.floor((state.resources[k] || 0) + 1e-6) >= v;
    return `<span class="cost-tag ${ok ? "ok" : "no"}" data-cost-key="${k}" data-cost-val="${v}">${RES_META[k]?.icon || ""} ${v}</span>`;
  }).join("") + `</div>`;
}

function openVictoryModal() {
  const modal = document.getElementById("event-modal");
  if (!modal) return;
  document.getElementById("modal-title").textContent = "🌟 Великий Маяк зажжён!";
  document.getElementById("modal-desc").textContent =
    "Вы объединили колонии островов, наладили добычу и переработку ресурсов и зажгли Вечный Огонь архипелага.";
  document.getElementById("modal-actions").innerHTML = `
    <button class="btn gold" id="vic-continue">Продолжить развитие</button>
    <button class="btn" id="vic-restart">Начать заново</button>`;
  document.getElementById("vic-continue").onclick = () => modal.classList.remove("open");
  document.getElementById("vic-restart").onclick = () => {
    localStorage.removeItem(SAVE_KEY);
    state = createDefaultState();
    modal.classList.remove("open");
    renderAll();
    toast("Новое приключение началось!");
  };
  modal.classList.add("open");
}

function renderSidePanel() {
  const panel = document.getElementById("side-panel");
  if (!panel) return;
  panel.classList.toggle("hidden-panel", !state.panelOpen);
  if (!state.panelOpen) return;

  const titleEl = document.getElementById("panel-title");
  const bodyEl = document.getElementById("panel-body");

  if (state.activeTab === "goal") {
    titleEl.textContent = "🌟 Великий маяк — Цель игры";
    const pct = Math.round((state.beaconStage / BEACON_STAGES.length) * 100);
    const currentStage = BEACON_STAGES[state.beaconStage] || null;
    const colonizedCount = ISLAND_DEFS.filter(i => state.islands[i.id]?.colonized).length;

    let html = `
      <div class="card">
        <h3>Прогресс строительства <span>${state.beaconStage} / ${BEACON_STAGES.length} (${pct}%)</span></h3>
        <p>Колонизировано островов: <b>${colonizedCount}/${ISLAND_DEFS.length}</b> • Всего жителей: <b>${getTotalPopulation()}</b></p>
        <div class="goal-track"><div class="goal-fill" style="width:${pct}%"></div></div>
      </div>`;

    if (currentStage) {
      html += `
        <div class="card">
          <h3>${currentStage.title}</h3>
          <p>${currentStage.desc}</p>
          ${formatCostInteractiveHtml(currentStage.cost)}
          <button class="btn gold" id="advance-beacon-btn" data-cost='${JSON.stringify(currentStage.cost)}' ${canAfford(currentStage.cost) ? "" : "disabled"}>🔨 Возвести этап</button>
        </div>`;
    } else {
      html += `
        <div class="card">
          <h3>✅ Великий Маяк завершён!</h3>
          <button class="btn" id="open-victory-again">Посмотреть итог</button>
        </div>`;
    }

    bodyEl.innerHTML = html;
    document.getElementById("advance-beacon-btn")?.addEventListener("click", () => {
      if (!currentStage || !spend(currentStage.cost)) return;
      state.beaconStage += 1;
      if (typeof spawnBuildParticles === "function") spawnBuildParticles(835, 500, "#ffd166", 20);
      playTone(680, 0.3, "triangle", 0.06);
      if (state.beaconStage >= BEACON_STAGES.length) {
        state.beaconCompleted = true;
        saveState();
        renderAll();
        openVictoryModal();
      } else {
        toast(`Этап завершён: ${currentStage.title}!`, "#e69d24");
        saveState();
        renderAll();
      }
    });
    document.getElementById("open-victory-again")?.addEventListener("click", openVictoryModal);
  }

  else if (state.activeTab === "island") {
    const isl = ISLAND_DEFS.find(i => i.id === state.selectedIsland) || ISLAND_DEFS[0];
    const st = state.islands[isl.id];
    const specMeta = RES_META[isl.specialty];
    const proc = SPECIALTY_PROCESSOR[isl.specialty];
    titleEl.textContent = `🏝️ ${isl.name}`;

    const islandSwitcher = `
      <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px;">
        ${ISLAND_DEFS.map(item => `
          <button class="btn ${item.id === isl.id ? "active" : ""}" data-pick-island="${item.id}" style="padding:4px 7px;font-size:11px;">
            ${state.islands[item.id]?.unlocked ? RES_META[item.specialty].icon : "🌫️"} ${item.name.split(" ")[0]}
          </button>
        `).join("")}
      </div>`;

    if (!st.unlocked) {
      const idleShip = state.ships.find(s => !s.to);
      const canSend = canAfford(isl.unlockCost) && Boolean(idleShip);
      bodyEl.innerHTML = islandSwitcher + `
        <div class="card">
          <h3>Неизведанный остров</h3>
          <p>Специализация: <b>${specMeta.icon} ${specMeta.label}</b>. Отправьте корабль на разведку, чтобы открыть остров для колонизации.</p>
          ${formatCostInteractiveHtml(isl.unlockCost)}
          <button class="btn gold" id="unlock-island-btn" data-cost='${JSON.stringify(isl.unlockCost)}' data-extra-disabled="${idleShip ? "0" : "1"}" ${canSend ? "" : "disabled"}>🧭 Отправить разведку</button>
        </div>`;

      bodyEl.querySelectorAll("[data-pick-island]").forEach(btn => {
        btn.addEventListener("click", () => {
          state.selectedIsland = btn.dataset.pickIsland;
          saveState();
          renderSidePanel();
        });
      });

      document.getElementById("unlock-island-btn")?.addEventListener("click", () => {
        const shipToSend = state.ships.find(s => !s.to);
        if (!shipToSend || !spend(isl.unlockCost)) return;
        shipToSend.to = isl.id;
        shipToSend.isRecon = true;
        shipToSend.reconTarget = isl.id;
        shipToSend.progress = 0;
        state.selectedShipId = shipToSend.id;
        playTone(520, 0.22, "triangle", 0.06);
        toast(`🧭 ${shipToSend.name} отправился на разведку «${isl.name}»!`, "#1f8a7c");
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

    const html = islandSwitcher + `
      <div class="card">
        <h3>Колония <span style="font-size:11px;color:#1f8a7c;">${specMeta.icon} ${specMeta.label}</span></h3>
        <p>
          Жителей: <b>👥 ${st.population || 0}</b> • Уровень жизни: <b>💚 ${livingScore}%</b> (ур. ${st.livingLv || 1})<br/>
          Добыча: <b>ур. ${st.extractionLv || 1}</b> • Рост населения: <b>${Math.floor(st.growthProgress || 0)}%</b>
        </p>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
          <button class="btn gold" id="send-3-btn" ${(state.freePeople || 0) > 0 ? "" : "disabled"}>+3 поселенца (запас: ${state.freePeople || 0})</button>
          <button class="btn" id="send-6-btn" ${(state.freePeople || 0) > 0 ? "" : "disabled"}>+6 поселенцев</button>
        </div>
        ${otherColonies.length ? `
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:8px;">
            <select id="transfer-target-sel" style="padding:4px 6px;border-radius:6px;">
              ${otherColonies.map(o => `<option value="${o.id}">${o.name} (👥${state.islands[o.id].population})</option>`).join("")}
            </select>
            <button class="btn" id="transfer-2-btn" ${(st.population || 0) > 1 ? "" : "disabled"}>Переселить 2 жит.</button>
          </div>` : ""}
      </div>

      <div class="card">
        <h3>Показатели острова</h3>
        <p>Люди добывают ресурсы и платят налоги сами — улучшайте показатели острова:</p>
        <p style="margin-bottom:4px;"><b>⛏️ Добыча (ур. ${(st.extractionLv || 1) + 1}):</b></p>
        ${formatCostInteractiveHtml(extCost)}
        <button class="btn" id="up-ext-btn" data-cost='${JSON.stringify(extCost)}' data-extra-disabled="${st.colonized ? "0" : "1"}" ${st.colonized && canAfford(extCost) ? "" : "disabled"}>Улучшить добычу</button>

        <p style="margin-top:8px;margin-bottom:4px;"><b>🏡 Уровень жизни (ур. ${(st.livingLv || 1) + 1}):</b></p>
        ${formatCostInteractiveHtml(livCost)}
        <button class="btn" id="up-liv-btn" data-cost='${JSON.stringify(livCost)}' data-extra-disabled="${st.colonized ? "0" : "1"}" ${st.colonized && canAfford(livCost) ? "" : "disabled"}>Повысить уровень жизни</button>
      </div>

      <div class="card">
        <h3>${proc.icon} ${proc.name} <span>Ур. ${st.processorLv || 0}</span></h3>
        <p>Переработка по специализации острова (<b>${proc.outputLabel}</b>) усиливает развитие колонии.</p>
        ${formatCostInteractiveHtml(procCost)}
        <button class="btn gold" id="up-proc-btn" data-cost='${JSON.stringify(procCost)}' data-extra-disabled="${st.colonized ? "0" : "1"}" ${st.colonized && canAfford(procCost) ? "" : "disabled"}>
          ${(st.processorLv || 0) === 0 ? "Построить цех" : "Улучшить цех"}
        </button>
      </div>

      <div class="card">
        <h3>🏛️ Древние руины</h3>
        <p>${st.ruinExcavated ? "Руины исследованы, артефакт найден." : "Исследование за 1 💎 приносит +2 💎 и повышает благоустройство."}</p>
        ${st.ruinExcavated ? "" : `
          <button class="btn gold" id="excavate-ruin-btn" ${(state.resources.gems || 0) >= 1 ? "" : "disabled"}>💎 Исследовать (1 💎 ➔ +2 💎)</button>
        `}
      </div>
    `;

    bodyEl.innerHTML = html;

    bodyEl.querySelectorAll("[data-pick-island]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.selectedIsland = btn.dataset.pickIsland;
        saveState();
        renderSidePanel();
      });
    });

    document.getElementById("send-3-btn")?.addEventListener("click", () => sendColonistsToIsland(isl.id, 3));
    document.getElementById("send-6-btn")?.addEventListener("click", () => sendColonistsToIsland(isl.id, 6));
    document.getElementById("transfer-2-btn")?.addEventListener("click", () => {
      const targetId = document.getElementById("transfer-target-sel")?.value;
      if (targetId) transferPopulation(isl.id, targetId, 2);
    });
    document.getElementById("up-ext-btn")?.addEventListener("click", () => upgradeIslandExtraction(isl.id));
    document.getElementById("up-liv-btn")?.addEventListener("click", () => upgradeIslandLiving(isl.id));
    document.getElementById("up-proc-btn")?.addEventListener("click", () => buildOrUpgradeProcessor(isl.id));
    document.getElementById("excavate-ruin-btn")?.addEventListener("click", () => excavateIslandRuin(isl.id));
  }

  else if (state.activeTab === "shipyard") {
    // Торговля между островами убрана: флот используется для разведки новых островов
    titleEl.textContent = "⛵ Флот и разведка";
    const activeShip = state.ships.find(s => s.id === state.selectedShipId) || state.ships[0];
    const lockedIslands = ISLAND_DEFS.filter(i => !state.islands[i.id]?.unlocked);

    bodyEl.innerHTML = `
      <div class="card">
        <h3>Корабль: ${activeShip.name}</h3>
        <p>${activeShip.to
          ? `В разведке к «${ISLAND_DEFS.find(i => i.id === activeShip.to)?.name}» (${Math.round((activeShip.progress || 0) * 100)}%)`
          : `Стоит у острова «${ISLAND_DEFS.find(i => i.id === activeShip.from)?.name}»`}</p>
        ${lockedIslands.length ? lockedIslands.map(i => `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:6px;">
            <span style="font-size:11px;">🌫️ ${i.name} (${formatResList(i.unlockCost)})</span>
            <button class="btn gold recon-btn" data-recon="${i.id}" data-cost='${JSON.stringify(i.unlockCost)}' data-extra-disabled="${activeShip.to ? "1" : "0"}" ${!activeShip.to && canAfford(i.unlockCost) ? "" : "disabled"}>Разведать</button>
          </div>
        `).join("") : `<p>Все острова архипелага уже открыты!</p>`}
      </div>`;

    bodyEl.querySelectorAll(".recon-btn").forEach(b => {
      b.addEventListener("click", () => {
        if (activeShip.to) return;
        const isl = ISLAND_DEFS.find(x => x.id === b.dataset.recon);
        if (!isl || state.islands[isl.id]?.unlocked || !spend(isl.unlockCost)) return;
        activeShip.to = isl.id;
        activeShip.isRecon = true;
        activeShip.reconTarget = isl.id;
        activeShip.progress = 0;
        toast(`🧭 ${activeShip.name} вышел на разведку «${isl.name}»!`);
        saveState();
        renderAll();
      });
    });
  }

  else if (state.activeTab === "relics") {
    titleEl.textContent = "🏺 Реликвии";
    bodyEl.innerHTML = RELIC_DEFS.map(r => {
      const unlocked = hasRelic(r.id);
      return `<div class="card" style="opacity:${unlocked ? 1 : 0.65}"><h3>${r.icon} ${r.name}</h3><p>${r.bonus}</p></div>`;
    }).join("");
  }

  else if (state.activeTab === "atlas") {
    titleEl.textContent = "📖 Атлас";
    bodyEl.innerHTML = `
      <div class="card">
        <h3>Открытия</h3>
        <p>Открыто островов: <b>${ISLAND_DEFS.filter(i => state.islands[i.id]?.unlocked).length}/${ISLAND_DEFS.length}</b><br/>
        Находок и событий в атласе: <b>${state.atlas.discoveries || 0}</b></p>
      </div>`;
  }

  else if (state.activeTab === "contracts") {
    titleEl.textContent = "📜 Задачи колоний";
    bodyEl.innerHTML = `
      <div class="card">
        <h3>Развитие архипелага</h3>
        <p>Заселяйте острова из запаса в 20 человек, поддерживайте уровень жизни рыбой и стройте перерабатывающие цеха по специализации островов.</p>
      </div>`;
  }
}

function openSeaEventModal(ev) {
  const modal = document.getElementById("event-modal");
  state.seaEvents = state.seaEvents.filter(x => x.id !== ev.id);

  if (!modal) {
    gainRes({ gold: 6, gems: 1 });
    renderAll();
    return;
  }

  const title = document.getElementById("modal-title");
  const desc = document.getElementById("modal-desc");
  const actions = document.getElementById("modal-actions");

  title.textContent = `${ev.icon || "🌊"} ${ev.label || "Морское событие"}`;
  desc.textContent = ev.desc || "Находка в открытом море.";

  if (ev.kind === "bottle") {
    actions.innerHTML = `
      <button class="btn gold" id="ev-opt-1">Расшифровать карту (+1 💎, +8 🪙)</button>
      <button class="btn" id="ev-opt-2">Собрать припасы (+6 🪵, +5 🐟)</button>`;
    document.getElementById("ev-opt-1").onclick = () => {
      gainRes({ gems: 1, gold: 8 });
      state.atlas.discoveries = (state.atlas.discoveries || 0) + 1;
      modal.classList.remove("open");
      renderAll();
    };
    document.getElementById("ev-opt-2").onclick = () => {
      gainRes({ wood: 6, fish: 5 });
      modal.classList.remove("open");
      renderAll();
    };
  } else if (ev.kind === "whale" || ev.kind === "shoal") {
    actions.innerHTML = `
      <button class="btn gold" id="ev-opt-1">Собрать улов (+10 🐟, +2 🦪)</button>`;
    document.getElementById("ev-opt-1").onclick = () => {
      gainRes({ fish: 10, pearl: 2 });
      if (!state.atlas.fauna.includes("whale")) state.atlas.fauna.push("whale");
      modal.classList.remove("open");
      renderAll();
    };
  } else {
    actions.innerHTML = `
      <button class="btn gold" id="ev-opt-1">Поднять припасы (+8 🪵, +6 🪨, +5 🐟)</button>
      <button class="btn" id="ev-opt-2">Осмотреть обломки (+1 💎)</button>`;
    document.getElementById("ev-opt-1").onclick = () => {
      gainRes({ wood: 8, stone: 6, fish: 5 });
      modal.classList.remove("open");
      renderAll();
    };
    document.getElementById("ev-opt-2").onclick = () => {
      gainRes({ gems: 1 });
      modal.classList.remove("open");
      renderAll();
    };
  }

  modal.classList.add("open");
  saveState();
}

function renderAll() {
  syncIslandLabels();
  renderTopBar();
  updateEnvironmentVisuals();
  applyCamera();
  renderSidePanel();
}
