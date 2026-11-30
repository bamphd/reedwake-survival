// Render: top-down canvas art for the drowned orchard.
// Jade water, ochre mud, coral fruit, cream reeds; deep teal nights
// with warm orange pools of flare light. All procedural, no assets.
import { TILE, MAP_W, MAP_H, TERRAIN, terrainAt, elevationAt, tileKey } from './world.js';
import { hash2 } from './random.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

function mix(a, b, t) {
  const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
  const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
}

export function nightFactor(dayT) {
  if (dayT < 0.4) return 0;
  if (dayT < 0.58) return (dayT - 0.4) / 0.18;
  if (dayT < 0.9) return 1;
  return 1 - (dayT - 0.9) / 0.1;
}

function tileColor(terrain, e, nf) {
  switch (terrain) {
    case TERRAIN.DEEP: return mix('#2e8f86', '#0d3f4a', nf);
    case TERRAIN.CHANNEL: return mix('#46b3a2', '#14586a', nf);
    case TERRAIN.MUD: return mix('#c99a55', '#6e5a3c', nf);
    case TERRAIN.HIGH: return mix('#d9ad63', '#7d683f', nf);
    case TERRAIN.REFUGE: return mix('#e3bc72', '#8a7248', nf);
    default: return '#46b3a2';
  }
}

export function drawWorld(ctx, state) {
  const { world, camera, waterLevel, dayT, time } = state;
  const nf = nightFactor(dayT);
  const x0 = Math.max(0, Math.floor(camera.x / TILE) - 1);
  const y0 = Math.max(0, Math.floor(camera.y / TILE) - 1);
  const x1 = Math.min(MAP_W - 1, x0 + VIEW_W / TILE + 3);
  const y1 = Math.min(MAP_H - 1, y0 + VIEW_H / TILE + 3);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const sx = tx * TILE - camera.x, sy = ty * TILE - camera.y;
      const terrain = terrainAt(world, tx, ty, waterLevel);
      const e = elevationAt(world, tx, ty);
      ctx.fillStyle = tileColor(terrain, e, nf);
      ctx.fillRect(sx, sy, TILE + 1, TILE + 1);
      const wet = terrain === TERRAIN.DEEP || terrain === TERRAIN.CHANNEL;
      const h = hash2(tx, ty, 555);
      // Seeded per-tile shade variation: breaks the flat checkerboard
      // without any randomness (pure function of tile coords).
      const shade = hash2(tx, ty, 913) - 0.5;
      ctx.fillStyle = shade > 0
        ? 'rgba(255,246,220,' + (shade * 0.16).toFixed(3) + ')'
        : 'rgba(10,30,34,' + (-shade * 0.2).toFixed(3) + ')';
      ctx.fillRect(sx, sy, TILE + 1, TILE + 1);
      if (wet) {
        // Current streaks + rain rings on open water.
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.10 + 0.08 * Math.sin(time * 1.4 + h * 9)) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx + 4 + h * 10, sy + 10 + h * 12);
        ctx.lineTo(sx + 18 + h * 10, sy + 10 + h * 12);
        ctx.stroke();
        if (h > 0.86) {
          const rr = ((time * 14 + h * 40) % 12);
          ctx.strokeStyle = 'rgba(255,255,255,' + Math.max(0, 0.35 - rr * 0.03) + ')';
          ctx.beginPath();
          ctx.arc(sx + 16, sy + 16, rr, 0, 6.29);
          ctx.stroke();
        }
      } else {
        // Mud speckle + grass tufts on dry ground.
        ctx.fillStyle = 'rgba(90,60,25,0.25)';
        if (h > 0.5) ctx.fillRect(sx + 6 + h * 16, sy + 8 + h * 14, 4, 3);
        if (h > 0.78) {
          ctx.strokeStyle = mix('#7fa653', '#3f5a38', nf);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(sx + 16, sy + 24); ctx.lineTo(sx + 13, sy + 14);
          ctx.moveTo(sx + 18, sy + 24); ctx.lineTo(sx + 20, sy + 13);
          ctx.stroke();
        }
      }
      // Shoreline treatment on every dry/wet edge: a darker wet-edge
      // strip just inside the dry tile plus a foam line on the seam,
      // so islands stop reading as hard rectangles.
      if (!wet) {
        const wetEdge = (nx, ny) => terrainAt(world, nx, ny, waterLevel) <= TERRAIN.CHANNEL;
        ctx.fillStyle = 'rgba(70,48,22,0.4)';
        if (wetEdge(tx, ty + 1)) ctx.fillRect(sx, sy + TILE - 7, TILE, 7);
        if (wetEdge(tx, ty - 1)) ctx.fillRect(sx, sy, TILE, 7);
        if (wetEdge(tx + 1, ty)) ctx.fillRect(sx + TILE - 7, sy, 7, TILE);
        if (wetEdge(tx - 1, ty)) ctx.fillRect(sx, sy, 7, TILE);
        const foam = 0.3 + 0.12 * Math.sin(time * 2 + h * 12);
        ctx.fillStyle = 'rgba(255,255,255,' + foam.toFixed(3) + ')';
        if (wetEdge(tx, ty + 1)) ctx.fillRect(sx, sy + TILE - 3, TILE, 3);
        if (wetEdge(tx, ty - 1)) ctx.fillRect(sx, sy, TILE, 3);
        if (wetEdge(tx + 1, ty)) ctx.fillRect(sx + TILE - 3, sy, 3, TILE);
        if (wetEdge(tx - 1, ty)) ctx.fillRect(sx, sy, 3, TILE);
      }
    }
  }
  drawBoardwalks(ctx, state);
  drawNodes(ctx, state);
  drawBuilds(ctx, state);
}

