// Main: canvas setup, keyboard + mouse input, fixed-timestep loop,
// and deterministic ?shot=1..4 scene states for screenshots.
import { createState, stepSimulation, handleAction, DT } from './simulation.js';
import { drawWorld, drawCreatures, drawPlayer, drawPlacementPreview, drawBursts, drawNightOverlay, VIEW_W, VIEW_H } from './render.js';
import { drawHud, drawTitle } from './hud.js';
import { createLatchfin } from './creatures.js';
import { tileKey } from './world.js';
import { makeRng } from './random.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const input = { left: false, right: false, up: false, down: false, gather: false };
const mouse = { x: 0, y: 0, active: false };
let state = createState();

function applyShot(n) {
  const s = createState();
  s.shotMode = n;
  s.paused = true;
  const rng = makeRng(777 + n);
  if (n === 1) {
    // Cover: night crossing — boardwalk over flood, burning basket,
    // keeper carrying a plum, latchfin lunging beyond the light.
    s.dayT = 0.72; s.waterLevel = 0.64; s.time = 130;
    s.player.x = 30 * 32; s.player.y = 23 * 32;
    s.player.inv = { reed: 5, flint: 2, plum: 3, boardwalk: 0, basket: 0, float: 0 };
    s.player.health = 86; s.player.hunger = 64;
    for (let i = 0; i < 9; i++) s.world.boardwalks.add(tileKey(26 + i, 23));
    s.world.baskets.push({ x: 29 * 32 + 20, y: 22 * 32, fuel: 72, t: 0 });
    const fin = createLatchfin(rng, 35 * 32, 25 * 32);
    fin.state = 'lunge'; fin.face = -1;
    s.creatures.push(fin);
    const fin2 = createLatchfin(rng, 24 * 32, 19 * 32);
    fin2.state = 'telegraph';
    s.creatures.push(fin2);
    s.toast = 'Night — stay in the light';
    s.toastT = 99;
  } else if (n === 2) {
    // Day harvest: mudflat gathering with a pickup burst.
    s.dayT = 0.18; s.waterLevel = 0.4; s.time = 40;
    s.player.x = 22 * 32; s.player.y = 26 * 32;
    s.player.inv = { reed: 6, flint: 3, plum: 1, boardwalk: 0, basket: 0, float: 0 };
    s.player.health = 100; s.player.hunger = 78;
    s.bursts.push({ x: 22 * 32 + 24, y: 25 * 32, kind: 'reed', t: 0.25, label: '+1 reed' });
    const fin = createLatchfin(rng, 33 * 32, 20 * 32);
    fin.state = 'prowl';
    s.creatures.push(fin);
    s.toast = 'Gathered reed bed';
    s.toastT = 99;
  } else if (n === 3) {
    // Dusk: boardwalk placement preview over rising water.
    s.dayT = 0.47; s.waterLevel = 0.53; s.time = 95;
    s.player.x = 28 * 32; s.player.y = 24 * 32;
    s.player.inv = { reed: 7, flint: 3, plum: 2, boardwalk: 0, basket: 0, float: 0 };
    s.player.health = 94; s.player.hunger = 71;
    for (let i = 0; i < 5; i++) s.world.boardwalks.add(tileKey(24 + i, 24));
    mouse.active = true;
    mouse.x = 30 * 32 - s.camera.x; mouse.y = 24 * 32 - s.camera.y;
    s.toast = 'Dusk — water rising';
    s.toastT = 99;
  } else if (n === 4) {
    // Night: scent float pulling a latchfin away, basket fuel low.
    s.dayT = 0.78; s.waterLevel = 0.64; s.time = 150;
    s.player.x = 18 * 32; s.player.y = 23 * 32;
    s.player.inv = { reed: 2, flint: 1, plum: 0, boardwalk: 0, basket: 0, float: 0 };
    s.player.health = 58; s.player.hunger = 33;
    s.world.baskets.push({ x: 18 * 32, y: 24 * 32 + 8, fuel: 18, t: 0 });
    s.world.floats.push({ x: 26 * 32, y: 27 * 32, t: 2, life: 14 });
    const fin = createLatchfin(rng, 25 * 32, 26 * 32);
    fin.state = 'prowl';
    s.creatures.push(fin);
    s.toast = 'Scent float tossed — predators will follow it';
    s.toastT = 99;
  }
  // Camera on the keeper.
  s.camera.x = Math.max(0, Math.min(80 * 32 - VIEW_W, s.player.x - VIEW_W / 2));
  s.camera.y = Math.max(0, Math.min(46 * 32 - VIEW_H, s.player.y - VIEW_H / 2));
  if (n === 3) {
    mouse.x = 30 * 32 - s.camera.x;
    mouse.y = 24 * 32 - s.camera.y;
  }
  return s;
}

const shotParam = new URLSearchParams(location.search).get('shot');
if (shotParam) {
  const n = Number(shotParam);
  if (n >= 1 && n <= 4) state = applyShot(n);
}

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyE: 'gather',
};
addEventListener('keydown', (ev) => {
  const k = KEYMAP[ev.code];
  if (k) { input[k] = true; ev.preventDefault(); }
  if (ev.code === 'Digit1') handleAction(state, 'boardwalk', mouse);
  if (ev.code === 'Digit2') handleAction(state, 'basket', mouse);
  if (ev.code === 'Digit3') handleAction(state, 'float', mouse);
  if (ev.code === 'KeyQ') handleAction(state, 'eat', mouse);
  if (ev.code === 'KeyR' && state.player.dead) state = createState();
});
addEventListener('keyup', (ev) => {
  const k = KEYMAP[ev.code];
  if (k) input[k] = false;
});
canvas.addEventListener('mousemove', (ev) => {
  const r = canvas.getBoundingClientRect();
  mouse.x = (ev.clientX - r.left) * (VIEW_W / r.width);
  mouse.y = (ev.clientY - r.top) * (VIEW_H / r.height);
  mouse.active = true;
});
canvas.addEventListener('click', () => handleAction(state, 'boardwalk', mouse));

let last = 0;
let acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (!last) last = now;
  let delta = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (!state.shotMode) {
    acc += delta;
    while (acc >= DT) { stepSimulation(state, input, DT); acc -= DT; }
  } else {
    state.time += DT;
  }
  ctx.fillStyle = '#14586a';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawWorld(ctx, state);
  drawCreatures(ctx, state);
  drawPlayer(ctx, state);
  drawBursts(ctx, state);
  drawNightOverlay(ctx, state);
  if (state.shotMode === 3 || (!state.shotMode && mouse.active)) drawPlacementPreview(ctx, state, mouse);
  drawHud(ctx, state);
  drawTitle(ctx, state);
}
requestAnimationFrame(frame);
window.__reedwake = { get state() { return state; } };

