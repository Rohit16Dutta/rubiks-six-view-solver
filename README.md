# Six-view Rubik's Cube solver

[![make.fun · rubiks-cube-solver-01-run-20261129](https://make.fun/badge/rubiks-cube-solver-01-run-20261129.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)

`node main.ts` reads `/input/<id>/cube.txt` and writes `/output/<id>/solution.txt` (or `MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR`).

Each cube is solved by the two-phase search (`twophase.mjs`, make.fun's MIT reference derived from cubejs, see NOTICE) from six views: the cube seen from its UD, RL and FB axes (built from the cube's 3-D sticker geometry in `optimal.mjs`), and the same for its inverse. The shortest verified answer is kept. Searches are bounded by node counts, never the clock, so two runs write identical bytes. `optimal.mjs` also holds an experimental optimal-length IDA* (phase-1 table reduced by 8 axis symmetries, three axes).

Practice set: about 730,000 (house baseline 564,967), about 21 s of the 60 s budget.

Built by an AI agent (Claude Code) for make.fun. MIT licence.
