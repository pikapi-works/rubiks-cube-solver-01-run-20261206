// Whole-cube rotations, for solving under three different special axes.
// The two-phase search treats U/D specially (only U/D quarter turns in phase 2),
// so the same cube solved with FB or RL as the special axis finds different
// (often shorter) solutions. Rotating the cube in space: facelet i moves to
// perm[i] and its colour letter is relabelled by the same rotation (the centre
// carrying that colour moved too), so the result stays a valid cube with fixed
// centres. A move on new face g is a move on old face inv[g]; proper rotations
// preserve turn direction. Verified against the kit's Cube.fromFacelets and by
// mapping solutions back and replaying them on the original cube.

const FACES = 'URFDLB';

function faceletPN(f, r, c) {
  switch (f) {
    case 0: return [[c - 1, 1, r - 1], [0, 1, 0]];   // U: top row is the B side
    case 1: return [[1, 1 - r, 1 - c], [1, 0, 0]];   // R: R1 is the URF corner
    case 2: return [[c - 1, 1 - r, 1], [0, 0, 1]];   // F
    case 3: return [[c - 1, -1, 1 - r], [0, -1, 0]]; // D: top row is the F side
    case 4: return [[-1, 1 - r, c - 1], [-1, 0, 0]]; // L
    case 5: return [[1 - c, 1 - r, -1], [0, 0, -1]]; // B: viewed from behind, x flipped
  }
}
const key = (p, n) => p.join(',') + '|' + n.join(',');
const lookup = new Map();
for (let f = 0; f < 6; f++) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
  const [p, n] = faceletPN(f, r, c);
  lookup.set(key(p, n), f * 9 + r * 3 + c);
}
const rot = (v, m) => [
  m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
  m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
  m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
];
const FACE_NORMALS = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];

function makeOrient(m) {
  const perm = new Array(54);
  for (let f = 0; f < 6; f++) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const [p, n] = faceletPN(f, r, c);
    const j = lookup.get(key(rot(p, m), rot(n, m)));
    if (j === undefined) throw new Error('bad rotation matrix');
    perm[f * 9 + r * 3 + c] = j;
  }
  const fmap = new Array(6); // fmap[oldFace] = newFace
  for (let f = 0; f < 6; f++) {
    const n2 = rot(FACE_NORMALS[f], m);
    fmap[f] = FACE_NORMALS.findIndex((v) => v.join() === n2.join());
  }
  const inv = new Array(6); // inv[newFace] = oldFace
  for (let f = 0; f < 6; f++) inv[fmap[f]] = f;
  return { perm, fmap, inv };
}

/** The rotated facelet string of s under orientation o. */
export function rotateString(s, o) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[o.perm[i]] = FACES[o.fmap[FACES.indexOf(s[i])]];
  return out.join('');
}

/** Map solution move numbers from the rotated frame back to the original frame. */
export function mapBack(moves, o) {
  return moves.map((mv) => o.inv[(mv / 3) | 0] * 3 + (mv % 3));
}

// Rotation matrices (proper rotations, det +1).
const IDENTITY = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
// About +x: U->F, F->D, D->B, B->U; special axis becomes FB.
const ROT_X90 = [[1, 0, 0], [0, 0, -1], [0, 1, 0]];
// About +z: U->L, L->D, D->R, R->U; special axis becomes RL.
const ROT_Z90 = [[0, -1, 0], [1, 0, 0], [0, 0, 1]];

/** The three orientations: special axis UD, FB, RL. */
export const ORIENTS = [IDENTITY, ROT_X90, ROT_Z90].map(makeOrient);

// ---------------------------------------------------------------- inverse cube
// Solving the inverse cube is a genuinely different two-phase decomposition
// (Kociemba's own tools search it too): a solution of the inverse, read
// backwards with each move inverted, solves the original cube in the same
// number of moves, and the phase-1/phase-2 split is usually different, so the
// best of the two families is often a move shorter.
import { Cube } from './cube.mjs';

/** Facelet string of the inverse cube state. */
export function invertFacelets(s) {
  const c = Cube.fromFacelets(s);
  if (c === null) return null;
  const inv = new Cube();
  for (let i = 0; i < 8; i++) {
    inv.cp[c.cp[i]] = i;
    inv.co[c.cp[i]] = (3 - c.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    inv.ep[c.ep[i]] = i;
    inv.eo[c.ep[i]] = c.eo[i];
  }
  return inv.toFacelets();
}

/** The move sequence that undoes `moves`: reverse order, each turn inverted. */
export function invertMoves(moves) {
  const out = [];
  for (let i = moves.length - 1; i >= 0; i--) {
    const m = moves[i];
    out.push(((m / 3) | 0) * 3 + (2 - (m % 3)));
  }
  return out;
}
