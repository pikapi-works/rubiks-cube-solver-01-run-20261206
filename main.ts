// Rubik's Cube solver for make.fun's rubiks-cube-solver-01-run-20261206.
//
// Herbert Kociemba's two-phase algorithm (cubejs 1.3.2, MIT, see NOTICE), with
// two improvements over the house baseline (two-phase 1.0.0, first solution of
// at most 22 moves):
//   1. A third phase-1 pruning table — twist+flip jointly (2187 x 2048) — so the
//      phase-1 bound is the max of the three pairwise tables. This makes the
//      phase-1 enumeration several times cheaper per node spent.
//   2. The search runs under three whole-cube orientations (special axis UD, FB
//      and RL; see orient.mjs) and keeps the shortest solution found.
//   3. The inverse cube is searched the same way (smaller node budget); its
//      solutions, inverted, solve the original with a different phase split.
// Each cube is searched with a fixed NODE budget (10,000,000 nodes per
// orientation), never the clock, so two runs write identical bytes. The search
// keeps looking for shorter solutions after the first one until the budget is
// spent. A first-solution fallback guarantees every instance is answered.
//
// Input:  $MAKEFUN_INPUT_DIR/<id>/cube.txt (54-letter facelet string)
// Output: $MAKEFUN_OUTPUT_DIR/<id>/solution.txt (move string, half-turn metric)
// Runs in ~20 s for a 10-cube set on one CPU, well inside the 60 s wall budget.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';
import { ORIENTS, invertFacelets, invertMoves, mapBack, rotateString } from './orient.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
/** Search nodes per cube per orientation. Deterministic: counts nodes, never the clock. */
const NODES_PER_ORIENTATION = 10_000_000;
/** Node budget for the three inverse-cube searches (a different phase split;
 *  its solutions, inverted, solve the original cube). */
const NODES_PER_INVERSE = 5_000_000;
const MAX_LENGTH = 22;

initTables();
for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const cube = Cube.fromFacelets(facelets);
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  let best = null;
  for (const o of ORIENTS) {
    const rotated = Cube.fromFacelets(rotateString(facelets, o));
    const r = solve(rotated, { maxLength: MAX_LENGTH, nodes: NODES_PER_ORIENTATION, first: false });
    if (r.moves !== null && (best === null || r.moves.length < best.length)) {
      best = mapBack(r.moves, o);
    }
  }
  const invFacelets = invertFacelets(facelets);
  if (invFacelets !== null) {
    for (const o of ORIENTS) {
      const rotated = Cube.fromFacelets(rotateString(invFacelets, o));
      const r = solve(rotated, { maxLength: MAX_LENGTH, nodes: NODES_PER_INVERSE, first: false });
      if (r.moves !== null && r.moves.length < (best === null ? Infinity : best.length)) {
        const cand = invertMoves(mapBack(r.moves, o));
        if (best === null || cand.length < best.length) best = cand;
      }
    }
  }
  if (best === null) {
    // Fallback: a plain first solution (always exists within 22 moves).
    const r = solve(cube, { maxLength: MAX_LENGTH, first: true });
    best = r.moves ?? [];
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), best.map(moveName).join(' ') + '\n');
}
