# Difficulty calibration

How the generator's size profiles, the offered size×tier combinations and the daily score bands were chosen (story BP-21, generator v1 → v2). Measured with `balloons stats` (PLAN §5). The human side, whether the grades *feel* right, comes from the playtest pack in [`playtest/`](playtest/README.md) and feeds a follow-up tuning story.

## Setup

| | |
|---|---|
| Machine | Apple M1 (8 cores: 4 performance + 4 efficiency), 16 GB, macOS (Darwin 27.2) |
| Node | v24.12.0 |
| Date | 2026-12-09 |
| Command | `balloons stats --size <n> --difficulty <t> --samples 300 --seed bench --format json`, for every size 5–12 and tier |
| Samples | 300 per combination, seeds `bench#1` … `bench#300`, default `maxAttempts` 2000. No combination needed fewer samples. |

**Timing noise.** The two full sweeps ran 4 `stats` processes in parallel while other agents ran test suites on the same laptop (load average 3–12). Wall times in the tables are therefore pessimistic, mostly in the max column. The PLAN §3.10 targets were re-measured at the end with one process at a time (load average about 3); see [Timing targets](#timing-targets). Everything except time is deterministic: the same seed and generator version give the same numbers.

**How to read the tables.** *Hit rate*: samples that produced a puzzle of the requested tier within 2000 attempts. *Attempts* and *time* include failed samples (2000 attempts). *First-try / repaired / unrated*: share of all attempts of the successful samples whose candidate was unique without a merge repair, unique after repairs, or unique but rejected because the logical solver got stuck. *Score*: grade score of the generated puzzles (PLAN §3.8). *Technique use*: share of puzzles that use the technique at least once (ef = line-empty-full, sat = line-saturation, fit = line-fit, sub = pair-subset, ovl = pair-overlap, tri = triple-window, con = contradiction).

## Before: generator v1 (initial PLAN §3.7 profiles)

| Size | Tier | Hit rate | Attempts p50/p95/max | Time p50/p95/max | First-try / repaired / unrated | Score p10/p50/p90 | Technique use % |
|---|---|---|---|---|---|---|---|
| 5 | easy | 100% (300/300) | 1 / 1 / 2 | 0 ms / 1 ms / 3 ms | 98% / 2% / 0% | 5 / 7 / 9 | ef 93, sat 100 |
| 6 | easy | 100% (300/300) | 1 / 2 / 5 | 0 ms / 2 ms / 32 ms | 96% / 4% / 0% | 8 / 10 / 12 | ef 85, sat 100 |
| 7 | easy | 100% (300/300) | 1 / 3 / 6 | 0 ms / 8 ms / 42 ms | 91% / 9% / 0% | 10 / 12 / 15 | ef 83, sat 100 |
| 8 | easy | 100% (300/300) | 1 / 4 / 10 | 0 ms / 19 ms / 156 ms | 86% / 14% / 0% | 12 / 15 / 17 | ef 84, sat 100 |
| 9 | easy | 100% (300/300) | 2 / 7 / 20 | 1 ms / 37 ms / 183 ms | 81% / 19% / 2.4% | 15 / 18 / 21 | ef 82, sat 100 |
| 10 | easy | 100% (300/300) | 5 / 19 / 43 | 10 ms / 263 ms / 980 ms | 71% / 29% / 8.2% | 17 / 20 / 23 | ef 88, sat 100 |
| 11 | easy | 100% (300/300) | 15 / 53 / 112 | 201 ms / 1.2 s / 8.9 s | 61% / 39% / 19% | 20 / 23 / 26 | ef 89, sat 100 |
| 12 | easy | 100% (300/300) | 61 / 252 / 525 | 1.9 s / 11.0 s / 24.9 s | 47% / 51% / 38.5% | 23 / 26 / 29 | ef 90, sat 100 |
| 5 | medium | 100% (300/300) | 34 / 179 / 348 | 1 ms / 10 ms / 18 ms | 99% / 2% / 0% | 9 / 11 / 14 | ef 45, sat 100, fit 100, sub 0, ovl 1 |
| 6 | medium | 100% (300/300) | 9 / 45 / 141 | 1 ms / 5 ms / 16 ms | 97% / 3% / 0% | 11 / 14 / 19 | ef 47, sat 100, fit 99, sub 1, ovl 3 |
| 7 | medium | 100% (300/300) | 4 / 21 / 36 | 0 ms / 3 ms / 17 ms | 97% / 3% / 0% | 14 / 17 / 23 | ef 48, sat 100, fit 100, sub 2, ovl 1 |
| 8 | medium | 100% (300/300) | 2 / 9 / 16 | 0 ms / 2 ms / 10 ms | 94% / 6% / 0% | 16 / 21 / 31 | ef 43, sat 100, fit 100, sub 4, ovl 6 |
| 9 | medium | 100% (300/300) | 1 / 5 / 11 | 0 ms / 3 ms / 53 ms | 91% / 9% / 0.2% | 20 / 26 / 36 | ef 43, sat 100, fit 100, sub 8, ovl 6 |
| 10 | medium | 100% (300/300) | 1 / 3 / 7 | 0 ms / 8 ms / 96 ms | 87% / 13% / 1.1% | 23 / 31 / 44 | ef 47, sat 100, fit 100, sub 9, ovl 9 |
| 11 | medium | 100% (300/300) | 1 / 3 / 8 | 1 ms / 35 ms / 101 ms | 82% / 17% / 3.4% | 28 / 39 / 52 | ef 43, sat 100, fit 100, sub 16, ovl 17 |
| 12 | medium | 100% (300/300) | 1 / 4 / 8 | 1 ms / 182 ms / 768 ms | 75% / 24% / 11.1% | 32 / 45 / 60 | ef 49, sat 100, fit 100, sub 25, ovl 20 |
| 5 | hard | 6.3% (19/300) | 2000 / 2000 / 2000 | 54 ms / 101 ms / 285 ms | 99% / 1% / 0% | 17 / 22 / 31 | ef 53, sat 100, fit 58, ovl 5, tri 100 |
| 6 | hard | 39.3% (118/300) | 2000 / 2000 / 2000 | 78 ms / 745 ms / 1.2 s | 98% / 2% / 0% | 19 / 22 / 32 | ef 39, sat 100, fit 61, sub 14, ovl 28, tri 86 |
| 7 | hard | 54.7% (164/300) | 1755 / 2000 / 2000 | 102 ms / 909 ms / 1.6 s | 98% / 2% / 0% | 23 / 30 / 38 | ef 46, sat 100, fit 86, sub 16, ovl 29, tri 83 |
| 8 | hard | 96% (288/300) | 356 / 1733 / 2000 | 28 ms / 133 ms / 176 ms | 96% / 4% / 0% | 28 / 35 / 44 | ef 36, sat 100, fit 93, sub 25, ovl 57, tri 64 |
| 9 | hard | 100% (300/300) | 160 / 779 / 1567 | 18 ms / 85 ms / 180 ms | 95% / 5% / 0% | 32 / 43 / 54 | ef 33, sat 100, fit 98, sub 37, ovl 69, tri 51 |
| 10 | hard | 100% (300/300) | 40 / 170 / 377 | 9 ms / 53 ms / 111 ms | 93% / 7% / 0.1% | 40 / 49 / 61 | ef 23, sat 100, fit 100, sub 44, ovl 86, tri 33 |
| 11 | hard | 100% (300/300) | 17 / 65 / 181 | 10 ms / 92 ms / 188 ms | 90% / 9% / 0.4% | 47 / 57 / 71 | ef 21, sat 100, fit 100, sub 53, ovl 89, tri 30 |
| 12 | hard | 100% (300/300) | 6 / 25 / 66 | 7 ms / 122 ms / 425 ms | 86% / 13% / 1.5% | 51 / 65 / 78 | ef 19, sat 100, fit 100, sub 56, ovl 96, tri 22 |
| 5 | expert | 0% (0/300) | 2000 / 2000 / 2000 | 62 ms / 327 ms / 705 ms | 0% / 0% / 0% | — |  |
| 6 | expert | 2.7% (8/300) | 2000 / 2000 / 2000 | 86 ms / 374 ms / 934 ms | 99% / 1% / 0% | 29 / 34 / 42 | ef 38, sat 100, fit 38, sub 13, ovl 25, tri 100 |
| 7 | expert | 3% (9/300) | 2000 / 2000 / 2000 | 119 ms / 461 ms / 1.2 s | 99% / 1% / 0% | 39 / 45 / 78 | ef 44, sat 100, fit 89, sub 44, ovl 22, tri 100, con 11 |
| 8 | expert | 20.3% (61/300) | 2000 / 2000 / 2000 | 152 ms / 353 ms / 879 ms | 98% / 2% / 0% | 40 / 53 / 67 | ef 34, sat 100, fit 92, sub 28, ovl 31, tri 93, con 21 |
| 9 | expert | 45% (135/300) | 2000 / 2000 / 2000 | 195 ms / 442 ms / 641 ms | 97% / 3% / 0% | 46 / 58 / 79 | ef 39, sat 100, fit 95, sub 42, ovl 39, tri 97, con 11 |
| 10 | expert | 86% (258/300) | 708 / 2000 / 2000 | 147 ms / 400 ms / 863 ms | 96% / 4% / 0% | 52 / 69 / 95 | ef 32, sat 100, fit 100, sub 50, ovl 57, tri 98, con 14 |
| 11 | expert | 99.3% (298/300) | 255 / 1047 / 2000 | 80 ms / 362 ms / 781 ms | 94% / 5% / 0% | 63 / 79 / 112 | ef 28, sat 100, fit 100, sub 61, ovl 67, tri 99, con 16 |
| 12 | expert | 100% (300/300) | 73 / 284 / 648 | 67 ms / 354 ms / 2.3 s | 93% / 7% / 0% | 73 / 92 / 137 | ef 23, sat 100, fit 100, sub 64, ovl 80, tri 95, con 23 |

What this shows:
- **Easy and medium** always hit, but easy gets slow with size: 11×11 p95 1.2 s and 12×12 p50 1.9 s, p95 11 s, max 25 s. At 12×12, 38 % of easy attempts end as unique-but-unrated candidates, and each of those costs a full logical solve.
- **Hard and expert** are rare on small boards: hard 6 % at 5×5, 39 % at 6×6, 55 % at 7×7; expert 0–20 % at 5–8, 45 % at 9×9 and 86 % at 10×10, the Sunday daily.
- The tiers' scores are well separated wherever they can be generated.

## What was tuned, and why

**The finding.** With clues counting cells (BP-39), a clue says how many squares stay, and big pieces of different sizes leave few ways to make that number, so each line resolves on its own (level 1). Ambiguity comes from **many small pieces of equal size** sharing lines: then several subsets give the same count, and you need two or three lines together, or a "what if" step. The initial profiles had this the wrong way round: easy had the most 1×1s and hard/expert the biggest pieces.

**Experiments** (`--profile`, 100 samples each, same seeds):

| Profile (weights 1×1, 1×2, 1×3, 1×4, 2×2, 2×3, 3×3, 2×4; keep %) | 10×10 expert | 7×7 expert | 12×12 easy |
|---|---|---|---|
| v1 expert: 2, 4, 4, 3, 4, 4, 1, 2; 45–55 | 88 %, p50 677 attempts | 3 % | — |
| bigger pieces: 1, 3, 4, 3, 4, 5, 2, 3; 45–55 | 24 % | — | — |
| v1 expert with keep 35–65 | 81 % | — | — |
| v1 medium shapes: 3, 6, 4, 2, 3, 2, 0, 1 | 100 %, p50 40 | 46 % | — |
| 5, 6, 3, 1, 2, 1, 0, 0 | 100 %, p50 4 | 100 %, p50 127 | — |
| 6, 6, 2, 1, 1, 1, 0, 0 (**v2 hard**) | 100 %, p50 3 | 100 %, p50 45 | — |
| 8, 5, 2, 1, 1, 0, 0, 0 (**v2 expert**) | — | — | — (5×5 expert 100 %, p50 351) |
| v1 easy: 4, 6, 3, 1, 2, 1, 0, 0; 50–65 | — | — | p50 1.5 s, p95 12.9 s |
| v1 easy with keep 60–75 | — | — | p50 0.27 s, p95 1.9 s |
| v1 easy with keep 30–45 | — | — | p50 0.56 s, p95 2.6 s |
| 2, 5, 4, 2, 3, 2, 1, 1; 50–65 (**v2 easy**) | — | — | p50 5 ms, p95 85 ms |
| 1, 4, 4, 3, 4, 4, 2, 3; 55–70 | — | — | p50 1 ms, but a 5×5 easy has only about 5 steps |

Changing the keep ratio helped much less than changing the piece sizes, so the keep ratios stayed as they were.

**Final profiles (generator v2, `packages/engine/src/generator/profiles.ts`).** Weights per shape, both orientations equal; `maxSide` 4, `maxArea` 8 and `maxRepairs` 6 are unchanged.

| Tier | 1×1 | 1×2 | 1×3 | 1×4 | 2×2 | 2×3 | 3×3 | 2×4 | keepPercent |
|---|---|---|---|---|---|---|---|---|---|
| easy | 2 | 5 | 4 | 2 | 3 | 2 | 1 | 1 | 50–65 |
| medium | 3 | 6 | 4 | 2 | 3 | 2 | 0 | 0 | 45–60 (unchanged) |
| hard | 6 | 6 | 2 | 1 | 1 | 1 | 0 | 0 | 45–55 |
| expert | 8 | 5 | 2 | 1 | 1 | 0 | 0 | 0 | 45–55 |

- **Easy:** the bigger-piece mix that the v1 *hard* profile nearly had. It keeps a reasonable number of steps on small boards (5×5 p50 score 6, was 7) and makes 12×12 easy 100× faster.
- **Medium:** already hits 100 % everywhere in under 0.2 s (p95), and its scores sit clearly between easy and hard. Left alone, so medium puzzles are identical in v1 and v2.
- **Hard:** small pieces. The price is more unrated candidates at 11–12 (36 % and 50 % of attempts), which only costs time: 12×12 hard p95 is 1.3 s.
- **Expert:** even more 1×1s and nothing over 4 cells, so that contradiction (T7) or two triple windows are needed often enough to reach expert even at 6×6.
- **Grading thresholds** (`TIER_RULES`, `LEVEL_WEIGHTS`): unchanged. With the new profiles every tier is reachable on 6–12 and the tiers are clearly separated in score, so there was no clear need (story: "only if clearly needed"). The playtest will tell whether they feel right.

## After: generator v2

| Size | Tier | Hit rate | Attempts p50/p95/max | Time p50/p95/max | First-try / repaired / unrated | Score p10/p50/p90 | Technique use % |
|---|---|---|---|---|---|---|---|
| 5 | easy | 100% (300/300) | 1 / 1 / 2 | 0 ms / 0 ms / 2 ms | 100% / 0% / 0% | 4 / 6 / 8 | ef 94, sat 99 |
| 6 | easy | 100% (300/300) | 1 / 1 / 2 | 0 ms / 0 ms / 2 ms | 99% / 1% / 0% | 6 / 8 / 10 | ef 92, sat 100 |
| 7 | easy | 100% (300/300) | 1 / 2 / 3 | 0 ms / 0 ms / 2 ms | 99% / 1% / 0% | 8 / 11 / 13 | ef 84, sat 100 |
| 8 | easy | 100% (300/300) | 1 / 3 / 6 | 0 ms / 1 ms / 7 ms | 96% / 4% / 0% | 11 / 13 / 16 | ef 84, sat 100 |
| 9 | easy | 100% (300/300) | 1 / 3 / 6 | 0 ms / 2 ms / 6 ms | 94% / 6% / 0% | 13 / 16 / 19 | ef 80, sat 100 |
| 10 | easy | 100% (300/300) | 2 / 6 / 12 | 0 ms / 4 ms / 38 ms | 91% / 9% / 0% | 15 / 19 / 21 | ef 84, sat 100 |
| 11 | easy | 100% (300/300) | 3 / 11 / 31 | 1 ms / 12 ms / 56 ms | 89% / 10% / 0.5% | 18 / 21 / 25 | ef 84, sat 100 |
| 12 | easy | 100% (300/300) | 7 / 29 / 45 | 8 ms / 133 ms / 342 ms | 84% / 15% / 2.4% | 20 / 24 / 27 | ef 87, sat 100 |
| 5 | medium | 100% (300/300) | 34 / 179 / 348 | 1 ms / 9 ms / 18 ms | 99% / 2% / 0% | 9 / 11 / 14 | ef 45, sat 100, fit 100, sub 0, ovl 1 |
| 6 | medium | 100% (300/300) | 9 / 45 / 141 | 1 ms / 5 ms / 17 ms | 97% / 3% / 0% | 11 / 14 / 19 | ef 47, sat 100, fit 99, sub 1, ovl 3 |
| 7 | medium | 100% (300/300) | 4 / 21 / 36 | 0 ms / 2 ms / 12 ms | 97% / 3% / 0% | 14 / 17 / 23 | ef 48, sat 100, fit 100, sub 2, ovl 1 |
| 8 | medium | 100% (300/300) | 2 / 9 / 16 | 0 ms / 3 ms / 16 ms | 94% / 6% / 0% | 16 / 21 / 31 | ef 43, sat 100, fit 100, sub 4, ovl 6 |
| 9 | medium | 100% (300/300) | 1 / 5 / 11 | 0 ms / 2 ms / 53 ms | 91% / 9% / 0.2% | 20 / 26 / 36 | ef 43, sat 100, fit 100, sub 8, ovl 6 |
| 10 | medium | 100% (300/300) | 1 / 3 / 7 | 0 ms / 6 ms / 55 ms | 87% / 13% / 1.1% | 23 / 31 / 44 | ef 47, sat 100, fit 100, sub 9, ovl 9 |
| 11 | medium | 100% (300/300) | 1 / 3 / 8 | 1 ms / 33 ms / 98 ms | 82% / 17% / 3.4% | 28 / 39 / 52 | ef 43, sat 100, fit 100, sub 16, ovl 17 |
| 12 | medium | 100% (300/300) | 1 / 4 / 8 | 1 ms / 132 ms / 266 ms | 75% / 24% / 11.1% | 32 / 45 / 60 | ef 49, sat 100, fit 100, sub 25, ovl 20 |
| 5 | hard | 95.7% (287/300) | 417 / 1756 / 2000 | 14 ms / 63 ms / 118 ms | 94% / 6% / 0% | 19 / 24 / 28 | ef 41, sat 100, fit 75, sub 3, ovl 6, tri 98 |
| 6 | hard | 100% (300/300) | 95 / 357 / 743 | 7 ms / 27 ms / 49 ms | 89% / 11% / 0.1% | 22 / 28 / 35 | ef 48, sat 100, fit 82, sub 11, ovl 21, tri 92 |
| 7 | hard | 100% (300/300) | 42 / 151 / 329 | 5 ms / 25 ms / 78 ms | 83% / 17% / 0.6% | 27 / 35 / 43 | ef 45, sat 100, fit 95, sub 17, ovl 37, tri 85 |
| 8 | hard | 100% (300/300) | 12 / 70 / 119 | 5 ms / 38 ms / 72 ms | 74% / 26% / 2.3% | 32 / 41 / 50 | ef 41, sat 100, fit 93, sub 24, ovl 54, tri 73 |
| 9 | hard | 100% (300/300) | 8 / 34 / 74 | 10 ms / 69 ms / 123 ms | 60% / 40% / 7.7% | 39 / 48 / 60 | ef 33, sat 100, fit 99, sub 31, ovl 69, tri 63 |
| 10 | hard | 100% (300/300) | 5 / 23 / 48 | 18 ms / 159 ms / 394 ms | 46% / 53% / 19.3% | 45 / 56 / 69 | ef 30, sat 100, fit 99, sub 31, ovl 87, tri 53 |
| 11 | hard | 100% (300/300) | 5 / 19 / 51 | 69 ms / 392 ms / 840 ms | 31% / 64% / 36.2% | 50 / 62 / 77 | ef 35, sat 100, fit 100, sub 43, ovl 90, tri 43 |
| 12 | hard | 100% (300/300) | 6 / 27 / 50 | 185 ms / 1.3 s / 2.1 s | 18% / 69% / 50.2% | 55 / 69 / 84 | ef 38, sat 100, fit 100, sub 39, ovl 93, tri 46 |
| 5 | expert | 98% (294/300) | 319 / 1543 / 2000 | 13 ms / 59 ms / 141 ms | 87% / 13% / 0% | 31 / 39 / 61 | ef 38, sat 100, fit 81, sub 2, ovl 4, tri 86, con 29 |
| 6 | expert | 100% (300/300) | 63 / 227 / 346 | 7 ms / 22 ms / 49 ms | 77% / 23% / 0% | 38 / 48 / 74 | ef 33, sat 100, fit 88, sub 9, ovl 14, tri 90, con 35 |
| 7 | expert | 100% (300/300) | 15 / 72 / 116 | 6 ms / 22 ms / 38 ms | 65% / 35% / 0% | 45 / 61 / 101 | ef 28, sat 100, fit 95, sub 15, ovl 33, tri 93, con 44 |
| 8 | expert | 100% (300/300) | 6 / 24 / 56 | 9 ms / 37 ms / 167 ms | 48% / 52% / 0.1% | 52 / 75 / 126 | ef 28, sat 100, fit 98, sub 23, ovl 44, tri 93, con 51 |
| 9 | expert | 100% (300/300) | 3 / 8 / 15 | 14 ms / 83 ms / 396 ms | 28% / 69% / 0.2% | 62 / 93 / 185 | ef 34, sat 100, fit 99, sub 22, ovl 63, tri 94, con 61 |
| 10 | expert | 100% (300/300) | 2 / 6 / 9 | 29 ms / 197 ms / 474 ms | 14% / 75% / 0.1% | 75 / 127 / 248 | ef 33, sat 100, fit 99, sub 35, ovl 74, tri 94, con 77 |
| 11 | expert | 100% (300/300) | 2 / 6 / 13 | 71 ms / 614 ms / 1.2 s | 6% / 62% / 1.4% | 82 / 173 / 336 | ef 35, sat 100, fit 100, sub 43, ovl 81, tri 95, con 85 |
| 12 | expert | 100% (300/300) | 3 / 10 / 17 | 142 ms / 1.1 s / 2.6 s | 2% / 36% / 1.6% | 105 / 212 / 408 | ef 31, sat 100, fit 100, sub 46, ovl 90, tri 98, con 86 |

**Tiers are distinct in score at every size** (p50 score per tier; each is clearly above the tier before it):

| Tier | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|
| easy | 6 | 8 | 11 | 13 | 16 | 19 | 21 | 24 |
| medium | 11 | 14 | 17 | 21 | 26 | 31 | 39 | 45 |
| hard | (24) | 28 | 35 | 41 | 48 | 56 | 62 | 69 |
| expert | (39) | 48 | 61 | 75 | 93 | 127 | 173 | 212 |

(5×5 hard and expert are not offered; their scores are shown for completeness.) Expert scores grow fast with size because a contradiction step weighs 25.

## Offered combinations

Rule for a size×tier to be offered (`OFFERED` in `packages/engine/src/generator/availability.ts`):
1. 300 of 300 samples hit the tier (300 samples can't prove 99.9 %, so rule 2 adds the margin);
2. the median attempt count is at most **200**: attempts until success are roughly geometric, so a median of m means a per-attempt success chance of about ln 2 / m, and with m ≤ 200 the chance that a seed fails all 2000 default attempts is below 0.1 % (PLAN §3.10: success ≥ 99.9 %);
3. the PLAN §3.10 timings hold, and no combination is slower than the 12×12 expert target (p95 < 8 s).

| Size | easy | medium | hard | expert |
|---|---|---|---|---|
| 5 | yes | yes | no (95.7 %, median 417 attempts) | no (98 %, median 319 attempts) |
| 6–12 | yes | yes | yes | yes |

The highest median among offered combinations is 95 attempts (6×6 hard), and the slowest offered combination is 12×12 hard (p50 185 ms, p95 1.3 s in the loaded sweep). Sizes outside 5–12 are not offered (the app's free-play range).

## Daily score bands

PLAN §7.4 "upper half" = `minScore` equal to the p50 score of that size×tier in the v2 sweep above (`DAILY_SCHEDULE` in `packages/engine/src/daily.ts`). Checked with `stats --min-score <band> --samples 300`:

| Day | Size | Tier | minScore | Hit rate | Attempts p50/p95/max | Time p50/p95/max | Score p10/p50/p90 |
|---|---|---|---|---|---|---|---|
| Mon | 6×6 | easy | — | 100 % | 1 / 1 / 2 | 0 / 0 / 2 ms | 6 / 8 / 10 |
| Tue | 7×7 | easy | 11 | 100 % | 2 / 5 / 8 | 0 / 1 / 2 ms | 11 / 12 / 14 |
| Wed | 7×7 | medium | — | 100 % | 4 / 21 / 36 | 0 / 1 / 7 ms | 14 / 17 / 23 |
| Thu | 8×8 | medium | 21 | 100 % | 4 / 20 / 35 | 0 / 2 / 6 ms | 21 / 25 / 33 |
| Fri | 9×9 | hard | — | 100 % | 8 / 34 / 74 | 8 / 50 / 104 ms | 39 / 48 / 60 |
| Sat | 10×10 | hard | 56 | 100 % | 9 / 41 / 85 | 43 / 230 / 501 ms | 57 / 62 / 71 |
| Sun | 10×10 | expert | 127 | 100 % | 3 / 14 / 24 | 59 / 225 / 611 ms | 137 / 184 / 280 |

Every daily combination is in `OFFERED` (a unit test checks this).

## Timing targets

PLAN §3.10, re-measured at the end with one `stats` process at a time (300 samples, seed `bench`, load average about 3):

| Target | Measured p50 / p95 / max | Met |
|---|---|---|
| 6×6 easy: p50 < 30 ms, p95 < 200 ms | 0 / 0 / 2 ms | yes |
| 8×8 medium: p50 < 100 ms, p95 < 500 ms | 0 / 1 / 6 ms | yes |
| 10×10 hard: p50 < 300 ms, p95 < 1.5 s | 13 / 119 / 301 ms | yes |
| 12×12 expert: p50 < 2 s, p95 < 8 s | 122 / 844 / 2183 ms | yes |
| success ≥ 99.9 % for every offered combination | 300/300 everywhere, median ≤ 95 attempts | yes (see the offered rule) |

## Stuck dumps

`balloons stats --dump-stuck <dir>` writes each unique candidate the logical solver could not finish, with the marks where the default T1–T5 solver stopped. Dumped: 8×8 hard (100 samples, 51 candidates), 12×12 hard (30 samples, 121), 12×12 easy (100 samples, 15), 12×12 expert (100 samples, 6). Then each was graded again with the off-by-default techniques:

| Dump | Candidates | Solved with contradiction (T7) | Solved with band-sum (T6) |
|---|---|---|---|
| 8×8 hard | 51 | 51 | 0 |
| 12×12 hard | 121 | 108 | 0 |
| 12×12 easy | 15 | 14 | 1 |
| 12×12 expert (T7 already on) | 6 | 0 | 0 |

Observations:
- **Almost every stuck state falls to a depth-1 contradiction**, so for hard and easy these candidates are not lost puzzles: they are expert puzzles generated under the wrong tier.
- **Band-sum helped once in 193 candidates.** That supports keeping it off (Q16) until a playtest says players use it.
- For example, a stuck 8×8 hard candidate (seed `bench#91`, 10 undecided pieces) needs four or more crossing lines at once: a row needing 2 more squares from two 2-square pieces, the row below needing 1 more from two 1-square pieces, and two columns tying them together. That is a window over mixed rows and columns (k ≥ 4), wider than `triple-window`. **Candidate technique:** a mixed row/column window of four lines whose pieces form a closed loop ("rectangle" reasoning). Worth trying with `findFixtures.ts` in a later story; it would need the soundness property test and a generator version bump.
- The 6 expert candidates that even T7 can't finish need nested assumptions, which PLAN §4 rules out. Expert rejects only 1.6 % of its attempts for this, so there is nothing to gain there.

## Follow-ups

- Playtest with [`playtest/`](playtest/README.md), then tune `TIER_RULES`/`LEVEL_WEIGHTS` and the profiles in a follow-up story.
- PLAN Q4 (contradiction in expert) matters more now: 77 % of 10×10 expert puzzles use a contradiction step.
- Different piece sizes per tier make the tier visible at a glance; if playtesters find that a problem, a later story could vary piece sizes within a tier.
