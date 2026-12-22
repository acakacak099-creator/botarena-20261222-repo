# BotArena — replayable duel arena for autonomous bots

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/acakacak099-creator/botarena-20261222-repo/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/acakacak099-creator/botarena-20261222-repo/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

A complete, offline browser app where autonomous bot strategies compete in
sealed-bid delivery-order duels. Watch a duel live, replay a loss move by
move, run a round-robin league, and compare two versions of your own bot on
identical tasks.

## The discipline: sealed-bid delivery orders

- A duel has exactly 30 delivery orders. Each needs 1–5 capacity units and
  pays at most 8–28 points (its price ceiling).
- Each bot starts each leg with 24 capacity units. Cost is 3 points per unit.
- On every order both bots see the size, the ceiling and their own remaining
  capacity, then submit one hidden integer bid or pass.
- A bid is valid only above cost, at or below the ceiling, with enough
  capacity left. The lowest valid bid wins; equal bids go to **seat A**
  (fixed tie priority, shown in the UI).
- The winner spends the capacity and earns bid − cost. No valid bid means
  the order goes to nobody.
- Every order sequence is played twice with seats swapped. Higher total
  score wins the duel; equal totals are a draw.

## Screens

1. **Arena** — pick bot X, bot Y and a seed; play, pause, step forward/back
   through all 60 orders with both bids, winner, capacity and score visible.
2. **Replay** — open any finished duel from its seed, scrub every order, see
   why each order was won or lost. Seed and duel-log hash are shown large.
3. **Leaderboard** — round-robin of all built-in bots (each pair, both seat
   orders), wins/draws/losses, league points (3/1/0) and average score.
4. **Version comparison** — version X vs version Y against the same three
   opponents on the same seeds, with the score difference and every order
   where the result changed.
5. **Developer** — the bot interface, a live parametric-bot registration,
   and JSON export/import of a full duel log (hash-validated on import).

Built-in deterministic bots: **Sprint** (volume), **Marge** (margin),
**Taktik v1 / v2** (capacity-aware), **Zufall-fix** (seeded pseudo-random),
**Sparsam** (small rich orders only).

Determinism: same seed + same two bots = exactly the same duel log, with a
short hash shown on the arena and replay screens.

## How to open

No build step, no network requests. Serve `game/` with any static server:

```sh
node serve.ts        # http://localhost:8080
```

(ES modules need http; opening `game/index.html` by double-click will not
load them in Chrome.)

## Bot interface

A bot is a JavaScript object with a `bid(view)` function. It receives only
the visible state and returns an integer bid or `null` to pass:

```js
export const myBot = {
  id: "my-bot",
  name: "MyBot",
  version: "v1",
  bid(view) {
    // view: { orderIndex, ordersLeft, size, ceiling, cost,
    //         myCapacity, myScore, seat, rng }
    if (view.myCapacity < view.size) return null;
    if (view.ceiling <= view.cost + 2) return null;
    const margin = view.ordersLeft > 10 ? 3 : 1;
    return Math.min(view.ceiling, view.cost + margin);
  },
};
```

Bots must be deterministic: use `view.rng` (seeded per duel), never
`Math.random` or the clock.

## How to add a bot

Add the object to `referenceBots` in `game/src/bots-reference.js`, or use
the Developer screen's parametric form to register a bot live (name, base
margin, capacity caution, minimum profit) — it appears in every picker
immediately. Source layout: `engine-duel.js` (rules + log + hash),
`bots-reference.js`, `leaderboard-round-robin.js`, `version-compare.js`,
`log-export-import.js`, `developer-bot-interface.js`, `app-arena-ui.js`.

## Entry program

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `dossier.json` with make.fun's
vendored game library (`vendor/makefun-game.ts`, unchanged).

MIT licensed. No libraries, no external fonts, no tracking.

Verified locally: engine determinism (same seed → identical log + hash),
round-robin league, version comparison, log export/import round-trip, and
`main.ts` dossier hand-in, all green before submission.
