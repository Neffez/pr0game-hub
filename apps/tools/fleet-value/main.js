/* Fleet value calculator UI. Values, pasted pages and share link in ../src/fleetValue.ts. */
import {
  MAX_FLEETS,
  MAX_NAME,
  applyHash,
  cleanRate,
  cleanState,
  empireFleets,
  emptyFleet,
  emptyState,
  encodeHash,
  fleetValue,
  fromFleetPage,
  isPageSource,
  isShip,
  lostAmounts,
  parsePaste,
  parseRate,
  relabelEmpireFleets,
  unitValue,
} from '../src/fleetValue.ts';
import { elementLabel, parseAmount } from '../src/core.ts';
import { activeUnits } from '@pr0hub/core/units';
import { TEXTS } from './i18n.js';
import { $, $$, applyTexts, bindLang, bindShare, bindTips, clearHash, esc, fmtNum, initTexts, lang, load, store, t, toast } from '../shared/shell.js';
import { BATTLE_UNI_DEFAULTS, LS_UNI } from '../shared/uni.js';
import { UNITS_HASH, initUnits, mountUnitsButton, onUnitsChange, unitsLinkValue } from '../shared/units.js';

var LS_STATE = 'pr0fleetvalue.state.v1';

var S = emptyState();
/* metal and crystal per deuterium, shared with the other tools (rate_metal / rate_crystal of the universe settings) */
var R = cleanRate({m: BATTLE_UNI_DEFAULTS.rate_metal, k: BATTLE_UNI_DEFAULTS.rate_crystal});

/* ---------- helpers ---------- */

function num(n) { return fmtNum(n || 0); }

function dec(x, digits) {
  return x.toLocaleString(lang() === 'de' ? 'de-DE' : 'en-GB', {maximumFractionDigits: digits == null ? 2 : digits});
}

function pct(x) { return dec(x * 100, 1) + ' %'; }

function kpi(label, value, sub, cls) {
  return '<div class="kpi ' + (cls || '') + '"><span class="kpi-label">' + esc(label) + '</span>'
    + '<span class="kpi-value">' + esc(value) + '</span>'
    + (sub ? '<span class="kpi-sub">' + esc(sub) + '</span>' : '') + '</div>';
}

function fleetName(f, i) { return f.name || t('fleetN', {n: i + 1}); }
function sideLabel(side) { return side ? t(side) : ''; }
function active() { return S.fleets[S.active]; }

function loadRate() {
  var u = load(LS_UNI) || {};
  R = cleanRate({m: u.rate_metal != null ? u.rate_metal : BATTLE_UNI_DEFAULTS.rate_metal, k: u.rate_crystal != null ? u.rate_crystal : BATTLE_UNI_DEFAULTS.rate_crystal});
}

function persist() {
  store(LS_STATE, S);
  store(LS_UNI, Object.assign({}, load(LS_UNI) || {}, {rate_metal: R.m, rate_crystal: R.k}));
}

/* ---------- inputs ---------- */

function unitGrid(ids) {
  var f = active();
  return ids.map(function (id) {
    var n = f.ships[id] || 0;
    var v = unitValue(id, R);
    return '<div class="unit' + (n ? ' has' : '') + '"><label class="unit-name" for="unit-' + id + '"><strong>' + esc(elementLabel(id, lang())) + '</strong>'
      + '<span>' + esc(t('unitMeta', {n: v ? num(v.dse) : '0'})) + '</span></label>'
      + '<input id="unit-' + id + '" data-unit="' + id + '" type="text" inputmode="numeric" autocomplete="off" placeholder="0" value="' + (n ? num(n) : '') + '"></div>';
  }).join('');
}

function buildFleet() {
  var units = activeUnits();
  $('#fleetSel').innerHTML = S.fleets.map(function (f, i) {
    var side = sideLabel(f.side);
    return '<option value="' + i + '"' + (i === S.active ? ' selected' : '') + '>' + esc(fleetName(f, i) + (side ? ' · ' + side : '')) + '</option>';
  }).join('');
  $('#addFleet').disabled = S.fleets.length >= MAX_FLEETS;
  $('#removeFleet').disabled = S.fleets.length < 2;
  $('#defenseIn').checked = S.defense;
  $('#shipGrid').innerHTML = unitGrid(units.ships);
  $('#defenseBox').hidden = !S.defense;
  $('#defenseGrid').innerHTML = S.defense ? unitGrid(units.defense) : '';
  syncInputs();
}

