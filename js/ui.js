// Интерфейс пользователя: панели, вкладки, модальные окна, уведомления и звук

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
  } catch {}
}

function toast(msg, color = "#1f8a7c") {
  const stack = document.getElementById("toast-stack");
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

function updateEnvironmentVisuals() {
  const timeBadge = document.getElementById("time-badge");
  const weatherBadge = document.getElementById("weather-badge");
  const t = state.timeOfDay;
  if (t >= 0.14 && t < 0.58) {
    timeBadge.textContent = t < 0.25 ? "🌅 Рассвет" : "☀️ День";
  } else if (t >= 0.58 && t <= 0.72) {
    timeBadge.textContent = "🌇 Закат";
  } else {
    timeBadge.textContent = "🌙 Ночь";
  }
  const wObj = WEATHER_TYPES.find(w => w.id === state.weather) || WEATHER_TYPES[0];
  weatherBadge.textContent = `${wObj.icon} ${wObj.name}`;
}

function renderTopBar() {
  const rates = calcRates();
  document.getElementById("res-bar").innerHTML = Object.entries(RES_META).map(([key, meta]) => `
    <div class="res-pill" title="${meta.label}">
      <span>${meta.icon} ${Math.floor((state.res[key] || 0) + 1e-6)}</span>
      <span class="rate">+${rates[key].toFixed(2)}/с</span>
    </div>`).join("");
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
    } catch {}
  });

  bodyEl.querySelectorAll("[data-cost-key]").forEach(tag => {
    const k = tag.dataset.costKey;
    const v = Number(tag.dataset.costVal);
    const ok = Math.floor((state.res[k] || 0) + 1e-6) >= v;
    tag.classList.toggle("ok", ok);
    tag.classList.toggle("no", !ok);
  });
}

function formatCostInteractiveHtml(cost) {
  return `<div class="cost-row">` + Object.entries(cost).map(([k, v]) => {
    const ok = Math.floor((state.res[k] || 0) + 1e-6) >= v;
    return `<span class="cost-tag ${ok ? "ok" : "no"}" data-cost-key="${k}" data-cost-val="${v}">${RES_META[k]?.icon || ""} ${v}</span>`;
  }).join("") + `</div>`;
}

