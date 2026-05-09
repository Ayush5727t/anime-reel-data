function hashString(input) {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function hslToRgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = h / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (hp >= 0 && hp < 1) [r1, g1, b1] = [c, x, 0];
  else if (hp >= 1 && hp < 2) [r1, g1, b1] = [x, c, 0];
  else if (hp >= 2 && hp < 3) [r1, g1, b1] = [0, c, x];
  else if (hp >= 3 && hp < 4) [r1, g1, b1] = [0, x, c];
  else if (hp >= 4 && hp < 5) [r1, g1, b1] = [x, 0, c];
  else if (hp >= 5 && hp < 6) [r1, g1, b1] = [c, 0, x];

  const m = l - c / 2;
  return [r1 + m, g1 + m, b1 + m];
}

function creatorColor(creator) {
  const hue = hashString(creator || "unknown") % 360;
  const sat = 0.6;
  const light = 0.54;
  return hslToRgb(hue, sat, light);
}

export async function loadSpaceData(path = "./data/space-data.json") {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Failed to load dataset: ${response.status}`);
  }

  const payload = await response.json();
  const items = Array.isArray(payload.items) ? payload.items : [];
  const itemCount = items.length;

  const byId = new Map();
  items.forEach((item, index) => {
    byId.set(item.id, index);
  });

  const positions = new Float32Array(itemCount * 3);
  const baseColors = new Float32Array(itemCount * 3);

  for (let i = 0; i < itemCount; i += 1) {
    const item = items[i];
    positions[i * 3 + 0] = Number(item.x) || 0;
    positions[i * 3 + 1] = Number(item.y) || 0;
    positions[i * 3 + 2] = Number(item.z) || 0;

    const [r, g, b] = creatorColor(item.creator || "");
    baseColors[i * 3 + 0] = r;
    baseColors[i * 3 + 1] = g;
    baseColors[i * 3 + 2] = b;

    const neighbors = Array.isArray(item.neighbors) ? item.neighbors : [];
    item._neighborRefs = neighbors
      .map((neighbor) => ({
        index: byId.get(neighbor.id),
        score: Number(neighbor.score) || 0,
      }))
      .filter((neighbor) => Number.isInteger(neighbor.index));
  }

  return {
    meta: payload.meta || {},
    items,
    positions,
    baseColors,
    byId,
  };
}
