const COLOR_SELECTED = [118, 217, 255];
const COLOR_HOVER = [248, 243, 141];
const COLOR_NEIGHBOR = [182, 242, 122];
const COLOR_MATCH = [157, 215, 255];
const DIM_FACTOR = 0.12;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function blend(base, target, alpha) {
  return [
    base[0] * (1 - alpha) + target[0] * alpha,
    base[1] * (1 - alpha) + target[1] * alpha,
    base[2] * (1 - alpha) + target[2] * alpha,
  ];
}

function rotateX(p, a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: p.x, y: p.y * c - p.z * s, z: p.y * s + p.z * c };
}

function rotateY(p, a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: p.x * c + p.z * s, y: p.y, z: -p.x * s + p.z * c };
}

function computeCenterAndRadius(positions, indices) {
  if (!indices.length) return { center: { x: 0, y: 0, z: 0 }, radius: 72 };
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (const idx of indices) {
    cx += positions[idx * 3 + 0];
    cy += positions[idx * 3 + 1];
    cz += positions[idx * 3 + 2];
  }
  cx /= indices.length;
  cy /= indices.length;
  cz /= indices.length;

  let radius = 0;
  for (const idx of indices) {
    const dx = positions[idx * 3 + 0] - cx;
    const dy = positions[idx * 3 + 1] - cy;
    const dz = positions[idx * 3 + 2] - cz;
    radius = Math.max(radius, Math.sqrt(dx * dx + dy * dy + dz * dz));
  }
  return { center: { x: cx, y: cy, z: cz }, radius: Math.max(radius, 18) };
}

