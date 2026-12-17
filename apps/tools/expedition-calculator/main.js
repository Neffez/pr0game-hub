/* Expedition calculator UI. Calculation lives in @pr0hub/expedition, glue in ../src/expedition.ts; battles and the
   fleet optimizer run in worker.js. */
import {
  ASTRO,
  COMBAT_TECHS,
  DRIVE_TECHS,
  applyEmpire,
  applyHash,
  capTier,
  cleanState,
  elementName,
  emptyState,
  encodeHash,
  evaluateState,
  expeditionSlots,
  expoPoints,
  expoSettings,
  holdBlocks,
  nightOptions,
  pickPlanet,
  stateTrip,
  planetIndex,
  tripInput,
} from '../src/expedition.ts';
import { ENCOUNTERS, ESCORT_SHIPS, applyShipChoice, enemyFleet, isEscortShip, perExpedition, sendable, shipAllowed, stayHours } from '@pr0hub/expedition';
import { activeUnits } from '@pr0hub/core/units';
import { DEFAULT_UNI, parseAmount } from '../src/core.ts';
import { TEXTS } from './i18n.js';
import { $, $$, applyTexts, bindLang, bindShare, bindTips, clearHash, esc, fmtNum, initTexts, lang, load, store, t, toast } from '../shared/shell.js';
import { BATTLE_LAYOUT_DEFAULTS, BATTLE_UNI_DEFAULTS, LS_UNI, UNI_HASH, fieldsetsHtml, openDialog, syncUniInputs, uniFieldGroups, uniSummary } from '../shared/uni.js';
import { UNITS_HASH, activeUnitOverrides, initUnits, mountUnitsButton, onUnitsChange, unitsLinkValue } from '../shared/units.js';

var LS_STATE = 'pr0expo.state.v1';
var LS_RUNS = 'pr0expo.runs.v1';
/* battles per encounter for the shown fleet, and per encounter for the optimizer's best few */
var DEFAULT_RUNS = 30;
var OPT_RUNS = 10;
var TECH_LABELS = {109: 'weapons', 110: 'shields', 111: 'armour', 115: 'combustion', 117: 'impulse', 118: 'hyperspace', 134: 'fuel', 124: 'astro'};
var EVENT_LABEL = {Res: 'evRes', Ships: 'evShips', Pirates: 'evPirates', Aliens: 'evAliens', Fast: 'evFast', Slow: 'evSlow', BlackHole: 'evBlackHole', Nothing: 'evNothing'};
var SIZE_LABEL = {Small: 'szSmall', Medium: 'szMedium', Big: 'szBig'};

var S = emptyState();
var U = Object.assign({}, DEFAULT_UNI, BATTLE_LAYOUT_DEFAULTS, BATTLE_UNI_DEFAULTS);
var runs = DEFAULT_RUNS;
/* battles of the shown fleet: {key, outcomes, error}; pending while the worker runs */
var combat = {key: null, outcomes: null, error: null, pending: false};
var combatWorker = null;
var combatTimer = null;
var combatJob = 0;
/* optimizer: worker, running job id, last candidates */
var optWorker = null;
var optJob = 0;
var optRunning = false;
var cands = null;
var empireMsg = null;

/* ---------- helpers ---------- */

function num(n) { return fmtNum(n || 0); }

function dec(v) { return lang() === 'de' ? String(v).replace('.', ',') : String(v); }

/* Short amounts: 1,2 Mio / 633k. */
function short(n) {
  var a = Math.abs(n);
  if (a >= 1e9) return dec(Math.round(n / 1e8) / 10) + (lang() === 'de' ? ' Mrd' : 'B');
  if (a >= 1e6) return dec(Math.round(n / 1e5) / 10) + (lang() === 'de' ? ' Mio' : 'M');
  if (a >= 1e4) return Math.round(n / 1e3) + 'k';
  return num(n);
}

/* Percent of a share: one decimal below 10 %. */
function pct(share) {
  var p = share * 100;
  if (p > 0 && p < 0.1) return dec('<0.1');
  return dec(p < 10 ? Math.round(p * 10) / 10 : Math.round(p));
}

function fmtDur(seconds) {
  seconds = Math.max(0, Math.round(seconds));
  var h = Math.floor(seconds / 3600);
  var m = Math.floor((seconds % 3600) / 60);
  var s = seconds % 60;
  if (h) return h + 'h ' + (m < 10 ? '0' : '') + m + 'm';
  return m + 'm ' + (s < 10 ? '0' : '') + s + 's';
}

function kpi(label, value, sub, cls) {
  return '<div class="kpi ' + (cls || '') + '"><span class="kpi-label">' + esc(label) + '</span>'
    + '<span class="kpi-value">' + esc(value) + '</span>'
    + (sub ? '<span class="kpi-sub">' + esc(sub) + '</span>' : '') + '</div>';
}

