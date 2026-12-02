// Отрисовка 2.5D-сцены архипелага на Canvas, камера и метки островов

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
    if (nightGlow) {
      const g = ctx.createRadialGradient(x + wx + 2.5, y - 4.5, 1, x + wx + 2.5, y - 4.5, 16);
      g.addColorStop(0, "rgba(255, 225, 110, 0.65)");
      g.addColorStop(1, "rgba(255, 225, 110, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x + wx + 2.5, y - 4.5, 16, 0, Math.PI * 2);
      ctx.fill();
    }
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

  ctx.fillStyle = "#f5b942";
  ctx.beginPath();
  ctx.arc(x, y - 20, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawTree25D(x, y, sway = 0) {
  drawSoftShadowEllipse(x, y + 3, 11, 4, 0.24);
  ctx.fillStyle = "#693a17";
  ctx.fillRect(x - 2.5, y - 6, 5, 8);

  const tiers = [
    { oy: -8, r: 11, c1: "#3e8f3b", c2: "#276329" },
    { oy: -14, r: 9, c1: "#52ad47", c2: "#347d32" },
    { oy: -19, r: 6.5, c1: "#74cc58", c2: "#47963c" }
  ];
  tiers.forEach((tr, idx) => {
    const g = ctx.createRadialGradient(x + sway - 3, y + tr.oy - 3, 1, x + sway, y + tr.oy, tr.r + 2);
    g.addColorStop(0, tr.c1);
    g.addColorStop(1, tr.c2);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x + sway * (0.6 + idx * 0.25), y + tr.oy, tr.r, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawGiantMushroom25D(x, y, t) {
  drawSoftShadowEllipse(x, y + 3, 10, 4, 0.25);
  ctx.fillStyle = "#e8e0ea";
  ctx.strokeStyle = "#4d3f52";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x - 3.5, y - 14, 7, 15, 3);
  ctx.fill();
  ctx.stroke();

  const sway = Math.sin(t * 2 + x * 0.05) * 1.2;
  const capGrad = ctx.createRadialGradient(x + sway - 4, y - 19, 2, x + sway, y - 16, 15);
  capGrad.addColorStop(0, "#e85478");
  capGrad.addColorStop(1, "#821d38");
  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.ellipse(x + sway, y - 16, 14, 8, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#fff7fa";
  ctx.beginPath();
  ctx.arc(x + sway - 5, y - 19, 2.2, 0, Math.PI * 2);
  ctx.arc(x + sway + 3, y - 20, 2.6, 0, Math.PI * 2);
  ctx.arc(x + sway + 1, y - 15, 1.8, 0, Math.PI * 2);
  ctx.fill();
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

function drawIslandStructures25D(isl, st, t) {
  const x = isl.x;
  const y = isl.y;
  const nightGlow = isNight() || hasRelic("sun_lens");
  const items = [];

  // Тропинка от причала к центру острова
ctx.save();
  ctx.strokeStyle = "rgba(232, 194, 125, 0.72)";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x + isl.rx * 0.14, y + isl.ry * 0.45);
  ctx.quadraticCurveTo(x, y + 6, x - 14, y - 6);
  ctx.stroke();
  ctx.restore();

  if (isl.landmark === "cozy_farm") {
    items.push({ y: y - 10, draw: () => drawCozyHouse25D(x - 24, y - 10, isl.roof, isl.roofDark, nightGlow) });
    items.push({ y: y - 14, draw: () => drawMill25D(x + 18, y - 14, t) });
    items.push({ y: y + 14, draw: () => drawWoodenFence25D(x - 36, y + 14, 5) });
    items.push({ y: y - 24, draw: () => drawTree25D(x + 38, y - 22, Math.sin(t * 1.5 + 1) * 1.3) });
  } else if (isl.landmark === "coral_arch") {
    items.push({
      y: y - 12,
      draw: () => {
        drawSoftShadowEllipse(x - 16, y - 6, 16, 6, 0.24);
        const archGrad = ctx.createLinearGradient(x - 30, y - 24, x, y - 6);
        archGrad.addColorStop(0, "#ff7b6b");
        archGrad.addColorStop(1, "#c93b3b");
        ctx.strokeStyle = archGrad;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(x - 16, y - 8, 13, Math.PI, 0);
        ctx.stroke();
        drawTree25D(x + 30, y - 18, Math.sin(t * 1.4) * 1.2);
      }
    });
  } else if (isl.landmark === "monolith") {
    items.push({
      y: y - 12,
      draw: () => {
        drawSoftShadowEllipse(x - 6, y - 6, 15, 5, 0.32);
        const stoneGrad = ctx.createLinearGradient(x - 14, y - 36, x, y - 8);
        stoneGrad.addColorStop(0, "#6f859c");
        stoneGrad.addColorStop(1, "#334252");
        ctx.fillStyle = stoneGrad;
        ctx.strokeStyle = "#1f2933";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x - 13, y - 35, 11, 26, 3);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#64dfdf";
        ctx.fillRect(x - 9, y - 28, 3, 9);
      }
    });
  } else if (isl.landmark === "fort_tower") {
    items.push({
      y: y - 12,
      draw: () => {
        drawSoftShadowEllipse(x - 12, y + 6, 22, 8, 0.28);
        const fortGrad = ctx.createLinearGradient(x - 28, y - 12, x + 10, y + 8);
        fortGrad.addColorStop(0, "#d49148");
        fortGrad.addColorStop(1, "#7d4618");
        ctx.fillStyle = fortGrad;
        ctx.strokeStyle = "#3d200c";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x - 28, y - 10, 38, 18, 3);
        ctx.fill();
        ctx.stroke();

        drawCozyHouse25D(x + 24, y - 12, isl.roof, isl.roofDark, nightGlow);
        drawWoodenFence25D(x - 28, y + 12, 6);
      }
    });
  } else if (isl.landmark === "mushroom_grove") {
    items.push({ y: y - 16, draw: () => drawGiantMushroom25D(x - 20, y - 14, t) });
    items.push({ y: y - 10, draw: () => drawGiantMushroom25D(x + 4, y - 10, t + 1.2) });
    items.push({ y: y - 20, draw: () => drawTree25D(x + 28, y - 20, Math.sin(t * 1.6) * 1.4) });
  } else if (isl.landmark === "volcano_peak") {
    items.push({
      y: y - 12,
      draw: () => {
        drawSoftShadowEllipse(x, y - 4, 28, 10, 0.3);
        const vGrad = ctx.createLinearGradient(x - 28, y - 36, x + 28, y - 8);
        vGrad.addColorStop(0, "#7a5146");
        vGrad.addColorStop(1, "#3d2520");
        ctx.fillStyle = vGrad;
        ctx.strokeStyle = "#291714";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 28, y - 8);
        ctx.lineTo(x - 10, y - 34);
        ctx.lineTo(x + 10, y - 34);
        ctx.lineTo(x + 28, y - 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        const lavaGrad = ctx.createRadialGradient(x, y - 33, 1, x, y - 33, 9);
        lavaGrad.addColorStop(0, "#fff275");
        lavaGrad.addColorStop(0.6, "#ff6b35");
        lavaGrad.addColorStop(1, "rgba(255, 107, 53, 0)");
        ctx.fillStyle = lavaGrad;
        ctx.beginPath();
        ctx.ellipse(x, y - 33, 8, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        for (let s = 0; s < 3; s++) {
          const p = ((t * 0.45 + s * 0.33) % 1);
          ctx.fillStyle = `rgba(235, 242, 248, ${(1 - p) * 0.45})`;
          ctx.beginPath();
          ctx.arc(x + Math.sin(t * 2 + s) * 8 + p * 12, y - 36 - p * 22, 4 + p * 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
  }

  if ((b.camp || 0) > 0) {
    const cx = x - isl.rx * 0.42;
    const cy = y + 2;
    items.push({
      y: cy,
      draw: () => {
        drawSoftShadowEllipse(cx, cy + 2, 11, 4, 0.25);
        ctx.fillStyle = "#c98542";
        ctx.strokeStyle = "#3d200c";
        ctx.lineWidth = 1.8;
        ctx.fillRect(cx - 8, cy - 8, 16, 10);
        ctx.strokeRect(cx - 8, cy - 8, 16, 10);
        ctx.fillStyle = "#bf362b";
        ctx.beginPath();
        ctx.moveTo(cx - 11, cy - 8);
        ctx.lineTo(cx, cy - 15);
        ctx.lineTo(cx + 11, cy - 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        drawBadgeTag(cx, cy + 10, `🪓${b.camp}`, "#3ea342");
      }
    });
  }

  if ((b.workshop || 0) > 0) {
    const wx = x + isl.rx * 0.34;
    const wy = y - 4;
    items.push({
      y: wy,
      draw: () => {
        drawSoftShadowEllipse(wx, wy + 2, 11, 4, 0.25);
        ctx.fillStyle = "#778ca3";
        ctx.strokeStyle = "#2c3845";
        ctx.lineWidth = 1.8;
        ctx.fillRect(wx - 8, wy - 9, 16, 11);
        ctx.strokeRect(wx - 8, wy - 9, 16, 11);
        ctx.fillStyle = "#f5b942";
        ctx.fillRect(wx - 3, wy - 14, 6, 5);
        drawBadgeTag(wx, wy + 10, `⚙️${b.workshop}`, "#f5b942");
      }
    });
  }

  if ((b.market || 0) > 0) {
    const mx = x + isl.rx * 0.14;
    const my = y + isl.ry * 0.44;
    items.push({
      y: my,
      draw: () => {
        drawSoftShadowEllipse(mx, my + 3, 13, 5, 0.25);
        ctx.fillStyle = "#c98542";
        ctx.strokeStyle = "#3d200c";
        ctx.lineWidth = 1.8;
        ctx.fillRect(mx - 10, my - 4, 20, 9);
        ctx.strokeRect(mx - 10, my - 4, 20, 9);
        ctx.fillStyle = "#e69d24";
        ctx.fillRect(mx - 6, my - 9, 5, 5);
        ctx.fillStyle = "#db4437";
        ctx.fillRect(mx + 1, my - 8, 5, 4);
        drawBadgeTag(mx, my + 12, `⚓${b.market}`, "#2ec4b6");
      }
    });
  }

  if ((b.lighthouse || 0) > 0) {
    const lx = x + isl.rx * 0.44;
    const ly = y + 10;
    items.push({
      y: ly,
      draw: () => {
        if (nightGlow) {
          ctx.save();
          ctx.translate(lx, ly - 22);
          ctx.rotate(Math.sin(t * 1.1) * 0.48);
          const grad = ctx.createLinearGradient(0, 0, 135, 0);
          grad.addColorStop(0, "rgba(255, 242, 165, 0.52)");
          grad.addColorStop(1, "rgba(255, 242, 165, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(135, -30);
          ctx.lineTo(135, 30);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        drawSoftShadowEllipse(lx, ly + 2, 9, 4, 0.28);
        ctx.fillStyle = "#fff8eb";
        ctx.strokeStyle = "#3d200c";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(lx - 5, ly - 22, 10, 23, 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#db4437";
        ctx.fillRect(lx - 4, ly - 17, 8, 4);
        ctx.fillRect(lx - 4, ly - 9, 8, 4);

        ctx.fillStyle = "#ffd166";
        ctx.beginPath();
        ctx.arc(lx, ly - 24, 5.5, 0, Math.PI * 2);
        ctx.fill();
        drawBadgeTag(lx, ly + 10, `🗼${b.lighthouse}`, "#ffd166");
      }
    });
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

  // Многослойное мелководье вокруг острова (глубина по градиенту от берега)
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

  // Песчаный пляж с объёмным краем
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

  // Зелёный холм в центре острова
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

  // Декоративные травки и цветы
  const grx = Math.round(isl.rx * 0.68);
  const gry = Math.round(isl.ry * 0.64);
  for (let gx = -grx; gx <= grx; gx += 14) {
    for (let gy = -gry; gy <= gry; gy += 14) {
      const h = hash2(x + gx, y + gy);
      if (h > 0.85) {
        ctx.fillStyle = h > 0.92 ? "#fff3b0" : "#ff9ebb";
        ctx.beginPath();
        ctx.arc(x + gx, y - 3 + gy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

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

function drawBeaconMonument25D(t) {
  const bx = 835, by = 515;
  const stage = state.beaconStage;
  const h = 12 + stage * 10;

  drawSoftShadowEllipse(bx, by + 4, 30, 14, 0.28);
  ctx.fillStyle = "rgba(88, 232, 224, 0.3)";
  ctx.beginPath();
  ctx.ellipse(bx, by + 2, 38, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  const baseGrad = ctx.createLinearGradient(bx - 24, by - 8, bx + 24, by + 10);
  baseGrad.addColorStop(0, "#f2c363");
  baseGrad.addColorStop(1, "#c48b33");
  ctx.fillStyle = baseGrad;
  ctx.strokeStyle = "#4a270c";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(bx, by + 1, 24, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#68b82e";
  ctx.beginPath();
  ctx.ellipse(bx, by - 1, 15, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (stage > 0 || state.beaconCompleted) {
    const towerGrad = ctx.createLinearGradient(bx - 9, by - h, bx + 9, by);
    towerGrad.addColorStop(0, "#fff8eb");
    towerGrad.addColorStop(1, "#d9c5a3");
    ctx.fillStyle = towerGrad;
    ctx.strokeStyle = "#3d200c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx - 8, by - h, 16, h, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#bf362b";
    ctx.fillRect(bx - 7, by - Math.floor(h * 0.55), 14, 5);

    if (stage >= 3) {
      const glowR = 12 + Math.sin(t * 4) * 2.5;
      const g = ctx.createRadialGradient(bx, by - h - 5, 1, bx, by - h - 5, glowR);
      g.addColorStop(0, "#fff7b2");
      g.addColorStop(0.6, "#ffd166");
      g.addColorStop(1, "rgba(255, 209, 102, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by - h - 5, glowR, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(bx, by - 1, 16, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (state.beaconCompleted) {
    const pulse = 26 + Math.sin(t * 3) * 5;
    ctx.strokeStyle = "rgba(255, 243, 176, 0.75)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bx, by - h - 5, pulse, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawShips25D(t) {
  state.ships.forEach(ship => {
    // Плавный кильватерный след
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
    const isSel = state.selectedShipId === ship.id;
    const sx = ship.x;
    const bob = Math.sin(t * 3.2 + sx * 0.04) * 1.8;
    const sy = ship.y + bob;

    drawSoftShadowEllipse(sx, sy + 5, 16, 6, 0.25);

    if (isSel) {
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(sx, sy + 2, 24, 15, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.strokeStyle = "#3d200c";
    ctx.lineWidth = 1.8;

    if (ship.type === "schooner") {
      const hullGrad = ctx.createLinearGradient(sx - 14, sy + 2, sx + 14, sy + 8);
      hullGrad.addColorStop(0, "#c2783e");
      hullGrad.addColorStop(1, "#7d451c");
      ctx.fillStyle = hullGrad;
      ctx.beginPath();
      ctx.moveTo(sx - 15, sy + 2);
      ctx.lineTo(sx + 16, sy + 2);
      ctx.lineTo(sx + 12, sy + 8);
      ctx.lineTo(sx - 11, sy + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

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

      ctx.beginPath();
      ctx.moveTo(sx - 1, sy - 12);
      ctx.quadraticCurveTo(sx - 11 + swell * 0.7, sy - 5, sx - 1, sy + 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (ship.type === "galleon") {
      const hullGrad = ctx.createLinearGradient(sx - 18, sy + 1, sx + 18, sy + 9);
      hullGrad.addColorStop(0, "#b0652e");
      hullGrad.addColorStop(1, "#6b3814");
      ctx.fillStyle = hullGrad;
      ctx.beginPath();
      ctx.roundRect(sx - 17, sy + 1, 34, 8, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#5c2e0e";
      ctx.fillRect(sx - 4, sy - 18, 3, 19);
      ctx.fillRect(sx + 6, sy - 15, 2.5, 16);

      const swell = Math.sin(t * 3.6 + sx * 0.04) * 2.5;
      ctx.fillStyle = sailObj.color;
      ctx.beginPath();
      ctx.roundRect(sx - 12 + swell * 0.5, sy - 16, 17, 14, 3);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(sx + 2 + swell * 0.5, sy - 13, 12, 11, 2);
      ctx.fill();
      ctx.stroke();
    } else {
      const hullGrad = ctx.createLinearGradient(sx - 17, sy + 2, sx + 17, sy + 9);
      hullGrad.addColorStop(0, "#667f94");
      hullGrad.addColorStop(1, "#334454");
      ctx.fillStyle = hullGrad;
      ctx.beginPath();
      ctx.roundRect(sx - 17, sy + 2, 34, 7, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = sailObj.color;
      ctx.fillRect(sx - 8, sy - 5, 14, 7);
      ctx.strokeRect(sx - 8, sy - 5, 14, 7);

      ctx.fillStyle = "#2b3947";
      ctx.fillRect(sx + 2, sy - 13, 4, 8);

      for (let p = 0; p < 3; p++) {
        const ph = ((t * 0.9 + p * 0.33) % 1);
        ctx.fillStyle = `rgba(242, 248, 255, ${(1 - ph) * 0.5})`;
        ctx.beginPath();
        ctx.arc(sx + 4 + ph * 8, sy - 15 - ph * 10, 2.5 + ph * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.font = "bold 9px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#2e1707";
    ctx.fillText(embObj.symbol, sx + 4, sy - 6);
  });
}

function drawMapBadge25D(cx, cy, symbol, bgColor = "#fff8ea", borderColor = "#3d200c") {
  const w = 22, h = 20;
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

    ctx.strokeStyle = rem <= 12 ? "rgba(255, 118, 118, 0.88)" : "rgba(155, 250, 242, 0.82)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(ev.x, ev.y + 5, pulse, pulse * 0.65, 0, 0, Math.PI * 2);
    ctx.stroke();

    const icon = ev.icon || (ev.kind === "bottle" ? "🍾" : ev.kind === "whale" ? "🐋" : "🧰");
    drawMapBadge25D(ev.x, ev.y + bob, icon, "#fff8ea", "#3d200c");

    ctx.save();
    ctx.font = "bold 9px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    ctx.strokeStyle = "rgba(10, 22, 34, 0.88)";
    ctx.lineWidth = 3;
    ctx.fillStyle = rem <= 12 ? "#ff9e9e" : "#fff8ea";
    const label = `${rem}с`;
    ctx.strokeText(label, ev.x, ev.y + bob + 17);
    ctx.fillText(label, ev.x, ev.y + bob + 17);
    ctx.restore();
  });
}

function drawFauna25D(t) {
  const dx = 590 + Math.cos(t * 0.7) * 95;
  const dy = 260 + Math.sin(t * 0.7) * 65;
  ctx.fillStyle = "#ff9f43";
  ctx.beginPath();
  ctx.ellipse(dx, dy, 4, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  const d2x = 460 + Math.sin(t * 0.45) * 110;
  const d2y = 530 + Math.cos(t * 0.45) * 45;
  ctx.fillStyle = "#7dd3fc";
  ctx.beginPath();
  ctx.ellipse(d2x, d2y, 8, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  const bx = 780 + Math.cos(t * 0.25) * 75;
  const by = 220 + Math.sin(t * 0.35) * 28;
  const wing = Math.sin(t * 6) * 2.8;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx - 7, by + wing);
  ctx.quadraticCurveTo(bx - 3, by - 2, bx, by);
  ctx.quadraticCurveTo(bx + 3, by - 2, bx + 7, by + wing);
  ctx.stroke();

  if (state.atlas.fauna.includes("whale")) {
    const wx = 860 + Math.cos(t * 0.18) * 110;
    const wy = 560 + Math.sin(t * 0.18) * 48;
    ctx.fillStyle = "#2b6cb0";
    ctx.beginPath();
    ctx.ellipse(wx, wy, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(224, 251, 252, 0.72)";
    ctx.beginPath();
    ctx.arc(wx + 7, wy - 7, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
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
  ISLAND_DEFS.forEach(isl => {
    const el = labelEls[isl.id];
    const st = state.islands[isl.id];
    const isSelected = state.selectedIsland === isl.id;
    let wx = isl.x;
    let wy = isl.y + isl.ry + 18;
    let mainText = `${RES_META[isl.specialty]?.icon || ""} ${isl.name}`;
    let subText = st.colonized ? `👥 ${st.population} жит.` : "Не колонизирован";

    if (!st.unlocked) {
      const ready = canAfford(isl.unlockCost);
      wy = isl.y - 4;
      mainText = `🌫️ ${isl.name}`;
      subText = ready ? "✨ Готово к разведке" : "Нажмите для разведки";
    }

    const pos = worldToScreenCss(wx, wy);
    el.style.left = `${pos.x.toFixed(1)}px`;
    el.style.top = `${pos.y.toFixed(1)}px`;
    el.classList.toggle("selected", isSelected || (!st.unlocked && canAfford(isl.unlockCost)));
    const nextHtml = subText ? `${mainText}<span class="sub-status">${subText}</span>` : mainText;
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

  // Градиент океана с учётом времени суток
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

  // Плавные волны и каустические блики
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

  // Морские маршруты активных кораблей
  state.ships.forEach(ship => {
    if (!ship.to) return;
    const a = ISLAND_DEFS.find(i => i.id === ship.from);
    const b = ISLAND_DEFS.find(i => i.id === ship.to);
    if (!a || !b) return;
    ctx.save();
    ctx.strokeStyle = ship.isRecon ? "rgba(255, 209, 102, 0.65)" : "rgba(255, 248, 220, 0.45)";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.lineDashOffset = -t * 22;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  });

  ISLAND_DEFS.forEach(isl => {
    drawIsland25D(isl, state.islands[isl.id], state.selectedIsland === isl.id, t);
  });
  drawBeaconMonument25D(t);
  drawFauna25D(t);
  drawChestsAndEvents25D(t);
  drawShips25D(t);
  drawParticles25D();

  // Мягкие облака в верхних слоях
  for (let c = 0; c < 3; c++) {
    const cx = ((c * 480 + t * 9) % 1540) - 70;
    const cy = 95 + c * 265;
    ctx.fillStyle = "rgba(255, 253, 245, 0.16)";
    ctx.beginPath();
    ctx.ellipse(cx, cy, 42, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 22, cy - 4, 28, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Погодные эффекты
  if (state.weather === "rain" || state.weather === "storm") {
    ctx.strokeStyle = "rgba(218, 248, 255, 0.48)";
    ctx.lineWidth = 1.4;
    for (let ry0 = viewMinY; ry0 <= viewMaxY; ry0 += 84) {
      for (let rx0 = viewMinX; rx0 <= viewMaxX; rx0 += 84) {
        const hA = hash2(rx0 / 84 + 3, ry0 / 84 + 19);
        const hB = hash2(rx0 / 84 + 29, ry0 / 84 + 13);
        const phase = (t * 2.1 + hA * 3) % 1;
        ctx.beginPath();
        ctx.ellipse(rx0 + hA * 76, ry0 + hB * 76, 3 + phase * 7, (3 + phase * 7) * 0.55, 0, 0, Math.PI * 2);
        ctx.stroke();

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

  // Атмосферная цветокоррекция заката / ночи
  if (tod >= 0.58 && tod <= 0.72) {
    ctx.fillStyle = "rgba(245, 132, 66, 0.14)";
    ctx.fillRect(0, 0, w, h);
  } else if (tod > 0.72 || tod < 0.14) {
    ctx.fillStyle = "rgba(10, 24, 54, 0.26)";
    ctx.fillRect(0, 0, w, h);
  }
}
