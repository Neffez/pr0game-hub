/* Universe statistics UI: picks the snapshots (the hub's archive or opened files), computes the lists with
   ../src/universeStats.ts and draws them with poster.js; the PNG is the drawn canvas. */
import { DEFAULT_OPTIONS, SECTIONS, activeSections, compareDefault, defaultOn, overview, parseUniverseStats, table } from '../src/universeStats.ts';
import { POSTER_FONTS, drawPoster } from './poster.js';
import { TEXTS } from './i18n.js';
import { $, $$, applyTexts, bindLang, bindShare, clearHash, esc, fmtNum, initTexts, lang, load, store, t, theme, toast } from '../shared/shell.js';

var LS_STATE = 'pr0unistats.state.v1';
/* the image with the tool's address and the data source at the bottom: the last choice, default on */
var LS_IMAGE_SOURCE = 'pr0unistats.imageSource.v1';
var imageSource = load(LS_IMAGE_SOURCE) !== false;
/* the hub's archive of the game's statistics files, same origin as the tools */
var API = '/hub/api/public/universe-stats';
var TOTAL_SUFFIX = ['destroyed', 'lost', 'debris'];

var S = Object.assign({
  uni: null,
  /* snapshot key ('a:<uni>:<time>' archive, 'f:<n>' opened file) */
  snap: null,
  /* comparison key, 'none', or null for the default one */
  cmp: null,
  top: 5,
  cols: 2,
  /* sections switched against their default */
  sections: {},
  minBattles: DEFAULT_OPTIONS.minBattles,
  minDestroyed: DEFAULT_OPTIONS.minDestroyed,
  minPrevPoints: DEFAULT_OPTIONS.minPrevPoints,
}, load(LS_STATE) || {});
S.snap = null;
S.cmp = null;
/* look of the poster ('space' or 'classic'): null follows the page's style; chosen per visit or by a share link */
S.style = null;

/* key -> { key, uni, takenAt, count, source: 'archive'|'file', name?, players? } */
var entries = {};
var fileCount = 0;
/* key -> Promise of the players */
var data = {};
var renderToken = 0;
/* style -> Promise of its fonts */
var fontsReady = {};

function persist() {
  store(LS_STATE, { uni: S.uni, top: S.top, cols: S.cols, sections: S.sections, minBattles: S.minBattles, minDestroyed: S.minDestroyed, minPrevPoints: S.minPrevPoints });
}

/* ---------- formats ---------- */

function locale() { return lang() === 'de' ? 'de-DE' : 'en-GB'; }
function dec(v, digits) { return v.toLocaleString(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits }); }
var MINUS = '−';

var fmt = {
  int: function (v) { return fmtNum(v); },
  units: function (v) {
    var a = Math.abs(v);
    var s = a >= 1e9 ? dec(a / 1e9, 2) + (lang() === 'de' ? ' Mrd' : ' B') : a >= 1e6 ? dec(a / 1e6, 2) + ' M' : a >= 1e3 ? fmtNum(a / 1e3) + ' K' : fmtNum(a);
    return (v < 0 ? MINUS : '') + s;
  },
  pct: function (x) { return dec(x * 100, 2) + (lang() === 'de' ? ' %' : '%'); },
  delta: function (v) { return (v > 0 ? '+' : v < 0 ? MINUS : '±') + fmtNum(Math.abs(v)); },
  deltaPct: function (x) { return (x > 0 ? '+' : x < 0 ? MINUS : '±') + fmt.pct(Math.abs(x)); },
  ratio: function (v) { return v === Infinity ? '∞' : dec(v, 1); },
  cell: function (v, kind) {
    if (kind === 'fraction') return fmtNum(v[0]) + '/' + fmtNum(v[1]);
    if (kind === 'unitsPair') return fmt.units(v[0]) + ' / ' + fmt.units(v[1]);
    if (kind === 'units') return fmt.units(v);
    if (kind === 'pct') return fmt.pct(v);
    if (kind === 'deltaPct') return fmt.deltaPct(v);
    if (kind === 'delta') return fmt.delta(v);
    if (kind === 'ratio') return fmt.ratio(v);
    return fmtNum(v);
  },
};

/* "2026-12-13 18:00 MEZ" in the viewer's time zone */
function fmtTime(ts, withZone) {
  var parts = {};
  new Intl.DateTimeFormat(locale(), { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, timeZoneName: 'short' })
    .formatToParts(new Date(ts * 1000))
    .forEach(function (p) { parts[p.type] = p.value; });
  return parts.year + '-' + parts.month + '-' + parts.day + ' ' + parts.hour + ':' + parts.minute + (withZone === false ? '' : ' ' + parts.timeZoneName);
}

