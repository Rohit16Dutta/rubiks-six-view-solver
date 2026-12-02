// Optimal-length search: IDA* over the 18 face turns, bounded below by the exact phase-1 distance (corner twist,
// edge flip, UD-slice) looked up on three axes (UD, RL, FB). The phase-1 table is reduced by the 8 symmetries that
// flip the cube's axes (x -> -x, y -> -y, z -> -z, in any combination) and holds the exact distance up to 9, and 10
// for anything farther. Every search is bounded by a node count, never the clock, so two runs answer the same.
// Facelets, moves and coordinates all come from the cube's geometry: each sticker is a point and a normal in 3-D.
import { Cube } from './cube.mjs';

const SOLVED = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';
const N = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];
const pos = (f, r, c) => [[c - 1, 1, r - 1], [1, 1 - r, 1 - c], [c - 1, 1 - r, 1], [c - 1, -1, 1 - r], [-1, 1 - r, c - 1], [1 - c, 1 - r, -1]][f];
const key = (p, n) => (2 * p[0] + n[0] + 3) * 49 + (2 * p[1] + n[1] + 3) * 7 + (2 * p[2] + n[2] + 3);
const P = [], NN = [], K = new Map();
for (let i = 0; i < 54; i++) { const f = (i / 9) | 0; P[i] = pos(f, ((i % 9) / 3) | 0, i % 3); NN[i] = N[f]; K.set(key(P[i], N[f]), i); }
// a clockwise quarter turn about the outward normal n
const rot = (n, v) => { const d = n[0] * v[0] + n[1] * v[1] + n[2] * v[2]; return [n[0] * d - (n[1] * v[2] - n[2] * v[1]), n[1] * d - (n[2] * v[0] - n[0] * v[2]), n[2] * d - (n[0] * v[1] - n[1] * v[0])]; };
const M = [];
for (let f = 0; f < 6; f++) {
  const n = N[f];
  const q = P.map((p, i) => (p[0] * n[0] + p[1] * n[1] + p[2] * n[2] === 1 ? K.get(key(rot(n, p), rot(n, NN[i]))) : i));
  let d = [...Array(54).keys()];
  for (let k = 0; k < 3; k++) { d = d.map((x) => q[x]); M[f * 3 + k] = d.slice(); }
}
const perm = (S, d) => { const o = []; for (let i = 0; i < 54; i++) o[d[i]] = S[i]; return o; };
const isC = (i) => P[i].every((x) => x !== 0);
const isE = (i) => P[i].filter((x) => x === 0).length === 1;
const PART = P.map((p, i) => (isE(i) ? P.findIndex((q, j) => j !== i && isE(j) && q.every((x, k) => x === p[k])) : -1));
const ud = (c) => c === 'U' || c === 'D', fb = (c) => c === 'F' || c === 'B';
const projT = (S) => { let s = ''; for (let i = 0; i < 54; i++) if (isC(i)) s += ud(S[i]) ? 1 : 0; return s; };
const projF = (S) => { let s = ''; for (let i = 0; i < 54; i++) if (isE(i)) s += ud(S[i]) || (fb(S[i]) && !ud(S[PART[i]])) ? 1 : 0; return s; };
const projS = (S) => { let s = ''; for (let i = 0; i < 54; i++) if (isE(i)) s += !ud(S[i]) && !ud(S[PART[i]]) ? 1 : 0; return s; };
function orbit(proj) {
  const ids = new Map([[proj([...SOLVED]), 0]]), reps = [[...SOLVED]], mv = [];
  for (let i = 0; i < reps.length; i++) for (let m = 0; m < 18; m++) {
    const t = perm(reps[i], M[m]), p = proj(t);
    let j = ids.get(p);
    if (j === undefined) { j = reps.length; ids.set(p, j); reps.push(t); }
    mv[i * 18 + m] = j;
  }
  return { ids, reps, mv: Int32Array.from(mv), n: reps.length };
}
let OT, OF, OS, TC, FSC, FSS, REP, PT, VIEWS, MMAP;
const CAP = 9;
const get = (i) => (PT[i >> 1] >> ((i & 1) << 2)) & 15;
const idx = (t, f, s) => { const fs = f * 495 + s; return FSC[fs] * 2187 + TC[t * 8 + FSS[fs]]; };

