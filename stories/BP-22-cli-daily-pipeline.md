# BP-22 · CLI `daily`, daily file pipeline, CI guards

| Field | Value |
|---|---|
| Milestone | M7 |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-17, BP-21 |
| Plan refs | PLAN §7.1 (why pre-generate), §7.2 (seed scheme, files, manifest, CI rules), §7.5 (versioning), §5 (`daily` sample) |

> **Superseded by BP-40 (2026-12-10): the file pipeline.** The app now generates each daily on the device (PLAN §7), so `pnpm daily:build`, `pnpm daily:check`, `scripts/dailyBuild.ts`, `scripts/checkDailies.ts`, the `daily-files` CI job, the manifest and `apps/web/public/daily/` are gone. What stays: `balloons daily` (support and testing; `--out` writes `<dir>/YYYY/YYYY-MM-DD.json`, no manifest, no `--today`, `--force` has no date refusal). Read the rest of this file as history.

## Goal
Pre-generate daily puzzles into immutable static JSON files that the web app loads, and protect them with CI checks.

## Spec

### `balloons daily`
```
balloons daily --date <YYYY-MM-DD> | --from <d> --to <d>
               [--out <dir>] [--force] [--format json|ascii] [--today <YYYY-MM-DD>]
```
- For each date: `generate(dailySeed(date), dailyParams(date))`. Write `toPuzzleFile` with `meta` = the normal fields plus `daily: { date, number: dailyNumber(date), weekday }`.
- Without `--out`, print the file(s) to stdout (a JSON array for ranges).
- With `--out <dir>`, write `<dir>/YYYY/YYYY-MM-DD.json` (pretty JSON, trailing newline) and then rewrite `<dir>/manifest.json`:
  ```json
  { "first": "2027-01-01", "last": "2027-04-30", "files": 120,
    "generatorVersions": { "1": ["2027-01-01", "2027-04-30"] } }
  ```
  The manifest is built by scanning the directory, not from this run alone.
- **Never overwrite** an existing file unless `--force` is given, and `--force` refuses any date ≤ "today". Today defaults to the machine's UTC date; `--today` overrides it for tests.
- Per-date progress line on stderr, as in PLAN §5:
  ```
  2027-01-01 Fri  9x9 hard    score 41  ok (812 ms)
  wrote 90 files, skipped 0 existing, generatorVersion 1
  ```
- A generation failure exits 5 and stops; files already written stay.

### Workspace script
`pnpm daily:build` runs `balloons daily --from <first missing date> --to <today + 120 days> --out apps/web/public/daily`.

### CI checks (add a job to the workflow)
1. **Buffer:** fail if `manifest.last` < today + 60 days.
2. **Validity:** for every daily file:
   - it parses (`parsePuzzleFile`)
   - `countSolutions` is 1
   - its grade tier equals the scheduled tier
   - `meta.daily.date` matches the filename

   Implement as a Vitest test in `packages/cli/test/dailyFiles.test.ts`, or as a script `scripts/checkDailies.mjs`.
3. **Immutability:** in PRs, `git diff --name-status origin/<base>...HEAD -- apps/web/public/daily` must show no `M` or `D` entries for `*.json` other than `manifest.json`.
4. Golden regeneration of current-version files is already covered by BP-16.

### Initial batch
Generate from `DAILY_EPOCH` (BP-17; the placeholder until Q9 is answered) to +120 days, and commit. Only commit real daily files once `DAILY_EPOCH` is confirmed and BP-21 calibration is done. Until then, commit to a `fixtures/` location used only by tests.

## Existing code (as built in BP-17 and BP-20)
- Engine: `dailySeed`, `dailyParams`, `dailyNumber`, `weekdayOf`, `addDays`, `daysBetween`, `isIsoDate`, `DAILY_EPOCH`, `DAILY_SCHEDULE` (`packages/engine/src/daily.ts`). Date functions throw `RangeError` outside 2000–2199. `dailyParams` sets `minScore` on Tue/Thu/Sat/Sun (BP-21: 11, 21, 56, 127) and omits it on the other days; `test/daily.test.ts` checks every weekday generates in band. The first daily files are generator v2.
- CLI: reuse the generate loop and `meta` building from `packages/cli/src/commands/generate.ts` (share it, don't copy it), and `writeJson`/`writeError`/`ExitCode`.

## Existing code (as built in BP-16)
- `packages/engine/test/golden/daily.test.ts` regenerates committed daily files and compares them. It takes the date from the file name and reads `meta.id`, `meta.generatorVersion` and `solution` (a `'0'/'1'` string): write files with exactly those fields.
- `dailyParams` includes a `weekday` field; strip it before passing params to `generate` if you want the call to be exact.
- Changing `DAILY_SCHEDULE` or score bands needs the `generator-version-bump` skill (`golden:update`, CHANGELOG.md entry).

## Acceptance criteria
- [ ] CLI tests: a single date, a range, the skip-existing behaviour, `--force` refusal for past dates, manifest contents, ascii format.
- [ ] CI job fails on each condition: a buffer that's too short, a tampered file (edit one target), and a modified existing file in a PR (simulate with a test repo, or document a manual verification in the PR).
- [ ] `pnpm daily:build` is idempotent (a second run writes 0 files).
