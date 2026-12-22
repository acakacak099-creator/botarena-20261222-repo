// Duel log export / import. A log is self-contained JSON: seed, bots, orders,
// both legs round by round, totals and a short hash. Import validates the shape
// and recomputes the hash, so a tampered or truncated log is rejected.
import { duelLogHash } from "./engine-duel.js";

export function exportDuelLog(log) {
  return JSON.stringify(log, null, 2);
}

export function importDuelLog(text) {
  let log;
  try { log = JSON.parse(text); } catch { throw new Error("Not valid JSON."); }
  if (!log || log.format !== "botarena-duel/v1") throw new Error("Missing format botarena-duel/v1.");
  if (typeof log.seed !== "string" || !Array.isArray(log.orders) || log.orders.length !== 30) {
    throw new Error("Log needs a seed and exactly 30 orders.");
  }
  if (!Array.isArray(log.legs) || log.legs.length !== 2) throw new Error("Log needs both legs.");
  for (const leg of log.legs) {
    if (!Array.isArray(leg.rounds) || leg.rounds.length !== 30) throw new Error("Each leg needs 30 rounds.");
  }
  const recomputed = duelLogHash(log);
  if (log.hash !== recomputed) throw new Error(`Hash mismatch: log says ${log.hash}, recomputed ${recomputed}.`);
  return log;
}

export function downloadDuelLog(log) {
  const blob = new Blob([exportDuelLog(log)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `botarena-duel-${log.seed}-${log.hash}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
