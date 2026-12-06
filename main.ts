// Entry point for the make.fun Rubik's Cube solver competition.
//
// Reads each instance's cube.txt from MAKEFUN_INPUT_DIR (default /input),
// solves it, and writes the move string to MAKEFUN_OUTPUT_DIR/<id>/solution.txt.
// Node's module system runs this file directly: node /bot/main.ts.
//
// Strategy, per cube:
//   1. Take the first two-phase solution of at most 22 moves (the house
//      baseline's answer). This is cheap and always exists, so every cube has a
//      valid answer even if the improvement search finds nothing better.
//   2. Spend the remaining node budget searching for a shorter solution (at
//      most 20 moves), stopping early at 16 moves (full marks for the longest
//      scrambles, near-full for the rest). Keep whichever answer is shorter.
//
// The search counts nodes, never the clock, and the total node budget is fixed,
// so two runs write the same bytes and the run fits the 60-second limit with
// room to spare.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName, solve, initTables } from './solver.mjs';

const inputDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const totalNodes = Number(process.env.RUBIK_NODES ?? '150000000');
const target = Number(process.env.RUBIK_TARGET ?? '16');

// Three search orders, tried in turn. A different order explores a different
// part of the space first, so a cube that hides its short solution from one
// order may give it up to another; a cube that reaches 20 moves or fewer stops,
// leaving its share for the cubes still at 22.
const ORDERINGS = [
  { faceOrder: [0, 1, 2, 3, 4, 5], powerOrder: [0, 1, 2] },
  { faceOrder: [5, 4, 3, 2, 1, 0], powerOrder: [0, 1, 2] },
  { faceOrder: [5, 2, 1, 0, 3, 4], powerOrder: [1, 0, 2] },
];

initTables();

const ids = readdirSync(inputDir)
  .filter((d) => /^i\d{3}$/.test(d))
  .sort();

let remaining = totalNodes;
const report = [];
for (let i = 0; i < ids.length; i++) {
  const id = ids[i];
  const facelets = readFileSync(join(inputDir, id, 'cube.txt'), 'utf8').trim();
  const cube = Cube.fromFacelets(facelets);
  const outDir = join(outputDir, id);
  mkdirSync(outDir, { recursive: true });
  if (cube === null) {
    writeFileSync(join(outDir, 'solution.txt'), '');
    report.push({ id, moves: null, nodes: 0, error: 'bad cube.txt' });
    continue;
  }
  // Whatever budget is left is split evenly over the cubes still to come, so a
  // cube that finishes early leaves its share for the ones after it.
  const share = Math.floor(remaining / (ids.length - i));
  const base = solve(cube, { maxLength: 22, first: true });
  let best = base.moves;
  let used = base.nodes;
  if (best !== null) {
    // Improvement attempts, one per search order, sharing this cube's share.
    // Stop as soon as a solution of 20 moves or fewer is found (or the target).
    const attemptBudget = Math.max(0, Math.floor((share - used) / ORDERINGS.length));
    for (const o of ORDERINGS) {
      if (best !== null && best.length <= 20) break;
      const improved = solve(cube, { maxLength: 20, nodes: attemptBudget, target, ...o });
      used += improved.nodes;
      if (improved.moves !== null && (best === null || improved.moves.length < best.length)) best = improved.moves;
    }
  } else {
    // No solution of at most 22 moves (should not happen): try longer.
    const retry = solve(cube, { maxLength: 26, nodes: Math.max(0, share - used), first: true });
    used += retry.nodes;
    best = retry.moves;
  }
  remaining -= used;
  if (best === null) {
    writeFileSync(join(outDir, 'solution.txt'), '');
    report.push({ id, moves: null, nodes: used, error: 'no solution found' });
    continue;
  }
  const solved = cube.clone().apply(best).isSolved();
  if (!solved) {
    writeFileSync(join(outDir, 'solution.txt'), '');
    report.push({ id, moves: null, nodes: used, error: 'solution does not solve the cube' });
    continue;
  }
  writeFileSync(join(outDir, 'solution.txt'), best.map(moveName).join(' ') + '\n');
  report.push({ id, moves: best.length, nodes: used });
}

console.log(JSON.stringify(report));
