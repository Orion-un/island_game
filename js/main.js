// Игровой цикл, рябь дождя, морские события (TTL 60 сек), маршруты кораблей и запуск игры

function spawnStormChests() {
  const unlocked = ISLAND_DEFS.filter(i => state.islands[i.id]?.unlocked);
  if (!unlocked.length) return;
  const target = unlocked[Math.floor(Math.random() * unlocked.length)];
  const angle = Math.random() * Math.PI * 2;
  state.chests.push({
    id: "chest_" + Date.now() + "_" + Math.random(),
    x: Math.round(target.x + Math.cos(angle) * (target.rx + 16)),
    y: Math.round(target.y + Math.sin(angle) * (target.ry + 14))
  });
  if (state.chests.length > 4) state.chests.shift();
  toast("⛈️ После дождя к берегу прибило трофейный сундук!", "#e69d24");
}

function spawnRainRipples(dt) {
  state.ripples = state.ripples || [];
  if (state.weather === "rain") {
    const count = Math.max(1, Math.round(dt * 18));
    for (let i = 0; i < count; i++) {
      if (state.ripples.length >= 90) state.ripples.shift();
      state.ripples.push({
        x: 60 + Math.random() * (WORLD_W - 120),
        y: 60 + Math.random() * (WORLD_H - 120),
        life: 0.65 + Math.random() * 0.35,
        maxLife: 1.0,
        maxRadius: 10 + Math.random() * 10
      });
    }
  }
  for (let i = state.ripples.length - 1; i >= 0; i--) {
    state.ripples[i].life -= dt;
    if (state.ripples[i].life <= 0) state.ripples.splice(i, 1);
  }
}

function spawnSeaEvent() {
  if (state.seaEvents.length >= 5) return;
  const kinds = typeof SEA_EVENT_KINDS !== "undefined" && SEA_EVENT_KINDS.length
    ? SEA_EVENT_KINDS
    : [
        { kind: "crate", icon: "🧰", label: "Плавающий ящик", desc: "Прибило припасы." },
        { kind: "bottle", icon: "🍾", label: "Бутылка с картой", desc: "Шифр и самоцветы." },
        { kind: "whale", icon: "🐋", label: "Стая китов", desc: "Богатый улов рыбы." },
        { kind: "shoal", icon: "🐟", label: "Косяк рыбы", desc: "Свежий улов." },
        { kind: "wreck", icon: "⚓", label: "Обломки брига", desc: "Редкие находки." }
      ];

  const tpl = kinds[Math.floor(Math.random() * kinds.length)];
  let ex = 240 + Math.floor(Math.random() * 920);
  let ey = 170 + Math.floor(Math.random() * 520);

  for (let attempt = 0; attempt < 10; attempt++) {
    const cx = 220 + Math.floor(Math.random() * 960);
    const cy = 160 + Math.floor(Math.random() * 540);
    const nearIsland = ISLAND_DEFS.some(isl => Math.hypot(cx - isl.x, cy - isl.y) < 120);
    if (!nearIsland) {
      ex = cx;
      ey = cy;
      break;
    }
  }

  state.seaEvents.push({
    id: "ev_" + Date.now() + "_" + Math.random(),
    kind: tpl.kind,
    icon: tpl.icon,
    label: tpl.label,
    desc: tpl.desc,
    x: ex,
    y: ey,
    age: 0,
    ttl: SEA_EVENT_TTL,
    claimedByShipId: null
  });
  toast(`🔭 Новое событие в море (60 сек): ${tpl.icon} ${tpl.label} — отправьте корабль!`);
}

let dragState = { active: false, moved: false, startX: 0, startY: 0, origTx: 0, origTy: 0 };

function handleCanvasClick(clientX, clientY) {
  const pt = screenToWorld(clientX, clientY);

  for (let i = state.chests.length - 1; i >= 0; i--) {
    const c = state.chests[i];
    if (Math.hypot(pt.x - c.x, pt.y - c.y) <= 20) {
      state.chests.splice(i, 1);
      const mult = hasRelic("depth_prism") ? 1.25 : 1.0;
      const gold = Math.round((12 + Math.random() * 12) * mult);
      const fish = Math.round((6 + Math.random() * 6) * mult);
      gainRes({ gold, fish });
      spawnBuildParticles(c.x, c.y, "#ffd166", 14);
      playTone(690, 0.25, "triangle", 0.06);
      toast(`Сундук открыт: +${gold} 🪙, +${fish} 🐟!`, "#e69d24");
      saveState();
      renderAll();
      return;
    }
  }

  for (let i = state.seaEvents.length - 1; i >= 0; i--) {
    const ev = state.seaEvents[i];
    if (Math.hypot(pt.x - ev.x, pt.y - ev.y) <= 24) {
      handleSeaEventClick(ev);
      return;
    }
  }

  for (const isl of ISLAND_DEFS) {
    const dx = (pt.x - isl.x) / (isl.rx + 14);
    const dy = (pt.y - isl.y) / (isl.ry + 18);
    if (dx * dx + dy * dy <= 1.0) {
      state.selectedIsland = isl.id;
      playTone(360, 0.1, "sine", 0.04);
      saveState();
      renderAll();
      return;
    }
  }
}

