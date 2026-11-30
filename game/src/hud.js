// HUD: health + hunger top-left, sun-to-moon clock top-center,
// six inventory slots bottom-center, three recipe cards lower-right.
// Big crisp text (24-28px), chunky panels, zero overlap.
import { VIEW_W, VIEW_H, nightFactor } from './render.js';
import { RECIPES, canAfford } from './crafting.js';
import { phaseName } from './simulation.js';

const SLOTS = [
  { id: 'reed', label: 'Reed', color: '#e8d9a8', icon: 'reed' },
  { id: 'flint', label: 'Flint', color: '#cfd8e3', icon: 'flint' },
  { id: 'plum', label: 'Plum', color: '#ff7a59', icon: 'plum' },
  { id: 'boardwalk', label: 'Walk', color: '#a97c46', icon: 'walk' },
  { id: 'basket', label: 'Flare', color: '#ffb347', icon: 'flare' },
  { id: 'float', label: 'Bait', color: '#ff9a7a', icon: 'bait' },
];

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = 'rgba(10,28,36,' + alpha + ')';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function bar(ctx, x, y, w, frac, color, label, icon) {
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(icon + ' ' + label, x, y - 6);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 16, 8); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x + 2, y + 2, Math.max(0, (w - 4) * frac), 12, 6); ctx.fill();
}

function slotIcon(ctx, icon, cx, cy, color) {
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  if (icon === 'reed') {
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx - 6, cy + 9); ctx.lineTo(cx - 4, cy - 9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 1, cy + 9); ctx.lineTo(cx + 3, cy - 10); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx + 3, cy - 11, 3, 5, 0, 0, 6.29); ctx.fill();
  } else if (icon === 'flint') {
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy + 7); ctx.lineTo(cx - 3, cy - 7); ctx.lineTo(cx + 6, cy - 8); ctx.lineTo(cx + 10, cy + 5);
    ctx.closePath(); ctx.fill();
  } else if (icon === 'plum') {
    ctx.beginPath(); ctx.arc(cx, cy + 2, 8, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#4e8f57'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx, cy - 6); ctx.lineTo(cx + 4, cy - 11); ctx.stroke();
  } else if (icon === 'walk') {
    ctx.fillRect(cx - 11, cy - 4, 22, 4); ctx.fillRect(cx - 11, cy + 3, 22, 4);
  } else if (icon === 'flare') {
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy + 8); ctx.quadraticCurveTo(cx - 2, cy - 6, cx + 1, cy - 11);
    ctx.quadraticCurveTo(cx + 5, cy - 4, cx + 5, cy + 8); ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(cx, cy + 1, 7, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy + 1, 11, 0, 6.29); ctx.stroke();
  }
}

