// Developer bot interface.
// A bot is a plain object: { id, name, version, bid(view) }.
// bid(view) returns an integer bid above view.cost and at or below
// view.ceiling, or null to pass. view carries only what a bot may see:
// the order, its own remaining capacity and score, and a seeded rng.
// Bots must be deterministic: use view.rng, never Math.random or Date.
import { makeParametricBot } from "./bots-reference.js";

export const BOT_INTERFACE_EXAMPLE = `// my-bot.js — drop this shape into the registry
export const myBot = {
  id: "my-bot",
  name: "MyBot",
  version: "v1",
  bid(view) {
    // view: { orderIndex, ordersLeft, size, ceiling, cost,
    //         myCapacity, myScore, seat, rng }
    if (view.myCapacity < view.size) return null;      // pass
    if (view.ceiling <= view.cost + 2) return null;    // too thin
    const margin = view.ordersLeft > 10 ? 3 : 1;       // spend late
    return Math.min(view.ceiling, view.cost + margin);
  },
};`;

export function validateBot(bot) {
  const problems = [];
  if (!bot || typeof bot !== "object") return ["bot is not an object"];
  if (!bot.id) problems.push("missing id");
  if (!bot.name) problems.push("missing name");
  if (typeof bot.bid !== "function") problems.push("bid(view) is not a function");
  return problems;
}

// The developer page's no-eval path: a parametric bot from form values,
// registered live so it appears in every bot picker immediately.
export function registerParametricBot(registry, { name, baseMargin, capacityCaution, minProfit }) {
  const clean = String(name || "Custom").trim().slice(0, 24) || "Custom";
  const id = "custom-" + clean.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + registry.length;
  const bot = makeParametricBot({
    id, name: clean, version: "custom",
    blurb: `Parametric: margin ${baseMargin}, caution ${capacityCaution}, min profit ${minProfit}.`,
    baseMargin: Number(baseMargin), capacityCaution: Number(capacityCaution), minProfit: Number(minProfit),
  });
  const problems = validateBot(bot);
  if (problems.length) throw new Error(problems.join(", "));
  registry.push(bot);
  return bot;
}
