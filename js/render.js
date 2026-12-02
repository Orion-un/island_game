// Отрисовка 2.5D-сцены архипелага на Canvas, портов, ряби от дождя, камеры и меток островов

const canvas = document.getElementById("sea-canvas");
const ctx = canvas.getContext("2d");
const dpr = Math.min(window.devicePixelRatio || 1, 2);

function resizeCanvas() {
  const w = Math.max(320, Math.floor(window.innerWidth * dpr));
  const h = Math.max(240, Math.floor(window.innerHeight * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

function hash2(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function getBaseFitTransform() {
  const scaleX = canvas.width / WORLD_W;
  const scaleY = canvas.height / WORLD_H;
  const baseScale = Math.max(scaleX, scaleY);
  const offsetX = (canvas.width - WORLD_W * baseScale) * 0.5;
  const offsetY = (canvas.height - WORLD_H * baseScale) * 0.5;
  return { baseScale, offsetX, offsetY };
}

function screenToWorld(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const vx = (clientX - rect.left) * dpr;
  const vy = (clientY - rect.top) * dpr;
  const { baseScale, offsetX, offsetY } = getBaseFitTransform();
  const wx = ((vx - offsetX) / baseScale - state.camera.tx) / state.camera.scale;
  const wy = ((vy - offsetY) / baseScale - state.camera.ty) / state.camera.scale;
  return { x: wx, y: wy };
}

function clampCamera() {
  const cam = state.camera;
  cam.scale = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, cam.scale));
  const maxPanX = 520 * Math.max(1, cam.scale);
  const maxPanY = 340 * Math.max(1, cam.scale);
  cam.tx = Math.min(maxPanX, Math.max(-maxPanX, cam.tx));
  cam.ty = Math.min(maxPanY, Math.max(-maxPanY, cam.ty));
}

function applyCamera() {
  clampCamera();
  const badge = document.getElementById("zoom-badge");
  if (badge) badge.textContent = `${Math.round(state.camera.scale * 100)}%`;
}

function zoomAt(factor, clientX, clientY) {
  const cam = state.camera;
  const prevScale = cam.scale;
  const nextScale = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, prevScale * factor));
  if (nextScale === prevScale) return;

  const rect = canvas.getBoundingClientRect();
  const vx = (clientX - rect.left) * dpr;
  const vy = (clientY - rect.top) * dpr;
  const { baseScale, offsetX, offsetY } = getBaseFitTransform();
  const sx = (vx - offsetX) / baseScale;
  const sy = (vy - offsetY) / baseScale;

  const worldX = (sx - cam.tx) / prevScale;
  const worldY = (sy - cam.ty) / prevScale;
  cam.scale = nextScale;
  cam.tx = sx - worldX * nextScale;
  cam.ty = sy - worldY * nextScale;
  applyCamera();
}

function spawnBuildParticles(wx, wy, color = "#ffd166", count = 14) {
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const spd = 22 + Math.random() * 45;
    state.particles.push({
      x: wx, y: wy,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 18,
      life: 0.75 + Math.random() * 0.35,
      maxLife: 1.1,
      r: 2.5 + Math.random() * 3,
      color
    });
  }
}