function fmtDate(ts) { return fmtTime(ts, false).slice(0, 10); }

/* ---------- snapshots ---------- */

function entriesOf(uni) {
  return Object.keys(entries).map(function (k) { return entries[k]; })
    .filter(function (e) { return e.uni === uni; })
    .sort(function (a, b) { return b.takenAt - a.takenAt || (a.source === 'file' ? -1 : 1); });
}

function universes() {
  var set = {};
  Object.keys(entries).forEach(function (k) { set[entries[k].uni] = true; });
  return Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
}

function playersOf(key) {
  var e = entries[key];
  if (!e) return Promise.resolve(null);
  if (e.players) return Promise.resolve(e.players);
  if (!data[key]) {
    data[key] = fetch(API + '/' + e.uni + '/' + e.takenAt).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (body) { return body.players; });
    data[key].catch(function () { delete data[key]; });
  }
  return data[key];
}

function loadArchive() {
  return fetch(API).then(function (res) {
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }).then(function (body) {
    body.universes.forEach(function (u) {
      u.snapshots.forEach(function (s) {
        var key = 'a:' + u.uni + ':' + s.takenAt;
        entries[key] = { key: key, uni: u.uni, takenAt: s.takenAt, count: s.players, source: 'archive' };
      });
    });
  });
}

/* The comparison in effect: the chosen one if it still fits, else the default (about a week earlier). */
function compareKey() {
  var cur = entries[S.snap];
  if (!cur || S.cmp === 'none') return null;
  var older = entriesOf(cur.uni).filter(function (e) { return e.takenAt < cur.takenAt; });
  if (S.cmp && older.some(function (e) { return e.key === S.cmp; })) return S.cmp;
  var at = compareDefault(cur.takenAt, older.map(function (e) { return e.takenAt; }));
  var pick = older.filter(function (e) { return e.takenAt === at; })[0];
  return pick ? pick.key : null;
}

/* ---------- controls ---------- */

function option(value, text, selected) {
  return '<option value="' + esc(value) + '"' + (selected ? ' selected' : '') + '>' + esc(text) + '</option>';
}

function snapLabel(e) {
  return t('snapOption', { time: fmtTime(e.takenAt), n: fmtNum(e.count) }) + (e.source === 'file' ? ' · ' + e.name : '');
}

function groups(list, selected) {
  var files = list.filter(function (e) { return e.source === 'file'; });
  var archive = list.filter(function (e) { return e.source === 'archive'; });
  var html = function (l) { return l.map(function (e) { return option(e.key, snapLabel(e), e.key === selected); }).join(''); };
  if (!files.length) return html(archive);
  return '<optgroup label="' + esc(t('fileGroup')) + '">' + html(files) + '</optgroup>'
    + (archive.length ? '<optgroup label="' + esc(t('archiveGroup')) + '">' + html(archive) + '</optgroup>' : '');
}

/* Fills the selects from the state, fixing a universe or snapshot that is not there (any more). */
function syncControls() {
  var unis = universes();
  if (unis.indexOf(S.uni) === -1) {
    /* the universe with the newest snapshot */
    var newest = Object.keys(entries).map(function (k) { return entries[k]; }).sort(function (a, b) { return b.takenAt - a.takenAt; })[0];
    S.uni = newest ? newest.uni : null;
  }
  $('#uniSel').innerHTML = unis.map(function (u) { return option(u, t('uniOption', { uni: u }), u === S.uni); }).join('');
  $('#uniSel').disabled = !unis.length;
  var list = S.uni == null ? [] : entriesOf(S.uni);
  if (!entries[S.snap] || entries[S.snap].uni !== S.uni) S.snap = list.length ? list[0].key : null;
  $('#snapSel').innerHTML = groups(list, S.snap);
  $('#snapSel').disabled = !list.length;
  var cur = entries[S.snap];
  var older = cur ? list.filter(function (e) { return e.takenAt < cur.takenAt; }) : [];
  var cmp = compareKey();
  $('#cmpSel').innerHTML = option('none', t('cmpNone'), !cmp) + groups(older, cmp);
  $('#cmpSel').disabled = !older.length;
  $$('#topSeg [data-top]').forEach(function (b) { b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-top')) === S.top)); });
  $$('#layoutSeg [data-cols]').forEach(function (b) { b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-cols')) === S.cols)); });
  $$('#styleSeg [data-style]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-style') === posterStyle())); });
  $('#gameFile').href = 'https://pr0game.com/stats_Universe_' + (S.uni || 1) + '.json';
  $('#minBattles').value = fmtNum(S.minBattles);
  $('#minDestroyed').value = fmtNum(S.minDestroyed);
  $('#minPrevPoints').value = fmtNum(S.minPrevPoints);
  buildSections(!!cmp);
}

