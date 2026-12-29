# Fruit Pop Lab — engineering comparison (2026-12-29)

## Implemented baseline
- Route A: dependency-free vanilla HTML/CSS/JS, adapted to the existing FreePlay Hub page layout.
- Deliverable: games/fruit-pop-lab.html
- Features: 6x8 board, adjacent-group matching, gravity/refill, scoring, 60-second timer, restart, shuffle cost, local best score, mobile tap and keyboard-accessible buttons, pause on tab hidden.
- Changes isolated on branch prototype/fruit-merge-20261229; main remains unchanged.

## Three-route evaluation
| Route | Actual implementation | Measured build time | Browser QA | Commercial asset/license audit | Decision |
| --- | --- | --- | --- | --- | --- |
| Phaser | Not run | Not measured | Not verified | Pending dependency/license review | Candidate for physics and advanced effects |
| OpenGame | Not run | Not measured | Not verified | Pending template/asset review | Candidate for reusable AI templates |
| OhMyGame | Not run | Not measured | Not verified | Pending local setup and model cost review | Candidate for end-to-end AI authoring |

The vanilla JS baseline is a fourth route used to avoid unnecessary dependencies for a simple match game. GitHub write success proves source committed, **not** browser playability. No synthetic timings or fake performance claims.

## Fair benchmark protocol
1. Use the same written game specification, same assets, same developer, same computer, and identical model budget.
2. For each route: record setup minutes, generation/edit minutes, QA minutes, retries, API spend, final bundle KB, startup seconds on same mobile device, FPS, errors, and license findings.
3. Run 10 play sessions on desktop and 10 on mobile per implementation. Verify scoring, group detection, restart, end-of-timer, hidden-tab pause, offline behavior, and zero console errors.
4. Select by validated delivery time, reliability, visual quality, legal clarity, and maintenance cost—not claimed AI capability.

## Known caveats
- The initial prototype uses native emoji glyphs, whose visual appearance varies by OS.
- The first implementation uses 48 DOM buttons and re-renders them after actions; profile before scaling effects.
- Site index and main branch were intentionally not modified.
- No external platform publishing or monetization claim.