export function drawHud(ctx, state) {
  const { player, dayT, waterLevel } = state;
  const nf = nightFactor(dayT);
  // Top-left: health + hunger.
  panel(ctx, 16, 14, 272, 108);
  bar(ctx, 30, 46, 244, player.health / 100, player.health < 30 ? '#ff5a4d' : '#ff8a7a', 'HEALTH ' + Math.ceil(player.health), '♥');
  bar(ctx, 30, 92, 244, player.hunger / 100, player.hunger < 25 ? '#ffb347' : '#ffd166', 'HUNGER ' + Math.ceil(player.hunger), '●');
  // Top-center: sun-to-moon clock + water marker.
  panel(ctx, VIEW_W / 2 - 190, 14, 380, 96);
  const cx = VIEW_W / 2, cy = 62;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy + 18, 44, Math.PI, 0); ctx.stroke();
  const ang = Math.PI + dayT * Math.PI;
  const orbX = cx + Math.cos(ang) * 44, orbY = cy + 18 + Math.sin(ang) * 44;
  ctx.fillStyle = nf > 0.6 ? '#e8f0ff' : '#ffd166';
  ctx.beginPath(); ctx.arc(orbX, orbY, 9, 0, 6.29); ctx.fill();
  if (nf > 0.6) {
    ctx.fillStyle = 'rgba(10,28,36,0.9)';
    ctx.beginPath(); ctx.arc(orbX + 4, orbY - 2, 7, 0, 6.29); ctx.fill();
  }
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(phaseName(dayT), cx, 34);
  // Water level marker.
  const wfrac = (waterLevel - 0.4) / 0.24;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.roundRect(cx - 90, 92, 180, 10, 5); ctx.fill();
  ctx.fillStyle = '#46b3a2';
  ctx.beginPath(); ctx.roundRect(cx - 88, 94, 176 * Math.max(0, Math.min(1, wfrac)), 6, 3); ctx.fill();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#bfe8df';
  ctx.fillText('WATER ' + (wfrac > 0.7 ? 'HIGH' : (wfrac > 0.3 ? 'RISING' : 'LOW')), cx, 116 - 14 + 14);
  ctx.textAlign = 'left';
  // Bottom-center: 6 inventory slots.
  const slotW = 72, gap = 8, totalW = 6 * slotW + 5 * gap;
  const sx0 = VIEW_W / 2 - totalW / 2, sy0 = VIEW_H - 100;
  panel(ctx, sx0 - 12, sy0 - 10, totalW + 24, 96);
  SLOTS.forEach((slot, i) => {
    const x = sx0 + i * (slotW + gap);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath(); ctx.roundRect(x, sy0, slotW, 64, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.stroke();
    slotIcon(ctx, slot.icon, x + slotW / 2, sy0 + 26, slot.color);
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(String(player.inv[slot.id]), x + slotW / 2, sy0 + 56);
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = '#bfe8df';
    ctx.fillText(slot.label.toUpperCase(), x + slotW / 2, sy0 + 78);
    ctx.textAlign = 'left';
  });
  // Lower-right: 3 recipe cards.
  const cardW = 196, cardH = 62, cx0 = VIEW_W - cardW - 16;
  RECIPES.forEach((r, i) => {
    const y = VIEW_H - 100 - (2 - i) * (cardH + 8) + 8;
    const ok = canAfford(player, r);
    panel(ctx, cx0, y - cardH + 62, cardW, cardH, ok ? 0.85 : 0.6);
    const top = y - cardH + 62;
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillStyle = ok ? '#ffd166' : '#9fb3ad';
    ctx.fillText('[' + r.key + '] ' + r.name, cx0 + 12, top + 24);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    const cost = Object.entries(r.cost).map(([k, v]) => v + ' ' + k).join(' + ');
    ctx.fillText(cost, cx0 + 12, top + 44);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#bfe8df';
    ctx.fillText(r.blurb, cx0 + 12, top + 58);
  });
  // Controls hint, top-right: slim 2-line panel (recipes/inventory
  // below stay full-size and fully readable).
  panel(ctx, VIEW_W - 272, 14, 256, 52, 0.62);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#e8f4f0';
  ctx.fillText('WASD move · E gather · Q eat', VIEW_W - 258, 36);
  ctx.fillText('1 walk · 2 flare · 3 bait · Day ' + state.daysSurvived, VIEW_W - 258, 56);
  // Toast.
  if (state.toastT > 0 && state.toast) {
    ctx.font = 'bold 22px system-ui, sans-serif';
    const tw = ctx.measureText(state.toast).width;
    panel(ctx, VIEW_W / 2 - tw / 2 - 16, 128, tw + 32, 40, 0.85);
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(state.toast, VIEW_W / 2, 156);
    ctx.textAlign = 'left';
  }
  if (player.dead) {
    ctx.fillStyle = 'rgba(4,16,24,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillStyle = '#ff8a7a';
    ctx.textAlign = 'center';
    ctx.fillText('THE FLOOD TOOK YOU', VIEW_W / 2, VIEW_H / 2 - 10);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Survived ' + state.daysSurvived + ' day(s) — press R to try again', VIEW_W / 2, VIEW_H / 2 + 30);
    ctx.textAlign = 'left';
  }
}

export function drawTitle(ctx, state) {
  if (state.time > 6) return;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.textAlign = 'center';
  ctx.fillText('REEDWAKE — build your own safe ground', VIEW_W / 2, VIEW_H - 128);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(230,245,240,0.9)';
  ctx.fillText('Gather by day. Build boardwalks + flare light. Survive the nightly flood.', VIEW_W / 2, VIEW_H - 102);
  ctx.textAlign = 'left';
}

