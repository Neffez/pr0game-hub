/* Battle report charts UI: the biggest singles (one player won alone) and albums (ACS) of the public battle hall from
   the hub's public API. State, numbers and the image in ../src/battleCharts.ts. */
import {
  API_BASE,
  IMAGE_WIDTH,
  SPACE_FONTS,
  applyHash,
  chartUrl,
  cleanState,
  debrisTotal,
  drawBackground,
  drawChart,
  emptyState,
  encodeHash,
  fleetRows,
  getJson,
  lootTotal,
  podiumOrder,
  sideTone,
  uniName,
} from '../src/battleCharts.ts';
import { TEXTS } from './i18n.js';
import { $, $$, applyTexts, bindLang, bindShare, bindTips, clearHash, esc, fmtNum, initTexts, lang, load, store, t, theme, toast } from '../shared/shell.js';

var LS_STATE = 'pr0kbcharts.state.v1';
/* the image with its footer (address and source): the last choice, default on */
var LS_IMAGE_SOURCE = 'pr0kbcharts.imageSource.v1';
var imageSource = true;

var S = emptyState();
/* universes of the hub with a public battle hall; null while loading */
var universes = null;
/* the chart shown, its loading state ('loading', 'ready', 'error') and the rank whose report is open */
var chart = null;
var status = 'loading';
var openRank = 1;
/* answers of an older request are dropped */
var requestId = 0;
/* the last exported image */
var image = null;

/* ---------- helpers ---------- */

function num(n) { return fmtNum(n || 0); }
function locale() { return lang() === 'de' ? 'de-DE' : 'en-GB'; }

