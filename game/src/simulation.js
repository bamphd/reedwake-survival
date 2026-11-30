// Simulation: fixed-timestep game state. One full day lasts 200 seconds:
// morning exposes the mudflats, dusk floods them, night belongs to latchfins.
import { createWorld, WORLD_SEED } from './world.js';
import { createPlayer, updatePlayer, eatPlum } from './player.js';
import { updateGathering } from './gathering.js';
import { tryCraft, updateBuilds } from './crafting.js';
import { updateCreatures, spawnLatchfins } from './creatures.js';
import { makeRng } from './random.js';

export const DAY_LENGTH = 200;
export const DT = 1 / 60;

export function waterLevelFor(dayT) {
  // dayT 0 = dawn. Low water by day, high flood through the night.
  if (dayT < 0.38) return 0.4;
  if (dayT < 0.55) return 0.4 + (dayT - 0.38) / 0.17 * 0.24;
  if (dayT < 0.92) return 0.64;
  return 0.64 - (dayT - 0.92) / 0.08 * 0.24;
}

export function phaseName(dayT) {
  if (dayT < 0.38) return 'Day — mudflats exposed';
  if (dayT < 0.55) return 'Dusk — water rising';
  if (dayT < 0.92) return 'Night — latchfins hunt';
  return 'Dawn — water falling';
}

export function createState(seed = WORLD_SEED) {
  const state = {
    world: createWorld(seed),
    player: createPlayer(),
    creatures: [],
    rng: makeRng(seed + 99),
    time: 0, dayT: 0.12, waterLevel: waterLevelFor(0.12),
    bursts: [], toast: '', toastT: 0,
    gatherT: 0, gatherTarget: null, spawnT: 0,
    camera: { x: 0, y: 0 }, paused: false, won: false, daysSurvived: 0,
    prevDayT: 0.12, shotMode: 0,
  };
  return state;
}

export function stepSimulation(state, input, dt = DT) {
  if (state.paused || state.player.dead) return;
  state.time += dt;
  state.prevDayT = state.dayT;
  state.dayT = (state.dayT + dt / DAY_LENGTH) % 1;
  if (state.dayT < state.prevDayT) state.daysSurvived += 1;
  state.waterLevel = waterLevelFor(state.dayT);
  updatePlayer(state.player, input, state.world, state.waterLevel, dt);
  updateGathering(state, input, dt);
  updateBuilds(state, dt);
  updateCreatures(state, dt);
  for (const b of state.bursts) b.t += dt;
  state.bursts = state.bursts.filter((b) => b.t < 0.9);
  state.toastT = Math.max(0, state.toastT - dt);
  // Camera follows the keeper, clamped to the world.
  const W = 1280, H = 720;
  state.camera.x = Math.max(0, Math.min(80 * 32 - W, state.player.x - W / 2));
  state.camera.y = Math.max(0, Math.min(46 * 32 - H, state.player.y - H / 2));
}

export function handleAction(state, action, mouse) {
  if (action === 'eat') {
    if (eatPlum(state.player)) { state.toast = 'Ate a glowplum'; state.toastT = 1.4; }
    else { state.toast = 'No glowplums to eat'; state.toastT = 1.2; }
    return;
  }
  tryCraft(state, action, mouse, state.camera);
}

