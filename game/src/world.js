// World: a drowned orchard of mud islands in turquoise channels.
// Elevation is seeded; the daily flood covers low ground at night.
import { makeRng, hash2 } from './random.js';

export const TILE = 32;
export const MAP_W = 80;
export const MAP_H = 46;
export const WORLD_SEED = 20261201;

export const TERRAIN = { DEEP: 0, CHANNEL: 1, MUD: 2, HIGH: 3, REFUGE: 4 };

export function createWorld(seed = WORLD_SEED) {
  const rng = makeRng(seed);
  const elev = new Float32Array(MAP_W * MAP_H);
  const islands = [];
  // Home refuge island, centre-west, always dry.
  islands.push({ x: 16, y: 23, rx: 7.5, ry: 5.5, h: 1.0, home: true });
  // Distant orchard islands carry the glowplum trees.
  islands.push({ x: 58, y: 10, rx: 9, ry: 6, h: 0.86 });
  islands.push({ x: 66, y: 33, rx: 8.5, ry: 6.5, h: 0.82 });
  islands.push({ x: 40, y: 37, rx: 7, ry: 5, h: 0.78 });
  islands.push({ x: 34, y: 8, rx: 6.5, ry: 4.5, h: 0.8 });
  for (let i = 0; i < 16; i++) {
    islands.push({
      x: rng.range(4, MAP_W - 4), y: rng.range(3, MAP_H - 3),
      rx: rng.range(2.2, 4.6), ry: rng.range(1.8, 3.6), h: rng.range(0.55, 0.85),
    });
  }
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      let e = 0.08 + hash2(x, y, seed) * 0.1;
      for (const isl of islands) {
        const dx = (x - isl.x) / isl.rx;
        const dy = (y - isl.y) / isl.ry;
        const d = dx * dx + dy * dy;
        if (d < 1) e = Math.max(e, isl.h * (1 - d * 0.55) + hash2(x, y, seed + 7) * 0.05);
      }
      elev[y * MAP_W + x] = e;
    }
  }
  const nodes = [];
  const addNode = (kind, tx, ty, amount) => nodes.push({ kind, tx, ty, amount, max: amount, regrow: 0 });
  // Reeds hug the mudflat edges, flint sits on high mud, plums on far trees.
  for (let y = 1; y < MAP_H - 1; y++) {
    for (let x = 1; x < MAP_W - 1; x++) {
      const e = elev[y * MAP_W + x];
      const r = hash2(x, y, seed + 31);
      if (e > 0.42 && e < 0.62 && r < 0.16) addNode('reed', x, y, 3);
      else if (e >= 0.62 && e < 0.8 && r < 0.07) addNode('flint', x, y, 2);
    }
  }
  for (const isl of islands.slice(1, 5)) {
    for (let i = 0; i < 4; i++) {
      addNode('plum', Math.round(isl.x + rng.range(-isl.rx * 0.5, isl.rx * 0.5)),
        Math.round(isl.y + rng.range(-isl.ry * 0.5, isl.ry * 0.5)), 3);
    }
  }
  return { seed, elev, nodes, islands, boardwalks: new Set(), baskets: [], floats: [] };
}

export function tileKey(tx, ty) { return tx + ',' + ty; }

export function elevationAt(world, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return 0;
  return world.elev[ty * MAP_W + tx];
}

export function isDry(world, tx, ty, waterLevel) {
  return elevationAt(world, tx, ty) > waterLevel || world.boardwalks.has(tileKey(tx, ty));
}

export function terrainAt(world, tx, ty, waterLevel) {
  const e = elevationAt(world, tx, ty);
  if (e > 0.92) return TERRAIN.REFUGE;
  if (e > waterLevel) return e > 0.7 ? TERRAIN.HIGH : TERRAIN.MUD;
  return e > 0.3 ? TERRAIN.CHANNEL : TERRAIN.DEEP;
}

export function worldToTile(px, py) {
  return { tx: Math.floor(px / TILE), ty: Math.floor(py / TILE) };
}