function traceIslandPath(cx, cy, isl, scaleRx = 1, scaleRy = 1, steps = 72) {
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const seed = isl.shapeSeed || 1;
    const amp = isl.lobeAmp || 0.15;
    const freq = isl.lobeFreq || 3;
    const mod = 1
      + Math.sin(a * freq + seed) * amp
      + Math.cos(a * (freq + 2) - seed * 1.7) * (amp * 0.45);
    const px = cx + Math.cos(a) * isl.rx * scaleRx * mod;
    const py = cy + Math.sin(a) * isl.ry * scaleRy * mod;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawSoftShadowEllipse(cx, cy, rx, ry, alpha = 0.28) {
  ctx.save();
  ctx.fillStyle = `rgba(14, 24, 36, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(cx + 5, cy + 6, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSeaPortPier25D(x, y, isl, t) {
  const pierX = x + isl.rx * 0.18;
  const pierY = y + isl.ry * 0.68;

  drawSoftShadowEllipse(pierX + 4, pierY + 6, 16, 6, 0.25);

  ctx.fillStyle = "#5c3415";
  ctx.strokeStyle = "#2d1607";
  ctx.lineWidth = 1.5;
  [-10, 0, 10].forEach(dx => {
    ctx.fillRect(pierX + dx - 1.5, pierY + 2, 3, 7);
    ctx.strokeRect(pierX + dx - 1.5, pierY + 2, 3, 7);
  });

  ctx.fillStyle = "#c98a4b";
  ctx.beginPath();
  ctx.roundRect(pierX - 13, pierY - 3, 26, 7, 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#48cae4";
  ctx.beginPath();
  ctx.arc(pierX + 8, pierY - 7, 3.5 + Math.sin(t * 4) * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawBadgeTag(pierX, pierY - 15, "⚓ Порт", "#48cae4");
}

function drawCozyHouse25D(x, y, roofMain, roofDark, nightGlow = false) {
  drawSoftShadowEllipse(x, y + 6, 22, 8, 0.26);

  const wallGrad = ctx.createLinearGradient(x - 16, y - 12, x + 16, y + 6);
  wallGrad.addColorStop(0, "#f2bc74");
  wallGrad.addColorStop(1, "#b87432");
  ctx.fillStyle = wallGrad;
  ctx.strokeStyle = "#3d200c";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - 16, y - 11, 32, 16, 3);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#9c281f";
  ctx.fillRect(x - 3, y - 4, 6, 9);
  ctx.strokeRect(x - 3, y - 4, 6, 9);

  [-10, 6].forEach(wx => {
    ctx.fillStyle = nightGlow ? "#ffe885" : "#87ceeb";
    ctx.fillRect(x + wx, y - 7, 5, 5);
    ctx.strokeRect(x + wx, y - 7, 5, 5);
  });

  const roofGrad = ctx.createLinearGradient(x - 20, y - 24, x + 20, y - 10);
  roofGrad.addColorStop(0, roofMain);
  roofGrad.addColorStop(1, roofDark);
  ctx.fillStyle = roofGrad;
  ctx.beginPath();
  ctx.moveTo(x - 21, y - 10);
  ctx.lineTo(x, y - 24);
  ctx.lineTo(x + 21, y - 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawMill25D(x, y, t) {
  drawSoftShadowEllipse(x, y + 6, 16, 6, 0.25);
  const bodyGrad = ctx.createLinearGradient(x - 10, y - 20, x + 10, y + 5);
  bodyGrad.addColorStop(0, "#d48d48");
  bodyGrad.addColorStop(1, "#874e1e");
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = "#3d200c";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - 10, y - 18, 20, 23, 3);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#7a3e14";
  ctx.beginPath();
  ctx.moveTo(x - 12, y - 18);
  ctx.lineTo(x, y - 28);
  ctx.lineTo(x + 12, y - 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.translate(x, y - 20);
  ctx.rotate(t * 1.45);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = "#5c2e0e";
    ctx.fillRect(-1.5, -15, 3, 15);
    ctx.fillStyle = "#fff8e7";
    ctx.strokeStyle = "#5c2e0e";
    ctx.lineWidth = 1.2;
    ctx.fillRect(1, -14, 5, 9);
    ctx.strokeRect(1, -14, 5, 9);
  }
  ctx.restore();
}

function drawWoodenFence25D(x1, y1, count) {
  ctx.strokeStyle = "#4a250d";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < count; i++) {
    const fx = x1 + i * 8;
    ctx.fillStyle = "#b87435";
    ctx.fillRect(fx, y1 - 6, 3.5, 7);
    ctx.strokeRect(fx, y1 - 6, 3.5, 7);
    if (i < count - 1) {
      ctx.fillStyle = "#9c5e25";
      ctx.fillRect(fx + 2, y1 - 4, 7, 2.2);
    }
  }
}

function drawBadgeTag(cx, cy, label, borderCol) {
  ctx.save();
  ctx.font = "bold 10px 'Trebuchet MS', sans-serif";
  const w = Math.max(28, Math.round(ctx.measureText(label).width + 10));
  const h = 15;
  const bx = Math.round(cx - w / 2);
  const by = Math.round(cy - h / 2);

  ctx.fillStyle = "rgba(18, 9, 3, 0.35)";
  ctx.beginPath();
  ctx.roundRect(bx + 1, by + 2, w, h, 5);
  ctx.fill();

  ctx.fillStyle = "#fff8ea";
  ctx.strokeStyle = "#3d200c";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(bx, by, w, h, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = borderCol;
  ctx.fillRect(bx + 2, by + h - 3, w - 4, 2);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#2e1707";
  ctx.fillText(label, cx, by + h / 2 + 0.5);
  ctx.restore();
}

function drawIslandStructures25D(isl, st, t) {
  const x = isl.x;
  const y = isl.y;
  const nightGlow = isNight() || hasRelic("sun_lens");
  const items = [];

  ctx.save();
  ctx.strokeStyle = "rgba(232, 194, 125, 0.72)";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x + isl.rx * 0.14, y + isl.ry * 0.45);
  ctx.quadraticCurveTo(x, y + 6, x - 14, y - 6);
  ctx.stroke();
  ctx.restore();

  if (st.hasPort) {
    items.push({ y: y + isl.ry * 0.68, draw: () => drawSeaPortPier25D(x, y, isl, t) });
  }

  if (st.colonized && (st.population || 0) > 0) {
    items.push({ y: y - 10, draw: () => drawCozyHouse25D(x - 18, y - 10, isl.roof, isl.roofDark, nightGlow) });
    if (isl.landmark === "cozy_farm" || (st.processorLv || 0) > 0) {
      items.push({ y: y - 14, draw: () => drawMill25D(x + 18, y - 14, t) });
    }
    items.push({ y: y + 14, draw: () => drawWoodenFence25D(x - 24, y + 14, 4) });
    items.push({
      y: y + 18,
      draw: () => drawBadgeTag(x, y + 18, `👥${st.population}`, "#3ea342")
    });
    if ((st.processorLv || 0) > 0) {
      items.push({
        y: y - 12,
        draw: () => drawBadgeTag(x + isl.rx * 0.42, y - 12, `🏭${st.processorLv}`, "#48cae4")
      });
    }
  }

  const rx = x - isl.rx * 0.32;
  const ry = y + isl.ry * 0.34;
  items.push({
    y: ry,
    draw: () => {
      drawSoftShadowEllipse(rx, ry + 2, 11, 4, 0.24);
      const colMain = st.ruinExcavated ? "#48e5d8" : "#9aaab8";
      const colTop = st.ruinExcavated ? "#ffd166" : "#6c7d8c";
      ctx.fillStyle = colMain;
      ctx.strokeStyle = "#2c3845";
      ctx.lineWidth = 1.5;
      ctx.fillRect(rx - 7, ry - 9, 4, 10);
      ctx.strokeRect(rx - 7, ry - 9, 4, 10);
      ctx.fillRect(rx + 3, ry - 11, 4, 12);
      ctx.strokeRect(rx + 3, ry - 11, 4, 12);
      ctx.fillStyle = colTop;
      ctx.fillRect(rx - 9, ry - 13, 18, 3);
    }
  });

  items.sort((a, bItem) => a.y - bItem.y);
  items.forEach(it => it.draw());
}

function drawIsland25D(isl, st, isSelected, t) {
  const x = isl.x;
  const y = isl.y;
  const buildScale = st.buildAnim > 0 ? 1 + Math.sin(st.buildAnim * Math.PI) * 0.06 : 1;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(buildScale, buildScale);
  ctx.translate(-x, -y);

  if (!st.unlocked) {
    const ready = canAfford(isl.unlockCost);
    drawSoftShadowEllipse(x, y + 4, isl.rx * 0.98, isl.ry * 0.98, 0.25);
    const mistGrad = ctx.createRadialGradient(x - 16, y - 14, 10, x, y, isl.rx * 1.15);
    mistGrad.addColorStop(0, "#3b7e9c");
    mistGrad.addColorStop(1, "#18475e");
    ctx.fillStyle = mistGrad;
    traceIslandPath(x, y, isl, 1.0, 1.0);
    ctx.fill();

    ctx.strokeStyle = isSelected ? "#ffd166" : (ready ? "#f5b942" : "rgba(195, 235, 248, 0.55)");
    ctx.lineWidth = isSelected ? 2.5 : 1.8;
    ctx.setLineDash([6, 5]);
    ctx.lineDashOffset = -t * 14;
    traceIslandPath(x, y, isl, 1.03, 1.03);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }

  const pulse = Math.sin(t * 2.1 + x * 0.02) * 0.025;
  ctx.fillStyle = "rgba(88, 232, 224, 0.22)";
  traceIslandPath(x, y + 2, isl, 1.28 + pulse, 1.3 + pulse);
  ctx.fill();

  ctx.fillStyle = isl.midShallowColor || "#1a94b3";
  ctx.globalAlpha = 0.45;
  traceIslandPath(x, y + 2, isl, 1.18, 1.19);
  ctx.fill();

  ctx.fillStyle = isl.shallowColor || "#2bc4cf";
  ctx.globalAlpha = 0.62;
  traceIslandPath(x, y + 1, isl, 1.09, 1.1);
  ctx.fill();
  ctx.globalAlpha = 1;

  drawSoftShadowEllipse(x, y + 5, isl.rx * 0.98, isl.ry * 0.98, 0.26);
  const sandGrad = ctx.createLinearGradient(x - isl.rx, y - isl.ry, x + isl.rx, y + isl.ry);
  sandGrad.addColorStop(0, isl.sand);
  sandGrad.addColorStop(1, isl.sandDark);
  ctx.fillStyle = sandGrad;
  ctx.strokeStyle = "#5c3914";
  ctx.lineWidth = 2;
  traceIslandPath(x, y, isl, 1.0, 1.0);
  ctx.fill();
  ctx.stroke();

  const grassGrad = ctx.createRadialGradient(x - isl.rx * 0.2, y - isl.ry * 0.25, 8, x, y - 2, isl.rx * 0.85);
  grassGrad.addColorStop(0, isl.grassLight);
  grassGrad.addColorStop(0.6, isl.grass);
  grassGrad.addColorStop(1, isl.grassDark);
  ctx.fillStyle = grassGrad;
  ctx.strokeStyle = isl.grassDark;
  ctx.lineWidth = 1.6;
  traceIslandPath(x, y - 3, isl, 0.77, 0.74);
  ctx.fill();
  ctx.stroke();

  if (isSelected) {
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 5]);
    ctx.lineDashOffset = -t * 18;
    traceIslandPath(x, y, isl, 1.13, 1.14);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawIslandStructures25D(isl, st, t);
  ctx.restore();
}

function drawShips25D(t) {
  state.ships.forEach(ship => {
    const role = ship.shipRole || ship.type || "research";
    const isTrade = role === "trade";

    if (ship.toX !== null && ship.toY !== null) {
      ctx.save();
      ctx.strokeStyle = ship.returning ? "rgba(134, 239, 172, 0.55)" : "rgba(255, 224, 120, 0.65)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 5]);
      ctx.lineDashOffset = -t * 16;
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(ship.toX, ship.toY);
      ctx.stroke();
      ctx.restore();
    }

    if (ship.trail && ship.trail.length > 1) {
      for (let i = 0; i < ship.trail.length; i++) {
        const pt = ship.trail[i];
        const ratio = (i + 1) / ship.trail.length;
        ctx.fillStyle = `rgba(225, 250, 255, ${ratio * 0.34})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y + 4, 2.2 + ratio * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const sailObj = SAIL_COLORS.find(s => s.id === ship.sailColor) || SAIL_COLORS[0];
    const embObj = EMBLEMS.find(e => e.id === ship.emblem) || EMBLEMS[0];
    const sx = ship.x;
    const sy = ship.y + Math.sin(t * 3.2 + sx * 0.04) * 1.8;

    drawSoftShadowEllipse(sx, sy + 5, isTrade ? 18 : 16, 6, 0.25);

    ctx.strokeStyle = "#3d200c";
    ctx.lineWidth = 1.8;
    const hullGrad = ctx.createLinearGradient(sx - 15, sy + 2, sx + 15, sy + 8);
    if (isTrade) {
      hullGrad.addColorStop(0, "#d99b52");
      hullGrad.addColorStop(1, "#8c5319");
    } else {
      hullGrad.addColorStop(0, "#c2783e");
      hullGrad.addColorStop(1, "#7d451c");
    }
    ctx.fillStyle = hullGrad;
    ctx.beginPath();
    ctx.moveTo(sx - (isTrade ? 17 : 15), sy + 2);
    ctx.lineTo(sx + (isTrade ? 18 : 16), sy + 2);
    ctx.lineTo(sx + (isTrade ? 14 : 12), sy + 8);
    ctx.lineTo(sx - (isTrade ? 13 : 11), sy + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (isTrade) {
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(sx - 7, sy - 2, 5, 4);
      ctx.strokeRect(sx - 7, sy - 2, 5, 4);
      ctx.fillRect(sx + 2, sy - 2, 5, 4);
      ctx.strokeRect(sx + 2, sy - 2, 5, 4);
    }

    ctx.fillStyle = "#5c2e0e";
    ctx.fillRect(sx - 1.5, sy - 16, 3, 18);

    const swell = Math.sin(t * 4 + sx * 0.05) * 2.5;
    ctx.fillStyle = sailObj.color;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 15);
    ctx.quadraticCurveTo(sx + 13 + swell, sy - 7, sx, sy + 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.font = "bold 9px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#2e1707";
    ctx.fillText(isTrade ? "⛵" : embObj.symbol, sx + 4, sy - 6);

    let statusTag = isTrade ? "⛵ Торг" : "🧭 Разведка";
    if (ship.returning) statusTag = "↩️ Домой";
    else if (ship.missionType === "event") statusTag = "🌊 К событию";
    else if (ship.missionType === "recon") statusTag = "🏝️ Разведка";

    ctx.save();
    ctx.font = "bold 9px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    ctx.strokeStyle = "rgba(12, 22, 34, 0.85)";
    ctx.lineWidth = 3;
    ctx.fillStyle = "#fff8ea";
    ctx.strokeText(`${ship.name} · ${statusTag}`, sx, sy - 22);
    ctx.fillText(`${ship.name} · ${statusTag}`, sx, sy - 22);
    ctx.restore();
  });
}

