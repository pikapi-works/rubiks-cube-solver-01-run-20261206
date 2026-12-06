// Local test for main.ts's solver: random scrambles, solve, verify by replay.
// Scramble rules copied from the kit's generator (16-18 moves, no cancelling
// neighbours: never the same face twice running, opposite faces only in the
// order U D, R L, F B). Verification replays the solution on the scrambled
// cube with the kit's own cubie model (cube.mjs) and requires it solved.
// Usage: node test.mjs [n=50] [seed=12345]
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';
import { ORIENTS, invertFacelets, invertMoves, mapBack, rotateString } from './orient.mjs';

const N = Number(process.argv[2] ?? 50);
let seed = Number(process.argv[3] ?? 12345) >>> 0;
// xorshift32 (deterministic; no clock, no Math.random in the test itself)
const rnd = () => {
  seed ^= seed << 13; seed >>>= 0;
  seed ^= seed >> 17;
  seed ^= seed << 5; seed >>>= 0;
  return seed / 4294967296;
};

function scramble() {
  const L = 16 + Math.floor(rnd() * 3);
  const moves = [];
  let last = -1;
  while (moves.length < L) {
    const m = Math.floor(rnd() * 18);
    const face = (m / 3) | 0;
    if (last !== -1 && (face === last || face === last - 3)) continue;
    moves.push(m);
    last = face;
  }
  return { cube: new Cube().apply(moves), L, moves };
}

function solveCube(facelets) {
  const cube = Cube.fromFacelets(facelets);
  let best = null;
  for (const o of ORIENTS) {
    const rotated = Cube.fromFacelets(rotateString(facelets, o));
    const r = solve(rotated, { maxLength: 22, nodes: 10_000_000, first: false });
    if (r.moves !== null && (best === null || r.moves.length < best.length)) best = mapBack(r.moves, o);
  }
  const invF = invertFacelets(facelets);
  if (invF !== null) {
    for (const o of ORIENTS) {
      const rotated = Cube.fromFacelets(rotateString(invF, o));
      const r = solve(rotated, { maxLength: 22, nodes: 5_000_000, first: false });
      if (r.moves !== null && r.moves.length < (best === null ? Infinity : best.length)) {
        const cand = invertMoves(mapBack(r.moves, o));
        if (best === null || cand.length < best.length) best = cand;
      }
    }
  }
  if (best === null) best = (solve(cube, { maxLength: 22, first: true }).moves ?? []);
  return best;
}

const t0 = Date.now();
initTables();
console.log(`initTables: ${((Date.now() - t0) / 1000).toFixed(2)}s`);
const lens = [];
const pars = [];
let solved = 0;
const s0 = Date.now();
for (let i = 0; i < N; i++) {
  const { cube, L } = scramble();
  const facelets = cube.toFacelets();
  const sol = solveCube(facelets);
  const ok = cube.clone().apply(sol).isSolved();
  if (ok) solved++;
  else console.log(`  #${i} FAILED: L=${L} sol=${sol.map(moveName).join(' ')}`);
  lens.push(sol.length);
  pars.push(L - 2);
  if ((i + 1) % 10 === 0) console.log(`  ${i + 1}/${N} done, avg so far ${(lens.reduce((a, b) => a + b, 0) / lens.length).toFixed(2)}`);
}
const dt = (Date.now() - s0) / 1000;
const avg = lens.reduce((a, b) => a + b, 0) / lens.length;
const points = lens.map((m, i) => 200 + 800 * Math.min(1, pars[i] / m) ** 2);
const meanPts = points.reduce((a, b) => a + b, 0) / points.length;
console.log(`\nscrambles: ${N}  solved: ${solved}/${N} (${(100 * solved / N).toFixed(0)}%)`);
console.log(`moves: avg ${avg.toFixed(2)}  min ${Math.min(...lens)}  max ${Math.max(...lens)}`);
console.log(`solve time: ${dt.toFixed(1)}s total, ${(dt / N).toFixed(2)}s per cube (10 cubes = ${(dt / N * 10).toFixed(1)}s + table init)`);
console.log(`mean checker points vs par: ${meanPts.toFixed(1)} / 1000  (score ~${Math.round(meanPts * 1000)})`);

// determinism: solve the first scramble twice, outputs must be byte-identical
const { cube } = scramble();
const f = cube.toFacelets();
const a = solveCube(f).map(moveName).join(' ');
const b = solveCube(f).map(moveName).join(' ');
console.log(`determinism: ${a === b ? 'OK (identical)' : 'FAIL (differ)'}`);
