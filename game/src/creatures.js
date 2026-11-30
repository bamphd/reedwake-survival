// Latchfins: flat six-legged amphibians with shovel heads and pale
// dorsal stripes. They hunt in flooded ground at dusk and night,
// telegraph with a raised head and ripples, then lunge. Flare light
// makes them recoil; a scent float pulls them away entirely.
import { TILE, MAP_W, MAP_H, isDry, worldToTile } from './world.js';
import { lightAt } from './crafting.js';
import { damagePlayer } from './player.js';

export function createLatchfin(rng, x, y) {
  return {
    x, y, vx: 0, vy: 0, face: 1, phase: rng.range(0, 6.28),
    state: 'prowl', stateT: 0, lungeX: 0, lungeY: 0, hitDone: false,
  };
}

export function spawnLatchfins(state, count) {
  const { world, player, rng } = state;
  for (let i = 0; i < count; i++) {
    for (let tries = 0; tries < 24; tries++) {
      const tx = rng.int(2, MAP_W - 3), ty = rng.int(2, MAP_H - 3);
      if (isDry(world, tx, ty, state.waterLevel)) continue;
      const x = tx * TILE + 16, y = ty * TILE + 16;
      if (Math.hypot(x - player.x, y - player.y) < 260) continue;
      state.creatures.push(createLatchfin(rng, x, y));
      break;
    }
  }
}

function steer(c, tx, ty, speed, dt) {
  const dx = tx - c.x, dy = ty - c.y;
  const d = Math.hypot(dx, dy) || 1;
  c.vx = (dx / d) * speed;
  c.vy = (dy / d) * speed;
  c.face = dx < 0 ? -1 : 1;
  c.x += c.vx * dt;
  c.y += c.vy * dt;
}

export function updateCreatures(state, dt) {
  const { world, player } = state;
  const night = state.dayT > 0.52 || state.dayT < 0.04;
  if (night && state.creatures.length < 3 && state.spawnT <= 0) {
    spawnLatchfins(state, 1);
    state.spawnT = 9;
  }
  state.spawnT = Math.max(0, (state.spawnT || 0) - dt);
  for (const c of state.creatures) {
    c.phase += dt * 5;
    c.stateT += dt;
    const distP = Math.hypot(player.x - c.x, player.y - c.y);
    const lit = lightAt(world, c.x, c.y);
    const bait = world.floats[0];
    if (c.state === 'lunge') {
      c.x += c.lungeX * dt * 4.4;
      c.y += c.lungeY * dt * 4.4;
      if (!c.hitDone && distP < 30) { c.hitDone = true; damagePlayer(player, 13); }
      if (c.stateT > 0.42) { c.state = 'prowl'; c.stateT = 0; }
      continue;
    }
    if (lit > 0.25) {
      // Recoil from flare light: back away from the nearest basket.
      let bx = c.x, by = c.y, bd = 1e9;
      for (const b of world.baskets) {
        const d = Math.hypot(b.x - c.x, b.y - c.y);
        if (d < bd) { bd = d; bx = b.x; by = b.y; }
      }
      steer(c, c.x + (c.x - bx), c.y + (c.y - by), 120, dt);
      c.state = 'prowl'; c.stateT = 0;
      continue;
    }
    if (bait) { steer(c, bait.x, bait.y, 104, dt); continue; }
    if (c.state === 'telegraph') {
      if (c.stateT > 0.7) {
        const d = distP || 1;
        c.lungeX = (player.x - c.x) / d * 120;
        c.lungeY = (player.y - c.y) / d * 120;
        c.state = 'lunge'; c.stateT = 0; c.hitDone = false;
      }
      continue;
    }
    // Prowl toward the keeper when close, wander otherwise.
    if (distP < 300) {
      steer(c, player.x, player.y, 96, dt);
      if (distP < 92 && c.stateT > 0.4) { c.state = 'telegraph'; c.stateT = 0; }
    } else {
      steer(c, c.x + Math.sin(c.phase * 0.4) * 60, c.y + Math.cos(c.phase * 0.33) * 60, 46, dt);
    }
    const { tx, ty } = worldToTile(c.x, c.y);
    if (isDry(world, tx, ty, state.waterLevel) && !world.boardwalks.has(tx + ',' + ty)) {
      c.x -= c.vx * dt * 0.55; c.y -= c.vy * dt * 0.55;
    }
  }
  if (!night) state.creatures = state.creatures.filter((c) => c.state === 'lunge');
}

