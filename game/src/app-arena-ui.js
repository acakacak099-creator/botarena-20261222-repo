// BotArena UI: arena playback, replay stepper, league, version comparison,
// developer page. Every screen is driven by the real engine in engine-duel.js.
import { runDuel, flatRounds } from "./engine-duel.js";
import { referenceBots, botLabel } from "./bots-reference.js";
import { runRoundRobin, LEAGUE_SEEDS } from "./leaderboard-round-robin.js";
import { compareVersions, COMPARE_SEEDS } from "./version-compare.js";
import { exportDuelLog, importDuelLog, downloadDuelLog } from "./log-export-import.js";
import { BOT_INTERFACE_EXAMPLE, registerParametricBot } from "./developer-bot-interface.js";

const registry = [...referenceBots];
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function fillBotSelects() {
  const picks = [
    ["arena-bot-x", "taktik-v2"], ["arena-bot-y", "marge"],
    ["replay-bot-x", "taktik-v2"], ["replay-bot-y", "marge"],
    ["compare-x", "taktik-v1"], ["compare-y", "taktik-v2"],
  ];
  for (const [id, fallback] of picks) {
    const el = $(id);
    const keep = el.value || fallback;
    el.innerHTML = registry.map((b) => `<option value="${b.id}">${esc(botLabel(b))}</option>`).join("");
    el.value = registry.some((b) => b.id === keep) ? keep : fallback;
  }
}
const botById = (id) => registry.find((b) => b.id === id) || registry[0];

