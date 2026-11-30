// Crafting: three answers to the flood, each spending one resource
// to save another. Boardwalk = safe ground, flare basket = safe light,
// scent float = a decoy meal for whatever is hunting you.
import { TILE, tileKey, worldToTile } from './world.js';

export const RECIPES = [
  { id: 'boardwalk', name: 'Boardwalk', key: '1', cost: { reed: 3, flint: 1 }, blurb: 'Dry path over water' },
  { id: 'basket', name: 'Flare basket', key: '2', cost: { reed: 2, flint: 1 }, blurb: 'Light repels latchfins' },
  { id: 'float', name: 'Scent float', key: '3', cost: { plum: 1, reed: 1 }, blurb: 'Bait draws predators' },
];

export function canAfford(player, recipe) {
  return Object.entries(recipe.cost).every(([k, v]) => player.inv[k] >= v);
}

export function payCost(player, recipe) {
  for (const [k, v] of Object.entries(recipe.cost)) player.inv[k] -= v;
}

export function placementTile(player, mouse, camera) {
  if (mouse && mouse.active) {
    return worldToTile(mouse.x + camera.x, mouse.y + camera.y);
  }
  const { tx, ty } = worldToTile(player.x, player.y);
  return { tx: tx + player.face, ty };
}

export function tryCraft(state, recipeId, mouse, camera) {
  const { world, player } = state;
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe || !canAfford(player, recipe)) {
    state.toast = 'Not enough materials';
    state.toastT = 1.4;
    return false;
  }
  if (recipeId === 'boardwalk') {
    const { tx, ty } = placementTile(player, mouse, camera);
    const key = tileKey(tx, ty);
    if (world.boardwalks.has(key)) { state.toast = 'Already built there'; state.toastT = 1.2; return false; }
    payCost(player, recipe);
    world.boardwalks.add(key);
    state.toast = 'Boardwalk built — safe ground';
  } else if (recipeId === 'basket') {
    payCost(player, recipe);
    world.baskets.push({ x: player.x, y: player.y + 14, fuel: 100, t: 0 });
    state.toast = 'Flare basket lit';
  } else if (recipeId === 'float') {
    payCost(player, recipe);
    const fx = mouse && mouse.active ? mouse.x + camera.x : player.x + player.face * 90;
    const fy = mouse && mouse.active ? mouse.y + camera.y : player.y;
    world.floats.push({ x: fx, y: fy, t: 0, life: 14 });
    state.toast = 'Scent float tossed — predators will follow it';
  }
  state.toastT = 1.8;
  return true;
}

export function updateBuilds(state, dt) {
  const { world } = state;
  for (const b of world.baskets) {
    b.t += dt;
    if (b.fuel > 0) b.fuel = Math.max(0, b.fuel - dt * 2.4);
  }
  world.baskets = world.baskets.filter((b) => b.fuel > 0);
  for (const f of world.floats) f.t += dt;
  world.floats = world.floats.filter((f) => f.t < f.life);
}

export function lightAt(world, x, y) {
  let best = 0;
  for (const b of world.baskets) {
    const d = Math.hypot(b.x - x, b.y - y);
    const radius = 150 + b.fuel * 0.5;
    if (d < radius) best = Math.max(best, 1 - d / radius);
  }
  return best;
}