function drawMapBadge25D(cx, cy, symbol, bgColor = "#fff8ea", borderColor = "#3d200c") {
  const w = 24, h = 22;
  const bx = Math.round(cx - w / 2);
  const by = Math.round(cy - h / 2);

  ctx.fillStyle = "rgba(15, 8, 2, 0.34)";
  ctx.beginPath();
  ctx.roundRect(bx + 1, by + 2, w, h, 6);
  ctx.fill();

  ctx.fillStyle = bgColor;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(bx, by, w, h, 6);
  ctx.fill();
  ctx.stroke();

  ctx.font = "12px 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(symbol, cx, cy + 0.5);
}

function drawChestsAndEvents25D(t) {
  state.chests.forEach(c => {
    const bob = Math.sin(t * 3 + c.x) * 2.2;
    const pulse = 13 + Math.sin(t * 3 + c.x) * 2.5;
    ctx.strokeStyle = "rgba(255, 224, 120, 0.78)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 4, pulse, pulse * 0.65, 0, 0, Math.PI * 2);
    ctx.stroke();
    drawMapBadge25D(c.x, c.y + bob, "🧰", "#ffe8a3", "#5c2d06");
  });

  state.seaEvents.forEach(ev => {
    const bob = Math.sin(t * 2.5 + ev.y) * 2.2;
    const pulse = 15 + Math.sin(t * 2.5 + ev.y) * 2.5;
    const rem = Math.max(0, Math.ceil((ev.ttl || SEA_EVENT_TTL) - (ev.age || 0)));
    const isClaimed = Boolean(ev.claimedByShipId);

    ctx.strokeStyle = isClaimed
      ? "rgba(255, 209, 102, 0.95)"
      : (rem <= 12 ? "rgba(255, 118, 118, 0.88)" : "rgba(155, 250, 242, 0.82)");
    ctx.lineWidth = isClaimed ? 2.2 : 1.6;
    ctx.beginPath();
    ctx.ellipse(ev.x, ev.y + 5, pulse, pulse * 0.65, 0, 0, Math.PI * 2);
    ctx.stroke();

    const icon = ev.icon || (ev.kind === "bottle" ? "🍾" : ev.kind === "whale" ? "🐋" : "🧰");
    drawMapBadge25D(ev.x, ev.y + bob, icon, isClaimed ? "#fff3b0" : "#fff8ea", "#3d200c");

    ctx.save();
    ctx.font = "bold 9px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    ctx.strokeStyle = "rgba(10, 22, 34, 0.88)";
    ctx.lineWidth = 3;
    ctx.fillStyle = isClaimed ? "#ffd166" : (rem <= 12 ? "#ff9e9e" : "#fff8ea");
    const label = isClaimed ? `🧭 ${rem}с` : `${rem}с`;
    ctx.strokeText(label, ev.x, ev.y + bob + 17);
    ctx.fillText(label, ev.x, ev.y + bob + 17);
    ctx.restore();
  });
}