function dateText(epoch) {
  return new Date(epoch * 1000).toLocaleString(locale(), {day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'});
}

function dec(x, digits) { return x.toLocaleString(locale(), {maximumFractionDigits: digits}); }

function kpi(label, value, sub, cls) {
  return '<div class="kpi ' + (cls || '') + '"><span class="kpi-label">' + esc(label) + '</span>'
    + '<span class="kpi-value">' + esc(value) + '</span>'
    + (sub ? '<span class="kpi-sub">' + esc(sub) + '</span>' : '') + '</div>';
}

function unitName(id) {
  var n = chart && chart.unitNames[id];
  return n ? n[lang()] : '#' + id;
}

/* Names of one side, green for the winner and red for the loser like the game's battle hall. */
function sideHtml(entry, side) {
  var list = side === 'attacker' ? entry.attackers : entry.defenders;
  var html = list.length ? list.map(esc).join(' <span class="amp">&amp;</span> ') : '–';
  return '<span class="side ' + sideTone(entry.winner, side) + '">' + html + '</span>';
}

function persist() { store(LS_STATE, S); }

function selectedUni() {
  if (!universes || !universes.length) return '';
  var found = universes.filter(function (u) { return u.key === S.uni; })[0];
  return (found || universes[0]).key;
}

/* ---------- loading ---------- */

function loadUniverses() {
  universes = null;
  status = 'loading';
  render();
  getJson(API_BASE).then(function (res) {
    universes = res.universes;
    buildUniverses();
    if (!universes.length) {
      status = 'ready';
      chart = null;
      render();
      return;
    }
    loadChart();
  }, function () {
    universes = [];
    status = 'error';
    render();
  });
}

function loadChart() {
  var uni = selectedUni();
  if (!uni) return;
  var id = ++requestId;
  status = 'loading';
  render();
  getJson(chartUrl(S, uni)).then(function (res) {
    if (id !== requestId) return;
    chart = res;
    status = 'ready';
    if (!chart.entries.some(function (e) { return e.rank === openRank; })) openRank = 1;
    render();
  }, function () {
    if (id !== requestId) return;
    status = 'error';
    render();
  });
}

/* ---------- render ---------- */

function buildUniverses() {
  var sel = $('#uniSel');
  var list = universes || [];
  sel.innerHTML = list.map(function (u) {
    return '<option value="' + esc(u.key) + '">' + esc(uniName(u, t) + (u.endedAt ? ' (' + t('ended') + ')' : '')) + '</option>';
  }).join('');
  sel.value = selectedUni();
  sel.disabled = list.length < 2;
}

function renderControls() {
  $$('#kindSeg [data-kind]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.kind === S.kind)); });
  $('#drawsIn').checked = S.draws;
  $$('#topSeg [data-top]').forEach(function (b) { b.setAttribute('aria-pressed', String(Number(b.dataset.top) === S.top)); });
  $$('#periodSeg [data-period]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.period === S.period)); });
  $$('#topSeg [data-top]').forEach(function (b) { b.textContent = t('top', {n: b.dataset.top}); });
}

function render() {
  renderControls();
  var notes = [];
  if (status === 'loading') notes.push(['', t('loading')]);
  else if (status === 'error') notes.push(['err', t('errLoad')]);
  else if (universes && !universes.length) notes.push(['', t('noUniverses')]);
  else if (chart && !chart.entries.length) notes.push(['', t('empty')]);
  $('#notes').innerHTML = notes.map(function (n) {
    return '<div class="note ' + n[0] + '">' + esc(n[1])
      + (n[0] === 'err' ? ' <button type="button" class="link-btn" id="retryBtn">' + esc(t('retry')) + '</button>' : '') + '</div>';
  }).join('');

  var ready = status === 'ready' && chart && chart.entries.length > 0;
  var uni = universes && universes.filter(function (u) { return u.key === selectedUni(); })[0];
  $('#chartMeta').innerHTML = chart && status !== 'error' ? [
    chart.updatedAt ? esc(t('asOf', {date: dateText(chart.updatedAt)})) : '',
    uni ? esc(t('battles', {n: num(uni.battles)})) : '',
    ready && chart.top <= 3 ? esc(t('pickHint')) : '',
  ].filter(Boolean).map(function (s) { return '<span>' + s + '</span>'; }).join('') : '';

  $('#imageBtn').disabled = !ready;
  $('#chart').innerHTML = ready ? (chart.top <= 3 ? podiumHtml(chart.entries) : listHtml(chart.entries)) : '';
  var podium = ready && chart.top <= 3;
  var open = ready && chart.entries.filter(function (e) { return e.rank === openRank; })[0];
  $('#detailsCard').hidden = !(podium && open);
  $('#details').innerHTML = podium && open ? detailsHtml(open) : '';
}

function podiumHtml(entries) {
  var order = podiumOrder(entries);
  return '<div class="podium">' + order.map(function (e) {
    return '<button type="button" class="place r' + e.rank + (order.length === 1 ? ' solo' : '') + '" data-rank="' + e.rank + '" aria-pressed="' + (e.rank === openRank) + '">'
      + '<span class="place-card">'
      + '<span class="place-names">' + sideHtml(e, 'attacker') + '</span>'
      + '<span class="vs">' + esc(t('vs')) + '</span>'
      + '<span class="place-names">' + sideHtml(e, 'defender') + '</span>'
      + '<span class="place-units mono">' + esc(num(e.units)) + '</span>'
      + '<span class="place-label">' + esc(t('units')) + '</span>'
      + (e.time ? '<span class="place-date">' + esc(dateText(e.time)) + '</span>' : '')
      + '</span>'
      + '<span class="pedestal" aria-hidden="true">' + e.rank + '</span>'
      + '</button>';
  }).join('') + '</div>';
}

function listHtml(entries) {
  return '<ol class="chart-list">' + entries.map(function (e) {
    var open = e.rank === openRank;
    var meta = [e.time ? dateText(e.time) : '', e.report ? t('imgLosses', {a: num(e.report.lost.attacker), d: num(e.report.lost.defender)}) : ''].filter(Boolean).join(' · ');
    return '<li class="row r' + e.rank + (open ? ' open' : '') + '">'
      + '<button type="button" class="row-head" data-rank="' + e.rank + '" aria-expanded="' + open + '">'
      + '<span class="badge r' + e.rank + '">' + e.rank + '</span>'
      + '<span class="row-main"><span class="row-names">' + sideHtml(e, 'attacker') + ' <span class="vs">' + esc(t('vs')) + '</span> ' + sideHtml(e, 'defender') + '</span>'
      + (meta ? '<span class="row-meta">' + esc(meta) + '</span>' : '') + '</span>'
      + '<span class="row-units">' + esc(num(e.units)) + '<small>' + esc(t('units')) + '</small></span>'
      + '</button>'
      + (open ? '<div class="row-body details">' + detailsHtml(e) + '</div>' : '')
      + '</li>';
  }).join('') + '</ol>';
}

/* The battle report of a place: key figures and the fleets of both sides (no coordinates, no research). */
function detailsHtml(e) {
  var head = '<div class="det-head"><strong>#' + e.rank + '</strong><span class="det-names">' + sideHtml(e, 'attacker')
    + ' <span class="vs">' + esc(t('vs')) + '</span> ' + sideHtml(e, 'defender') + '</span><span class="spacer"></span>'
    + (e.url ? '<a href="' + esc(e.url) + '" target="_blank" rel="noopener">' + esc(t('openReport')) + ' ↗</a>' : '') + '</div>';
  var r = e.report;
  if (!r) {
    var why = e.reportStatus === 'gone' ? 'reportGone' : e.reportStatus === 'lost' ? 'reportLost' : 'reportPending';
    return head + '<div class="hero">' + kpi(t('units'), num(e.units), e.time ? dateText(e.time) : '', 'big')
      + (e.winner ? kpi(t('outcome'), t('win_' + e.winner), '', 'text') : '') + '</div>'
      + '<div class="notes" style="margin-top:12px"><div class="note">' + esc(t(why)) + '</div></div>';
  }
  var moon = r.moonDestruction ? kpi(t('moonDestruction'), '–')
    : r.moonChance != null ? kpi(t('moonChance'), dec(r.moonChance, 1) + ' %', r.moonCreated ? t('moonCreated') : t('moonNone')) : '';
  var hero = '<div class="hero">'
    + kpi(t('units'), num(e.units), e.time ? dateText(e.time) : '', 'big')
    + (e.winner ? kpi(t('outcome'), t('win_' + e.winner), '', 'text') : '')
    + kpi(t('lostAttacker'), num(r.lost.attacker))
    + kpi(t('lostDefender'), num(r.lost.defender))
    + kpi(t('debris'), num(debrisTotal(r)), t('debrisSub', {m: num(r.debris.metal), k: num(r.debris.crystal)}))
    + (lootTotal(r) > 0 ? kpi(t('loot'), num(lootTotal(r)), t('lootSub', {m: num(r.loot.metal), k: num(r.loot.crystal), d: num(r.loot.deuterium)})) : '')
    + moon
    + '</div>';
  var sides = ['attacker', 'defender'].map(function (side) {
    var fleets = r.fleets.filter(function (f) { return f.side === side; });
    return '<div class="fleet-side"><h3>' + esc(t(side + 's')) + '</h3>' + fleets.map(fleetHtml).join('') + '</div>';
  }).join('');
  return head + hero + '<div class="fleets">' + sides + '</div>';
}

function fleetHtml(f) {
  var rows = fleetRows(f);
  var withRepair = rows.some(function (u) { return u.repaired > 0; });
  if (!rows.length) return '<div class="fleet"><div class="fleet-name">' + esc(f.name) + '</div><p class="none">' + esc(t('destroyed')) + '</p></div>';
  return '<div class="fleet"><div class="fleet-name">' + esc(f.name) + '</div><div class="table-wrap"><table>'
    + '<thead><tr><th>' + esc(t('unit')) + '</th><th>' + esc(t('before')) + '</th><th>' + esc(t('after')) + '</th>'
    + (withRepair ? '<th>' + esc(t('repaired')) + '</th>' : '') + '<th>' + esc(t('lost')) + '</th></tr></thead><tbody>'
    + rows.map(function (u) {
      return '<tr><td class="name">' + esc(unitName(u.id)) + '</td><td>' + num(u.before) + '</td><td>' + num(u.after) + '</td>'
        + (withRepair ? '<td>' + (u.repaired ? num(u.repaired) : '<span class="dim">–</span>') + '</td>' : '')
        + '<td' + (u.lost ? ' class="neg"' : '') + '>' + (u.lost ? num(u.lost) : '<span class="dim">–</span>') + '</td></tr>';
    }).join('')
    + '</tbody></table></div></div>';
}

/* ---------- image ---------- */

function imageName() {
  return chart.kind + '-charts-' + chart.universe.key + '-top' + chart.top + '-' + chart.period + '.png';
}

/* The chart drawn at twice the size for sharp text in the page's style; resolves with the PNG. */
function buildImage() {
  var style = theme();
  var fonts = !document.fonts ? Promise.resolve()
    : Promise.all((style === 'space' ? SPACE_FONTS : []).map(function (f) { return document.fonts.load(f); }))
      .then(function () { return document.fonts.ready; }).catch(function () {});
  return fonts.then(function () {
    var canvas = document.createElement('canvas');
    var ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) throw new Error('canvas');
    var opts = {t: t, num: num, date: dateText, site: location.host + location.pathname, source: imageSource, style: style};
    var height = Math.ceil(drawChart(ctx, chart, opts, false));
    canvas.width = IMAGE_WIDTH * 2;
    canvas.height = height * 2;
    ctx.scale(2, 2);
    drawBackground(ctx, height, style);
    drawChart(ctx, chart, opts, true);
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) { if (blob) resolve(blob); else reject(new Error('blob')); }, 'image/png');
    });
  });
}

