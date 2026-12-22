// Reference bots. A bot is { id, name, version, blurb, bid(view) } where bid returns
// an integer above view.cost and at or below view.ceiling, or null to pass.
// view = { orderIndex, ordersLeft, size, ceiling, cost, myCapacity, myScore, seat, rng }

function clampBid(view, wanted) {
  if (view.myCapacity < view.size) return null;
  if (view.ceiling <= view.cost) return null;
  return Math.max(view.cost + 1, Math.min(view.ceiling, Math.round(wanted)));
}

export function makeParametricBot({ id, name, version = "custom", blurb = "", baseMargin = 3, capacityCaution = 0.5, minProfit = 1 }) {
  return {
    id, name, version, blurb,
    bid(view) {
      const headroom = view.ceiling - view.cost;
      if (headroom < minProfit) return null;
      const scarcity = view.ordersLeft > 0 ? view.myCapacity / (view.ordersLeft * 3) : 1;
      const margin = baseMargin + (1 - Math.min(1, scarcity)) * capacityCaution * 6;
      return clampBid(view, view.cost + margin);
    },
  };
}

export const referenceBots = [
  {
    id: "sprint", name: "Sprint", version: "v1",
    blurb: "Bids cost+1 to win volume before capacity runs out.",
    bid(view) { return clampBid(view, view.cost + 1); },
  },
  {
    id: "marge", name: "Marge", version: "v1",
    blurb: "Bids near the ceiling; few wins, fat margin each.",
    bid(view) {
      if (view.ceiling - view.cost < 4) return null;
      return clampBid(view, view.ceiling - 1);
    },
  },
  {
    id: "taktik-v1", name: "Taktik", version: "v1",
    blurb: "Adapts margin to remaining capacity and orders left.",
    bid(view) {
      const perOrder = view.myCapacity / Math.max(1, view.ordersLeft);
      const profitPerUnit = (view.ceiling - view.cost) / view.size;
      if (perOrder < 0.8 && profitPerUnit < 2) return null;
      const margin = perOrder > 1.2 ? 3 : perOrder > 0.7 ? 5 : 8;
      return clampBid(view, view.cost + margin);
    },
  },
  {
    id: "taktik-v2", name: "Taktik", version: "v2",
    blurb: "v2: prices capacity scarcity per unit and skips thin orders late.",
    bid(view) {
      const headroom = view.ceiling - view.cost;
      if (headroom < 2) return null;
      const profitPerUnit = headroom / view.size;
      const capacityPerOrder = view.myCapacity / Math.max(1, view.ordersLeft);
      // Pace capacity: early on, only rich orders are worth the units.
      if (view.ordersLeft > 8 && capacityPerOrder < 1 && profitPerUnit < 2.2) return null;
      if (view.ordersLeft > 15 && profitPerUnit < 1.4) return null;
      // Late with capacity to spare: spend it before it expires.
      if (view.ordersLeft <= 6 && view.myCapacity >= view.size * 2) return clampBid(view, view.cost + 1);
      // Price just under the ceiling: win rich orders, lose thin ones cheaply.
      const undercut = capacityPerOrder >= 1 ? 3 : 2;
      return clampBid(view, view.ceiling - undercut);
    },
  },
  {
    id: "zufall-fix", name: "Zufall-fix", version: "v1",
    blurb: "Seeded pseudo-random valid bids; same seed, same bids.",
    bid(view) {
      if (view.myCapacity < view.size || view.ceiling <= view.cost) return null;
      if (view.rng() < 0.15) return null;
      return view.cost + 1 + Math.floor(view.rng() * (view.ceiling - view.cost));
    },
  },
  {
    id: "sparsam", name: "Sparsam", version: "v1",
    blurb: "Only small, rich orders; hoards capacity for them.",
    bid(view) {
      if (view.size > 3) return null;
      if (view.ceiling - view.cost < 8) return null;
      return clampBid(view, view.cost + Math.ceil((view.ceiling - view.cost) / 2));
    },
  },
];

export function botLabel(bot) {
  return `${bot.name} ${bot.version}`;
}