function sectionTitle(id, delta) {
  var title = t('sec_' + id, { n: S.top });
  return delta && TOTAL_SUFFIX.indexOf(id) !== -1 ? t('totalSuffix', { title: title }) : title;
}

function buildSections(delta) {
  $('#sections').innerHTML = SECTIONS.map(function (s) {
    var usable = !s.delta || delta;
    var on = usable && (S.sections[s.id] != null ? S.sections[s.id] : defaultOn(s.id, delta));
    return '<label class="sec' + (usable ? '' : ' off') + '"><input type="checkbox" data-sec="' + s.id + '"' + (on ? ' checked' : '') + (usable ? '' : ' disabled') + '>'
      + '<span>' + esc(sectionTitle(s.id, delta)) + '</span>' + (usable ? '' : '<small>' + esc(t('needsCompare')) + '</small>') + '</label>';
  }).join('');
}

/* ---------- poster ---------- */

function status(text, err) {
  var el = $('#status');
  el.hidden = !text;
  el.textContent = text || '';
  el.classList.toggle('err', !!err);
  $('#poster').hidden = !!text;
}

function posterStyle() {
  return S.style || theme();
}

function waitFonts(style) {
  if (!fontsReady[style]) {
    fontsReady[style] = document.fonts && document.fonts.load
      ? Promise.all(POSTER_FONTS[style].map(function (f) { return document.fonts.load(f); })).catch(function () {})
      : Promise.resolve();
  }
  return fontsReady[style];
}

function footerLines(cur, prev, active) {
  var left = prev
    ? [t('footPeriod', { from: fmtTime(prev.takenAt), to: fmtTime(cur.takenAt) }), t('footCompared', { n: fmtNum(cur.players.length), days: Math.round((cur.takenAt - prev.takenAt) / 86400) })]
    : [t('footSnapshot', { time: fmtTime(cur.takenAt) }), t('footSingle', { n: fmtNum(cur.players.length) })];
  var right = [];
  if (imageSource) {
    left.push(t('footMade', { url: location.host + location.pathname }));
    right.push(t('footData', { src: entries[S.snap].source === 'file' ? t('footUploaded') : 'pr0game.com/stats_Universe_' + cur.uni + '.json' }));
  }
  if (active.indexOf('fight') !== -1) right.push(t('footFight', { n: fmtNum(S.minBattles) }));
  if (active.indexOf('killRatio') !== -1) right.push(t('footKill', { n: fmt.units(S.minDestroyed) }));
  if (active.indexOf('gainsRel') !== -1) right.push(t('footRel', { n: fmtNum(S.minPrevPoints) }));
  return { left: left, right: right };
}

function render() {
  var token = ++renderToken;
  var cur = entries[S.snap];
  if (!cur) {
    status(t('noData'));
    return Promise.resolve();
  }
  var cmpKey = compareKey();
  var style = posterStyle();
  var slow = setTimeout(function () { if (token === renderToken) status(t('loading')); }, 150);
  return Promise.all([playersOf(S.snap), cmpKey ? playersOf(cmpKey) : null, waitFonts(style)]).then(function (res) {
    clearTimeout(slow);
    if (token !== renderToken) return;
    var now = { uni: cur.uni, takenAt: cur.takenAt, players: res[0] };
    var before = cmpKey ? { uni: cur.uni, takenAt: entries[cmpKey].takenAt, players: res[1] } : null;
    var delta = !!before;
    var active = activeSections(S.sections, delta);
    var opt = { top: S.top, minBattles: S.minBattles, minDestroyed: S.minDestroyed, minPrevPoints: S.minPrevPoints };
    var tables = active.map(function (id) { return table(id, now, before, opt); }).filter(Boolean);
    status('');
    var canvas = $('#poster');
    drawPoster(canvas, {
      titleLines: [t('posterTitle'), t('posterUni', { uni: cur.uni })],
      overview: overview(now, before),
      sections: active,
      tables: tables,
      footer: footerLines(now, before, active),
      seed: cur.takenAt + cur.uni,
    }, { columns: S.cols, scale: 2, style: style, t: t, fmt: fmt, sectionTitle: function (id) { return sectionTitle(id, delta); } });
    canvas.style.maxWidth = (S.cols === 2 ? 1000 : 560) + 'px';
    canvas.setAttribute('aria-label', t('posterAlt', { uni: cur.uni }));
  }).catch(function (e) {
    clearTimeout(slow);
    if (token === renderToken) status(t('loadFailed', { reason: e.message }), true);
  });
}