/* Writes the state into the inputs (except the focused one, to keep what is being typed). */
function syncInputs() {
  var set = function (el, value) { if (el && document.activeElement !== el) { el.value = value; el.classList.remove('invalid'); } };
  set($('#rateM'), dec(R.m, 4));
  set($('#rateK'), dec(R.k, 4));
  set($('#fleetName'), active().name);
  $('#fleetName').placeholder = t('fleetN', {n: S.active + 1});
  $$('[data-unit]').forEach(function (el) { var n = active().ships[Number(el.dataset.unit)]; set(el, n ? num(n) : ''); });
}

/* ---------- render ---------- */

function render() {
  var f = active();
  var v = fleetValue(f.ships, R, S.defense);
  var battle = !!f.end;
  var after = battle ? fleetValue(f.end, R, S.defense) : null;
  var lost = battle ? fleetValue(lostAmounts(f), R, S.defense) : null;

  $('#rateHint').textContent = t('rateHint', {m: dec(R.m, 4), k: dec(R.k, 4)});
  var side = sideLabel(f.side);
  $('#resultTitle').textContent = fleetName(f, S.active) + (side ? ' · ' + side : '');
  $('#fleetMeta').textContent = v.amount ? t('units', {n: num(v.amount)}) : '';

  $$('[data-unit]').forEach(function (el) { el.closest('.unit').classList.toggle('has', (f.ships[Number(el.dataset.unit)] || 0) > 0); });

  var notes = [];
  if (!v.rows.length) notes.push(['', t('noteEmpty')]);
  if (!S.defense) {
    var hidden = fleetValue(f.ships, R, true).defense;
    if (hidden.dse > 0) notes.push(['', t('noteDefense', {n: num(hidden.dse)})]);
  }
  $('#notes').innerHTML = notes.map(function (n) { return '<div class="note ' + n[0] + '">' + esc(n[1]) + '</div>'; }).join('');

  var ready = v.rows.length > 0;
  $('#hero').hidden = !ready;
  $('#tableWrap').hidden = !ready;
  if (ready) {
    var sub = t('valueSub', {n: num(v.amount)}) + (v.defense.dse > 0 ? ' · ' + t('shipsPart', {n: num(v.ships.dse)}) : '');
    var hero = kpi(t('value'), num(v.dse) + ' ' + t('dse'), sub, 'big');
    if (battle) {
      hero += kpi(t('after'), num(after.dse) + ' ' + t('dse'), t('valueSub', {n: num(after.amount)}))
        + kpi(t('lost'), num(lost.dse) + ' ' + t('dse'), t('lostSub', {pct: pct(v.dse ? lost.dse / v.dse : 0)}), 'neg');
    }
    hero += kpi(t('metal'), num(v.m)) + kpi(t('crystal'), num(v.k)) + kpi(t('deuterium'), num(v.d));
    $('#hero').innerHTML = hero;

    var lostBy = {};
    if (battle) lost.rows.forEach(function (r) { lostBy[r.id] = r; });
    var cols = ['colUnit', 'colAmount', 'colEach', 'colValue', 'colShare'].concat(battle ? ['colLost', 'colLostValue'] : []);
    $('#table thead').innerHTML = '<tr>' + cols.map(function (h) { return '<th>' + esc(t(h)) + '</th>'; }).join('') + '</tr>';
    $('#table tbody').innerHTML = v.rows.map(function (r) {
      var l = lostBy[r.id];
      return '<tr><td class="name">' + esc(elementLabel(r.id, lang())) + '</td><td>' + num(r.amount) + '</td>'
        + '<td>' + num(r.unit.dse) + '</td><td>' + num(r.dse) + '</td><td class="dim">' + esc(pct(v.dse ? r.dse / v.dse : 0)) + '</td>'
        + (battle ? '<td class="' + (l ? 'neg' : 'dim') + '">' + num(l ? l.amount : 0) + '</td><td class="' + (l ? 'neg' : 'dim') + '">' + num(l ? l.dse : 0) + '</td>' : '')
        + '</tr>';
    }).join('');
  }

  renderOverview();
}

