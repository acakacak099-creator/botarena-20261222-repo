// BotArena duel engine: sealed-bid delivery orders, fully deterministic.
// Rules: 30 orders per leg, size 1-5, ceiling 8-28, cost 3/unit, capacity 24.
// A bid must be an integer above cost and at or below the ceiling.
// Lowest valid bid wins and earns bid - cost; ties go to seat A (fixed, shown in the UI).
// Every order sequence is played twice with seats swapped; totals decide the duel.

export const ORDERS_PER_LEG = 30;
export const START_CAPACITY = 24;
export const COST_PER_UNIT = 3;
export const TIE_PRIORITY_SEAT = "A";

export function hashSeedString(text) {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    const k = s.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  return (h1 ^ h2 ^ h3 ^ h4) >>> 0;
}

export function makeRng(seedText) {
  let state = hashSeedString(seedText) || 1;
  return function next() {
    state |= 0; state = (state + 0x6D2B79F5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateOrders(seed) {
  const rng = makeRng("orders:" + seed);
  const orders = [];
  for (let i = 0; i < ORDERS_PER_LEG; i++) {
    const size = 1 + Math.floor(rng() * 5);
    const perUnit = 2.6 + rng() * 3.6;
    const ceiling = Math.max(8, Math.min(28, Math.round(size * perUnit + rng() * 4)));
    orders.push({ index: i + 1, size, ceiling, cost: size * COST_PER_UNIT });
  }
  return orders;
}

export function bidProblem(bid, view) {
  if (bid === null || bid === undefined || bid === "pass") return "passed";
  if (!Number.isInteger(bid)) return "not an integer";
  if (view.myCapacity < view.size) return "not enough capacity";
  if (bid <= view.cost) return "at or below cost";
  if (bid > view.ceiling) return "above ceiling";
  return null;
}

function playLeg(seed, orders, botSeatA, botSeatB, legNumber) {
  const state = {
    A: { bot: botSeatA, capacity: START_CAPACITY, score: 0, won: 0 },
    B: { bot: botSeatB, capacity: START_CAPACITY, score: 0, won: 0 },
  };
  const rngs = {
    A: makeRng(`bot:${seed}:leg${legNumber}:${botSeatA.id}:A`),
    B: makeRng(`bot:${seed}:leg${legNumber}:${botSeatB.id}:B`),
  };
  const rounds = [];
  for (const order of orders) {
    const views = {};
    for (const seat of ["A", "B"]) {
      views[seat] = {
        orderIndex: order.index,
        ordersLeft: ORDERS_PER_LEG - order.index + 1,
        size: order.size,
        ceiling: order.ceiling,
        cost: order.cost,
        myCapacity: state[seat].capacity,
        myScore: state[seat].score,
        seat,
        rng: rngs[seat],
      };
    }
    const rawA = botSeatA.bid(views.A);
    const rawB = botSeatB.bid(views.B);
    const problemA = bidProblem(rawA, views.A);
    const problemB = bidProblem(rawB, views.B);
    const bidA = problemA === null ? rawA : null;
    const bidB = problemB === null ? rawB : null;
    let winner = null, reason;
    if (bidA !== null && bidB !== null) {
      if (bidA < bidB) { winner = "A"; reason = `${botSeatA.name} bid lower (${bidA} < ${bidB})`; }
      else if (bidB < bidA) { winner = "B"; reason = `${botSeatB.name} bid lower (${bidB} < ${bidA})`; }
      else { winner = TIE_PRIORITY_SEAT; reason = `equal bids ${bidA} — seat ${TIE_PRIORITY_SEAT} has fixed tie priority`; }
    } else if (bidA !== null) { winner = "A"; reason = `only valid bid (${botSeatB.name} ${problemB})`; }
    else if (bidB !== null) { winner = "B"; reason = `only valid bid (${botSeatA.name} ${problemA})`; }
    else reason = `no valid bid (${botSeatA.name} ${problemA}, ${botSeatB.name} ${problemB}) — order unfilled`;
    let profit = 0;
    if (winner) {
      const winningBid = winner === "A" ? bidA : bidB;
      profit = winningBid - order.cost;
      state[winner].capacity -= order.size;
      state[winner].score += profit;
      state[winner].won += 1;
    }
    rounds.push({
      leg: legNumber, index: order.index, size: order.size, ceiling: order.ceiling, cost: order.cost,
      bidA, bidB, problemA, problemB, winner, reason, profit,
      capacityA: state.A.capacity, capacityB: state.B.capacity,
      scoreA: state.A.score, scoreB: state.B.score,
    });
  }
  return {
    leg: legNumber, seatA: botSeatA.id, seatB: botSeatB.id,
    seatAName: botSeatA.name, seatBName: botSeatB.name,
    rounds, totalA: state.A.score, totalB: state.B.score,
    wonA: state.A.won, wonB: state.B.won,
    capacityLeftA: state.A.capacity, capacityLeftB: state.B.capacity,
  };
}

export function runDuel(seed, botX, botY) {
  const orders = generateOrders(seed);
  const leg1 = playLeg(seed, orders, botX, botY, 1);
  const leg2 = playLeg(seed, orders, botY, botX, 2);
  const totalX = leg1.totalA + leg2.totalB;
  const totalY = leg1.totalB + leg2.totalA;
  const log = {
    format: "botarena-duel/v1",
    seed: String(seed),
    botX: botX.id, botY: botY.id, botXName: botX.name, botYName: botY.name,
    tiePrioritySeat: TIE_PRIORITY_SEAT,
    orders, legs: [leg1, leg2],
    totalX, totalY,
    winner: totalX > totalY ? botX.id : totalY > totalX ? botY.id : "draw",
    winnerName: totalX > totalY ? botX.name : totalY > totalX ? botY.name : "Draw",
  };
  log.hash = duelLogHash(log);
  return log;
}

export function duelLogHash(log) {
  const { hash, ...rest } = log;
  const text = JSON.stringify(rest);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export function flatRounds(log) {
  return log.legs.flatMap((leg) => leg.rounds.map((r) => ({ ...r, seatAName: leg.seatAName, seatBName: leg.seatBName })));
}