/* Flying ships of the active unit catalog. */
function shipIds() {
  var units = activeUnits();
  return units.ships.filter(function (id) { return units.drives[id] && expoPoints(id, units) > 0; });
}

/* "12 GT, 3 SS" with the short names, largest count first. */
function fleetList(fleet, round) {
  var parts = Object.keys(fleet).filter(function (id) { return fleet[id] >= (round ? 0.05 : 1); }).sort(function (a, b) { return Number(a) - Number(b); });
  if (!parts.length) return t('none');
  return parts.map(function (id) {
    var n = fleet[id];
    var shown = round ? (n >= 10 ? num(n) : dec(Math.round(n * 10) / 10)) : num(n);
    return shown + ' ' + elementName(Number(id), lang(), true);
  }).join(', ');
}

function fleetKey(fleet) {
  return Object.keys(fleet).filter(function (id) { return fleet[id] > 0; }).sort().map(function (id) { return id + ':' + fleet[id]; }).join(',');
}

function rates() { return {metal: Number(U.rate_metal) || 1, crystal: Number(U.rate_crystal) || 1}; }

function uniHash() {
  var out = {};
  Object.keys(UNI_HASH).forEach(function (key) { if (U[key] !== undefined) out[UNI_HASH[key]] = Number(U[key]); });
  return out;
}

function persist() {
  store(LS_STATE, S);
  store(LS_UNI, Object.assign({}, load(LS_UNI) || {}, U));
}

/* ---------- inputs ---------- */

function unitGrid(kind, fleet) {
  var units = activeUnits();
  return shipIds().map(function (id) {
    var n = fleet[id] || 0;
    return '<div class="unit' + (n ? ' has' : '') + '"><label class="unit-name" for="' + kind + '-' + id + '"><strong>' + esc(elementName(id, lang())) + '</strong>'
      + '<span>' + esc(t('pointsMeta', {n: dec(expoPoints(id, units))})) + ' · ' + num(units.capacity[id] || 0) + '</span></label>'
      + '<input id="' + kind + '-' + id + '" data-' + kind + '="' + id + '" type="text" inputmode="numeric" autocomplete="off" placeholder="0" value="' + (n ? num(n) : '') + '"></div>';
  }).join('');
}

function buildGrids() {
  $('#fleetGrid').innerHTML = unitGrid('fleet', S.fleet);
  $('#availGrid').innerHTML = unitGrid('avail', S.available);
  $('#techGrid').innerHTML = COMBAT_TECHS.concat(DRIVE_TECHS, [ASTRO]).map(function (id) {
    return '<div class="field"><label for="tech-' + id + '" title="' + esc(t(TECH_LABELS[id])) + '">' + esc(t(TECH_LABELS[id])) + '</label>'
      + '<input id="tech-' + id + '" data-tech="' + id + '" type="number" min="0" max="99" step="1" inputmode="numeric"></div>';
  }).join('');
  var leads = ESCORT_SHIPS.filter(function (id) { return activeUnits().units[id]; });
  $('#leadSel').innerHTML = '<option value="auto">' + esc(t('leadAuto')) + '</option><option value="none">' + esc(t('leadNone')) + '</option>'
    + leads.map(function (id) { return '<option value="' + id + '">' + esc(elementName(id, lang())) + '</option>'; }).join('');
  $('#speedIn').innerHTML = [100, 90, 80, 70, 60, 50, 40, 30, 20, 10].map(function (p) { return '<option value="' + p + '">' + p + ' %</option>'; }).join('');
}

function buildHold() {
  var n = holdBlocks(S);
  var html = '';
  for (var i = 1; i <= n; i++) html += '<option value="' + i + '">' + esc(t('holdOption', {n: dec(stayHours(i, Number(U.expo_hold_multiplier) || 1))})) + '</option>';
  $('#holdIn').innerHTML = html;
  $('#holdIn').value = String(S.hold);
}

function buildPlanets() {
  $('#planetField').hidden = !S.planets.length;
  $('#planetSel').innerHTML = S.planets.map(function (p, i) {
    return '<option value="' + i + '">' + esc(p.name + ' [' + p.coords.join(':') + ']' + (p.moon ? ' ' + t('planetMoon') : '')) + '</option>';
  }).join('');
  var i = planetIndex(S);
  if (i >= 0) $('#planetSel').value = String(i);
}

