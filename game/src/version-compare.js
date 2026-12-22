// Version comparison: bot X and bot Y face the same three opponents on the
// same seeds, so any difference is the version change, not the draw.
import { runDuel, flatRounds } from "./engine-duel.js";

export const COMPARE_SEEDS = ["compare-1", "compare-2", "compare-3", "compare-4", "compare-5"];

export function compareVersions(botX, botY, opponents, seeds = COMPARE_SEEDS) {
  const rows = [];
  const changedOrders = [];
  let totalX = 0, totalY = 0, winsX = 0, winsY = 0, draws = 0;
  for (const opponent of opponents) {
    let sumX = 0, sumY = 0;
    for (const seed of seeds) {
      const logX = runDuel(seed, botX, opponent);
      const logY = runDuel(seed, botY, opponent);
      sumX += logX.totalX; sumY += logY.totalX;
      if (logX.totalX > logY.totalX) winsX++;
      else if (logY.totalX > logX.totalX) winsY++;
      else draws++;
      const roundsX = flatRounds(logX), roundsY = flatRounds(logY);
      for (let k = 0; k < roundsX.length; k++) {
        const rx = roundsX[k], ry = roundsY[k];
        const winnerX = rx.winner === null ? "none" : (rx.leg === 1 ? (rx.winner === "A" ? "me" : "opp") : (rx.winner === "B" ? "me" : "opp"));
        const winnerY = ry.winner === null ? "none" : (ry.leg === 1 ? (ry.winner === "A" ? "me" : "opp") : (ry.winner === "B" ? "me" : "opp"));
        if (winnerX !== winnerY) {
          changedOrders.push({
            opponent: opponent.name, seed, leg: rx.leg, index: rx.index,
            size: rx.size, ceiling: rx.ceiling,
            before: winnerX, after: winnerY,
            bidBefore: rx.leg === 1 ? rx.bidA : rx.bidB,
            bidAfter: ry.leg === 1 ? ry.bidA : ry.bidB,
          });
        }
      }
    }
    rows.push({ opponent, seeds: seeds.length, scoreX: sumX, scoreY: sumY, diff: sumY - sumX });
    totalX += sumX; totalY += sumY;
  }
  return { rows, changedOrders, totalX, totalY, diff: totalY - totalX, winsX, winsY, draws, seeds };
}
