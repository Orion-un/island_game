// Интерфейс пользователя: общая экономика, морские порты, верфь и морские события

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

function getShipStatusText(ship) {
  if (!ship) return "";
  if (ship.returning) return "Возвращается на базу";
  if (ship.missionType === "event") return "Плывёт к событию";
  if (ship.missionType === "recon") return "Идёт на разведку";
  return (ship.shipRole || ship.type) === "trade" ? "В порту (готово к торговле)" : "В порту (ожидает приказа)";
}

function renderPortAndFleetSectionHtml(isl, st) {
  const portCost = getPortBuildCost();
  const hasPort = Boolean(st && st.hasPort);
  const portIslands = getPortIslands();
  const researchCount = state.ships.filter(s => (s.shipRole || s.type) === "research").length;
  const tradeCount = state.ships.filter(s => (s.shipRole || s.type) === "trade").length;
  const rCost = formatResList(SHIP_TYPES.research.buildCost);
  const tCost = formatResList(SHIP_TYPES.trade.buildCost);

  const shipCards = state.ships.map(s => {
    const role = s.shipRole || s.type || "research";
    const meta = SHIP_TYPES[role] || SHIP_TYPES.research;
    const homeName = ISLAND_DEFS.find(i => i.id === s.homeIslandId)?.name || "Солнечная гавань";
    return `<div class="section-note" style="margin-bottom:4px;">${meta.icon} <b>${s.name}</b> (${meta.label}, база: ${homeName}) — <i>${getShipStatusText(s)}</i></div>`;
  }).join("");

  const portBlockHtml = hasPort
    ? `<div class="section-note" style="color:#86efac;">⚓ <b>Морской порт построен</b> — верфь этого острова открыта для строительства кораблей.</div>`
    : `
      <div class="section-note">⚓ Морского порта ещё нет. Сначала постройте порт на острове «${isl.name}», чтобы открыть постройку новых кораблей.</div>
      <div class="action-row">
        <button class="btn btn-accent" id="btn-build-port" type="button" ${canAfford(portCost) ? "" : "disabled"}>
          ⚓ Построить морской порт (${formatResList(portCost)})
        </button>
      </div>
    `;

  const canBuildHere = hasPort;
  const fleetHint = canBuildHere
    ? `Строительство на острове «${isl.name}» (есть порт).`
    : (portIslands.length
        ? `На этом острове нет порта — выберите остров с портом (${portIslands.map(i => i.name).join(", ")}) или сначала постройте порт здесь.`
        : "Ни на одном открытом острове пока нет морского порта.");

  return `
    <div class="section-block">
      <div class="section-label">⚓ Морской порт острова</div>
      ${portBlockHtml}
    </div>
    <div class="section-block">
      <div class="section-label">🚢 Флот и верфь (🧭 Исследовательских: ${researchCount} · ⛵ Торговых: ${tradeCount})</div>
      ${shipCards}
      <div class="section-note">${fleetHint}</div>
      <div class="action-row">
        <button class="btn" id="btn-build-research-ship" type="button" ${canBuildHere && canAfford(SHIP_TYPES.research.buildCost) ? "" : "disabled"}>
          🧭 Построить исследовательский (${rCost})
        </button>
        <button class="btn" id="btn-build-trade-ship" type="button" ${canBuildHere && canAfford(SHIP_TYPES.trade.buildCost) ? "" : "disabled"}>
          ⛵ Построить торговый (${tCost})
        </button>
      </div>
    </div>
  `;
}