export function initOptimal() {
  const T0 = Date.now(), lg = (s) => process.env.DEBUG && console.error(s, Date.now() - T0);
  OT = orbit(projT); OF = orbit(projF); OS = orbit(projS); lg("orbits");
  const SY = [];
  for (let s = 0; s < 8; s++) { const g = [s & 1 ? -1 : 1, s & 2 ? -1 : 1, s & 4 ? -1 : 1]; SY[s] = P.map((p, i) => K.get(key(p.map((x, k) => x * g[k]), NN[i].map((x, k) => x * g[k])))); }
  const conj = (O, proj) => { const t = new Int32Array(O.n * 8); for (let i = 0; i < O.n; i++) for (let s = 0; s < 8; s++) t[i * 8 + s] = O.ids.get(proj(perm(O.reps[i], SY[s]))); return t; };
  TC = conj(OT, projT); const FC = conj(OF, projF), SC = conj(OS, projS);
  const NFS = OF.n * 495;
  FSC = new Int32Array(NFS).fill(-1); FSS = new Uint8Array(NFS); const rep = [];
  for (let fs = 0; fs < NFS; fs++) if (FSC[fs] < 0) {
    const f = (fs / 495) | 0, s = fs % 495, c = rep.length; rep.push(fs);
    for (let y = 0; y < 8; y++) { const g = FC[f * 8 + y] * 495 + SC[s * 8 + y]; if (FSC[g] < 0) { FSC[g] = c; FSS[g] = y; } }
  }
  REP = Int32Array.from(rep); lg("classes");
  const NE = REP.length * 2187;
  PT = new Uint8Array((NE >> 1) + 1).fill(CAP * 17);
  const set = (i, v) => { const b = i >> 1, sh = (i & 1) << 2; PT[b] = (PT[b] & ~(15 << sh)) | (v << sh); };
  let fr = new Int32Array([idx(0, 0, 0)]); set(fr[0], 0);
  const tm = OT.mv, fm = OF.mv, sm = OS.mv;
  for (let d = 0; d < CAP - 1; d++) {
    const keep = d + 1 < CAP - 1;
    let nx = new Int32Array(keep ? Math.max(1024, fr.length * 14) : 0), n = 0;
    for (let k = 0; k < fr.length; k++) {
      const e = fr[k], c = (e / 2187) | 0, t = e % 2187, fs = REP[c], f = (fs / 495) | 0, s = fs % 495;
      for (let m = 0; m < 18; m++) {
        const j = idx(tm[t * 18 + m], fm[f * 18 + m], sm[s * 18 + m]);
        if (get(j) > d + 1) { set(j, d + 1); if (keep) { if (n === nx.length) { const b = new Int32Array(n * 2); b.set(nx); nx = b; } nx[n++] = j; } }
      }
    }
    fr = nx.subarray(0, n); lg("depth " + (d + 1) + " " + n);
  }
  // views: the cube turned so that R (axis 1) or F (axis 2) is up, colours relabelled by the centres
  const vp = (n) => P.map((p, i) => K.get(key(rot(n, p), rot(n, NN[i]))));
  VIEWS = [null, vp([0, 0, 1]), vp([1, 0, 0])];
  MMAP = VIEWS.map((v) => Int32Array.from({ length: 18 }, (_, m) => (v ? ((v[((m / 3) | 0) * 9 + 4] / 9) | 0) * 3 + (m % 3) : m)));
}
const view = (S, v) => {
  if (!v) return S.slice();
  const o = perm(S, v), map = {};
  for (let f = 0; f < 6; f++) map[o[f * 9 + 4]] = "URFDLB"[f];
  return o.map((c) => map[c]);
};

/** The cube seen from its three axes: [facelets, map from a move on that view back to a move on the cube]. */
export function axisViews(facelets) {
  const vp = (n) => P.map((p, i) => K.get(key(rot(n, p), rot(n, NN[i]))));
  return [null, vp([0, 0, 1]), vp([1, 0, 0])].map((v) => {
    const fwd = Array.from({ length: 18 }, (_, m) => (v ? ((v[((m / 3) | 0) * 9 + 4] / 9) | 0) * 3 + (m % 3) : m));
    const back = []; fwd.forEach((x, m) => { back[x] = m; });
    return [view([...facelets], v).join(''), back];
  });
}