function openImage() {
  if (!chart || !chart.entries.length) return;
  var dlg = $('#imageDialog');
  $('#imageSourceIn').checked = imageSource;
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  renderImage();
}

/* (Re)creates the image of the dialog; an older build that ends later is dropped. */
var imageBuild = 0;
function renderImage() {
  var preview = $('#imagePreview');
  var id = ++imageBuild;
  preview.innerHTML = '<p class="hint">' + esc(t('imageBusy')) + '</p>';
  $('#downloadImage').disabled = true;
  $('#copyImage').disabled = true;
  $('#shareImage').disabled = true;
  buildImage().then(function (blob) {
    if (id !== imageBuild) return;
    $('#copyImage').disabled = false;
    $('#shareImage').disabled = false;
    if (image) URL.revokeObjectURL(image.url);
    image = {blob: blob, url: URL.createObjectURL(blob), name: imageName()};
    preview.innerHTML = '<img alt="" src="' + image.url + '">';
    $('#downloadImage').disabled = false;
    var file = new File([blob], image.name, {type: 'image/png'});
    $('#shareImage').hidden = !(navigator.canShare && navigator.canShare({files: [file]}));
    $('#copyImage').hidden = !(navigator.clipboard && navigator.clipboard.write && window.ClipboardItem);
  }, function () {
    if (id !== imageBuild) return;
    preview.innerHTML = '<p class="hint err">' + esc(t('imageFailed')) + '</p>';
  });
}

