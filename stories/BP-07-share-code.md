# BP-07 · Compact share code

| Field | Value |
|---|---|
| Milestone | M1 |
| Size | **S** |
| Model | **Sonnet 5.5** (bit-level format, must match the test vector exactly) |
| Depends on | BP-02 |
| Plan refs | PLAN §3.4 (format v1 + test vector) |

## Goal
Encode a puzzle into a short URL-safe string (no solution, so it isn't a spoiler), and decode it back. The code also serves as the puzzle's identity key in the app.

## Spec (`src/serialize/shareCode.ts`)
```ts
export function encodeCode(p: Puzzle): string;
export function decodeCode(code: string): Result<Puzzle>;
```
Binary layout, then **base64url without padding** (hand-written; no `btoa` or `Buffer` in the engine):
```
byte 0      : code version = 1
byte 1      : N
bitstream   : for each piece in canonical order: 4 bits = ((w-1) << 2) | (h-1)   (MSB first)
              piece count is implicit: while decoding, the next uncovered cell (row-major) is the new piece's top-left
              then 2N targets × 4 bits (rows, then cols)
              zero-pad to a byte boundary
last byte   : CRC-8, poly 0x07, init 0x00, no reflection, no final XOR, over all previous bytes
```

**Test vector (must match exactly):** the PLAN §3.3 example (BP-02 fixture `example5`):
- bytes: `01 05 05 10 11 00 18 00 80 34 21 42 34 32 2d`
- code: **`AQUFEBEAGACANCFCNDIt`** (Updated in BP-39 (clues count cells; PLAN §3.3 example replaced).)

### Decoding errors (`Result`)
- `BAD_CODE_CHARS`: not base64url
- `BAD_CODE_LENGTH`: too short, or `code.length > 200`
- `BAD_CHECKSUM`
- `UNSUPPORTED_VERSION`
- `BAD_SIZE`: N outside 3..15
- `PIECE_OUT_OF_BOUNDS` / `OVERLAP`: a decoded piece doesn't fit
- `TRAILING_DATA`: non-zero padding bits or extra bytes
- `BAD_TARGETS`: values > N

Then run `validatePuzzle` as a final safety net.

`encodeCode` throws (programmer error) if any piece side is > 4 or N > 15.

## Acceptance criteria
- [ ] Test vector bytes and string match exactly.
- [ ] Round-trip property test over random valid puzzles (sides ≤ 4, N in 3..15).
- [ ] Flipping any single character of a valid code gives an error result (CRC or structure), never a different valid puzzle (test over all positions of the example code; collisions are theoretically possible with CRC-8, so assert ≥ 99 % rejection over a random corpus and 100 % for the example).
- [ ] Worst case 12×12 all-1×1 stays ≤ 120 chars.
- [ ] Base64url encoder and decoder have their own unit tests (RFC 4648 §5 vectors).