function bindPortAndFleetButtons(islId) {
  document.getElementById("btn-build-port")?.addEventListener("click", () => buildSeaPort(islId));
  document.getElementById("btn-build-research-ship")?.addEventListener("click", () => buildAdditionalShip("research", islId));
  document.getElementById("btn-build-trade-ship")?.addEventListener("click", () => buildAdditionalShip("trade", islId));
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
  const freeShips = getFreeShips("research");
  const researchShip = freeShips[0] || getResearchShip();
  const shipBusy = freeShips.length === 0;
  panel.classList.remove("hidden");

  if (!st.unlocked) {
    panel.innerHTML = `
      <div class="insp-head">
        <div class="insp-title">🌫️ ${isl.name}</div>
        <button class="insp-close" id="btn-close-insp" type="button">✕</button>
      </div>
      <div class="insp-sub">Профиль: <b>${specMeta.icon} ${specMeta.label}</b> · Цех: <b>${proc.icon} ${proc.name}</b>. Свободный корабль откроет остров, после чего вы сможете построить на нём морской порт и корабли.</div>
      <div class="section-note">Свободных кораблей: <b>${freeShips.length} из ${state.ships.length}</b>${researchShip ? ` · Готов к выходу: <b>${researchShip.name}</b> (${getShipStatusText(researchShip)})` : ""}</div>
      <div class="action-row">
        <button class="btn btn-accent" id="btn-recon-isl" type="button" ${researchShip && !shipBusy && canAfford(isl.unlockCost) ? "" : "disabled"}>
          🧭 Отправить на разведку (${formatResList(isl.unlockCost)})
        </button>
      </div>
    `;
    document.getElementById("btn-close-insp")?.addEventListener("click", () => {
      state.selectedIsland = null;
      renderInspector();
    });
    document.getElementById("btn-recon-isl")?.addEventListener("click", () => {
      sendResearchShipToIsland(isl.id);
    });
    return;
  }

  const foodSupply = getIslandFoodSupply(isl.id);
  const supplyColor = getFoodSupplyColor(foodSupply);
  const supplyLabel = getFoodSupplyLabel(foodSupply);
  const prod = calcIslandProduction(isl, st);
  const extCost = getExtractionUpgradeCost(st);
  const procCost = getProcessorUpgradeCost(isl, st);
  const otherColonies = ISLAND_DEFS.filter(o => o.id !== isl.id && state.islands[o.id]?.colonized);
  const growthHint = !st.colonized
    ? "Заселите первых жителей, чтобы началась добыча ресурсов и ловля рыбы"
    : (foodSupply >= 65
        ? ((st.population || 0) >= 25 ? "Достигнут предел колонии (25 жит.)" : "Снабжение рыбой хорошее — население растёт")
        : "Заселяйте больше жителей и улучшайте добычу, чтобы улов рыбы опережал расход");

  panel.innerHTML = `
    <div class="insp-head">
      <div class="insp-title">${specMeta.icon} ${isl.name}</div>
      <button class="insp-close" id="btn-close-insp" type="button">✕</button>
    </div>
    <div class="insp-sub">Добыча: <b>${specMeta.label}</b> + прибрежный лов рыбы · Цех: <b>${proc.icon} ${proc.name}</b> · Порт: <b>${st.hasPort ? "⚓ Есть" : "— Нет"}</b></div>
    <div class="supply-meter">
      <div class="supply-meter-head">
        <span>🐟 Снабжение едой: ${supplyLabel}</span>
        <span>${foodSupply}%</span>
      </div>
      <div class="supply-track">
        <div class="supply-fill" style="width:${foodSupply}%;background:${supplyColor}"></div>
      </div>
    </div>
    <div class="stats-grid">
      <div class="stat-box">Жители<strong>👥 ${st.population || 0} чел.</strong></div>
      <div class="stat-box">Добыча (${specMeta.label})<strong>${specMeta.icon} +${prod.specialtyNet.toFixed(2)}/с</strong></div>
      <div class="stat-box">Улов / расход рыбы<strong>🐟 +${prod.fishCaught.toFixed(2)} / −${prod.fishConsumed.toFixed(2)}/с</strong></div>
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
      <div class="section-label">Орудия труда и переработка (ур. добычи: ${st.extractionLv || 1}, цех: ${st.processorLv || 0})</div>
      <div class="action-row">
        <button class="btn" id="insp-up-ext" type="button" ${st.colonized && canAfford(extCost) ? "" : "disabled"}>⛏️ Добыча и снасти (${formatResList(extCost)})</button>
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
    ${renderPortAndFleetSectionHtml(isl, st)}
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
  document.getElementById("insp-up-proc")?.addEventListener("click", () => buildOrUpgradeProcessor(isl.id));
  document.getElementById("insp-ruin")?.addEventListener("click", () => excavateIslandRuin(isl.id));
  bindPortAndFleetButtons(isl.id);
}

function buildSeaEventReward(ev) {
  if (ev.kind === "bottle") {
    return { gems: 1, gold: 8, atlasDiscovery: 1 };
  }
  if (ev.kind === "whale" || ev.kind === "shoal") {
    return { fish: 10, pearl: 2, fauna: "whale" };
  }
  return { wood: 8, stone: 6, fish: 5, gems: 1 };
}

function claimSeaEventReward(ev) {
  if (!ev) return;
  const reward = buildSeaEventReward(ev);
  const gainObj = {};
  ["wood", "stone", "pearl", "fish", "gold", "gems"].forEach(k => {
    if (reward[k]) gainObj[k] = reward[k];
  });
  gainRes(gainObj);

  if (reward.atlasDiscovery) {
    state.atlas.discoveries = (state.atlas.discoveries || 0) + reward.atlasDiscovery;
  }
  if (reward.fauna && !state.atlas.fauna.includes(reward.fauna)) {
    state.atlas.fauna.push(reward.fauna);
  }

  spawnBuildParticles(ev.x, ev.y, "#ffd166", 16);
  playTone(690, 0.24, "triangle", 0.06);

  if (ev.kind === "bottle") {
    toast(`🍾 Корабль собрал бутылку с картой: +1 💎 и +8 🪙! Возвращается на базу.`, "#e69d24");
  } else if (ev.kind === "whale" || ev.kind === "shoal") {
    toast(`🐋 Корабль добыл улов у события: +10 🐟 и +2 🦪! Возвращается на базу.`, "#1f8a7c");
  } else {
    toast(`🧰 Корабль поднял находку в море: +8 🪵, +6 🪨, +5 🐟 и +1 💎! Возвращается на базу.`, "#26783a");
  }
}

function handleSeaEventClick(ev) {
  if (!ev) return;

  if (ev.claimedByShipId) {
    const claimer = (state.ships || []).find(s => s.id === ev.claimedByShipId);
    if (claimer && isShipBusy(claimer)) {
      if (claimer.missionType === "event" && claimer.eventId === ev.id) {
        toast(`🧭 ${claimer.name} уже плывёт к «${ev.label}» — дождитесь прибытия и возврата.`, "#1f8a7c");
      } else {
        toast(`🧭 К событию «${ev.label}» уже идёт ${claimer.name}.`, "#e69d24");
      }
      return;
    }
    ev.claimedByShipId = null;
  }

  const ship = pickAvailableShipForMission("research");
  if (!ship) {
    toast("🧭 Все корабли сейчас в рейсе — дождитесь возвращения любого корабля.", "#e69d24");
    return;
  }

  sendResearchShipToEvent(ev);
}

function handleCanvasEventHit(wx, wy, extraRadius = 10) {
  if (typeof findSeaEventAtWorldPos !== "function") return null;
  const ev = findSeaEventAtWorldPos(wx, wy, extraRadius);
  if (ev) {
    handleSeaEventClick(ev);
    return ev;
  }
  return null;
}

function renderAll() {
  syncIslandLabels();
  renderTopBar();
  updateEnvironmentVisuals();
  applyCamera();
  renderInspector();
}