function downloadImage() {
  if (!image) return;
  var a = document.createElement('a');
  a.href = image.url;
  a.download = image.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function copyImage() {
  if (!image) return;
  navigator.clipboard.write([new window.ClipboardItem({'image/png': image.blob})]).then(
    function () { toast(t('imageCopied')); },
    function () { toast(t('imageCopyFailed')); },
  );
}

function shareImage() {
  if (!image) return;
  var file = new File([image.blob], image.name, {type: 'image/png'});
  navigator.share({files: [file], title: t('title')}).catch(function () { /* cancelled */ });
}

/* ---------- events ---------- */

function bind() {
  $('#uniSel').addEventListener('change', function (e) {
    S.uni = e.target.value;
    openRank = 1;
    persist();
    loadChart();
  });
  $('#kindSeg').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-kind]');
    if (!btn || btn.dataset.kind === S.kind) return;
    S.kind = btn.dataset.kind;
    openRank = 1;
    persist();
    loadChart();
  });
  $('#drawsIn').addEventListener('change', function (e) {
    S.draws = e.target.checked;
    openRank = 1;
    persist();
    loadChart();
  });
  $('#topSeg').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-top]');
    if (!btn || Number(btn.dataset.top) === S.top) return;
    S.top = Number(btn.dataset.top);
    persist();
    loadChart();
  });
  $('#periodSeg').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-period]');
    if (!btn || btn.dataset.period === S.period) return;
    S.period = btn.dataset.period;
    openRank = 1;
    persist();
    loadChart();
  });
  $('#chart').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-rank]');
    if (!btn) return;
    var rank = Number(btn.dataset.rank);
    // a list row closes again on a second click; the podium always shows one report
    openRank = rank === openRank && chart && chart.top > 3 ? 0 : rank;
    render();
  });
  $('#notes').addEventListener('click', function (e) {
    if (e.target.id === 'retryBtn') { if (universes && universes.length) loadChart(); else loadUniverses(); }
  });
  $('#imageBtn').addEventListener('click', openImage);
  $('#imageSourceIn').addEventListener('change', function (e) {
    imageSource = e.target.checked;
    store(LS_IMAGE_SOURCE, imageSource);
    renderImage();
  });
  $('#downloadImage').addEventListener('click', downloadImage);
  $('#copyImage').addEventListener('click', copyImage);
  $('#shareImage').addEventListener('click', shareImage);
  $('#imageDialog').addEventListener('click', function (e) {
    if (e.target === e.currentTarget || e.target.closest('[data-close]')) e.currentTarget.close();
  });
  bindShare(function () {
    var s = Object.assign({}, S, {uni: selectedUni() || S.uni});
    return location.origin + location.pathname + '#' + encodeHash(s);
  });
  bindLang(function () {
    buildUniverses();
    render();
  });
  window.addEventListener('hashchange', function () {
    if (loadHash()) {
      openRank = 1;
      if (universes) buildUniverses();
      if (universes && universes.length) loadChart(); else render();
      toast(t('linkLoaded'));
    }
  });
}

/* A share link sets universe, charts, places, period and draws. */
function loadHash() {
  var hash = location.hash.replace(/^#/, '');
  if (!hash) return false;
  var state = cleanState(S);
  if (!applyHash(state, hash)) return false;
  S = state;
  persist();
  clearHash();
  return true;
}

function init() {
  initTexts(TEXTS);
  applyTexts();
  S = cleanState(load(LS_STATE));
  imageSource = load(LS_IMAGE_SOURCE) !== false;
  var fromLink = loadHash();
  bind();
  bindTips();
  loadUniverses();
  if (fromLink) toast(t('linkLoaded'));
}

init();