function openVictoryModal() {
  const modal = document.getElementById("event-modal");
  document.getElementById("modal-title").textContent = "🌟 Великий Маяк зажжён!";
  document.getElementById("modal-desc").textContent =
    "Вы объединили острова, собрали экспедиции, нашли древние реликвии и зажгли Вечный Огонь архипелага. Можете продолжить развивать острова и собирать Атлас или начать новое плавание.";
  document.getElementById("modal-actions").innerHTML = `
    <button class="btn gold" id="vic-continue">Продолжить исследование архипелага</button>
    <button class="btn" id="vic-restart">Начать новый архипелаг</button>`;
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
  panel.classList.toggle("hidden-panel", !state.panelOpen);
  if (!state.panelOpen) return;

  const titleEl = document.getElementById("panel-title");
  const bodyEl = document.getElementById("panel-body");

  if (state.activeTab === "goal") {
    titleEl.textContent = "🌟 Великий маяк — Цель игры";
    const pct = Math.round((state.beaconStage / BEACON_STAGES.length) * 100);
    const currentStage = BEACON_STAGES[state.beaconStage] || null;
    const unlockedCount = ISLAND_DEFS.filter(i => state.islands[i.id].unlocked).length;

    let html = `
      <div class="card">
        <h3>Прогресс строительства <span>${state.beaconStage} / ${BEACON_STAGES.length} (${pct}%)</span></h3>
        <p>Главная цель архипелага — возвести <b>Великий Маяк</b> в центре моря, чтобы ни один корабль не сбился с пути даже в сильнейший шторм.</p>
        <div class="goal-track"><div class="goal-fill" style="width:${pct}%"></div></div>
        <p style="font-size:11px;color:#2e1707;">Открыто островов: <b>${unlockedCount}/${ISLAND_DEFS.length}</b> • Реликвий: <b>${state.relics.length}/${RELIC_DEFS.length}</b></p>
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
          <p>Вечный Огонь освещает весь архипелаг. Вы можете продолжить строить острова, открывать реликвии и выполнять контракты.</p>
          <button class="btn" id="open-victory-again">Посмотреть итог</button>
        </div>`;
    }

    html += `
      <div class="card">
        <h3>Этапы проекта</h3>
        <div>
          ${BEACON_STAGES.map(s => {
            const done = s.step <= state.beaconStage;
            return `<span class="stage-chip ${done ? "done" : ""}">${done ? "✓" : "•"} ${s.title}</span>`;
          }).join("")}
        </div>
      </div>`;

    bodyEl.innerHTML = html;

    document.getElementById("advance-beacon-btn")?.addEventListener("click", () => {
      if (!currentStage || !spend(currentStage.cost)) return;
      state.beaconStage += 1;
      spawnBuildParticles(835, 500, "#ffd166", 20);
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
    titleEl.textContent = `🏝️ ${isl.name}`;

    if (!st.unlocked) {
      const idleShip = state.ships.find(s => !s.to);
      const hasAnyShip = state.ships.length > 0;
      const canSend = canAfford(isl.unlockCost) && Boolean(idleShip);
      const statusHint = !hasAnyShip
        ? "У вас нет кораблей для экспедиции."
        : !idleShip
          ? "Все корабли сейчас в рейсе. Дождитесь возвращения одного из судов."
          : `В разведку отправится: <b>${SHIP_CLASSES[idleShip.type].icon} ${idleShip.name}</b>`;

      bodyEl.innerHTML = `
        <div class="card">
          <h3>Неизведанный остров</h3>
          <p>${isl.desc}</p>
          <p>${statusHint}</p>
          ${formatCostInteractiveHtml(isl.unlockCost)}
          <button class="btn gold" id="unlock-island-btn" data-cost='${JSON.stringify(isl.unlockCost)}' data-extra-disabled="${idleShip ? "0" : "1"}" ${canSend ? "" : "disabled"}>🧭 Отправить разведку</button>
        </div>`;
      document.getElementById("unlock-island-btn")?.addEventListener("click", () => {
        const shipToSend = state.ships.find(s => !s.to);
        if (!shipToSend) {
          toast("Все корабли сейчас в море — дождитесь прибытия!", "#c43c2d");
          return;
        }
        if (!spend(isl.unlockCost)) return;
        shipToSend.to = isl.id;
        shipToSend.isRecon = true;
        shipToSend.progress = 0;
        state.selectedShipId = shipToSend.id;
        playTone(520, 0.22, "triangle", 0.06);
        toast(`🧭 ${shipToSend.name} отправился на разведку «${isl.name}»!`, "#1f8a7c");
        saveState();
        renderAll();
      });
      return;
    }

    const relic = RELIC_DEFS.find(r => r.id === isl.relicId);
    const specMeta = RES_META[isl.specialty];
    const islandSwitcher = `
      <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px;">
        ${ISLAND_DEFS.map(item => `
          <button class="btn ${item.id === isl.id ? "active" : ""}" data-pick-island="${item.id}" style="padding:4px 7px;font-size:11px;">
            ${state.islands[item.id].unlocked ? RES_META[item.specialty].icon : "🌫️"} ${item.name.split(" ")[0]}
          </button>
        `).join("")}
      </div>`;
    let html = islandSwitcher + `
      <div class="card">
        <h3>Обзор острова <span style="font-size:11px;color:#1f8a7c;">${specMeta.icon} ${specMeta.label} (+${isl.campYield}/с)</span></h3>
        <p>${isl.desc}</p>
      </div>
      <div class="card">
        <h3>🏛️ ${isl.ruinName}</h3>
        <p>${st.ruinExcavated
          ? `Раскопки завершены! Обнаружена реликвия: <b>${relic.icon} ${relic.name}</b>.`
          : `Древние руины скрывают артефакт (${relic.icon} ${relic.name}). Соберите экспедицию для раскопок.`}</p>
        ${st.ruinExcavated ? "" : `${formatCostInteractiveHtml(isl.ruinCost)}
          <button class="btn gold" id="excavate-btn" data-cost='${JSON.stringify(isl.ruinCost)}' ${canAfford(isl.ruinCost) ? "" : "disabled"}>⛏️ Провести раскопки</button>`}
      </div>`;

    BUILDING_DEFS.forEach(bDef => {
      const lvl = st.buildings[bDef.id] || 0;
      const cost = getBuildingCost(bDef, lvl);
      const detailDesc = bDef.id === "camp"
        ? `+${isl.campYield} ${specMeta.icon} ${specMeta.label}/с и +0.25 🪙/с за уровень.`
        : bDef.desc;
      html += `
        <div class="card">
          <h3>${bDef.icon} ${bDef.name} <span>Ур. ${lvl}</span></h3>
          <p>${detailDesc}</p>
          ${formatCostInteractiveHtml(cost)}
          <button class="btn build-btn" data-b="${bDef.id}" data-cost='${JSON.stringify(cost)}' ${canAfford(cost) ? "" : "disabled"}>Построить / Улучшить</button>
        </div>`;
    });

    bodyEl.innerHTML = html;
    bodyEl.querySelectorAll("[data-pick-island]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.selectedIsland = btn.dataset.pickIsland;
        saveState();
        renderSidePanel();
      });
    });
    document.getElementById("excavate-btn")?.addEventListener("click", () => {
      if (!spend(isl.ruinCost)) return;
      st.ruinExcavated = true;
      st.buildAnim = 1;
      spawnBuildParticles(isl.x, isl.y - 6, "#48e5d8", 18);
      if (!state.relics.includes(isl.relicId)) state.relics.push(isl.relicId);
      playTone(720, 0.35, "sine", 0.07);
      toast(`Найдена реликвия: ${relic.icon} ${relic.name}!`, "#e69d24");
      saveState();
      renderAll();
    });
    bodyEl.querySelectorAll(".build-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const bId = btn.dataset.b;
        const bDef = BUILDING_DEFS.find(x => x.id === bId);
        const cost = getBuildingCost(bDef, st.buildings[bId] || 0);
        if (!spend(cost)) return;
        st.buildings[bId] = (st.buildings[bId] || 0) + 1;
        st.buildAnim = 1;
        spawnBuildParticles(isl.x, isl.y - 8, "#ffd166", 14);
        playTone(480, 0.16, "triangle", 0.05);
        toast(`Построено: ${bDef.name} (Ур. ${st.buildings[bId]})`);
        saveState();
        renderAll();
      });
    });
  }

  else if (state.activeTab === "shipyard") {
    titleEl.textContent = "⛵ Верфь и кастомизация флота";
    const activeShip = state.ships.find(s => s.id === state.selectedShipId) || state.ships[0];
    const unlockedIslands = ISLAND_DEFS.filter(i => state.islands[i.id].unlocked);
    const lockedIslands = ISLAND_DEFS.filter(i => !state.islands[i.id].unlocked);

    let html = `
      <div class="card">
        <h3>Активный корабль: ${activeShip.name} (${SHIP_CLASSES[activeShip.type].name})</h3>
        <p>${activeShip.to
          ? `${activeShip.isRecon ? "В разведке к" : "В пути к"}: ${ISLAND_DEFS.find(i => i.id === activeShip.to)?.name} (${Math.round(activeShip.progress * 100)}%)`
          : `Стоит у острова: ${ISLAND_DEFS.find(i => i.id === activeShip.from)?.name}`}</p>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
          ${state.ships.map(s => `<button class="btn ${s.id === activeShip.id ? "active" : ""}" data-select-ship="${s.id}">${SHIP_CLASSES[s.type].icon} ${s.name}</button>`).join("")}
        </div>
        <p><b>Отправить в торговый рейс:</b></p>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
          ${unlockedIslands.filter(i => i.id !== activeShip.from && !activeShip.to).map(i => `
            <button class="btn sail-to-btn" data-dest="${i.id}">🧭 ${i.name}</button>
          `).join("") || `<span style="font-size:11px;color:#663d1e;">${activeShip.to ? "Корабль уже в плавании" : "Откройте больше островов для торговли"}</span>`}
        </div>
        ${lockedIslands.length ? `
        <p><b>Разведка новых островов:</b></p>
        <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:10px;">
          ${lockedIslands.map(i => `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;background:#efe0c2;padding:6px 8px;border-radius:8px;border:1px solid #b58352;">
              <span style="font-size:11px;">🌫️ ${i.name} (${formatResList(i.unlockCost)})</span>
              <button class="btn gold recon-ship-btn" data-recon="${i.id}" data-cost='${JSON.stringify(i.unlockCost)}' data-extra-disabled="${activeShip.to ? "1" : "0"}" ${!activeShip.to && canAfford(i.unlockCost) ? "" : "disabled"}>Разведать</button>
            </div>
          `).join("")}
        </div>` : ""}
        <p><b>Цвет парусов:</b></p>
        <div class="swatch-row">
          ${SAIL_COLORS.map(c => `<div class="swatch ${activeShip.sailColor === c.id ? "active" : ""}" data-sail="${c.id}" style="background:${c.color}" title="${c.name}"></div>`).join("")}
        </div>
        <p><b>Герб на парусе:</b></p>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${EMBLEMS.map(e => `<button class="btn ${activeShip.emblem === e.id ? "active" : ""}" data-emb="${e.id}">${e.symbol} ${e.name}</button>`).join("")}
        </div>
      </div>`;

    Object.values(SHIP_CLASSES).forEach(sc => {
      const atLimit = state.ships.length >= 5;
      html += `
        <div class="card">
          <h3>${sc.icon} ${sc.name} <span style="font-size:11px;color:#1f8a7c;">Трюм x${sc.cargoMult}</span></h3>
          <p>${sc.desc}</p>
          ${formatCostInteractiveHtml(sc.cost)}
          <button class="btn gold buy-ship-btn" data-stype="${sc.id}" data-cost='${JSON.stringify(sc.cost)}' data-extra-disabled="${atLimit ? "1" : "0"}" ${canAfford(sc.cost) && !atLimit ? "" : "disabled"}>
            ${atLimit ? "Достигнут лимит флота (5)" : "Спустить на воду"}
          </button>
        </div>`;
    });

    bodyEl.innerHTML = html;

    bodyEl.querySelectorAll("[data-select-ship]").forEach(b => b.addEventListener("click", () => {
      state.selectedShipId = b.dataset.selectShip;
      renderAll();
    }));
    bodyEl.querySelectorAll(".sail-to-btn").forEach(b => b.addEventListener("click", () => {
      if (activeShip.to) return;
      activeShip.to = b.dataset.dest;
      activeShip.isRecon = false;
      activeShip.progress = 0;
      playTone(420, 0.2, "sine", 0.05);
      toast(`${activeShip.name} поднял паруса!`);
      saveState();
      renderAll();
    }));
    bodyEl.querySelectorAll(".recon-ship-btn").forEach(b => b.addEventListener("click", () => {
      if (activeShip.to) return;
      const isl = ISLAND_DEFS.find(x => x.id === b.dataset.recon);
      if (!isl || state.islands[isl.id].unlocked) return;
      if (!spend(isl.unlockCost)) return;
      activeShip.to = isl.id;
      activeShip.isRecon = true;
      activeShip.progress = 0;
      playTone(520, 0.22, "triangle", 0.06);
      toast(`🧭 ${activeShip.name} отправился на разведку «${isl.name}»!`, "#1f8a7c");
      saveState();
      renderAll();
    }));
    bodyEl.querySelectorAll("[data-sail]").forEach(s => s.addEventListener("click", () => {
      activeShip.sailColor = s.dataset.sail;
      saveState();
      renderSidePanel();
    }));
    bodyEl.querySelectorAll("[data-emb]").forEach(e => e.addEventListener("click", () => {
      activeShip.emblem = e.dataset.emb;
      saveState();
      renderSidePanel();
    }));
    bodyEl.querySelectorAll(".buy-ship-btn").forEach(b => b.addEventListener("click", () => {
      const sc = SHIP_CLASSES[b.dataset.stype];
      if (state.ships.length >= 5 || !spend(sc.cost)) return;
      const names = ["Аврора", "Альбатрос", "Посейдон", "Корсар", "Мираж"];
      const newShip = {
        id: "ship_" + Date.now(),
        name: names[state.ships.length % names.length],
        type: sc.id, sailColor: "teal", emblem: "anchor",
        from: "home", to: null, isRecon: false, progress: 0, x: 310, y: 450,
        trail: []
      };
      state.ships.push(newShip);
      state.selectedShipId = newShip.id;
      spawnBuildParticles(310, 450, "#7dd3fc", 16);
      playTone(620, 0.28, "triangle", 0.06);
      toast(`Новый корабль «${newShip.name}» спущен на воду!`);
      saveState();
      renderAll();
    }));
  }

  else if (state.activeTab === "relics") {
    titleEl.textContent = "🏺 Витрина древних реликвий";
    bodyEl.innerHTML = RELIC_DEFS.map(r => {
      const unlocked = hasRelic(r.id);
      return `
        <div class="card" style="opacity:${unlocked ? 1 : 0.6}">
          <h3>${r.icon} ${r.name} <span>${unlocked ? "✅ В коллекции" : "🔒 В руинах"}</span></h3>
          <p><b>Эффект:</b> ${r.bonus}</p>
          <p>Местонахождение: ${r.island}</p>
        </div>`;
    }).join("");
  }

  else if (state.activeTab === "atlas") {
    titleEl.textContent = "📖 Атлас гильдии картографов";
    bodyEl.innerHTML = `
      <div class="card">
        <h3>Открытые острова (${state.atlas.islands.length} / ${ISLAND_DEFS.length})</h3>
        <div class="grid-2">
          ${ISLAND_DEFS.map(i => {
            const ok = state.atlas.islands.includes(i.id);
            return `<div class="atlas-item ${ok ? "" : "locked"}"><b>${ok ? i.name : "???"}</b><br/>${ok ? i.desc : "Скрыто в тумане"}</div>`;
          }).join("")}
        </div>
      </div>
      <div class="card">
        <h3>Наблюдаемая погода (${state.atlas.weathers.length} / ${WEATHER_TYPES.length})</h3>
        <div class="grid-2">
          ${WEATHER_TYPES.map(w => {
            const ok = state.atlas.weathers.includes(w.id);
            return `<div class="atlas-item ${ok ? "" : "locked"}"><b>${w.icon} ${ok ? w.name : "Не зафиксировано"}</b></div>`;
          }).join("")}
        </div>
      </div>
      <div class="card">
        <h3>Морская фауна (${state.atlas.fauna.length} / ${FAUNA_DEFS.length})</h3>
        <div class="grid-2">
          ${FAUNA_DEFS.map(f => {
            const ok = state.atlas.fauna.includes(f.id);
            return `<div class="atlas-item ${ok ? "" : "locked"}"><b>${ok ? f.name : "Неизвестный вид"}</b><br/>${ok ? f.desc : "Исследуйте открытое море"}</div>`;
          }).join("")}
        </div>
      </div>`;
  }

  else if (state.activeTab === "contracts") {
    titleEl.textContent = "📜 Контракты гильдии";
    const mult = hasRelic("navigator_chrono") ? 1.25 : 1.0;
    bodyEl.innerHTML = state.contracts.map(c => {
      const scaledReward = {};
      Object.entries(c.reward).forEach(([k, v]) => scaledReward[k] = Math.round(v * mult));
      return `
        <div class="card">
          <h3>${c.title} <span>${c.done ? "✅ Выполнен" : "Активен"}</span></h3>
          <p>Требуется доставить:</p>
          ${formatCostInteractiveHtml(c.req)}
          <p>Награда: ${formatResList(scaledReward)}</p>
          ${c.done ? "" : `<button class="btn gold contract-btn" data-cid="${c.id}" data-cost='${JSON.stringify(c.req)}' ${canAfford(c.req) ? "" : "disabled"}>Сдать контракт</button>`}
        </div>`;
    }).join("");

    bodyEl.querySelectorAll(".contract-btn").forEach(b => b.addEventListener("click", () => {
      const c = state.contracts.find(x => x.id === b.dataset.cid);
      if (!c || c.done || !spend(c.req)) return;
      const scaledReward = {};
      Object.entries(c.reward).forEach(([k, v]) => scaledReward[k] = Math.round(v * mult));
      gainRes(scaledReward);
      c.done = true;
      playTone(660, 0.25, "sine", 0.06);
      toast(`Контракт «${c.title}» выполнен!`, "#26783a");
      saveState();
      renderAll();
    }));
  }
}

