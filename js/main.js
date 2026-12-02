// Игровой цикл, управление камерой/кликами, события в море и запуск игры

function spawnStormChests() {
  const unlocked = ISLAND_DEFS.filter(i => state.islands[i.id].unlocked);
  if (!unlocked.length) return;
  const target = unlocked[Math.floor(Math.random() * unlocked.length)];
  const angle = Math.random() * Math.PI * 2;
  state.chests.push({
    id: "chest_" + Date.now() + Math.random(),
    x: Math.round(target.x + Math.cos(angle) * (target.rx + 16)),
    y: Math.round(target.y + Math.sin(angle) * (target.ry + 14))
  });
  if (state.chests.length > 4) state.chests.shift();
  toast("⛈️ После шторма к берегу прибило трофейный сундук!", "#e69d24");
}

function spawnSeaEvent() {
  if (state.seaEvents.length >= 2) return;
  const kinds = ["bottle", "merchant", "whale"];
  const kind = kinds[Math.floor(Math.random() * kinds.length)];
  state.seaEvents.push({
    id: "ev_" + Date.now() + Math.random(),
    kind,
    x: 240 + Math.floor(Math.random() * 920),
    y: 180 + Math.floor(Math.random() * 520)
  });
  toast("🔭 На горизонте замечено морское событие!");
}

let dragState = { active: false, moved: false, startX: 0, startY: 0, origTx: 0, origTy: 0 };

function handleCanvasClick(clientX, clientY) {
  const pt = screenToWorld(clientX, clientY);

  for (let i = state.chests.length - 1; i >= 0; i--) {
    const c = state.chests[i];
    if (Math.hypot(pt.x - c.x, pt.y - c.y) <= 20) {
      state.chests.splice(i, 1);
      const mult = hasRelic("depth_prism") ? 1.25 : 1.0;
      const coins = Math.round((30 + Math.random() * 30) * mult);
      const pearls = Math.round((3 + Math.random() * 4) * mult);
      gainRes({ coins, pearls });
      spawnBuildParticles(c.x, c.y, "#ffd166", 14);
      playTone(690, 0.25, "triangle", 0.06);
      toast(`Сундук открыт: +${coins} 🪙, +${pearls} 🦪!`, "#e69d24");
      saveState();
      renderAll();
      return;
    }
  }

  for (let i = state.seaEvents.length - 1; i >= 0; i--) {
    const ev = state.seaEvents[i];
    if (Math.hypot(pt.x - ev.x, pt.y - ev.y) <= 22) {
      openSeaEventModal(ev);
      return;
    }
  }

  for (let i = state.ships.length - 1; i >= 0; i--) {
    const ship = state.ships[i];
    if (Math.hypot(pt.x - ship.x, pt.y - ship.y) <= 26) {
      state.selectedShipId = ship.id;
      state.activeTab = "shipyard";
      state.panelOpen = true;
      document.querySelectorAll(".bottom-dock [data-tab]").forEach(b => b.classList.toggle("active", b.dataset.tab === "shipyard"));
      saveState();
      renderSidePanel();
      return;
    }
  }

  for (const isl of ISLAND_DEFS) {
    const dx = (pt.x - isl.x) / (isl.rx + 14);
    const dy = (pt.y - isl.y) / (isl.ry + 18);
    if (dx * dx + dy * dy <= 1.0) {
      state.selectedIsland = isl.id;
      state.activeTab = "island";
      state.panelOpen = true;
      document.querySelectorAll(".bottom-dock [data-tab]").forEach(b => b.classList.toggle("active", b.dataset.tab === "island"));
      playTone(360, 0.1, "sine", 0.04);
      saveState();
      renderSidePanel();
      return;
    }
  }
}

canvas.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 && e.pointerType === "mouse") return;
  dragState = {
    active: true, moved: false,
    startX: e.clientX, startY: e.clientY,
    origTx: state.camera.tx, origTy: state.camera.ty
  };
  canvas.classList.add("panning");
});

window.addEventListener("pointermove", (e) => {
  if (!dragState.active) return;
  const dx = e.clientX - dragState.startX;
  const dy = e.clientY - dragState.startY;
  if (Math.hypot(dx, dy) > 6) dragState.moved = true;
  if (!dragState.moved) return;

  const { baseScale } = getBaseFitTransform();
  state.camera.tx = dragState.origTx + (dx * dpr) / baseScale;
  state.camera.ty = dragState.origTy + (dy * dpr) / baseScale;
  applyCamera();
});

