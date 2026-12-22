// Leaderboard: round-robin of all built-in bots. Each pair duels on the same
// seed set; every duel already plays both seat orders (leg 1 + swapped leg 2).
import { runDuel } from "./engine-duel.js";

export const LEAGUE_SEEDS = ["league-1", "league-2", "league-3", "league-4"];

export function runRoundRobin(bots, seeds = LEAGUE_SEEDS) {
  const table = new Map(bots.map((b) => [b.id, {
    bot: b, played: 0, wins: 0, draws: 0, losses: 0, points: 0, scoreSum: 0,
  }]));
  const duels = [];
  for (let i = 0; i < bots.length; i++) {
    for (let j = i + 1; j < bots.length; j++) {
      for (const seed of seeds) {
        const log = runDuel(seed, bots[i], bots[j]);
        duels.push(log);
        const x = table.get(bots[i].id), y = table.get(bots[j].id);
        x.played++; y.played++;
        x.scoreSum += log.totalX; y.scoreSum += log.totalY;
        if (log.winner === "draw") { x.draws++; y.draws++; x.points += 1; y.points += 1; }
        else if (log.winner === bots[i].id) { x.wins++; y.losses++; x.points += 3; }
        else { y.wins++; x.losses++; y.points += 3; }
      }
    }
  }
  const rows = [...table.values()]
    .map((r) => ({ ...r, avgScore: r.played ? r.scoreSum / r.played : 0 }))
    .sort((a, b) => b.points - a.points || b.avgScore - a.avgScore || a.bot.name.localeCompare(b.bot.name));
  return { rows, duels, seeds };
}