/** The shortest solution under `upper` moves found within `budget` nodes, as move numbers, or null. */
export function solveOptimal(facelets, upper, budget) {
  const S = [...facelets];
  const T = new Int32Array(3 * 32), Fl = new Int32Array(3 * 32), Sl = new Int32Array(3 * 32), path = new Int32Array(32);
  for (let a = 0; a < 3; a++) { const V = view(S, VIEWS[a]); T[a] = OT.ids.get(projT(V)); Fl[a] = OF.ids.get(projF(V)); Sl[a] = OS.ids.get(projS(V)); }
  const tm = OT.mv, fm = OF.mv, sm = OS.mv, m1 = MMAP[1], m2 = MMAP[2];
  let spent = 0, stop = false;
  const cube = Cube.fromFacelets(facelets);
  const solvedBy = (len) => { const c = cube.clone(); for (let i = 0; i < len; i++) c.turn(path[i]); return c.isSolved(); };
  function dfs(g, depth, last) {
    if (++spent > budget) { stop = true; return false; }
    const o = g * 3;
    let h = get(idx(T[o], Fl[o], Sl[o]));
    const h1 = get(idx(T[o + 1], Fl[o + 1], Sl[o + 1])); if (h1 > h) h = h1;
    const h2 = get(idx(T[o + 2], Fl[o + 2], Sl[o + 2])); if (h2 > h) h = h2;
    if (g + h > depth) return false;
    if (g === depth) return h === 0 && solvedBy(g);
    const n = o + 3;
    for (let m = 0; m < 18; m++) {
      const f = (m / 3) | 0;
      if (f === last || f === last - 3) continue;
      T[n] = tm[T[o] * 18 + m]; Fl[n] = fm[Fl[o] * 18 + m]; Sl[n] = sm[Sl[o] * 18 + m];
      const a = m1[m], b = m2[m];
      T[n + 1] = tm[T[o + 1] * 18 + a]; Fl[n + 1] = fm[Fl[o + 1] * 18 + a]; Sl[n + 1] = sm[Sl[o + 1] * 18 + a];
      T[n + 2] = tm[T[o + 2] * 18 + b]; Fl[n + 2] = fm[Fl[o + 2] * 18 + b]; Sl[n + 2] = sm[Sl[o + 2] * 18 + b];
      path[g] = m;
      if (dfs(g + 1, depth, f)) return true;
      if (stop) return false;
    }
    return false;
  }
  if (upper < 0) { // descend: look for any answer one move shorter than the last, while the budget lasts
    let best = null;
    for (let d = -upper - 1; d > 0 && !stop; d--) { if (!dfs(0, d, -9)) break; best = Array.from(path.subarray(0, d)); }
    return best;
  }
  for (let d = 0; d < upper; d++) {
    if (dfs(0, d, -9)) return Array.from(path.subarray(0, d));
    if (stop) return null;
  }
  return null;
}

/** The exact phase-1 distance (capped) on the UD axis, taking twophase.mjs's flip, twist and slice (0..494) coordinates. */
export function phase1Bound(COORD) {
  const fac = (set) => {
    const c = new Cube(); set(c);
    const free = [...Array(12).keys()].filter((e) => !c.ep.includes(e)); // a partial set leaves -1: fill in the rest
    c.ep = c.ep.map((e) => (e >= 0 && e < 12 ? e : free.shift()));
    return [...c.toFacelets()];
  };
  const fM = Int32Array.from({ length: 2048 }, (_, f) => OF.ids.get(projF(fac((c) => COORD.flip.set(c, f)))));
  const tM = Int32Array.from({ length: 2187 }, (_, t) => OT.ids.get(projT(fac((c) => COORD.twist.set(c, t)))));
  const sM = Int32Array.from({ length: 495 }, (_, s) => OS.ids.get(projS(fac((c) => COORD.FRtoBR.set(c, s * 24)))));
  return (flip, twist, slice) => get(idx(tM[twist], fM[flip], sM[slice]));
}