window.addEventListener("pointerup", (e) => {
  if (!dragState.active) return;
  const wasMoved = dragState.moved;
  dragState.active = false;
  canvas.classList.remove("panning");
  if (!wasMoved) {
    handleCanvasClick(e.clientX, e.clientY);
  }
  setTimeout(() => { dragState.moved = false; }, 0);
});

canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  const factor = e.deltaY < 0 ? 1.14 : 1 / 1.14;
  zoomAt(factor, e.clientX, e.clientY);
}, { passive: false });

document.getElementById("zoom-in").addEventListener("click", () => {
  const rect = canvas.getBoundingClientRect();
  zoomAt(1.2, rect.left + rect.width / 2, rect.top + rect.height / 2);
});

document.getElementById("zoom-out").addEventListener("click", () => {
  const rect = canvas.getBoundingClientRect();
  zoomAt(1 / 1.2, rect.left + rect.width / 2, rect.top + rect.height / 2);
});

document.getElementById("zoom-reset").addEventListener("click", () => {
  state.camera = { scale: 1, tx: 0, ty: 0 };
  applyCamera();
  saveState();
});

let lastPinchDist = null;
canvas.addEventListener("touchstart", (e) => {
  if (e.touches.length === 2) {
    dragState.active = false;
    lastPinchDist = Math.hypot(
      e.touches[0].clientX - e.touches[1].clientX,
      e.touches[0].clientY - e.touches[1].clientY
    );
  }
}, { passive: true });

canvas.addEventListener("touchmove", (e) => {
  if (e.touches.length === 2 && lastPinchDist) {
    e.preventDefault();
    const dist = Math.hypot(
      e.touches[0].clientX - e.touches[1].clientX,
      e.touches[0].clientY - e.touches[1].clientY
    );
    const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
    const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
    zoomAt(dist / lastPinchDist, midX, midY);
    lastPinchDist = dist;
  }
}, { passive: false });

canvas.addEventListener("touchend", () => {
  lastPinchDist = null;
});

document.querySelectorAll("[data-speed]").forEach(btn => {
  btn.addEventListener("click", () => {
    state.speed = Number(btn.dataset.speed);
    document.querySelectorAll("[data-speed]").forEach(b => b.classList.toggle("active", b === btn));
  });
});

const soundBtn = document.getElementById("sound-btn");
soundBtn.textContent = state.sound ? "🔊 Звук" : "🔇 Тихо";
soundBtn.addEventListener("click", () => {
  state.sound = !state.sound;
  soundBtn.textContent = state.sound ? "🔊 Звук" : "🔇 Тихо";
  if (state.sound) playTone(520, 0.15);
  saveState();
});

document.querySelectorAll(".bottom-dock [data-tab]").forEach(btn => {
  btn.addEventListener("click", () => {
    state.activeTab = btn.dataset.tab;
    state.panelOpen = true;
    document.querySelectorAll(".bottom-dock [data-tab]").forEach(b => b.classList.toggle("active", b === btn));
    renderSidePanel();
  });
});

document.getElementById("close-panel").addEventListener("click", () => {
  state.panelOpen = false;
  renderSidePanel();
});

document.getElementById("reset-save").addEventListener("click", () => {
  if (!confirm("Сбросить прогресс и начать «Карманный архипелаг» заново?")) return;
  localStorage.removeItem(SAVE_KEY);
  state = createDefaultState();
  renderAll();
  toast("Игра сброшена к началу!");
});

window.addEventListener("pagehide", saveState);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) saveState();
});

let lastTs = performance.now();
let saveTimer = 0;
let eventSpawnTimer = 24;
let totalTime = 0;