function drawBoardwalks(ctx, state) {
  const { world, camera } = state;
  for (const key of world.boardwalks) {
    const [tx, ty] = key.split(',').map(Number);
    const sx = tx * TILE - camera.x, sy = ty * TILE - camera.y;
    if (sx < -TILE || sy < -TILE || sx > VIEW_W || sy > VIEW_H) continue;
    // Posts first (they sit in the water at the corners).
    ctx.fillStyle = '#4a3419';
    ctx.fillRect(sx + 1, sy + 2, 5, 8); ctx.fillRect(sx + TILE - 6, sy + 2, 5, 8);
    ctx.fillRect(sx + 1, sy + TILE - 10, 5, 8); ctx.fillRect(sx + TILE - 6, sy + TILE - 10, 5, 8);
    ctx.fillStyle = '#8a6238';
    ctx.fillRect(sx + 1, sy + 3, TILE - 2, TILE - 6);
    // Three planks with dark seams between them + grain streaks.
    ctx.fillStyle = '#a97c46';
    for (let i = 0; i < 3; i++) ctx.fillRect(sx + 3, sy + 5 + i * 8, TILE - 6, 6);
    ctx.fillStyle = '#5d4020';
    ctx.fillRect(sx + 2, sy + 11, TILE - 4, 2); ctx.fillRect(sx + 2, sy + 19, TILE - 4, 2);
    ctx.fillStyle = 'rgba(93,64,32,0.55)';
    ctx.fillRect(sx + 6, sy + 7, 12, 1); ctx.fillRect(sx + 12, sy + 15, 14, 1); ctx.fillRect(sx + 5, sy + 23, 11, 1);
    // Nails at each plank end.
    ctx.fillStyle = '#3d2a12';
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(sx + 5, sy + 7 + i * 8, 3, 3);
      ctx.fillRect(sx + TILE - 8, sy + 7 + i * 8, 3, 3);
    }
  }
}