/* Writes the state into the inputs (except the focused one, to keep what is being typed). */
function syncInputs() {
  var set = function (el, value) { if (el && document.activeElement !== el) { el.value = value; el.classList.remove('invalid'); } };
  set($('#topIn'), S.topPoints ? num(S.topPoints) : '');
  set($('#fromIn'), S.from ? S.from.join(':') : '');
  set($('#targetIn'), S.target ? S.target.join(':') : '');
  set($('#trafficIn'), String(S.traffic));
  set($('#systemsIn'), String(S.systems));
  set($('#speedIn'), String(S.speed));
  $('#nightChk').checked = !!S.night;
  $('#nightRow').hidden = !S.night;
  if (S.night) set($('#nightIn'), S.night);
  $('#holdIn').disabled = !!S.night;
  $('#speedIn').disabled = !!S.night;
  set($('#metalIn'), String(S.metalChance));
  set($('#crystalIn'), String(S.crystalChance));
  set($('#slotsIn'), String(S.slots));
  set($('#runsIn'), String(runs));
  set($('#cargoSel'), S.cargo);
  set($('#leadSel'), String(S.lead));
  $('#probeIn').checked = S.probe;
  $$('[data-fleet]').forEach(function (el) { var n = S.fleet[el.dataset.fleet]; set(el, n ? num(n) : ''); el.closest('.unit').classList.toggle('has', !!n); });
  $$('[data-avail]').forEach(function (el) { var n = S.available[el.dataset.avail]; set(el, n ? num(n) : ''); el.closest('.unit').classList.toggle('has', !!n); });
  $$('[data-tech]').forEach(function (el) { set(el, S.research[el.dataset.tech] != null ? String(S.research[el.dataset.tech]) : ''); });
  $$('#goalSeg [data-goal]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.goal === S.goal)); });
  $('#cargoSel').querySelector('option[value="auto"]').disabled = S.goal === 'cheapest';
  if (S.goal === 'cheapest' && S.cargo === 'auto') $('#cargoSel').value = 'Big';
  buildHold();
  buildPlanets();
}

/* ---------- battles ---------- */

function combatKey() {
  var r = S.research;
  return [fleetKey(S.fleet), r[109] || 0, r[110] || 0, r[111] || 0, runs, U.rate_metal, U.rate_crystal, JSON.stringify(activeUnitOverrides())].join('|');
}

function newCombatWorker() {
  combatWorker = new Worker(new URL('./worker.js', import.meta.url), {type: 'module'});
  combatWorker.onmessage = function (e) {
    var msg = e.data;
    if (msg.id !== combatJob) return;
    combat.pending = false;
    if (msg.type === 'error') combat.error = msg.message;
    else { combat.outcomes = msg.combat; combat.error = null; }
    render();
  };
}

/* Starts the battles of the shown fleet when it changed (debounced, a newer change replaces a running job). */
function scheduleCombat() {
  var key = combatKey();
  if (key === combat.key) return;
  combat = {key: key, outcomes: null, error: null, pending: !!fleetKey(S.fleet)};
  clearTimeout(combatTimer);
  if (!combat.pending) return;
  combatTimer = setTimeout(function () {
    if (!combatWorker) newCombatWorker();
    else if (combatJob) { combatWorker.terminate(); newCombatWorker(); }
    combatJob++;
    combatWorker.postMessage({
      id: combatJob, type: 'combat', fleet: S.fleet, research: S.research, runs: runs,
      settings: {rates: rates()}, trip: {}, units: activeUnitOverrides(), bigShields: !!Number(U.big_shields),
    });
  }, 250);
}

/* ---------- optimizer ---------- */

function plainSettings() {
  var s = expoSettings(S, U);
  delete s.units;
  return s;
}

function plainTrip() {
  var tr = tripInput(S, U);
  delete tr.units;
  return tr;
}

function runOptimizer() {
  var choice = applyShipChoice(perExpedition(S.available, S.slots), S.use);
  var available = choice.available;
  if (!fleetKey(available)) { toast(t('noAvailable')); return; }
  if (optWorker && optRunning) { optWorker.terminate(); optWorker = null; }
  if (!optWorker) {
    optWorker = new Worker(new URL('./worker.js', import.meta.url), {type: 'module'});
    optWorker.onmessage = function (e) {
      var msg = e.data;
      if (msg.id !== optJob) return;
      optRunning = false;
      if (msg.type === 'error') { cands = null; $('#optStatus').textContent = t('noteBattleError', {msg: msg.message}); }
      else { cands = msg.candidates; $('#optStatus').textContent = ''; }
      renderOptimizer();
    };
  }
  optJob++;
  optRunning = true;
  cands = null;
  renderOptimizer();
  optWorker.postMessage({
    id: optJob, type: 'optimize', available: available, fillers: choice.fillers, goal: S.goal, cargo: S.cargo, probe: S.probe, lead: S.lead,
    research: S.research, runs: OPT_RUNS, settings: plainSettings(), trip: plainTrip(), night: nightOptions(S, U), units: activeUnitOverrides(),
    bigShields: !!Number(U.big_shields),
  });
}

function cancelOptimizer() {
  if (optWorker) optWorker.terminate();
  optWorker = null;
  optRunning = false;
  renderOptimizer();
}

/* Chips of the ships at hand: whether the optimizer may use them (escorts: one at most). */
function renderUse() {
  var ids = Object.keys(S.available).filter(function (id) { return S.available[id] > 0 && Number(id) !== 210; });
  $('#useRow').hidden = !ids.length;
  $('#useChips').innerHTML = ids.map(function (id) {
    var on = shipAllowed(id, S.use);
    var title = t(on ? (isEscortShip(id) ? 'useEscort' : 'useFiller') : 'useOff');
    return '<button type="button" data-use="' + id + '" class="' + (on ? 'on' : '') + '" title="' + esc(title) + '" aria-pressed="' + on + '">' + esc(elementName(id, lang())) + '</button>';
  }).join('');
}

function renderOptimizer() {
  renderUse();
  $('#optBtn').disabled = optRunning;
  $('#optCancel').hidden = !optRunning;
  if (optRunning) $('#optStatus').textContent = t('optimizing');
  var astro = S.research[ASTRO] || 0;
  $('#slotsHint').textContent = astro ? t('slotsAstro', {n: expeditionSlots(S)}) : '';
  if (!cands) { $('#cands').innerHTML = ''; return; }
  $('#cands').innerHTML = cands.map(function (c, i) {
    var e = c.evaluation;
    var meta = [t('candPerHour', {n: short(e.perHour)}), t('candValue', {n: short(e.value)}), t('pointsMeta', {n: num(e.points)}), short(e.cargo)];
    var warn = [];
    if (!e.combatKnown) warn.push(t('candNoBattle'));
    if (!c.meetsCap) warn.push(t('candBelowCap'));
    if (!c.meetsCargo) warn.push(t('candNoCargo'));
    return '<div class="cand' + (i === 0 ? ' best' : '') + '"><div class="cand-fleet">' + esc(fleetList(c.fleet)) + '</div>'
      + '<div class="cand-meta">' + esc(meta.join(' · ')) + (warn.length ? ' · <span class="warn">' + esc(warn.join(' · ')) + '</span>' : '') + '</div>'
      + '<button type="button" class="btn small' + (i === 0 ? ' primary' : '') + '" data-take="' + i + '">' + esc(t('take')) + '</button></div>';
  }).join('');
}

/* ---------- render ---------- */

function renderTier() {
  var tier = capTier(S.topPoints);
  $('#tier').textContent = t('tier', {ships: num(tier.ships), res: num(tier.resources)}) + ' · '
    + (tier.next == null ? t('tierTop') : t('tierNext', {n: short(tier.next)}));
}

function noteHtml(list) {
  return list.map(function (n) { return '<div class="note ' + n[0] + '">' + esc(n[1]) + '</div>'; }).join('');
}

function notes(e) {
  var list = [];
  var units = activeUnits();
  if (!fleetKey(S.fleet)) { list.push(['', t('noteNoFleet')]); return list; }
  if (!sendable(S.fleet)) list.push(['err', t('noteOnlyProbes')]);
  var resCap = e.caps.resources;
  if (e.points < resCap) {
    var missing = resCap - e.points;
    list.push(['warn', t('notePoints', {n: num(Math.ceil(missing)), lj: num(Math.ceil(missing / expoPoints(204, units))), gt: num(Math.ceil(missing / expoPoints(203, units)))})]);
    if (e.points >= e.caps.ships) list.push(['', t('noteShipCap')]);
  } else if (e.points - resCap >= expoPoints(203, units)) list.push(['', t('noteOverCap', {n: num(Math.floor(e.points - resCap))})]);
  else list.push(['ok', t('noteCapOk')]);
  var big = e.maxFind.Big;
  if (e.cargo < big) list.push(['warn', t('noteCargo', {n: short(big - e.cargo), gt: num(Math.ceil((big - e.cargo) / (units.capacity[203] || 25000)))})]);
  else if (e.cargo - big >= (units.capacity[203] || 25000)) list.push(['', t('noteCargoOver', {n: short(e.cargo - big)})]);
  list.push(['', t('noteFindable', {list: e.findable.map(function (id) { return elementName(id, lang(), true); }).join(', ')})]);
  if (!S.fleet[210]) list.push(['', t('noteNoProbe')]);
  if (e.depleted > 0) {
    var round1 = function (v) { return dec(Math.round(v * 10) / 10); };
    list.push(['warn', t('noteDepleted', {n: pct(e.depleted), t: round1(e.traffic), w: round1(e.wavesPerDay || 0), h: fmtDur(e.hours * 3600), s: S.slots, o: S.traffic})]);
    var enough = S.night ? 0 : systemsBelowLimit();
    if (enough) list.push(['', t('noteSystems', {n: enough})]);
  }
  if (!S.from) list.push(['', t('noteNoStart')]);
  if (combat.error) list.push(['err', t('noteBattleError', {msg: combat.error})]);
  return list;
}

/* Fewest target systems in turn that keep the own waves below the depletion, 0 when the others alone deplete it. */
function systemsBelowLimit() {
  for (var k = S.systems + 1; k <= 30; k++) if (evaluateState(Object.assign({}, S, {systems: k}), U).depleted === 0) return k;
  return 0;
}

function bar(label, value, target, markers, valueText) {
  var share = target > 0 ? Math.min(1, value / target) : 0;
  return '<div class="bar-row"><span>' + esc(label) + '</span><div class="bar"><i class="' + (value >= target ? 'ok' : '') + '" style="width:' + (share * 100).toFixed(1) + '%"></i>'
    + markers.map(function (m) { return '<b style="left:' + (Math.min(1, m) * 100).toFixed(1) + '%"></b>'; }).join('') + '</div>'
    + '<span class="bar-val">' + esc(valueText) + '</span></div>';
}

function outcomeText(x, e) {
  var home = Math.floor(e.trip.oneWay) * 2 + e.trip.stay;
  if (x.depleted) return t('outDepleted');
  switch (x.type) {
    case 'Res':
      return t('outRes', {m: short(x.resources[0]), k: short(x.resources[1]), d: short(x.resources[2])}) + (x.capped > 0.0005 ? ' · ' + t('outResCapped', {n: pct(x.capped)}) : '');
    case 'Ships':
      return t('outShips', {n: short(x.gain)});
    case 'Pirates':
    case 'Aliens':
      if (x.combat) return t('outCombat', {win: pct(x.combat.win), loss: short(x.loss)}) + (x.combat.wipe > 0 ? ' · ' + t('outCombatWipe', {n: pct(x.combat.wipe)}) : '');
      return combat.pending ? t('outCombatPending') : t('outCombatNone');
    case 'Fast': return t('outFast', {t: fmtDur(home - x.seconds)});
    case 'Slow': return t('outSlow', {t: fmtDur(x.seconds - home)});
    case 'BlackHole': return t('outHole');
    default: return t('outNothing');
  }
}

function renderEvents(e) {
  $('#events thead').innerHTML = '<tr>' + ['colEvent', 'colChance', 'colOutcome', 'colValue'].map(function (h) { return '<th>' + esc(t(h)) + '</th>'; }).join('') + '</tr>';
  var prev = null;
  $('#events tbody').innerHTML = e.events.map(function (x) {
    var label = x.depleted ? t('evDepleted') : t(EVENT_LABEL[x.type] || 'evNothing');
    var size = SIZE_LABEL[x.size] ? '<span class="sz">' + esc(t(SIZE_LABEL[x.size])) + '</span>' : '';
    var net = x.gain - x.loss;
    var cls = [];
    if (x.type !== prev) cls.push('group');
    prev = x.type;
    if (x.loss > 0) cls.push('bad');
    else if (x.gain > 0) cls.push('good');
    var title = x.type === 'Ships' ? ' title="' + esc(fleetList(x.ships, true)) + '"' : '';
    var out = esc(outcomeText(x, e));
    return '<tr class="' + cls.join(' ') + '"' + title + '><td>' + esc(label) + size + '<div class="out-m">' + out + '</div></td><td>' + pct(x.chance) + ' %</td>'
      + '<td class="out">' + out + '</td>'
      + '<td class="' + (net > 0 ? 'pos' : net < 0 ? 'neg' : 'dim') + '">' + (net ? (net > 0 ? '+' : '−') + short(Math.abs(net)) : '–') + '</td></tr>';
  }).join('');
}

function renderFights(e) {
  $('#battlesSub').textContent = t('battlesSub', {n: runs});
  var has = !!fleetKey(S.fleet);
  var html = '';
  ['Pirates', 'Aliens'].forEach(function (kind) {
    ['Small', 'Medium', 'Big'].forEach(function (size) {
      var c = combat.outcomes && combat.outcomes[kind + ':' + size];
      var row = e.events.filter(function (x) { return x.type === kind && x.size === size; })[0];
      var enemy = c ? c.enemy : enemyFleet(kind, size, S.fleet, ENCOUNTERS[kind][size].percent);
      html += '<div class="fight"><h4>' + esc(t(EVENT_LABEL[kind]) + ' ' + t(SIZE_LABEL[size])) + '<span>' + (row ? pct(row.chance) + ' %' : '') + '</span></h4>'
        + '<div><span class="k">' + esc(t('enemy')) + ':</span> <span class="list">' + esc(fleetList(enemy)) + '</span></div>';
      if (c) {
        var loss = c.lostCost[0] / rates().metal + c.lostCost[1] / rates().crystal + c.lostCost[2];
        html += '<div><span class="' + (c.win >= 0.995 ? 'win-ok' : c.win < 0.5 ? 'win-bad' : '') + '">' + esc(t('winLabel')) + ' ' + pct(c.win) + ' %</span>'
          + (c.wipe > 0 ? ' · <span class="win-bad">' + esc(t('wipeLabel')) + ' ' + pct(c.wipe) + ' %</span>' : '') + '</div>'
          + '<div class="loss">' + esc(t('lossLabel')) + ' ' + esc(short(loss)) + (c.lostMax > 0 ? ' <span class="k">(' + esc(t('lossRange', {min: short(c.lostMin), max: short(c.lostMax)})) + ')</span>' : '') + '</div>'
          + '<div><span class="k">' + esc(t('lostShips')) + ':</span> <span class="list">' + esc(Object.keys(c.lost).length ? fleetList(c.lost, true) : t('noLoss')) + '</span></div>';
      } else if (has) {
        html += '<div class="k">' + esc(combat.error ? t('outCombatNone') : t('outCombatPending')) + '</div>';
      }
      html += '</div>';
    });
  });
  $('#fights').innerHTML = html;
  $('#results').classList.toggle('busy', combat.pending);
}

function renderSummary(e) {
  var x = e.expected;
  var row = function (k, v, cls) { return '<span class="k ' + (cls || '') + '">' + esc(k) + '</span><span class="v ' + (cls || '') + '">' + esc(v) + '</span>'; };
  $('#summary').innerHTML = row(t('sumResources'), t('outRes', {m: short(x.resources[0]), k: short(x.resources[1]), d: short(x.resources[2])}))
    + row(t('sumShips'), fleetList(x.ships, true))
    + row(t('sumLost'), fleetList(x.lost, true))
    + row(t('sumGain'), '+' + short(x.gain))
    + row(t('sumLoss'), '−' + short(x.loss))
    + row(t('fuelCost'), '−' + short(x.fuel))
    + row(t('sumNet'), (x.net >= 0 ? '+' : '−') + short(Math.abs(x.net)) + ' ' + t('dse'), 'net');
}

function render() {
  renderTier();
  var e = evaluateState(S, U, combat.key === combatKey() && combat.outcomes ? combat.outcomes : {});
  $('#fleetMeta').textContent = fleetKey(S.fleet) ? t('pointsMeta', {n: num(e.points)}) : '';
  $('#notes').innerHTML = noteHtml(notes(e));
  var noBattle = !e.combatKnown && fleetKey(S.fleet) ? ' · ' + t('candNoBattle') : '';
  $('#hero').innerHTML = kpi(t('perHour'), short(e.perHour), t('perHourSub') + noBattle, 'big')
    + kpi(t('perExpo'), short(e.expected.net), t('perExpoSub', {h: fmtDur(e.hours * 3600)}), 'big')
    + kpi(t('points'), num(e.points), t('pointsSub', {pct: dec(Math.round((e.points / e.caps.resources) * 100))}))
    + kpi(t('cargo'), short(e.cargo), t('cargoSub', {n: short(e.maxFind.Big)}))
    + kpi(t('flight'), fmtDur(e.trip.oneWay), t('flightSub', {t: fmtDur(Math.floor(e.trip.oneWay) * 2 + e.trip.stay)}))
    + kpi(t('fuelCost'), num(e.trip.fuel))
    + kpi(t('fleetValue'), short(e.value), t('dse'));
  $('#bars').innerHTML = bar(t('points'), e.points, e.caps.resources, [e.caps.ships / e.caps.resources], num(e.points) + ' / ' + num(e.caps.resources))
    + bar(t('cargo'), e.cargo, e.maxFind.Big, [e.maxFind.Small / e.maxFind.Big, e.maxFind.Medium / e.maxFind.Big], short(e.cargo) + ' / ' + short(e.maxFind.Big));
  renderNight();
  renderEvents(e);
  renderFights(e);
  renderSummary(e);
  $('#deutChance').textContent = t('deutChance', {n: Math.max(0, 100 - S.metalChance - S.crystalChance)});
  renderOptimizer();
}

/* Night expedition: the hold and speed chosen for the shown fleet and when it is back. */
function renderNight() {
  if (!S.night) { $('#nightInfo').textContent = ''; return; }
  var tr = stateTrip(S.fleet, S, U);
  var back = new Date(tr.back * 1000);
  var time = back.toLocaleString(lang() === 'de' ? 'de-DE' : 'en-GB', {weekday: 'short', hour: '2-digit', minute: '2-digit'});
  $('#nightInfo').textContent = t(tr.reaches ? 'nightBack' : 'nightShort', {time: time, h: dec(stayHours(tr.hold, Number(U.expo_hold_multiplier) || 1)), speed: tr.speed});
}

function update() {
  persist();
  scheduleCombat();
  render();
}

/* ---------- universe settings ---------- */

function buildUniDialog() {
  $('#uniFields').innerHTML = fieldsetsHtml(uniFieldGroups(['groupSpeed', 'groupBattle', 'groupLayout', 'groupDistances'], ['fleet_debris', 'defense_debris', 'moon_factor', 'max_moon_chance']));
}

function syncUniSummary() {
  $('#uniSummary').textContent = uniSummary(U) + ' · ' + t('uniDse', {m: dec(U.rate_metal), k: dec(U.rate_crystal)});
}

function openSettings() {
  syncUniInputs(U);
  openDialog($('#settings'));
}

/* ---------- events ---------- */

function parseCoords(text, parts) {
  var m = String(text).trim().match(parts === 3 ? /^(\d+)\s*:\s*(\d+)\s*:\s*(\d+)$/ : /^(\d+)\s*:\s*(\d+)$/);
  return m ? m.slice(1).map(Number) : null;
}

function bind() {
  $('#topIn').addEventListener('input', function () {
    var n = parseAmount($('#topIn').value);
    $('#topIn').classList.toggle('invalid', isNaN(n));
    S.topPoints = isNaN(n) ? 0 : n;
    update();
  });
  [['#fromIn', 'from', 3], ['#targetIn', 'target', 2]].forEach(function (x) {
    var input = $(x[0]);
    input.addEventListener('input', function () {
      var text = input.value.trim();
      var c = parseCoords(text, x[2]);
      input.classList.toggle('invalid', !!text && !c);
      if (c || !text) { S[x[1]] = c; update(); }
    });
    input.addEventListener('blur', function () { input.value = S[x[1]] ? S[x[1]].join(':') : ''; input.classList.remove('invalid'); });
  });
  $('#holdIn').addEventListener('change', function () { S.hold = Number($('#holdIn').value) || 1; update(); });
  $('#speedIn').addEventListener('change', function () { S.speed = Number($('#speedIn').value) || 100; update(); });
  $('#nightChk').addEventListener('change', function () { S.night = $('#nightChk').checked ? ($('#nightIn').value || '07:00') : null; syncInputs(); update(); });
  $('#nightIn').addEventListener('change', function () { if (/^\d\d:\d\d$/.test($('#nightIn').value)) { S.night = $('#nightIn').value; update(); } });
  $('#cargoSel').addEventListener('change', function () { S.cargo = $('#cargoSel').value; update(); });
  $('#useChips').addEventListener('click', function (e) {
    var b = e.target.closest('[data-use]');
    if (!b) return;
    var id = b.dataset.use;
    S.use[id] = !shipAllowed(id, S.use);
    update();
  });
  $('#leadSel').addEventListener('change', function () { var v = $('#leadSel').value; S.lead = v === 'auto' || v === 'none' ? v : Number(v); update(); });
  $('#probeIn').addEventListener('change', function () { S.probe = $('#probeIn').checked; update(); });
  $('#goalSeg').addEventListener('click', function (e) {
    var b = e.target.closest('[data-goal]');
    if (!b) return;
    S.goal = b.dataset.goal;
    if (S.goal === 'cheapest' && S.cargo === 'auto') S.cargo = 'Big';
    syncInputs();
    update();
  });
  $('#planetSel').addEventListener('change', function () { pickPlanet(S, Number($('#planetSel').value)); syncInputs(); update(); });

  document.addEventListener('input', function (e) {
    var el = e.target;
    if (el.dataset.fleet || el.dataset.avail) {
      var n = parseAmount(el.value);
      el.classList.toggle('invalid', isNaN(n));
      var target = el.dataset.fleet ? S.fleet : S.available;
      var id = el.dataset.fleet || el.dataset.avail;
      if (!isNaN(n) && n > 0) target[id] = n;
      else delete target[id];
      el.closest('.unit').classList.toggle('has', !isNaN(n) && n > 0);
      if (el.dataset.avail) buildPlanets();
      update();
    } else if (el.dataset.tech) {
      var v = el.value === '' ? null : Math.max(0, Math.min(99, parseInt(el.value, 10) || 0));
      if (v == null) delete S.research[el.dataset.tech];
      else S.research[el.dataset.tech] = v;
      if (Number(el.dataset.tech) === ASTRO) buildHold();
      update();
    } else if (el.id === 'trafficIn') {
      S.traffic = Math.max(0, parseInt(el.value, 10) || 0); update();
    } else if (el.id === 'systemsIn') {
      S.systems = Math.max(1, Math.min(99, parseInt(el.value, 10) || 1)); update();
    } else if (el.id === 'slotsIn') {
      S.slots = Math.max(1, Math.min(99, parseInt(el.value, 10) || 1)); update();
    } else if (el.id === 'metalIn' || el.id === 'crystalIn') {
      S = cleanState(Object.assign({}, S, el.id === 'metalIn' ? {metalChance: el.value} : {crystalChance: el.value}));
      update();
    } else if (el.id === 'runsIn') {
      runs = Math.max(1, Math.min(500, parseInt(el.value, 10) || DEFAULT_RUNS));
      store(LS_RUNS, runs);
      update();
    } else if (el.dataset.uni) {
      var u = parseFloat(el.value);
      if (!isNaN(u)) { U[el.dataset.uni] = u; syncUniSummary(); if (el.dataset.uni === 'expo_hold_multiplier') buildHold(); update(); }
    }
  });
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.dataset && el.dataset.uni && el.tagName === 'SELECT') { U[el.dataset.uni] = parseFloat(el.value) || 0; syncUniSummary(); update(); }
  });
  document.addEventListener('focusout', function (e) {
    var el = e.target;
    if (el.dataset && (el.dataset.fleet || el.dataset.avail || el.dataset.tech) || el.id === 'topIn' || el.id === 'metalIn' || el.id === 'crystalIn' || el.id === 'runsIn' || el.id === 'slotsIn' || el.id === 'systemsIn') syncInputs();
  });
  $('#cands').addEventListener('click', function (e) {
    var b = e.target.closest('[data-take]');
    if (!b || !cands) return;
    S.fleet = Object.assign({}, cands[Number(b.dataset.take)].fleet);
    syncInputs();
    update();
    toast(t('taken'));
  });
  $('#optBtn').addEventListener('click', runOptimizer);
  $('#optCancel').addEventListener('click', cancelOptimizer);
  $('#empireIn').addEventListener('input', function () {
    var text = $('#empireIn').value;
    if (!text.trim()) { empireMsg = null; renderEmpireHint(); return; }
    empireMsg = applyEmpire(S, text);
    syncInputs();
    renderEmpireHint();
    update();
  });
  $('#clearFleet').addEventListener('click', function () { S.fleet = {}; syncInputs(); update(); });
  $('#clearAvail').addEventListener('click', function () {
    S.available = {};
    S.planets = [];
    cands = null;
    empireMsg = null;
    $('#empireIn').value = '';
    renderEmpireHint();
    syncInputs();
    update();
  });
  $('#resetBtn').addEventListener('click', function () {
    if (!window.confirm(t('resetConfirm'))) return;
    S = emptyState();
    cands = null;
    empireMsg = null;
    $('#empireIn').value = '';
    renderEmpireHint();
    syncInputs();
    update();
  });
  $('#settingsBtn').addEventListener('click', openSettings);
  $('#uniChip').addEventListener('click', openSettings);
  $('#settings').addEventListener('click', function (e) { if (e.target === e.currentTarget) e.currentTarget.close(); });
  $('#uniReset').addEventListener('click', function () {
    U = Object.assign({}, U, DEFAULT_UNI, BATTLE_LAYOUT_DEFAULTS, BATTLE_UNI_DEFAULTS, {clock_offset: U.clock_offset || 0});
    syncUniInputs(U);
    syncUniSummary();
    buildHold();
    update();
    toast(t('uniReset'));
  });
  bindShare(function () {
    var ids = Object.keys(S.fleet).concat(Object.keys(S.available)).map(Number);
    var units = unitsLinkValue(ids);
    return location.origin + location.pathname + '#' + encodeHash(S, uniHash()) + (units ? '&' + UNITS_HASH + '=' + units : '');
  });
  bindLang(function () {
    buildGrids();
    buildUniDialog();
    syncUniSummary();
    syncInputs();
    renderEmpireHint();
    render();
  });
  window.addEventListener('hashchange', function () {
    if (loadHash()) { buildGrids(); syncInputs(); update(); toast(t('linkLoaded')); }
  });
}