function openSeaEventModal(ev) {
  const modal = document.getElementById("event-modal");
  const title = document.getElementById("modal-title");
  const desc = document.getElementById("modal-desc");
  const actions = document.getElementById("modal-actions");

  state.seaEvents = state.seaEvents.filter(x => x.id !== ev.id);

  if (ev.kind === "bottle") {
    title.textContent = "🍾 Бутылка с древней картой";
    desc.textContent = "Внутри плотно закупоренной бутылки виднеется обрывок пергамента с координатами отмели.";
    actions.innerHTML = `
      <button class="btn gold" id="ev-opt-1">Расшифровать координаты (+35 🪙, +4 🦪)</button>
      <button class="btn" id="ev-opt-2">Передать в Атлас гильдии (+2 💎)</button>`;
    document.getElementById("ev-opt-1").onclick = () => {
      gainRes({ coins: 35, pearls: 4 });
      modal.classList.remove("open");
      renderAll();
    };
    document.getElementById("ev-opt-2").onclick = () => {
      gainRes({ gems: 2 });
      modal.classList.remove("open");
      renderAll();
    };
  } else if (ev.kind === "merchant") {
    title.textContent = "⛵ Бродячий торговец на плоту";
    desc.textContent = "Старый мореход предлагает обменять излишки древесины на редкие самоцветы.";
    actions.innerHTML = `
      <button class="btn gold" id="ev-opt-1" ${canAfford({ wood: 40 }) ? "" : "disabled"}>Обменять 40 🪵 на 3 💎</button>
      <button class="btn" id="ev-opt-2">Пожелать попутного ветра (+20 🪙)</button>`;
    document.getElementById("ev-opt-1").onclick = () => {
      if (spend({ wood: 40 })) gainRes({ gems: 3 });
      modal.classList.remove("open");
      renderAll();
    };
    document.getElementById("ev-opt-2").onclick = () => {
      gainRes({ coins: 20 });
      modal.classList.remove("open");
      renderAll();
    };
  } else {
    title.textContent = "🐋 Встреча с синим левиафаном";
    desc.textContent = "Огромный кит спокойно вынырнул рядом с архипелагом. Команда в восторге от зрелища!";
    if (!state.atlas.fauna.includes("whale")) state.atlas.fauna.push("whale");
    actions.innerHTML = `
      <button class="btn gold" id="ev-opt-1">Занести в Атлас гильдии (+40 🪙, +5 🦪)</button>`;
    document.getElementById("ev-opt-1").onclick = () => {
      gainRes({ coins: 40, pearls: 5 });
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
