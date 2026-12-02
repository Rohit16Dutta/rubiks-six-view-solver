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
const NODES = +(process.env.TP_NODES ?? 5_000_000);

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
  for (const inv of [false, true]) {
    const start = inv ? inverse(cube).toFacelets() : facelets;
    for (const [f, back] of axisViews(start)) {
      const r = solve(Cube.fromFacelets(f), { maxLength: best.length - 1, nodes: NODES, bound }).moves;
      if (!r) continue;
      let moves = r.map((m) => back[m]);
      if (inv) moves = moves.reverse().map(invMove);
      const check = cube.clone().apply(moves);
      if (check.isSolved() && moves.length < best.length) best = moves;
    }
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), best.map(moveName).join(' ') + '\n');
  if (process.env.DEBUG) console.error(id, best.length);
}
