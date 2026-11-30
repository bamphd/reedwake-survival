// Player: the orchard keeper. Walks dry mud fast, wades slow,
// and crosses boardwalks at full speed even at high water.
import { TILE, MAP_W, MAP_H, isDry, worldToTile } from './world.js';

export function createPlayer() {
  return {
    x: 16 * TILE + 16, y: 23 * TILE + 16,
    vx: 0, vy: 0, face: 1, walkPhase: 0,
    health: 100, hunger: 82, hurtT: 0, dead: false,
    inv: { reed: 2, flint: 1, plum: 1, boardwalk: 0, basket: 0, float: 0 },
  };
}

export function playerSpeed(player, world, waterLevel) {
  const { tx, ty } = worldToTile(player.x, player.y);
  if (world.boardwalks.has(tx + ',' + ty)) return 168;
  return isDry(world, tx, ty, waterLevel) ? 152 : 74;
}

export function updatePlayer(player, input, world, waterLevel, dt) {
  let mx = 0, my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  const len = Math.hypot(mx, my);
  if (len > 0) { mx /= len; my /= len; player.face = mx < 0 ? -1 : (mx > 0 ? 1 : player.face); }
  const sp = playerSpeed(player, world, waterLevel);
  player.vx = mx * sp;
  player.vy = my * sp;
  player.x = Math.max(16, Math.min(MAP_W * TILE - 16, player.x + player.vx * dt));
  player.y = Math.max(16, Math.min(MAP_H * TILE - 16, player.y + player.vy * dt));
  if (len > 0) player.walkPhase += dt * 9;
  player.hurtT = Math.max(0, player.hurtT - dt);
  player.hunger = Math.max(0, player.hunger - dt * 0.55);
  if (player.hunger <= 0) player.health = Math.max(0, player.health - dt * 1.6);
  else if (player.hunger > 55 && player.health < 100) player.health = Math.min(100, player.health + dt * 0.8);
  if (player.health <= 0) player.dead = true;
}

export function damagePlayer(player, amount) {
  if (player.hurtT > 0 || player.dead) return false;
  player.health = Math.max(0, player.health - amount);
  player.hurtT = 0.8;
  if (player.health <= 0) player.dead = true;
  return true;
}

export function eatPlum(player) {
  if (player.inv.plum <= 0) return false;
  player.inv.plum -= 1;
  player.hunger = Math.min(100, player.hunger + 34);
  player.health = Math.min(100, player.health + 6);
  return true;
}