// ---------- shared duel stage ----------
function stageHtml(log, step, replayMode) {
  const rounds = flatRounds(log);
  const shown = Math.max(0, Math.min(60, step));
  const current = shown > 0 ? rounds[shown - 1] : null;
  const leg = current ? log.legs[current.leg - 1] : log.legs[0];
  const nameA = leg.seatAName, nameB = leg.seatBName;
  const scoreA = current ? current.scoreA : 0, scoreB = current ? current.scoreB : 0;
  const capA = current ? current.capacityA : 24, capB = current ? current.capacityB : 24;
  const bidText = (bid, problem) => bid === null ? `<span style="color:#fb7185">pass</span> <small>(${esc(problem)})</small>` : `<b>${bid}</b>`;
  const order = current || { ...log.orders[0], leg: 1 };
  const rows = rounds.slice(0, shown).map((r, i) => `
    <tr class="${i === shown - 1 ? "current" : ""}">
      <td>L${r.leg} #${r.index}</td><td>${r.size}</td><td>${r.ceiling}</td><td>${r.cost}</td>
      <td>${r.bidA ?? "—"}</td><td>${r.bidB ?? "—"}</td>
      <td>${r.winner ? esc(r.winner === "A" ? r.seatAName : r.seatBName) : "unfilled"}</td>
      <td>${r.profit ? "+" + r.profit : "0"}</td><td>${r.capacityA} / ${r.capacityB}</td><td>${r.scoreA} : ${r.scoreB}</td>
    </tr>`).join("");
  const finished = shown >= 60;
  return `
  <div class="${replayMode ? "replay" : ""}">
    <div class="seedline">
      <div class="big">Seed <span>${esc(log.seed)}</span></div>
      <div class="hash">Log hash <span>#${log.hash}</span></div>
      <div style="color:#9fb3c8;font-size:16px">${esc(log.botXName)} vs ${esc(log.botYName)} · leg ${order.leg}/2 · order ${current ? current.index : 0}/30 · step ${shown}/60</div>
    </div>
    <div class="progress"><i style="width:${(shown / 60) * 100}%"></i></div>
    ${finished ? `<div class="final-banner">🏆 ${esc(log.winnerName)}${log.winner === "draw" ? "" : " wins"} ${log.totalX} : ${log.totalY} over both legs</div>` : ""}
    <div class="versus">
      <div class="fighter a">
        <div class="seat">Seat A · tie priority</div>
        <div class="name">${esc(nameA)}</div>
        <div class="score">${scoreA}</div>
        <div class="bid">Bid ${current ? bidText(current.bidA, current.problemA) : "—"}</div>
        <div class="capbar"><i style="width:${(capA / 24) * 100}%"></i></div>
        <div>Capacity left <b>${capA}</b> / 24</div>
      </div>
      <div class="order-card">
        <div class="ord">Leg ${order.leg} · Order ${order.index} of 30</div>
        <div class="size">${order.size} units</div>
        <div class="meta">Ceiling <b>${order.ceiling}</b> pts<br>Cost <b>${order.cost}</b> pts (3/unit)<br>Valid bid: ${order.cost + 1}–${order.ceiling}</div>
      </div>
      <div class="fighter b">
        <div class="seat">Seat B</div>
        <div class="name">${esc(nameB)}</div>
        <div class="score">${scoreB}</div>
        <div class="bid">Bid ${current ? bidText(current.bidB, current.problemB) : "—"}</div>
        <div class="capbar"><i style="width:${(capB / 24) * 100}%"></i></div>
        <div>Capacity left <b>${capB}</b> / 24</div>
      </div>
    </div>
    ${current ? `<div class="why"><b>Why:</b> ${esc(current.reason)}${current.profit ? ` · profit +${current.profit}` : ""}.</div>` : `<div class="why">Press <b>Step</b> or <b>Play</b> — both bids are sealed until the order resolves.</div>`}
    <div class="scroll"><table>
      <thead><tr><th>Order</th><th>Size</th><th>Ceiling</th><th>Cost</th><th>Bid A</th><th>Bid B</th><th>Winner</th><th>Profit</th><th>Cap A/B</th><th>Score A:B</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="10" style="text-align:center;color:#9fb3c8">No orders played yet</td></tr>`}</tbody>
    </table></div>
  </div>`;
}

// ---------- arena ----------
let arenaLog = null, arenaStep = 0, arenaTimer = null;
function newArenaDuel(step = 0) {
  arenaLog = runDuel($("arena-seed").value.trim() || "arena-42", botById($("arena-bot-x").value), botById($("arena-bot-y").value));
  arenaStep = step;
  renderArena();
}
function renderArena() {
  $("arena-stage").innerHTML = stageHtml(arenaLog, arenaStep, false);
  const sc = document.querySelector("#arena-stage .scroll");
  if (sc) sc.scrollTop = sc.scrollHeight;
  $("arena-play").textContent = arenaTimer ? "⏸ Pause" : "▶ Play";
}
function stopArena() { if (arenaTimer) { clearInterval(arenaTimer); arenaTimer = null; } }

// ---------- replay ----------
let replayLog = null, replayStep = 0;
function openReplay(log, step = 0) {
  replayLog = log; replayStep = step;
  $("replay-slider").value = step;
  renderReplay();
}
function renderReplay() {
  $("replay-stage").innerHTML = stageHtml(replayLog, replayStep, true);
  $("replay-slider").value = replayStep;
  const sc = document.querySelector("#replay-stage .scroll");
  if (sc) sc.scrollTop = sc.scrollHeight;
}

// ---------- leaderboard ----------
function renderLeague() {
  const { rows, seeds } = runRoundRobin(referenceBots);
  $("league-note").textContent = `${referenceBots.length} bots · every pair · seeds ${seeds.join(", ")} · both seat orders per duel · 3 pts win / 1 draw`;
  const medals = ["🥇", "🥈", "🥉"];
  $("league-stage").innerHTML = `<div class="card"><table>
    <thead><tr><th>#</th><th>Bot</th><th>Played</th><th>W</th><th>D</th><th>L</th><th>League pts</th><th>Avg score / duel</th><th>Style</th></tr></thead>
    <tbody>${rows.map((r, i) => `<tr class="${i === 0 ? "winner-row" : ""}">
      <td class="medal">${medals[i] || i + 1}</td><td><b>${esc(botLabel(r.bot))}</b></td>
      <td>${r.played}</td><td>${r.wins}</td><td>${r.draws}</td><td>${r.losses}</td>
      <td><b>${r.points}</b></td><td>${r.avgScore.toFixed(1)}</td>
      <td style="text-align:left;color:#9fb3c8">${esc(r.bot.blurb)}</td></tr>`).join("")}
    </tbody></table></div>`;
}

// ---------- compare ----------
function renderCompare() {
  const x = botById($("compare-x").value), y = botById($("compare-y").value);
  const opponents = ["sprint", "marge", "zufall-fix"].map(botById);
  const res = compareVersions(x, y, opponents);
  const diffCls = res.diff > 0 ? "diff-pos" : res.diff < 0 ? "diff-neg" : "";
  $("compare-stage").innerHTML = `
    <div class="final-banner">${esc(botLabel(x))} ${res.totalX} pts → ${esc(botLabel(y))} ${res.totalY} pts · diff <span class="${diffCls}">${res.diff > 0 ? "+" : ""}${res.diff}</span> · seed-match wins X ${res.winsX} / Y ${res.winsY} / draws ${res.draws}</div>
    <div class="card" style="margin-bottom:12px"><table>
      <thead><tr><th>Opponent</th><th>Seeds</th><th>${esc(botLabel(x))} score</th><th>${esc(botLabel(y))} score</th><th>Difference (Y − X)</th></tr></thead>
      <tbody>${res.rows.map((r) => `<tr><td><b>${esc(botLabel(r.opponent))}</b></td><td>${r.seeds}</td><td>${r.scoreX}</td><td>${r.scoreY}</td>
        <td class="${r.diff > 0 ? "diff-pos" : r.diff < 0 ? "diff-neg" : ""}">${r.diff > 0 ? "+" : ""}${r.diff}</td></tr>`).join("")}</tbody>
    </table></div>
    <div class="card"><h2>Orders where the result changed (${res.changedOrders.length})</h2>
    <div class="scroll"><table>
      <thead><tr><th>Opponent</th><th>Seed</th><th>Leg</th><th>Order</th><th>Size</th><th>Ceiling</th><th>Winner before</th><th>Winner after</th><th>Bid X</th><th>Bid Y</th></tr></thead>
      <tbody>${res.changedOrders.slice(0, 40).map((c) => `<tr><td>${esc(c.opponent)}</td><td>${esc(c.seed)}</td><td>${c.leg}</td><td>#${c.index}</td><td>${c.size}</td><td>${c.ceiling}</td><td>${c.before}</td><td>${c.after}</td><td>${c.bidBefore ?? "pass"}</td><td>${c.bidAfter ?? "pass"}</td></tr>`).join("") || `<tr><td colspan="10">No order changed winner.</td></tr>`}</tbody>
    </table></div></div>`;
}

// ---------- wiring ----------
function showTab(name) {
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
  document.querySelectorAll(".tab").forEach((s) => s.classList.toggle("active", s.id === "tab-" + name));
}
document.querySelectorAll("#tabs button").forEach((b) => b.addEventListener("click", () => showTab(b.dataset.tab)));

$("arena-new").addEventListener("click", () => { stopArena(); newArenaDuel(0); });
$("arena-step").addEventListener("click", () => { stopArena(); arenaStep = Math.min(60, arenaStep + 1); renderArena(); });
$("arena-back").addEventListener("click", () => { stopArena(); arenaStep = Math.max(0, arenaStep - 1); renderArena(); });
$("arena-restart").addEventListener("click", () => { stopArena(); arenaStep = 0; renderArena(); });
$("arena-play").addEventListener("click", () => {
  if (arenaTimer) { stopArena(); renderArena(); return; }
  if (arenaStep >= 60) arenaStep = 0;
  arenaTimer = setInterval(() => {
    arenaStep++;
    if (arenaStep >= 60) stopArena();
    renderArena();
  }, 650);
  renderArena();
});

$("replay-open").addEventListener("click", () => {
  openReplay(runDuel($("replay-seed").value.trim() || "arena-42", botById($("replay-bot-x").value), botById($("replay-bot-y").value)), 0);
});
$("replay-step").addEventListener("click", () => { replayStep = Math.min(60, replayStep + 1); renderReplay(); });
$("replay-back").addEventListener("click", () => { replayStep = Math.max(0, replayStep - 1); renderReplay(); });
$("replay-slider").addEventListener("input", (e) => { replayStep = Number(e.target.value); renderReplay(); });

$("league-run").addEventListener("click", renderLeague);
$("compare-run").addEventListener("click", renderCompare);

$("bot-interface-code").textContent = BOT_INTERFACE_EXAMPLE;
$("dev-add").addEventListener("click", () => {
  try {
    const bot = registerParametricBot(registry, {
      name: $("dev-name").value, baseMargin: $("dev-margin").value,
      capacityCaution: $("dev-caution").value, minProfit: $("dev-minprofit").value,
    });
    fillBotSelects();
    $("dev-status").textContent = `Registered ${botLabel(bot)} — it now appears in every bot picker.`;
  } catch (err) { $("dev-status").textContent = "Could not register: " + err.message; }
});
$("dev-export").addEventListener("click", () => {
  $("dev-log").value = exportDuelLog(arenaLog);
  $("dev-log-status").textContent = `Exported seed ${arenaLog.seed}, hash #${arenaLog.hash}.`;
});
$("dev-download").addEventListener("click", () => downloadDuelLog(arenaLog));
$("dev-import").addEventListener("click", () => {
  try {
    const log = importDuelLog($("dev-log").value);
    $("dev-log-status").textContent = `Imported seed ${log.seed}, hash #${log.hash} verified — opening replay.`;
    openReplay(log, 60);
    showTab("replay");
  } catch (err) { $("dev-log-status").textContent = "Import failed: " + err.message; }
});

// ---------- boot (shot modes render deterministic states for screenshots) ----------
fillBotSelects();
newArenaDuel(0);
openReplay(runDuel("arena-42", botById("taktik-v2"), botById("marge")), 0);
renderLeague();
renderCompare();
const shot = new URLSearchParams(location.search).get("shot");
if (shot === "arena") { arenaStep = 11; renderArena(); showTab("arena"); }
if (shot === "replay") { openReplay(arenaLog, 13); showTab("replay"); }
if (shot === "leaderboard") showTab("leaderboard");
if (shot === "compare") showTab("compare");
if (shot === "developer") { $("dev-log").value = exportDuelLog(arenaLog); showTab("developer"); }
