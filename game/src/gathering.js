// Gathering: hold E beside a node. Reeds and flint are close;
// glowplums grow only on the far orchard islands.
import { TILE } from './world.js';

export const GATHER_TIME = { reed: 0.55, flint: 0.8, plum: 0.7 };
export const NODE_LABEL = { reed: 'Reed bed', flint: 'Flint rock', plum: 'Glowplum tree' };

export function nearestNode(world, player, maxDist = 52) {
  let best = null, bestD = maxDist;
  for (const n of world.nodes) {
    if (n.amount <= 0) continue;
    const cx = n.tx * TILE + 16, cy = n.ty * TILE + 16;
    const d = Math.hypot(cx - player.x, cy - player.y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

export function updateGathering(state, input, dt) {
  const { world, player } = state;
  for (const n of world.nodes) {
    if (n.amount < n.max) {
      n.regrow += dt;
      if (n.regrow > 45) { n.amount += 1; n.regrow = 0; }
    }
  }
  const node = nearestNode(world, player);
  state.gatherTarget = node;
  if (!input.gather || !node) { state.gatherT = 0; return; }
  state.gatherT = (state.gatherT || 0) + dt;
  const need = GATHER_TIME[node.kind];
  if (state.gatherT >= need) {
    state.gatherT = 0;
    node.amount -= 1;
    player.inv[node.kind] += 1;
    state.bursts.push({
      x: node.tx * TILE + 16, y: node.ty * TILE + 10,
      kind: node.kind, t: 0, label: '+1 ' + node.kind,
    });
    state.toast = 'Gathered ' + NODE_LABEL[node.kind].toLowerCase();
    state.toastT = 1.6;
  }
}