function tick(now) {
  const rawDt = Math.min((now - lastTs) / 1000, 0.25);
  lastTs = now;
  const dt = rawDt * state.speed;
  totalTime += dt;

  const rates = calcRates();
  Object.entries(rates).forEach(([k, v]) => {
    state.res[k] = (state.res[k] || 0) + v * dt;
  });

  state.timeOfDay = (state.timeOfDay + dt * 0.006) % 1;

  // Обновление анимаций постройки и частиц
  ISLAND_DEFS.forEach(isl => {
    const st = state.islands[isl.id];
    if (st && st.buildAnim > 0) {
      st.buildAnim = Math.max(0, st.buildAnim - rawDt * 2.6);
    }
  });
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * rawDt;
    p.y += p.vy * rawDt;
    p.vy += 45 * rawDt;
    p.life -= rawDt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }

  state.weatherTimer -= dt;
  if (state.weatherTimer <= 0) {
    const prevWeather = state.weather;
    const next = WEATHER_TYPES[Math.floor(Math.random() * WEATHER_TYPES.length)];
    state.weather = next.id;
    state.weatherTimer = 38 + Math.random() * 28;
    if (!state.atlas.weathers.includes(next.id)) state.atlas.weathers.push(next.id);
    toast(`Погода изменилась: ${next.icon} ${next.name}`);
    if (prevWeather === "storm" && next.id !== "storm") {
      spawnStormChests();
    }
  }

  const wObj = WEATHER_TYPES.find(w => w.id === state.weather) || WEATHER_TYPES[0];
  const fleetSpeedBonus = getFleetSpeedBonus();

  state.ships.forEach(ship => {
    if (!ship.to) return;
    const a = ISLAND_DEFS.find(i => i.id === ship.from);
    const b = ISLAND_DEFS.find(i => i.id === ship.to);
    if (!a || !b) {
      ship.to = null;
      ship.isRecon = false;
      return;
    }

    const dist = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const sc = SHIP_CLASSES[ship.type];
    const weatherMult = hasRelic("current_atlas") ? 1.0 : Math.max(wObj.speedMult, sc.stormResist);
    const pxPerSec = sc.speed * fleetSpeedBonus * weatherMult;

    ship.progress += (pxPerSec * dt) / dist;
    if (ship.progress >= 1) {
      ship.progress = 0;
      ship.from = b.id;
      ship.to = null;
      ship.x = b.x;
      ship.y = b.y;
      ship.trail = [];

      if (ship.isRecon && !state.islands[b.id].unlocked) {
        ship.isRecon = false;
        state.islands[b.id].unlocked = true;
        state.islands[b.id].buildAnim = 1;
        state.selectedIsland = b.id;
        state.activeTab = "island";
        state.panelOpen = true;
        if (!state.atlas.islands.includes(b.id)) state.atlas.islands.push(b.id);
        spawnBuildParticles(b.x, b.y, "#ffd166", 20);
        playTone(640, 0.28, "triangle", 0.06);
        toast(`🏝️ ${ship.name} разведал и открыл «${b.name}»!`, "#26783a");
        saveState();
        renderSidePanel();
      } else {
        ship.isRecon = false;
        const destMarketLvl = state.islands[b.id]?.buildings?.market || 0;
        const portBonus = 1 + destMarketLvl * 0.1;
        const rewardCoins = Math.round((22 + Math.random() * 16) * sc.cargoMult * portBonus);
        const rewardSpec = Math.round((8 + Math.random() * 7) * sc.cargoMult * portBonus);
        const specMeta = RES_META[b.specialty];
        gainRes({ coins: rewardCoins, [b.specialty]: rewardSpec });
        playTone(540, 0.2, "triangle", 0.05);
        toast(`⛵ ${ship.name} прибыл в «${b.name}»: +${rewardCoins} 🪙, +${rewardSpec} ${specMeta.icon} ${specMeta.label}!`);
        saveState();
        if (state.activeTab === "shipyard") renderSidePanel();
      }
    } else {
      ship.x = a.x + (b.x - a.x) * ship.progress;
      ship.y = a.y + (b.y - a.y) * ship.progress;
      ship.trail = ship.trail || [];
      const lastPt = ship.trail[ship.trail.length - 1];
      if (!lastPt || Math.hypot(ship.x - lastPt.x, ship.y - lastPt.y) > 7) {
        ship.trail.push({ x: ship.x, y: ship.y });
        if (ship.trail.length > 14) ship.trail.shift();
      }
    }
  });

  eventSpawnTimer -= dt;
  if (eventSpawnTimer <= 0) {
    eventSpawnTimer = 34 + Math.random() * 24;
    spawnSeaEvent();
  }

  renderTopBar();
  updateEnvironmentVisuals();
  renderStrategyScene(totalTime);
  syncIslandLabels();
  refreshPanelAffordability();

  saveTimer += rawDt;
  if (saveTimer >= 5) {
    saveTimer = 0;
    saveState();
  }
  requestAnimationFrame(tick);
}

spawnSeaEvent();
renderAll();
if (offlineReport && Object.keys(offlineReport.gained).length > 0) {
  toast(
    `⏳ За ${formatDurationShort(offlineReport.seconds)} в отпуске добыто (65%): ${formatResList(offlineReport.gained)}`,
    "#26783a"
  );
}
requestAnimationFrame(tick);
