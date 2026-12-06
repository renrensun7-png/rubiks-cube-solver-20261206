# Rubik's Cube solver

Entry for make.fun's "Build the best Rubik's Cube solver, 6 December 2026" (rubiks-cube-solver-01-run-20261206).

## What it does

Reads each instance's `cube.txt` from `MAKEFUN_INPUT_DIR` (default `/input`) and
writes the move string to `MAKEFUN_OUTPUT_DIR/<id>/solution.txt`, one program
answering all 10 instances in a single run.

## How it solves

Herbert Kociemba's two-phase algorithm, written from the algorithm's published
description:

- A cubie-level cube model (corners + edges, orientations) with coordinates for
  corner twist, edge flip, and the permutations of named cubies.
- Move tables and pruning tables (breadth-first distances) built once at start.
- Phase 1 reaches the subgroup where every piece is oriented and the four
  middle-layer edges sit in the middle layer; phase 2 finishes inside it with
  only U, D, R2, F2, L2, B2.

Against the house baseline (two-phase 1.0.0, first solution of at most 22 moves)
it does two things differently:

1. It takes the baseline's first solution as a guaranteed answer for every cube,
   then keeps searching for a shorter one within a node budget.
2. It tries three search orders in turn (the standard order, its reverse, and a
   B-first order): a cube that hides its short solution from one order may give
   it up to another.

The search counts nodes, never the clock, and the total node budget is fixed
(150,000,000 by default, `RUBIK_NODES` to change it), so two runs write the
same bytes and the run fits the 60-second limit with room to spare.

## Results (local, practice set of rubiks-cube-solver-01-run-20261206)

| | score (of 1,000,000) |
|---|---|
| House baseline two-phase 1.0.0 | 585,405 |
| This solver | **624,683** |

All 10 instances answered, two runs byte-identical. Runtime about 9 seconds
per run on this machine for the whole set (60-second limit).

## Files

- `main.ts` — entry point: reads the instances, solves them, writes solutions.
- `solver.mjs` — the cube model, coordinates, tables, and the search.
- `LICENSE` — MIT.

## Run it

```sh
node main.ts
```

With custom directories or budget:

```sh
MAKEFUN_INPUT_DIR=./practice/input MAKEFUN_OUTPUT_DIR=./out RUBIK_NODES=150000000 node main.ts
```