function update() {
  syncControls();
  persist();
  return render();
}

function posterBlob() {
  return new Promise(function (resolve, reject) {
    $('#poster').toBlob(function (b) { if (b) resolve(b); else reject(new Error('png')); }, 'image/png');
  });
}

function fileName() {
  var cur = entries[S.snap];
  return 'pr0game-uni' + cur.uni + '-' + fmtDate(cur.takenAt) + '.png';
}

/* ---------- share link ---------- */

function encodeHash() {
  var cur = entries[S.snap];
  var p = new URLSearchParams();
  if (cur) {
    p.set('u', cur.uni);
    p.set('t', cur.takenAt);
    var cmp = compareKey();
    p.set('c', cmp ? entries[cmp].takenAt : 0);
  }
  p.set('n', S.top);
  p.set('f', S.cols);
  p.set('st', posterStyle());
  var delta = !!compareKey();
  p.set('s', activeSections(S.sections, delta).join(','));
  p.set('mb', S.minBattles);
  p.set('md', S.minDestroyed);
  p.set('mp', S.minPrevPoints);
  return location.origin + location.pathname + '#' + p.toString();
}

/* Takes over a share link; the snapshots are picked once the archive is loaded. */
function applyHash() {
  if (!location.hash || location.hash.length < 3) return null;
  var p = new URLSearchParams(location.hash.slice(1));
  var num = function (k) { var v = Number(p.get(k)); return p.has(k) && Number.isFinite(v) && v >= 0 ? v : null; };
  if (num('n') === 5 || num('n') === 10) S.top = num('n');
  if (num('f') === 1 || num('f') === 2) S.cols = num('f');
  if (p.get('st') === 'space' || p.get('st') === 'classic') S.style = p.get('st');
  if (num('mb') !== null) S.minBattles = num('mb');
  if (num('md') !== null) S.minDestroyed = num('md');
  if (num('mp') !== null) S.minPrevPoints = num('mp');
  var pick = { uni: num('u'), at: num('t'), cmp: num('c') };
  if (p.has('s')) {
    var on = p.get('s').split(',');
    var delta = pick.cmp !== 0;
    S.sections = {};
    SECTIONS.forEach(function (s) {
      var want = on.indexOf(s.id) !== -1;
      if (want !== defaultOn(s.id, delta)) S.sections[s.id] = want;
    });
  }
  clearHash();
  return pick;
}

function applyPick(pick) {
  if (!pick || pick.uni == null) return;
  S.uni = pick.uni;
  var snap = 'a:' + pick.uni + ':' + pick.at;
  if (entries[snap]) S.snap = snap;
  if (pick.cmp === 0) S.cmp = 'none';
  else if (entries['a:' + pick.uni + ':' + pick.cmp]) S.cmp = 'a:' + pick.uni + ':' + pick.cmp;
}

/* ---------- files ---------- */

function openFiles(files) {
  var reads = Array.prototype.map.call(files, function (f) {
    return f.text().then(function (text) { return { name: f.name, parsed: parseUniverseStats(text) }; });
  });
  Promise.all(reads).then(function (list) {
    var added = [];
    list.forEach(function (r) {
      if (!r.parsed) {
        toast(t('fileInvalid', { name: r.name }));
        return;
      }
      var key = 'f:' + (++fileCount);
      var e = { key: key, uni: r.parsed.uni != null ? r.parsed.uni : S.uni || 0, takenAt: r.parsed.takenAt, count: r.parsed.players.length, source: 'file', name: r.name, players: r.parsed.players };
      entries[key] = e;
      added.push(e);
    });
    if (!added.length) return;
    toast(t('filesLoaded', { n: added.length }));
    added.sort(function (a, b) { return b.takenAt - a.takenAt; });
    S.uni = added[0].uni;
    S.snap = added[0].key;
    var older = added.filter(function (e) { return e.uni === added[0].uni && e.takenAt < added[0].takenAt; });
    S.cmp = older.length ? older[0].key : null;
    update();
  });
}

/* ---------- events ---------- */