function renderOverview() {
  $('#overviewCard').hidden = S.fleets.length < 2;
  if (S.fleets.length < 2) return;
  var battle = S.fleets.some(function (f) { return f.end; });
  var cols = ['colFleet', 'colValue'].concat(battle ? ['colAfter', 'colLostValue'] : []);
  $('#overview thead').innerHTML = '<tr>' + cols.map(function (h) { return '<th>' + esc(t(h)) + '</th>'; }).join('') + '</tr>';
  var sums = {};
  var add = function (key, label, v, a, l) {
    var s = sums[key] || (sums[key] = {label: label, v: 0, a: 0, l: 0});
    s.v += v; s.a += a; s.l += l;
  };
  var row = function (label, sub, v, a, l, attrs) {
    return '<tr' + attrs + '><td class="name">' + esc(label) + (sub ? '<span class="side-tag">' + esc(sub) + '</span>' : '') + '</td><td>' + num(v) + '</td>'
      + (battle ? '<td>' + num(a) + '</td><td class="' + (l ? 'neg' : 'dim') + '">' + num(l) + '</td>' : '') + '</tr>';
  };
  var html = S.fleets.map(function (f, i) {
    var v = fleetValue(f.ships, R, S.defense).dse;
    var a = f.end ? fleetValue(f.end, R, S.defense).dse : v;
    var l = f.end ? fleetValue(lostAmounts(f), R, S.defense).dse : 0;
    if (f.side) add(f.side, t('sumSide', {side: t(f.side)}), v, a, l);
    add('all', t('sumAll'), v, a, l);
    return row(fleetName(f, i), sideLabel(f.side), v, a, l, ' data-fleet="' + i + '"' + (i === S.active ? ' class="active"' : ''));
  }).join('');
  var keys = ['attacker', 'defender'].filter(function (k) { return sums[k]; });
  if (!keys.length) keys = ['all'];
  html += keys.map(function (k) { var s = sums[k]; return row(s.label, '', s.v, s.a, s.l, ' class="sum"'); }).join('');
  $('#overview tbody').innerHTML = html;
}

function update() {
  persist();
  render();
}

function selectFleet(i) {
  S.active = Math.max(0, Math.min(S.fleets.length - 1, i));
  buildFleet();
  update();
}

/* ---------- paste ---------- */

function setPasteHint(text, cls) {
  var hint = $('#pasteHint');
  hint.hidden = !text;
  hint.className = 'hint ' + (cls || '');
  hint.textContent = text || '';
}

function takeFleets(fleets, message) {
  S.fleets = fleets.length ? fleets : [emptyFleet()];
  S.active = 0;
  $('#pasteIn').value = '';
  setPasteHint('');
  buildFleet();
  update();
  toast(message);
}

var pasteSeq = 0;

function onPaste() {
  var text = $('#pasteIn').value;
  var seq = ++pasteSeq;
  if (!text.trim()) { setPasteHint(''); return; }
  if (!isPageSource(text)) { takePaste(parsePaste(text)); return; }
  /* page source: the HTML parser is only loaded now */
  setPasteHint(t('pasteReading'));
  import('@pr0hub/core/fleetPages').then(function (mod) {
    if (seq !== pasteSeq) return;
    takePaste(fromFleetPage(mod.parseFleetPage(text)));
  }, function () {
    if (seq === pasteSeq) setPasteHint(t('pasteNone'), 'err');
  });
}

function takePaste(r) {
  if (r.kind === 'report') return takeFleets(r.fleets, t('pasteReport', {n: r.fleets.length}));
  if (r.kind === 'fleets') return takeFleets(r.fleets, r.fleets.length > 1 ? t('pasteFleets', {n: r.fleets.length}) : t('pasteFleet'));
  if (r.kind === 'spy') {
    if (!r.fleets.length) { setPasteHint(t(r.seen ? 'pasteSpyEmpty' : 'pasteSpyHidden'), 'err'); return; }
    /* only defense in sight: count it, else the fleets would be worth nothing */
    if (!r.fleets.some(function (f) { return Object.keys(f.ships).some(function (id) { return isShip(Number(id)); }); })) S.defense = true;
    return takeFleets(r.fleets, r.fleets.length > 1 ? t('pasteSpies', {n: r.fleets.length}) : t('pasteSpy'));
  }
  if (r.kind === 'empire') {
    var fleets = empireFleets(r.planets, r.flying, {moon: t('moon'), flying: t('flying')});
    if (!fleets.length) { setPasteHint(t('pasteEmpty'), 'err'); return; }
    return takeFleets(fleets, t('pasteEmpire', {n: fleets.length}));
  }
  if (r.kind === 'market') {
    if (r.rate.m) R.m = r.rate.m;
    if (r.rate.k) R.k = r.rate.k;
    $('#pasteIn').value = '';
    setPasteHint('');
    buildFleet();
    update();
    toast(t(r.exact ? 'pasteMarketExact' : 'pasteMarket'));
    return;
  }
  setPasteHint(t('pasteNone'), 'err');
}

/* ---------- events ---------- */