export function createSpaceScene({ canvas, positions, baseColors, onHover, onSelect, onMouseMove }) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable.");

  const pointCount = positions.length / 3;
  const projected = new Array(pointCount);
  const visualColors = new Array(pointCount);
  for (let i = 0; i < pointCount; i += 1) {
    visualColors[i] = [
      Math.round(baseColors[i * 3 + 0] * 255),
      Math.round(baseColors[i * 3 + 1] * 255),
      Math.round(baseColors[i * 3 + 2] * 255),
    ];
  }

  let width = 1;
  let height = 1;
  let hoveredIndex = -1;
  let mouseX = 0;
  let mouseY = 0;
  let dragging = false;
  let lastMouseX = 0;
  let lastMouseY = 0;

  const visualState = {
    filterActive: false,
    matched: null,
    neighbors: null,
    selectedIndex: -1,
    hoveredIndex: -1,
  };

  const camera = {
    yaw: 0.64,
    pitch: -0.38,
    distance: 270,
    target: { x: 0, y: 0, z: 0 },
  };
  const focus = {
    center: { x: 0, y: 0, z: 0 },
    radius: 72,
  };
  const perspective = { fov: 760 };

  function onResize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, Math.floor(canvas.clientWidth));
    height = Math.max(1, Math.floor(canvas.clientHeight));
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function applyColors() {
    for (let i = 0; i < pointCount; i += 1) {
      const base = [
        Math.round(baseColors[i * 3 + 0] * 255),
        Math.round(baseColors[i * 3 + 1] * 255),
        Math.round(baseColors[i * 3 + 2] * 255),
      ];
      const isSelected = i === visualState.selectedIndex;
      const isHovered = i === visualState.hoveredIndex;
      const isNeighbor = visualState.neighbors ? visualState.neighbors.has(i) : false;
      const isMatch = visualState.matched ? visualState.matched.has(i) : false;

      let col = base;
      if (isSelected) col = COLOR_SELECTED;
      else if (isHovered) col = COLOR_HOVER;
      else if (isNeighbor) col = COLOR_NEIGHBOR;
      else if (visualState.filterActive && !isMatch) col = base.map((v) => Math.round(v * DIM_FACTOR));
      else if (isMatch) col = blend(base, COLOR_MATCH, 0.58).map((v) => Math.round(v));
      visualColors[i] = col;
    }
  }

  function updateVisualState(next) {
    visualState.filterActive = Boolean(next.filterActive);
    visualState.matched = next.matched || null;
    visualState.neighbors = next.neighbors || null;
    visualState.selectedIndex = Number.isInteger(next.selectedIndex) ? next.selectedIndex : -1;
    visualState.hoveredIndex = Number.isInteger(next.hoveredIndex) ? next.hoveredIndex : -1;
    applyColors();
  }

  function focusIndices(indices, immediate = false) {
    const { center, radius } = computeCenterAndRadius(positions, indices);
    focus.center = center;
    focus.radius = radius;
    if (immediate) {
      camera.target = { ...center };
      camera.distance = Math.max(56, radius * 3.0);
    }
  }

  function projectPoints() {
    const halfW = width * 0.5;
    const halfH = height * 0.5;
    const out = [];
    for (let i = 0; i < pointCount; i += 1) {
      let p = {
        x: positions[i * 3 + 0] - camera.target.x,
        y: positions[i * 3 + 1] - camera.target.y,
        z: positions[i * 3 + 2] - camera.target.z,
      };
      p = rotateY(p, camera.yaw);
      p = rotateX(p, camera.pitch);
      p.z += camera.distance;

      if (p.z < 5) {
        projected[i] = null;
        continue;
      }

      const scale = perspective.fov / p.z;
      const x2 = p.x * scale + halfW;
      const y2 = -p.y * scale + halfH;
      const radius = clamp(scale * 1.15, 0.75, 4.6);
      const depthAlpha = clamp(1 - p.z / (camera.distance + 300), 0.24, 0.95);
      const node = { i, x: x2, y: y2, z: p.z, r: radius, a: depthAlpha };
      projected[i] = node;
      out.push(node);
    }
    out.sort((a, b) => b.z - a.z);
    return out;
  }

  function drawBackground() {
    ctx.clearRect(0, 0, width, height);
    const grd = ctx.createLinearGradient(0, 0, width, height);
    grd.addColorStop(0, "rgba(9, 18, 40, 0.34)");
    grd.addColorStop(1, "rgba(2, 7, 16, 0.42)");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, width, height);
  }

  function draw(points2d) {
    drawBackground();
    for (const p of points2d) {
      const color = visualColors[p.i];
      ctx.globalAlpha = p.a;
      ctx.fillStyle = `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function pickIndex() {
    let best = -1;
    let bestDist = 1e9;
    for (let i = 0; i < pointCount; i += 1) {
      const p = projected[i];
      if (!p) continue;
      const dx = p.x - mouseX;
      const dy = p.y - mouseY;
      const d2 = dx * dx + dy * dy;
      const limit = Math.max(8, p.r * 2.6);
      if (d2 < limit * limit && d2 < bestDist) {
        bestDist = d2;
        best = i;
      }
    }
    return best;
  }

  function animateCamera() {
    camera.target.x = lerp(camera.target.x, focus.center.x, 0.08);
    camera.target.y = lerp(camera.target.y, focus.center.y, 0.08);
    camera.target.z = lerp(camera.target.z, focus.center.z, 0.08);
    const nextDistance = Math.max(56, focus.radius * 2.9);
    camera.distance = lerp(camera.distance, nextDistance, 0.08);
  }

  function frame() {
    requestAnimationFrame(frame);
    animateCamera();
    const p2d = projectPoints();
    draw(p2d);
    const nextHover = pickIndex();
    if (nextHover !== hoveredIndex) {
      hoveredIndex = nextHover;
      onHover(nextHover);
    }
  }

  canvas.addEventListener("mousedown", (e) => {
    dragging = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  });
  window.addEventListener("mouseup", () => {
    dragging = false;
  });
  window.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = e.clientX - rect.left;
    mouseY = e.clientY - rect.top;
    
    if (typeof onMouseMove === "function") {
      onMouseMove(e.clientX, e.clientY);
    }
    
    if (!dragging) return;
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    camera.yaw += dx * 0.0068;
    camera.pitch = clamp(camera.pitch + dy * 0.0052, -1.32, 1.32);
  });

  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.06 : 0.94;
    camera.distance = clamp(camera.distance * factor, 38, 900);
    focus.radius = camera.distance / 2.9;
  }, { passive: false });

  canvas.addEventListener("click", () => {
    onSelect(hoveredIndex);
  });

  window.addEventListener("resize", onResize);
  onResize();
  applyColors();
  frame();

  return {
    focusIndices,
    updateVisualState,
    resize: onResize,
  };
}