function renderEmpireHint() {
  var hint = $('#empireHint');
  if (!empireMsg) { hint.hidden = true; return; }
  hint.hidden = false;
  hint.className = 'hint ' + (empireMsg.ok ? 'ok' : 'err');
  hint.textContent = empireMsg.ok ? t('empireOk', {n: empireMsg.planets, research: empireMsg.research ? t('empireResearch') : ''}) : t('empireNone');
}

/* A share link (from the hub or another player) replaces the inputs it carries. */
function loadHash() {
  var hash = location.hash.replace(/^#/, '');
  if (!hash) return false;
  var params = new URLSearchParams(hash);
  var uo = params.get(UNITS_HASH);
  if (uo) initUnits(uo);
  if (!applyHash(S, hash)) return false;
  Object.keys(UNI_HASH).forEach(function (key) {
    var v = params.get(UNI_HASH[key]);
    if (v != null && !isNaN(parseFloat(v))) U[key] = parseFloat(v);
  });
  clearHash();
  syncUniSummary();
  return true;
}

function init() {
  initTexts(TEXTS);
  applyTexts();
  U = Object.assign({}, DEFAULT_UNI, BATTLE_LAYOUT_DEFAULTS, BATTLE_UNI_DEFAULTS, load(LS_UNI) || {});
  runs = Math.max(1, Math.min(500, Number(load(LS_RUNS)) || DEFAULT_RUNS));
  initUnits(null);
  onUnitsChange(function () { buildGrids(); syncInputs(); combat.key = null; update(); });
  S = cleanState(load(LS_STATE));
  var fromLink = loadHash();
  buildGrids();
  buildUniDialog();
  syncUniSummary();
  mountUnitsButton();
  bind();
  bindTips();
  syncInputs();
  update();
  if (fromLink) toast(t('linkLoaded'));
}

init();