function parseInt0(v) {
  var n = Number(String(v).replace(/[^\d]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function bind() {
  $('#uniSel').addEventListener('change', function (e) { S.uni = Number(e.target.value); S.snap = null; S.cmp = null; update(); });
  $('#snapSel').addEventListener('change', function (e) { S.snap = e.target.value; S.cmp = null; update(); });
  $('#cmpSel').addEventListener('change', function (e) { S.cmp = e.target.value; update(); });
  $('#topSeg').addEventListener('click', function (e) {
    var b = e.target.closest('[data-top]');
    if (b) { S.top = Number(b.getAttribute('data-top')); update(); }
  });
  $('#layoutSeg').addEventListener('click', function (e) {
    var b = e.target.closest('[data-cols]');
    if (b) { S.cols = Number(b.getAttribute('data-cols')); update(); }
  });
  $('#styleSeg').addEventListener('click', function (e) {
    var b = e.target.closest('[data-style]');
    if (b) { S.style = b.getAttribute('data-style'); update(); }
  });
  /* switching the page's style takes the poster along */
  document.addEventListener('pr0tools:theme', function () { S.style = null; update(); });
  $('#sections').addEventListener('change', function (e) {
    var id = e.target.getAttribute('data-sec');
    if (!id) return;
    var delta = !!compareKey();
    if (e.target.checked === defaultOn(id, delta)) delete S.sections[id]; else S.sections[id] = e.target.checked;
    persist();
    render();
  });
  $('#secAll').addEventListener('click', function () {
    S.sections = {};
    SECTIONS.forEach(function (s) { S.sections[s.id] = true; });
    update();
  });
  $('#secDefault').addEventListener('click', function () { S.sections = {}; update(); });
  var timer = null;
  [['#minBattles', 'minBattles'], ['#minDestroyed', 'minDestroyed'], ['#minPrevPoints', 'minPrevPoints']].forEach(function (f) {
    $(f[0]).addEventListener('input', function (e) {
      S[f[1]] = parseInt0(e.target.value);
      clearTimeout(timer);
      timer = setTimeout(function () { persist(); render(); }, 250);
    });
    $(f[0]).addEventListener('change', function (e) { e.target.value = fmtNum(S[f[1]]); });
  });
  $('#downloadBtn').addEventListener('click', function () {
    if (!entries[S.snap]) return;
    posterBlob().then(function (blob) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = fileName();
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    });
  });
  $('#copyBtn').addEventListener('click', function () {
    if (!entries[S.snap]) return;
    if (!navigator.clipboard || !window.ClipboardItem) { toast(t('copyFailed')); return; }
    navigator.clipboard.write([new ClipboardItem({ 'image/png': posterBlob() })]).then(
      function () { toast(t('imageCopied')); },
      function () { toast(t('copyFailed')); },
    );
  });
  $('#imageSourceIn').checked = imageSource;
  $('#imageSourceIn').addEventListener('change', function (e) {
    imageSource = e.target.checked;
    store(LS_IMAGE_SOURCE, imageSource);
    render();
  });
  var probe = typeof File === 'function' && navigator.canShare ? new File([''], 'x.png', { type: 'image/png' }) : null;
  $('#shareImageBtn').hidden = !(probe && navigator.canShare({ files: [probe] }));
  $('#shareImageBtn').addEventListener('click', function () {
    if (!entries[S.snap]) return;
    posterBlob().then(function (blob) {
      return navigator.share({ files: [new File([blob], fileName(), { type: 'image/png' })], title: t('title') });
    }).catch(function () { /* cancelled */ });
  });
  $('#openBtn').addEventListener('click', function () { $('#fileIn').click(); });
  $('#fileIn').addEventListener('change', function (e) {
    if (e.target.files.length) openFiles(e.target.files);
    e.target.value = '';
  });
  /* dropping files on the page opens them too */
  document.addEventListener('dragover', function (e) { e.preventDefault(); });
  document.addEventListener('drop', function (e) {
    e.preventDefault();
    if (e.dataTransfer && e.dataTransfer.files.length) openFiles(e.dataTransfer.files);
  });
}

function init() {
  initTexts(TEXTS);
  applyTexts();
  var pick = applyHash();
  bind();
  bindLang(function () { update(); });
  bindShare(encodeHash);
  syncControls();
  loadArchive().then(function () {
    applyPick(pick);
    if (pick && pick.uni != null) toast(t('linkLoaded'));
    update();
  }, function (e) {
    syncControls();
    status(t('loadFailed', { reason: e.message }) + ' ' + t('noData'), true);
  });
}

init();