function drawNodes(ctx, state) {
  const { world, camera, dayT, time } = state;
  const nf = nightFactor(dayT);
  for (const n of world.nodes) {
    if (n.amount <= 0) continue;
    const sx = n.tx * TILE + 16 - camera.x, sy = n.ty * TILE + 16 - camera.y;
    if (sx < -40 || sy < -40 || sx > VIEW_W + 40 || sy > VIEW_H + 40) continue;
    if (n.kind === 'reed') {
      ctx.strokeStyle = mix('#e8d9a8', '#9a8a5e', nf);
      ctx.lineWidth = 3;
      for (let i = -2; i <= 2; i++) {
        const sway = Math.sin(time * 1.6 + n.tx + i) * 3;
        ctx.beginPath();
        ctx.moveTo(sx + i * 5, sy + 12);
        ctx.quadraticCurveTo(sx + i * 5 + sway, sy - 4, sx + i * 5 + sway * 1.6, sy - 14);
        ctx.stroke();
      }
      ctx.fillStyle = mix('#c9a85e', '#7d6a3e', nf);
      ctx.beginPath(); ctx.ellipse(sx, sy - 14, 4, 7, 0, 0, 6.29); ctx.fill();
    } else if (n.kind === 'flint') {
      ctx.fillStyle = mix('#8d99a6', '#4d5a66', nf);
      ctx.beginPath();
      ctx.moveTo(sx - 12, sy + 9); ctx.lineTo(sx - 5, sy - 8); ctx.lineTo(sx + 6, sy - 11);
      ctx.lineTo(sx + 13, sy + 4); ctx.lineTo(sx + 8, sy + 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.moveTo(sx - 5, sy - 8); ctx.lineTo(sx + 6, sy - 11); ctx.lineTo(sx + 3, sy - 2); ctx.closePath(); ctx.fill();
    } else {
      // Leaning glowplum tree with coral fruit.
      ctx.strokeStyle = mix('#6d4c2a', '#3d2c1c', nf);
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(sx, sy + 14); ctx.quadraticCurveTo(sx + 6, sy, sx + 12, sy - 14); ctx.stroke();
      ctx.fillStyle = mix('#4e8f57', '#24452f', nf);
      ctx.beginPath(); ctx.ellipse(sx + 13, sy - 18, 20, 14, 0.3, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.ellipse(sx + 2, sy - 12, 14, 10, -0.3, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ff7a59';
      for (let i = 0; i < n.amount + 1; i++) {
        const fx = sx + 2 + i * 7, fy = sy - 16 + (i % 2) * 7;
        ctx.beginPath(); ctx.arc(fx, fy, 4.5, 0, 6.29); ctx.fill();
        if (nf > 0.4) {
          ctx.fillStyle = 'rgba(255,150,80,' + (0.35 * nf) + ')';
          ctx.beginPath(); ctx.arc(fx, fy, 9, 0, 6.29); ctx.fill();
          ctx.fillStyle = '#ff7a59';
        }
      }
    }
  }
}

function drawBuilds(ctx, state) {
  const { world, camera, time } = state;
  for (const b of world.baskets) {
    const sx = b.x - camera.x, sy = b.y - camera.y;
    const flicker = 0.9 + 0.1 * Math.sin(time * 11 + b.x);
    const radius = (150 + b.fuel * 0.5) * flicker;
    const g = ctx.createRadialGradient(sx, sy, 6, sx, sy, radius);
    g.addColorStop(0, 'rgba(255,170,60,0.5)');
    g.addColorStop(0.5, 'rgba(255,120,40,0.18)');
    g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sx, sy, radius, 0, 6.29); ctx.fill();
    // Woven basket + flame.
    ctx.fillStyle = '#7a5326';
    ctx.beginPath(); ctx.ellipse(sx, sy + 6, 13, 8, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#a97c46'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(sx, sy + 3, 13, 6, 0, 0, 6.29); ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(sx - 6, sy + 2);
    ctx.quadraticCurveTo(sx - 2, sy - 14 - 4 * Math.sin(time * 13), sx + 1, sy - 18);
    ctx.quadraticCurveTo(sx + 5, sy - 10, sx + 6, sy + 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.ellipse(sx, sy - 4, 3, 6, 0, 0, 6.29); ctx.fill();
  }
  for (const f of world.floats) {
    const sx = f.x - camera.x, sy = f.y - camera.y + Math.sin(time * 2.4 + f.x) * 3;
    ctx.strokeStyle = 'rgba(255,122,89,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx, sy, 16 + 6 * Math.sin(time * 3), 0, 6.29); ctx.stroke();
    ctx.fillStyle = '#ff7a59';
    ctx.beginPath(); ctx.arc(sx, sy, 7, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffd9a8';
    ctx.beginPath(); ctx.arc(sx - 2, sy - 2, 2.5, 0, 6.29); ctx.fill();
  }
}

export function drawCreatures(ctx, state) {
  const { camera, time } = state;
  for (const c of state.creatures) {
    const sx = c.x - camera.x, sy = c.y - camera.y;
    if (sx < -90 || sy < -90 || sx > VIEW_W + 90 || sy > VIEW_H + 90) continue;
    ctx.save();
    ctx.translate(sx, sy);
    // Visual scale only (hitbox in creatures.js untouched): latchfins
    // must read as predators, not generic fish, against dark water.
    ctx.scale(c.face * 1.45, 1.45);
    // Long bright V-wake behind the body.
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-16, 0); ctx.lineTo(-58, -18 - 4 * Math.sin(time * 4 + c.phase));
    ctx.moveTo(-16, 0); ctx.lineTo(-58, 18 + 4 * Math.cos(time * 4 + c.phase));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(-16, 0); ctx.lineTo(-46, -10 - 3 * Math.sin(time * 4 + c.phase + 1));
    ctx.moveTo(-16, 0); ctx.lineTo(-46, 10 + 3 * Math.cos(time * 4 + c.phase + 1));
    ctx.stroke();
    if (c.state === 'telegraph') {
      // Unmistakable telegraph: pulsing red ring + faint red wash.
      ctx.fillStyle = 'rgba(255,80,60,0.14)';
      ctx.beginPath(); ctx.arc(0, 0, 34, 0, 6.29); ctx.fill();
      ctx.strokeStyle = 'rgba(255,90,70,0.95)';
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.arc(0, 0, 30 + 5 * Math.sin(time * 10), 0, 6.29); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,160,130,0.6)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, 0, 38 + 6 * Math.sin(time * 10 + 1), 0, 6.29); ctx.stroke();
    }
    // Six legs, longer and darker than the body for silhouette.
    ctx.strokeStyle = '#1d3438';
    ctx.lineWidth = 4.6;
    for (let i = 0; i < 3; i++) {
      const lx = -13 + i * 12;
      const kick = Math.sin(c.phase * 2 + i * 1.7) * 6;
      ctx.beginPath(); ctx.moveTo(lx, -7); ctx.lineTo(lx - 5, -19 + kick); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(lx, 7); ctx.lineTo(lx - 5, 19 - kick); ctx.stroke();
    }
    // Flat body with dark outline + thick pale dorsal stripe.
    ctx.fillStyle = '#3f6b6e';
    ctx.beginPath(); ctx.ellipse(0, 0, 28, 14, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(10,26,30,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 28, 14, 0, 0, 6.29); ctx.stroke();
    ctx.fillStyle = '#e6f5e9';
    ctx.beginPath(); ctx.ellipse(-3, 0, 22, 5.2, 0, 0, 6.29); ctx.fill();
    // Broad shovel head (wide, flat, squared front), raised when
    // telegraphing; big pale eyes so the head reads at a glance.
    const raise = c.state === 'telegraph' ? -8 : 0;
    ctx.fillStyle = '#2f5554';
    ctx.beginPath(); ctx.ellipse(26, raise, 15, 12.5, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(10,26,30,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(26, raise, 15, 12.5, 0, 0, 6.29); ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(30, raise - 6, 3.4, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(30, raise + 6, 3.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#22383a';
    ctx.beginPath(); ctx.arc(31, raise - 6, 1.5, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(31, raise + 6, 1.5, 0, 6.29); ctx.fill();
    ctx.restore();
  }
}

export function drawPlayer(ctx, state) {
  const { player, camera, time } = state;
  const sx = player.x - camera.x, sy = player.y - camera.y;
  const bob = Math.abs(Math.sin(player.walkPhase)) * 3;
  // Soft shadow, sized to the enlarged sprite.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 24, 20, 7, 0, 0, 6.29); ctx.fill();
  ctx.save();
  ctx.translate(sx, sy - bob);
  // Visual scale only (player hitbox/speed in player.js untouched):
  // ~1.6x so hat, body and carried item read clearly in screenshots.
  ctx.scale(player.face * 1.6, 1.6);
  // Legs + boots.
  const step = Math.sin(player.walkPhase) * 5;
  ctx.fillStyle = '#4a3b2c';
  ctx.fillRect(-7 + step * 0.4, 8, 5, 9);
  ctx.fillRect(3 - step * 0.4, 8, 5, 9);
  ctx.fillStyle = '#2e2318';
  ctx.fillRect(-8 + step * 0.4, 15, 6, 3);
  ctx.fillRect(2 - step * 0.4, 15, 6, 3);
  // Coat with dark outline + belt for a crisp silhouette.
  ctx.fillStyle = player.hurtT > 0 ? '#d94f3d' : '#e07b39';
  ctx.beginPath();
  ctx.moveTo(-10, 10); ctx.lineTo(-8, -6); ctx.lineTo(8, -6); ctx.lineTo(10, 10); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(60,30,10,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-10, 10); ctx.lineTo(-8, -6); ctx.lineTo(8, -6); ctx.lineTo(10, 10); ctx.closePath(); ctx.stroke();
  ctx.fillStyle = '#8a5a24';
  ctx.fillRect(-9, 3, 18, 3);
  // Satchel (bigger, with flap line).
  ctx.fillStyle = '#7a5326';
  ctx.fillRect(-14, -2, 8, 10);
  ctx.fillStyle = '#5d4020';
  ctx.fillRect(-14, -2, 8, 3);
  // Head + wide reed hat with band.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(0, -11, 7, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#e8d9a8';
  ctx.beginPath(); ctx.ellipse(0, -15, 13, 4.5, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -17.5, 7.5, 4.5, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#b98d4f';
  ctx.fillRect(-7.5, -16, 15, 2.4);
  // Carried glowplum: bigger fruit + warm glow halo in hand.
  if (player.inv.plum > 0) {
    ctx.fillStyle = 'rgba(255,140,90,0.35)';
    ctx.beginPath(); ctx.arc(11, 2, 8, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ff7a59';
    ctx.beginPath(); ctx.arc(11, 2, 4.6, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffd9a8';
    ctx.beginPath(); ctx.arc(9.6, 0.6, 1.6, 0, 6.29); ctx.fill();
  }
  ctx.restore();
  // Gather progress ring.
  if (state.gatherTarget && state.gatherT > 0) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sx, sy - 40, 11, -1.57, -1.57 + 6.29 * Math.min(1, state.gatherT / 0.8));
    ctx.stroke();
  }
}

export function drawPlacementPreview(ctx, state, mouse) {
  if (!mouse || !mouse.active) return;
  const { camera, world } = state;
  const tx = Math.floor((mouse.x + camera.x) / TILE);
  const ty = Math.floor((mouse.y + camera.y) / TILE);
  const sx = tx * TILE - camera.x, sy = ty * TILE - camera.y;
  const taken = world.boardwalks.has(tileKey(tx, ty));
  ctx.fillStyle = taken ? 'rgba(255,80,60,0.35)' : 'rgba(255,209,102,0.35)';
  ctx.fillRect(sx + 1, sy + 3, TILE - 2, TILE - 6);
  ctx.strokeStyle = taken ? '#ff5040' : '#ffd166';
  ctx.lineWidth = 2;
  ctx.strokeRect(sx + 1, sy + 3, TILE - 2, TILE - 6);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(taken ? 'built' : 'boardwalk 3 reed + 1 flint', sx + TILE / 2, sy - 8);
  ctx.textAlign = 'left';
}

export function drawBursts(ctx, state) {
  const { camera } = state;
  ctx.font = 'bold 19px system-ui, sans-serif';
  for (const b of state.bursts) {
    const sx = b.x - camera.x, sy = b.y - camera.y - b.t * 34;
    ctx.globalAlpha = Math.max(0, 1 - b.t / 0.9);
    ctx.fillStyle = b.kind === 'plum' ? '#ff9a7a' : (b.kind === 'flint' ? '#cfd8e3' : '#f5e6b8');
    ctx.fillText(b.label, sx - 16, sy);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + b.t * 3;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * (8 + b.t * 22), sy + 12 + Math.sin(a) * (8 + b.t * 22), 2.5, 0, 6.29);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

export function drawNightOverlay(ctx, state) {
  const nf = nightFactor(state.dayT);
  if (nf <= 0.02) return;
  ctx.fillStyle = 'rgba(6,32,48,' + (nf * 0.42) + ')';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Warm pools stay visible above the overlay (redrawn cheaply).
  for (const b of state.world.baskets) {
    const sx = b.x - state.camera.x, sy = b.y - state.camera.y;
    const radius = 150 + b.fuel * 0.5;
    const g = ctx.createRadialGradient(sx, sy, 4, sx, sy, radius);
    g.addColorStop(0, 'rgba(255,180,80,0.34)');
    g.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sx, sy, radius, 0, 6.29); ctx.fill();
  }
}