function drawRainRipples25D() {
  if (!Array.isArray(state.ripples) || !state.ripples.length) return;
  ctx.save();
  state.ripples.forEach(r => {
    const progress = 1 - Math.max(0, r.life / r.maxLife);
    const radiusX = 3 + progress * r.maxRadius;
    const radiusY = radiusX * 0.58;
    const alpha = (1 - progress) * 0.52;
    ctx.strokeStyle = `rgba(216, 248, 255, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, radiusX, radiusY, 0, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.restore();
}

function drawParticles25D() {
  state.particles.forEach(p => {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

const labelsOverlay = document.getElementById("labels-overlay");
const labelEls = {};
ISLAND_DEFS.forEach(isl => {
  const el = document.createElement("div");
  el.className = "island-label-html";
  labelsOverlay.appendChild(el);
  labelEls[isl.id] = el;
});

function worldToScreenCss(wx, wy) {
  const { baseScale, offsetX, offsetY } = getBaseFitTransform();
  const vx = offsetX + (wx * state.camera.scale + state.camera.tx) * baseScale;
  const wy_screen = offsetY + (wy * state.camera.scale + state.camera.ty) * baseScale;
  return { x: vx / dpr, y: wy_screen / dpr };
}

function syncIslandLabels() {
  if (!labelsOverlay) return;
  const researchShip = getResearchShip();
  const shipBusy = isShipBusy(researchShip);

  ISLAND_DEFS.forEach(isl => {
    const el = labelEls[isl.id];
    const st = state.islands[isl.id];
    const isSelected = state.selectedIsland === isl.id;
    let wx = isl.x;
    let wy = isl.y + isl.ry + 22;
    let mainText = `${RES_META[isl.specialty]?.icon || ""} ${isl.name}`;
    let subText = st.hasPort ? "⚓ Порт · Нет жителей" : "Нет жителей — добыча 0";
    let supplyHtml = "";

    if (!st.unlocked) {
      const ready = canAfford(isl.unlockCost) && !shipBusy;
      wy = isl.y - 4;
      mainText = `🌫️ ${isl.name}`;
      subText = shipBusy ? "🧭 Корабль в рейсе" : (ready ? "✨ Готово к разведке" : "Нажмите для разведки");
    } else if (st.colonized && (st.population || 0) > 0) {
      const supply = getIslandFoodSupply(isl.id);
      const col = getFoodSupplyColor(supply);
      const prod = calcIslandProduction(isl, st);
      const specIcon = RES_META[isl.specialty]?.icon || "";
      const portMark = st.hasPort ? " · ⚓" : "";
      const specRateStr = isl.specialty === "fish"
        ? `🐟 +${prod.fishCaught.toFixed(2)}/с`
        : `${specIcon} +${prod.specialtyNet.toFixed(2)}/с · 🐟 +${prod.fishCaught.toFixed(2)}/с`;
      subText = `👥 ${st.population}${portMark} · ${specRateStr}`;
      supplyHtml = `
        <div class="food-bar-wrap" title="Снабжение едой (рыбой): ${supply}%">
          <div class="food-bar-fill" style="width:${supply}%;background:${col}"></div>
        </div>`;
    }

    const pos = worldToScreenCss(wx, wy);
    el.style.left = `${pos.x.toFixed(1)}px`;
    el.style.top = `${pos.y.toFixed(1)}px`;
    el.classList.toggle("selected", isSelected || (!st.unlocked && canAfford(isl.unlockCost) && !shipBusy));
    const nextHtml = `${mainText}${subText ? `<span class="sub-status">${subText}</span>` : ""}${supplyHtml}`;
    if (el.dataset.html !== nextHtml) {
      el.dataset.html = nextHtml;
      el.innerHTML = nextHtml;
    }
  });
}

function renderStrategyScene(t) {
  const w = canvas.width;
  const h = canvas.height;
  const tod = state.timeOfDay;

  const seaGrad = ctx.createLinearGradient(0, 0, w, h);
  if (tod >= 0.58 && tod <= 0.72) {
    seaGrad.addColorStop(0, "#29688c");
    seaGrad.addColorStop(0.5, "#1b4d6e");
    seaGrad.addColorStop(1, "#12344d");
  } else if (tod > 0.72 || tod < 0.14) {
    seaGrad.addColorStop(0, "#0c3554");
    seaGrad.addColorStop(0.5, "#08243b");
    seaGrad.addColorStop(1, "#051726");
  } else {
    seaGrad.addColorStop(0, "#159ec9");
    seaGrad.addColorStop(0.55, "#107ba1");
    seaGrad.addColorStop(1, "#0b5b7a");
  }
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  const { baseScale, offsetX, offsetY } = getBaseFitTransform();
  ctx.translate(offsetX + state.camera.tx * baseScale, offsetY + state.camera.ty * baseScale);
  ctx.scale(baseScale * state.camera.scale, baseScale * state.camera.scale);

  const effScale = baseScale * state.camera.scale;
  const txScreen = offsetX + state.camera.tx * baseScale;
  const tyScreen = offsetY + state.camera.ty * baseScale;
  const viewMinX = Math.floor((-txScreen / effScale - 80) / 56) * 56;
  const viewMinY = Math.floor((-tyScreen / effScale - 80) / 56) * 56;
  const viewMaxX = Math.ceil(((w - txScreen) / effScale + 80) / 56) * 56;
  const viewMaxY = Math.ceil(((h - tyScreen) / effScale + 80) / 56) * 56;

  ctx.lineCap = "round";
  for (let gy = viewMinY; gy <= viewMaxY; gy += 56) {
    for (let gx = viewMinX; gx <= viewMaxX; gx += 56) {
      const h1 = hash2(gx / 56 + 11, gy / 56 + 23);
      const h2 = hash2(gx / 56 + 37, gy / 56 + 7);
      if (h1 < 0.25) continue;
      const wx = gx + h1 * 42 + Math.sin(t * 0.9 + gy * 0.02) * 5;
      const wy = gy + h2 * 42 + Math.cos(t * 1.1 + gx * 0.02) * 4;
      const waveW = 14 + h2 * 16;
      ctx.strokeStyle = h2 > 0.55 ? "rgba(180, 245, 255, 0.24)" : "rgba(8, 42, 62, 0.22)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(wx - waveW / 2, wy);
      ctx.quadraticCurveTo(wx, wy - 2.5, wx + waveW / 2, wy);
      ctx.stroke();
    }
  }

  drawRainRipples25D();
  ISLAND_DEFS.forEach(isl => {
    drawIsland25D(isl, state.islands[isl.id], state.selectedIsland === isl.id, t);
  });
  drawChestsAndEvents25D(t);
  drawShips25D(t);
  drawParticles25D();

  if (state.weather === "rain") {
    ctx.strokeStyle = "rgba(218, 248, 255, 0.48)";
    ctx.lineWidth = 1.4;
    for (let ry0 = viewMinY; ry0 <= viewMaxY; ry0 += 84) {
      for (let rx0 = viewMinX; rx0 <= viewMaxX; rx0 += 84) {
        const hA = hash2(rx0 / 84 + 3, ry0 / 84 + 19);
        const hB = hash2(rx0 / 84 + 29, ry0 / 84 + 13);
        const dropX = rx0 + ((((hA * 80) - t * 130) % 84) + 84) % 84;
        const dropY = ry0 + ((((hB * 80) + t * 290) % 84) + 84) % 84;
        ctx.beginPath();
        ctx.moveTo(dropX, dropY);
        ctx.lineTo(dropX - 2, dropY + 9);
        ctx.stroke();
      }
    }
  }

  if (state.weather === "fog") {
    const padX = 240;
    const padY = 140;
    const visMinX = -txScreen / effScale - padX;
    const visMaxX = (w - txScreen) / effScale + padX;
    const visMinY = -tyScreen / effScale - padY;
    const visMaxY = (h - tyScreen) / effScale + padY;

    const cellW = 240;
    const cellH = 150;
    const startCol = Math.floor(visMinX / cellW);
    const endCol = Math.ceil(visMaxX / cellW);
    const startRow = Math.floor(visMinY / cellH);
    const endRow = Math.ceil(visMaxY / cellH);

    for (let row = startRow; row <= endRow; row++) {
      for (let col = startCol; col <= endCol; col++) {
        const h1 = hash2(col * 31 + 101, row * 47 + 17);
        const h2 = hash2(col * 59 + 203, row * 73 + 53);
        const h3 = hash2(col * 83 + 307, row * 97 + 89);

        const speed = 12 + h3 * 14;
        const rawX = col * cellW + h1 * cellW + t * speed;
        const spanX = Math.max(cellW, (endCol - startCol + 1) * cellW);
        const fx = visMinX + ((((rawX - visMinX) % spanX) + spanX) % spanX);

        const bobAmp = 6 + h2 * 10;
        const fy = row * cellH + h2 * cellH + Math.sin(t * 0.45 + col * 1.1 + row * 1.7) * bobAmp;

        const rx = 72 + h1 * 78;
        const ry = 26 + h2 * 24;
        const alpha = 0.09 + h3 * 0.08;

        const puffGrad = ctx.createRadialGradient(fx, fy - ry * 0.15, rx * 0.12, fx, fy, rx);
        puffGrad.addColorStop(0, `rgba(218, 224, 232, ${alpha.toFixed(3)})`);
        puffGrad.addColorStop(0.55, `rgba(182, 192, 204, ${(alpha * 0.75).toFixed(3)})`);
        puffGrad.addColorStop(1, "rgba(165, 176, 190, 0)");

        ctx.fillStyle = puffGrad;
        ctx.beginPath();
        ctx.ellipse(fx, fy, rx, ry, 0, 0, Math.PI * 2);
        ctx.ellipse(fx - rx * 0.42, fy + ry * 0.12, rx * 0.68, ry * 0.72, 0, 0, Math.PI * 2);
        ctx.ellipse(fx + rx * 0.44, fy + ry * 0.1, rx * 0.72, ry * 0.75, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();

  if (tod >= 0.58 && tod <= 0.72) {
    ctx.fillStyle = "rgba(245, 132, 66, 0.14)";
    ctx.fillRect(0, 0, w, h);
  } else if (tod > 0.72 || tod < 0.14) {
    ctx.fillStyle = "rgba(10, 24, 54, 0.26)";
    ctx.fillRect(0, 0, w, h);
  }
}
