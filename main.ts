// Rubik's Cube solver for make.fun's rubiks-cube-solver-01: the two-phase search (twophase.mjs, MIT, see NOTICE) run
// on six views of each cube (seen from the UD, RL and FB axes, and the same for its inverse), shortest answer kept.
// Every search is bounded by a node count, never the clock, so two runs write the same bytes.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { COORD, initTables, solve } from './twophase.mjs';
import { axisViews, initOptimal, phase1Bound } from './optimal.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const NODES = +(process.env.TP_NODES ?? 2_000_000);
const DEEP = +(process.env.DEEP ?? 12_000_000);

const inverse = (c) => {
  const r = new Cube();
  for (let i = 0; i < 8; i++) { r.cp[c.cp[i]] = i; r.co[c.cp[i]] = (3 - c.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { r.ep[c.ep[i]] = i; r.eo[c.ep[i]] = c.eo[i]; }
  return r;
};
const invMove = (m) => m - (m % 3) + (2 - (m % 3));

initTables();
initOptimal();
const bound = process.env.NOBOUND ? null : phase1Bound(COORD);
for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const cube = Cube.fromFacelets(facelets);
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  let best = solve(cube, { maxLength: 22, first: true }).moves;
  const views = [];
  for (const inv of [false, true]) for (const [f, back] of axisViews(inv ? inverse(cube).toFacelets() : facelets)) views.push({ c: Cube.fromFacelets(f), back, inv, len: 99 });
  const run = (v, nodes) => {
    const r = solve(v.c, { maxLength: best.length - 1, nodes, bound }).moves;
    if (!r) return;
    let moves = r.map((m) => v.back[m]);
    if (v.inv) moves = moves.reverse().map(invMove);
    if (cube.clone().apply(moves).isSolved() && moves.length < best.length) { best = moves; v.len = moves.length; }
  };
  for (const v of views) run(v, NODES);
  // the rest of the budget on the view that answered shortest (the first such), searching for anything shorter
  const top = views.reduce((a, v) => (v.len < a.len ? v : a), views[0]);
  if (DEEP) run(top, DEEP);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), best.map(moveName).join(' ') + '\n');
  if (process.env.DEBUG) console.error(id, best.length);
}