function bindRate(id, key) {
  $(id).addEventListener('input', function () {
    var el = $(id);
    var v = parseRate(el.value);
    el.classList.toggle('invalid', isNaN(v));
    if (isNaN(v)) return;
    R[key] = v;
    $$('[data-unit]').forEach(function (input) {
      var u = unitValue(Number(input.dataset.unit), R);
      input.closest('.unit').querySelector('.unit-name span').textContent = t('unitMeta', {n: u ? num(u.dse) : '0'});
    });
    update();
  });
}

function bind() {
  bindRate('#rateM', 'm');
  bindRate('#rateK', 'k');
  $('#pasteIn').addEventListener('input', onPaste);
  $('.layout').addEventListener('input', function (e) {
    var el = e.target;
    if (!el.dataset || !el.dataset.unit) return;
    var v = parseAmount(el.value);
    el.classList.toggle('invalid', isNaN(v));
    var id = Number(el.dataset.unit);
    var f = active();
    if (isNaN(v) || !v) delete f.ships[id];
    else f.ships[id] = v;
    update();
  });
  $('#fleetName').addEventListener('input', function () {
    active().name = $('#fleetName').value.slice(0, MAX_NAME);
    var opt = $('#fleetSel').options[S.active];
    var side = sideLabel(active().side);
    if (opt) opt.textContent = fleetName(active(), S.active) + (side ? ' · ' + side : '');
    update();
  });
  $('#fleetSel').addEventListener('change', function () { selectFleet(Number($('#fleetSel').value)); });
  $('#overview').addEventListener('click', function (e) {
    var tr = e.target.closest('[data-fleet]');
    if (tr) selectFleet(Number(tr.dataset.fleet));
  });
  $('#addFleet').addEventListener('click', function () {
    if (S.fleets.length >= MAX_FLEETS) return;
    S.fleets.push(emptyFleet());
    selectFleet(S.fleets.length - 1);
    $('#fleetName').focus();
  });
  $('#removeFleet').addEventListener('click', function () {
    if (S.fleets.length < 2) return;
    S.fleets.splice(S.active, 1);
    selectFleet(Math.min(S.active, S.fleets.length - 1));
  });
  $('#clearFleet').addEventListener('click', function () {
    var f = active();
    f.ships = {};
    f.end = null;
    buildFleet();
    update();
  });
  $('#defenseIn').addEventListener('change', function () {
    S.defense = $('#defenseIn').checked;
    buildFleet();
    update();
  });
  document.addEventListener('focusout', function (e) {
    var el = e.target;
    if (el.id === 'rateM' || el.id === 'rateK' || (el.dataset && el.dataset.unit)) syncInputs();
  });
  $('#resetBtn').addEventListener('click', function () {
    if (!window.confirm(t('resetConfirm'))) return;
    S = emptyState();
    buildFleet();
    update();
  });
  bindShare(function () {
    var units = unitsLinkValue(Object.keys(S.fleets.reduce(function (all, f) { return Object.assign(all, f.ships); }, {})));
    return location.origin + location.pathname + '#' + encodeHash(S, R) + (units ? '&' + UNITS_HASH + '=' + units : '');
  });
  bindLang(function () {
    relabel();
    buildFleet();
    render();
  });
  onUnitsChange(function () { buildFleet(); render(); });
  window.addEventListener('hashchange', function () {
    if (loadHash()) { relabel(); buildFleet(); update(); toast(t('linkLoaded')); }
  });
}

/* Fleets of an empire page carry "in flight" and "moon" in the language they were pasted in: follow the current one. */
function relabel() {
  var others = Object.keys(TEXTS).filter(function (l) { return l !== lang(); }).map(function (l) {
    return {moon: TEXTS[l].moon, flying: TEXTS[l].flying};
  });
  relabelEmpireFleets(S.fleets, others, {moon: t('moon'), flying: t('flying')});
}

/* A share link replaces the fleets and the rate it carries. */
function loadHash() {
  var hash = location.hash.replace(/^#/, '');
  if (!hash) return false;
  var state = cleanState(S);
  var r = applyHash(state, hash);
  if (!r) return false;
  var uo = new URLSearchParams(hash).get(UNITS_HASH);
  if (uo) initUnits(uo);
  S = state;
  if (r.rate.m) R.m = r.rate.m;
  if (r.rate.k) R.k = r.rate.k;
  clearHash();
  return true;
}

function init() {
  initTexts(TEXTS);
  applyTexts();
  initUnits(null);
  loadRate();
  S = cleanState(load(LS_STATE));
  var fromLink = loadHash();
  relabel();
  mountUnitsButton();
  buildFleet();
  bind();
  bindTips();
  update();
  if (fromLink) toast(t('linkLoaded'));
}

/* isShip keeps the import list honest for the defense split in the table */
void isShip;

init();