canvas.addEventListener("pointerdown", e => {
  if (e.button !== 0 && e.pointerType === "mouse") return;
  dragState = {
    active: true, moved: false,
    startX: e.clientX, startY: e.clientY,
    origTx: state.camera.tx, origTy: state.camera.ty
  };
  canvas.classList.add("panning");
});

window.addEventListener("pointermove", e => {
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

window.addEventListener("pointerup", e => {
  if (!dragState.active) return;
  const wasMoved = dragState.moved;
  dragState.active = false;
  canvas.classList.remove("panning");
  if (!wasMoved) {
    handleCanvasClick(e.clientX, e.clientY);
  }
  setTimeout(() => { dragState.moved = false; }, 0);
});

canvas.addEventListener("wheel", e => {
  e.preventDefault();
  const factor = e.deltaY < 0 ? 1.14 : 1 / 1.14;
  zoomAt(factor, e.clientX, e.clientY);
}, { passive: false });

document.getElementById("btn-zoom-in")?.addEventListener("click", () => {
  const rect = canvas.getBoundingClientRect();
  zoomAt(1.2, rect.left + rect.width / 2, rect.top + rect.height / 2);
});

document.getElementById("btn-zoom-out")?.addEventListener("click", () => {
  const rect = canvas.getBoundingClientRect();
  zoomAt(1 / 1.2, rect.left + rect.width / 2, rect.top + rect.height / 2);
});

document.getElementById("btn-zoom-reset")?.addEventListener("click", () => {
  state.camera = { scale: 1, tx: 0, ty: 0 };
  applyCamera();
  saveState();
});

let lastPinchDist = null;
canvas.addEventListener("touchstart", e => {
  if (e.touches.length === 2) {
    dragState.active = false;
    lastPinchDist = Math.hypot(
      e.touches[0].clientX - e.touches[1].clientX,
      e.touches[0].clientY - e.touches[1].clientY
    );
  }
}, { passive: true });

canvas.addEventListener("touchmove", e => {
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

document.getElementById("btn-reset-save")?.addEventListener("click", () => {
  localStorage.removeItem(SAVE_KEY);
  state = createDefaultState();
  renderAll();
  toast("Прогресс сброшен. Снова 20 свободных людей и 1 исследовательский корабль!");
});

window.addEventListener("pagehide", saveState);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) saveState();
});

function completeShipLeg(ship) {
  const endX = ship.toX;
  const endY = ship.toY;
  ship.x = endX;
  ship.y = endY;
  ship.progress = 0;
  ship.trail = [];

  // Если корабль возвращался домой после рейса
  if (ship.returning) {
    ship.returning = false;
    ship.missionType = null;
    ship.reconTarget = null;
    ship.eventId = null;
    ship.to = null;
    ship.toX = null;
    ship.toY = null;
    ship.fromX = ship.homeX;
    ship.fromY = ship.homeY;
    toast(`⚓ ${ship.name} вернулся на базу и готов к новому рейсу.`, "#1f8a7c");
    saveState();
    renderAll();
    return;
  }

  // Прибытие на морское событие -> забираем награду и отправляемся обратно
  if (ship.missionType === "event") {
    const evIdx = state.seaEvents.findIndex(e => e.id === ship.eventId);
    if (evIdx !== -1) {
      const ev = state.seaEvents.splice(evIdx, 1)[0];
      claimSeaEventReward(ev);
    } else {
      toast(`🌊 ${ship.name} прибыл к точке события, но оно уже уплыло. Возвращается домой.`, "#e69d24");
    }
    ship.eventId = null;
    ship.returning = true;
    startShipLeg(ship, ship.homeX, ship.homeY, {
      missionType: "event",
      returning: true
    });
    saveState();
    renderAll();
    return;
  }

  // Прибытие на остров для разведки -> открываем остров и возвращаемся домой
  if (ship.missionType === "recon" && ship.reconTarget) {
    const islId = ship.reconTarget;
    const isl = ISLAND_DEFS.find(i => i.id === islId);
    if (isl && state.islands[islId] && !state.islands[islId].unlocked) {
      state.islands[islId].unlocked = true;
      state.islands[islId].buildAnim = 1;
      state.selectedIsland = islId;
      gainRes({ gems: 1 });
      spawnBuildParticles(isl.x, isl.y, "#ffd166", 20);
      playTone(640, 0.28, "triangle", 0.06);
      toast(`🏝️ ${ship.name} открыл «${isl.name}» (+1 💎) и возвращается на базу!`, "#26783a");
    }
    ship.reconTarget = null;
    ship.returning = true;
    startShipLeg(ship, ship.homeX, ship.homeY, {
      missionType: "recon",
      returning: true
    });
    saveState();
    renderAll();
    return;
  }

  // Обычный переход между точками
  ship.missionType = null;
  ship.reconTarget = null;
  ship.eventId = null;
  ship.to = null;
  ship.toX = null;
  ship.toY = null;
}

let lastTs = performance.now();
let saveTimer = 0;
let eventSpawnTimer = 14;
let totalTime = 0;

function tick(now) {
  const rawDt = Math.min((now - lastTs) / 1000, 0.25);
  lastTs = now;
  const dt = rawDt * (state.speed || 1);
  totalTime += dt;

  const rates = calcRates();
  Object.entries(rates).forEach(([k, v]) => {
    if (k === "fish" && v < 0) {
      state.resources.fish = Math.max(0, (state.resources.fish || 0) + v * dt);
    } else {
      state.resources[k] = Math.max(0, (state.resources[k] || 0) + v * dt);
    }
  });

  growColoniesPopulation(dt);
  spawnRainRipples(dt);

  state.timeOfDay = (state.timeOfDay + dt * 0.006) % 1;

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
    const pool = ["clear", "fog", "rain"];
    state.weather = pool[Math.floor(Math.random() * pool.length)];
    state.weatherTimer = 38 + Math.random() * 24;
    if (prevWeather === "rain" && state.weather !== "rain") {
      spawnStormChests();
    }
  }

  state.ships.forEach(ship => {
    if (ship.toX === null || ship.toY === null) return;

    const startX = typeof ship.fromX === "number" ? ship.fromX : ship.x;
    const startY = typeof ship.fromY === "number" ? ship.fromY : ship.y;
    const dist = Math.hypot(ship.toX - startX, ship.toY - startY) || 1;
    const role = ship.shipRole || ship.type || "research";
    const roleMeta = SHIP_TYPES[role] || SHIP_TYPES.research;
    const relicBonus = hasRelic("wind_compass") ? 1.25 : 1.0;
    const pxPerSec = 95 * (roleMeta.speedMult || 1.0) * relicBonus;

    ship.progress += (pxPerSec * dt) / dist;
    if (ship.progress >= 1) {
      completeShipLeg(ship);
    } else {
      ship.x = startX + (ship.toX - startX) * ship.progress;
      ship.y = startY + (ship.toY - startY) * ship.progress;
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
    eventSpawnTimer = 16 + Math.random() * 10;
    spawnSeaEvent();
  }

  for (let i = state.seaEvents.length - 1; i >= 0; i--) {
    const ev = state.seaEvents[i];
    ev.age = (ev.age || 0) + dt;
    if (ev.age >= (ev.ttl || SEA_EVENT_TTL)) {
      const expired = state.seaEvents.splice(i, 1)[0];
      // Если корабль шёл к событию, но событие истекло — возвращаем корабль на базу
      state.ships.forEach(ship => {
        if (ship.missionType === "event" && !ship.returning && ship.eventId === expired.id) {
          ship.eventId = null;
          ship.returning = true;
          startShipLeg(ship, ship.homeX, ship.homeY, {
            missionType: "event",
            returning: true
          });
        }
      });
      toast(`⏳ Событие «${expired.label || "в море"}» исчезло (прошло 60 сек).`);
    }
  }

  renderTopBar();
  updateEnvironmentVisuals();
  renderStrategyScene(totalTime);
  syncIslandLabels();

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
    `⏳ За ${formatDurationShort(offlineReport.seconds)} в отпуске добыто: ${formatResList(offlineReport.gained)}`,
    "#26783a"
  );
}
requestAnimationFrame(tick);
