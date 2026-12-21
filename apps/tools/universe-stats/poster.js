/* The universe statistics as a poster on a canvas: the page shows it and exports it as a PNG (to post on Reddit,
   Discord or the forum). Draws what ../src/universeStats.ts computed; texts and number formats come from the page
   (`fmt`, `t`). Layout first (heights from measured texts), then the drawing at `scale` device pixels per pixel.
   Two looks like the tools' pages: 'space' (near black, red-orange neon, planet horizon) and 'classic' (violet-blue
   neon); colours and fonts of both are in `STYLES`. */

/* Colours and fonts of a look: `font` for texts, `num` for numbers, `title` for the title. */
export var STYLES = {
  classic: {
    font: "Inter, 'Segoe UI', system-ui, -apple-system, Roboto, sans-serif",
    num: "Inter, 'Segoe UI', system-ui, -apple-system, Roboto, sans-serif",
    title: "Orbitron, 'Segoe UI', system-ui, sans-serif",
    text: '#ecebff',
    muted: '#9b9cc8',
    faint: '#6e6f9e',
    good: '#5ef08a',
    bad: '#ff5d73',
    figure: '#5ef08a',
    card: 'rgba(9, 9, 28, 0.84)',
    cardStroke: 'rgba(132, 118, 255, 0.28)',
    row: 'rgba(255, 255, 255, 0.035)',
    rowLine: 'rgba(255, 255, 255, 0.05)',
    neon: ['#38bdf8', '#8b5cf6', '#d946ef'],
    headA: '#3b5bfd',
    headB: '#9b3dff',
    sky: ['#07071c', '#120b38', '#25104f'],
    nebulae: ['rgba(168, 60, 255, 0.22)', 'rgba(56, 96, 255, 0.22)', 'rgba(217, 70, 239, 0.16)', 'rgba(56, 189, 248, 0.12)'],
    starTint: '#b9c4ff',
    titleGlow: 'rgba(160, 90, 255, 0.85)',
    titleFill: 'rgba(14, 10, 44, 0.9)',
    titleLine: 'rgba(190, 170, 255, 0.35)',
    titleTextGlow: 'rgba(200, 170, 255, 0.9)',
    pillGlow: 'rgba(150, 100, 255, 0.8)',
    pillFill: 'rgba(16, 12, 48, 0.95)',
    tileA: 'rgba(52, 40, 130, 0.55)',
    tileB: 'rgba(22, 16, 60, 0.55)',
    tileStroke: 'rgba(140, 120, 255, 0.35)',
    planet: false,
  },
  space: {
    font: "'Exo 2', 'Segoe UI', system-ui, -apple-system, Roboto, sans-serif",
    num: "'Chakra Petch', 'Exo 2', ui-monospace, Consolas, monospace",
    title: "Orbitron, 'Exo 2', 'Segoe UI', system-ui, sans-serif",
    text: '#f4f4f6',
    muted: '#a0a0ac',
    faint: '#6a6a76',
    good: '#7ce3a6',
    bad: '#ff6a55',
    figure: '#ffb08a',
    card: 'rgba(12, 12, 17, 0.8)',
    cardStroke: 'rgba(255, 90, 46, 0.24)',
    row: 'rgba(255, 255, 255, 0.03)',
    rowLine: 'rgba(255, 255, 255, 0.06)',
    neon: ['#ff3b1f', '#ff5a2e', '#ff3b1f'],
    headA: '#7a1209',
    headB: '#e2381c',
    sky: ['#06060a', '#06060a', '#08070b'],
    nebulae: ['rgba(120, 18, 14, 0.24)', 'rgba(70, 40, 120, 0.16)', 'rgba(255, 60, 30, 0.08)', 'rgba(90, 30, 110, 0.12)'],
    starTint: '#ffe3d6',
    titleGlow: 'rgba(255, 59, 31, 0.85)',
    titleFill: 'rgba(14, 9, 9, 0.92)',
    titleLine: 'rgba(255, 140, 100, 0.32)',
    titleTextGlow: 'rgba(255, 75, 35, 0.95)',
    pillGlow: 'rgba(255, 59, 31, 0.7)',
    pillFill: 'rgba(16, 10, 10, 0.95)',
    tileA: 'rgba(70, 22, 14, 0.5)',
    tileB: 'rgba(20, 11, 11, 0.55)',
    tileStroke: 'rgba(255, 90, 46, 0.3)',
    planet: true,
  },
};

/** Fonts of a look, to load before drawing (`document.fonts.load`). */
export var POSTER_FONTS = {
  classic: ['900 44px Orbitron', '500 13px Inter', '600 13px Inter', '700 20px Inter'],
  space: ['900 44px Orbitron', '500 13px "Exo 2"', '600 17px "Exo 2"', '700 11px "Exo 2"', '500 13px "Chakra Petch"', '600 13px "Chakra Petch"', '700 20px "Chakra Petch"'],
};

/* the look being drawn (set by drawPoster, which draws synchronously) */
var C = STYLES.classic;

var PAD = 36;
var GAP = 24;
var CARD_PAD = 16;
var PILL_H = 44;
var HEAD_H = 34;
var ROW_H = 34;
var ROW_FONT = 13;

/* ---------- small helpers ---------- */

function font(ctx, size, weight, family) {
  ctx.font = (weight || 400) + ' ' + size + 'px ' + (family || C.font);
}

function spacing(ctx, px) {
  if ('letterSpacing' in ctx) ctx.letterSpacing = px + 'px';
}

function width(ctx, text) { return ctx.measureText(text).width; }

/* The text cut with an ellipsis to fit `max` pixels in the current font. */
function fit(ctx, text, max) {
  if (width(ctx, text) <= max) return text;
  var lo = 0;
  var hi = text.length;
  while (lo < hi) {
    var mid = Math.ceil((lo + hi) / 2);
    if (width(ctx, text.slice(0, mid) + '…') <= max) lo = mid; else hi = mid - 1;
  }
  return lo > 0 ? text.slice(0, lo).trimEnd() + '…' : '';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* An elongated hexagon (title frames): pointed ends `tip` wide. */
function hexPath(ctx, x, y, w, h, tip) {
  ctx.beginPath();
  ctx.moveTo(x + tip, y);
  ctx.lineTo(x + w - tip, y);
  ctx.lineTo(x + w, y + h / 2);
  ctx.lineTo(x + w - tip, y + h);
  ctx.lineTo(x + tip, y + h);
  ctx.lineTo(x, y + h / 2);
  ctx.closePath();
}

function neon(ctx, x, w) {
  var g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, C.neon[0]);
  g.addColorStop(0.5, C.neon[1]);
  g.addColorStop(1, C.neon[2]);
  return g;
}

/* Deterministic random numbers: the same statistics give the same stars. */
function rng(seed) {
  var s = (seed >>> 0) || 1;
  return function () {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

function toneColor(tone, value) {
  if (tone === 'muted') return C.muted;
  if (tone === 'good') return C.good;
  if (tone === 'bad') return C.bad;
  if (tone === 'sign') return value > 0 ? C.good : value < 0 ? C.bad : C.muted;
  return C.text;
}

/* ---------- layout ---------- */

/* Column widths of a table card: '#' and the value columns as wide as their texts, the name the rest. */
function tableColumns(ctx, tbl, w, fmt, t) {
  var cols = tbl.columns.map(function (c, i) {
    font(ctx, 11, 700);
    spacing(ctx, 1.2);
    var max = width(ctx, t(c.label).toUpperCase());
    spacing(ctx, 0);
    font(ctx, ROW_FONT, c.tone === 'muted' ? 500 : 600, C.num);
    tbl.rows.forEach(function (r) { max = Math.max(max, width(ctx, fmt.cell(r.cells[i], c.kind))); });
    return Math.ceil(max) + 18;
  });
  var rank = 34;
  var name = w - rank - cols.reduce(function (s, c) { return s + c; }, 0);
  return { rank: rank, name: Math.max(80, name), cols: cols };
}

function tableHeight(tbl) {
  return CARD_PAD + PILL_H + 14 + HEAD_H + Math.max(1, tbl.rows.length) * ROW_H + CARD_PAD;
}

function overviewHeight(model, w) {
  var rowH = model.overview.before ? 46 : ROW_H;
  var perLine = w > 700 ? 5 : 3;
  var lines = Math.ceil(5 / perLine);
  return CARD_PAD + PILL_H + 14 + HEAD_H + 5 * rowH + 14 + lines * (model.overview.before ? 70 : 58) + (lines - 1) * 10 + CARD_PAD;
}

/* Blocks with their place: the overview across, the lists in rows of `columns`, each row as high as its tallest. */
function layout(model, W, columns) {
  var inner = W - 2 * PAD;
  var colW = columns === 2 ? (inner - GAP) / 2 : inner;
  var y = model.titleH;
  var blocks = [];
  if (model.overview && model.sections.indexOf('overview') !== -1) {
    var h = overviewHeight(model, inner);
    blocks.push({ kind: 'overview', x: PAD, y: y, w: inner, h: h });
    y += h + GAP;
  }
  var tables = model.tables;
  for (var i = 0; i < tables.length; i += columns) {
    var row = tables.slice(i, i + columns);
    var rowH = Math.max.apply(null, row.map(tableHeight));
    row.forEach(function (tbl, j) {
      blocks.push({ kind: 'table', table: tbl, x: PAD + j * (colW + GAP), y: y, w: colW, h: rowH });
    });
    y += rowH + GAP;
  }
  return { blocks: blocks, footY: y - GAP + 28 };
}

/* ---------- drawing ---------- */

function background(ctx, W, H, seed) {
  var g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, C.sky[0]);
  g.addColorStop(0.45, C.sky[1]);
  g.addColorStop(1, C.sky[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  var rand = rng(seed);
  /* nebulae */
  var colors = C.nebulae;
  var count = Math.max(4, Math.round(H / 500));
  for (var i = 0; i < count; i++) {
    var x = rand() * W;
    var y = rand() * H;
    var r = 220 + rand() * 320;
    var n = ctx.createRadialGradient(x, y, 0, x, y, r);
    n.addColorStop(0, colors[i % colors.length]);
    n.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = n;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  /* stars */
  var stars = Math.round(W * H / 4500);
  for (var s = 0; s < stars; s++) {
    var sx = rand() * W;
    var sy = rand() * H;
    var size = rand() < 0.92 ? 0.6 + rand() * 0.8 : 1.4 + rand() * 1.2;
    ctx.globalAlpha = 0.25 + rand() * 0.6;
    ctx.fillStyle = rand() < 0.8 ? '#ffffff' : C.starTint;
    ctx.beginPath();
    ctx.arc(sx, sy, size, 0, Math.PI * 2);
    ctx.fill();
    if (size > 2.2) {
      ctx.globalAlpha *= 0.6;
      ctx.fillRect(sx - size * 4, sy - 0.4, size * 8, 0.8);
      ctx.fillRect(sx - 0.4, sy - size * 4, 0.8, size * 8);
    }
  }
  ctx.globalAlpha = 1;
}

/* The space look's planet below `top` (behind the footer): atmosphere glow, glowing rim, dark body, a hot spot.
   Flatter than in the battle report charts, so the rim stays below the footer's outer lines. */
function planet(ctx, W, H, top) {
  var R = W * 3.2;
  var cx = W / 2;
  var cy = top + R;
  ctx.save();
  ctx.translate(cx, top);
  ctx.scale(1, 0.32);
  var g = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.75);
  g.addColorStop(0, 'rgba(255, 90, 40, 0.55)');
  g.addColorStop(0.25, 'rgba(255, 50, 25, 0.22)');
  g.addColorStop(1, 'rgba(255, 40, 20, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(-W, -W * 3, W * 2, W * 6);
  ctx.restore();
  ctx.save();
  ctx.shadowColor = 'rgba(255, 55, 25, 1)';
  ctx.shadowBlur = 40;
  ctx.strokeStyle = 'rgba(255, 70, 35, 0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 14;
  ctx.stroke();
  ctx.restore();
  g = ctx.createLinearGradient(0, top, 0, H);
  g.addColorStop(0, '#120807');
  g.addColorStop(0.15, '#08080b');
  g.addColorStop(1, '#060608');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, R - 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(cx, top);
  ctx.scale(1, 0.12);
  var spot = W * 0.26;
  g = ctx.createRadialGradient(0, 0, 0, 0, 0, spot);
  g.addColorStop(0, 'rgba(255, 210, 170, 0.95)');
  g.addColorStop(0.15, 'rgba(255, 120, 60, 0.6)');
  g.addColorStop(1, 'rgba(255, 60, 30, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(-spot, -spot, 2 * spot, 2 * spot);
  ctx.restore();
}

function title(ctx, W, lines) {
  var size = W > 700 ? 44 : 30;
  var sub = W > 700 ? 36 : 26;
  font(ctx, size, 900, C.title);
  spacing(ctx, 3);
  var tw = Math.max(width(ctx, lines[0]), (font(ctx, sub, 900, C.title), width(ctx, lines[1])));
  var w = Math.min(W - 2 * PAD, tw + 140);
  var h = size + sub + 58;
  var x = (W - w) / 2;
  var y = 34;
  /* glow, frame and an inner line */
  ctx.save();
  ctx.shadowColor = C.titleGlow;
  ctx.shadowBlur = 26;
  hexPath(ctx, x, y, w, h, 46);
  ctx.fillStyle = C.titleFill;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = neon(ctx, x, w);
  ctx.stroke();
  ctx.restore();
  hexPath(ctx, x + 12, y + 9, w - 24, h - 18, 38);
  ctx.lineWidth = 1;
  ctx.strokeStyle = C.titleLine;
  ctx.stroke();
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = C.titleTextGlow;
  ctx.shadowBlur = C.planet ? 18 : 12;
  font(ctx, size, 900, C.title);
  ctx.fillText(lines[0], W / 2, y + 26 + size * 0.86);
  font(ctx, sub, 900, C.title);
  ctx.fillText(lines[1], W / 2, y + 34 + size + sub * 0.86);
  ctx.restore();
  spacing(ctx, 0);
  return y + h;
}

function card(ctx, b) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 18;
  roundRect(ctx, b.x, b.y, b.w, b.h, 14);
  ctx.fillStyle = C.card;
  ctx.fill();
  ctx.restore();
  roundRect(ctx, b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1, 14);
  ctx.lineWidth = 1;
  ctx.strokeStyle = C.cardStroke;
  ctx.stroke();
}

/* The section title in a glowing hexagon pill, centred at the top of a card. */
function pill(ctx, b, text) {
  font(ctx, 17, 600);
  spacing(ctx, 0.6);
  var label = fit(ctx, text, b.w - 90);
  var w = Math.min(b.w - 40, width(ctx, label) + 76);
  var x = b.x + (b.w - w) / 2;
  var y = b.y + CARD_PAD;
  ctx.save();
  ctx.shadowColor = C.pillGlow;
  ctx.shadowBlur = 14;
  hexPath(ctx, x, y, w, PILL_H, 22);
  ctx.fillStyle = C.pillFill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = neon(ctx, x, w);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = C.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, b.x + b.w / 2, y + PILL_H / 2 + 1);
  spacing(ctx, 0);
  return y + PILL_H + 14;
}

/* The gradient head row of a table; `cells` are [text, x, align]. */
function headRow(ctx, x, y, w, cells) {
  var g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, C.headA);
  g.addColorStop(1, C.headB);
  roundRect(ctx, x, y, w, HEAD_H, 7);
  ctx.fillStyle = g;
  ctx.fill();
  font(ctx, 11, 700);
  spacing(ctx, 1.2);
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  cells.forEach(function (c) {
    ctx.textAlign = c[2];
    ctx.fillText(c[0].toUpperCase(), c[1], y + HEAD_H / 2 + 1);
  });
  spacing(ctx, 0);
}

function bodyRow(ctx, x, y, w, h, i) {
  if (i % 2 === 0) {
    ctx.fillStyle = C.row;
    ctx.fillRect(x, y, w, h);
  }
  ctx.fillStyle = C.rowLine;
  ctx.fillRect(x, y + h - 1, w, 1);
}

/* "Name (Alliance)": the name white, the alliance muted; both cut to fit, the alliance first. */
function nameCell(ctx, row, x, y, max) {
  font(ctx, ROW_FONT, 500);
  var name = row.name;
  var ally = row.alliance ? ' (' + row.alliance + ')' : '';
  if (width(ctx, name + ally) > max) {
    var nameW = Math.min(width(ctx, name), max * (ally ? 0.62 : 1));
    name = fit(ctx, name, nameW);
    ally = ally ? fit(ctx, ally.slice(0, -1), max - width(ctx, name)) : '';
    if (ally && ally.slice(-1) !== '…') ally += ')';
    else if (ally === ' (…' || ally.length < 4) ally = '';
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = C.text;
  ctx.fillText(name, x, y);
  if (ally) {
    ctx.fillStyle = C.muted;
    ctx.fillText(ally, x + width(ctx, name), y);
  }
}

function drawTable(ctx, b, tbl, ctxText) {
  var t = ctxText.t;
  var fmt = ctxText.fmt;
  var y = pill(ctx, b, ctxText.sectionTitle(tbl.id));
  var x = b.x + CARD_PAD;
  var w = b.w - 2 * CARD_PAD;
  var cw = tableColumns(ctx, tbl, w, fmt, t);
  var right = [];
  var edge = x + w;
  for (var i = cw.cols.length - 1; i >= 0; i--) {
    right[i] = edge - 10;
    edge -= cw.cols[i];
  }
  var head = [['#', x + 12, 'left'], [t(tbl.subject === 'alliance' ? 'colAlliance' : 'colPlayer'), x + cw.rank + 6, 'left']];
  tbl.columns.forEach(function (c, i) {
    head.push([t(c.label), right[i], 'right']);
  });
  headRow(ctx, x, y, w, head);
  y += HEAD_H;
  ctx.textBaseline = 'middle';
  if (!tbl.rows.length) {
    bodyRow(ctx, x, y, w, ROW_H, 0);
    font(ctx, ROW_FONT, 500);
    ctx.fillStyle = C.faint;
    ctx.textAlign = 'center';
    ctx.fillText(t('empty'), x + w / 2, y + ROW_H / 2);
    return;
  }
  tbl.rows.forEach(function (r, ri) {
    bodyRow(ctx, x, y, w, ROW_H, ri);
    var mid = y + ROW_H / 2 + 1;
    font(ctx, ROW_FONT, 500, C.num);
    ctx.fillStyle = C.muted;
    ctx.textAlign = 'left';
    ctx.fillText(String(ri + 1), x + 12, mid);
    nameCell(ctx, r, x + cw.rank + 6, mid, cw.name - 14);
    tbl.columns.forEach(function (c, i) {
      var v = r.cells[i];
      font(ctx, ROW_FONT, c.tone === 'muted' ? 500 : 600, C.num);
      ctx.fillStyle = toneColor(c.tone, Array.isArray(v) ? v[0] : v);
      ctx.textAlign = 'right';
      ctx.fillText(fmt.cell(v, c.kind), right[i], mid);
    });
    y += ROW_H;
  });
}

function drawOverview(ctx, b, model, ctxText) {
  var t = ctxText.t;
  var fmt = ctxText.fmt;
  var ov = model.overview;
  var delta = !!ov.before;
  var y = pill(ctx, b, t('sec_overview'));
  var x = b.x + CARD_PAD;
  var w = b.w - 2 * CARD_PAD;
  /* the narrow poster leaves out the maximum: the changes below the sums need the room */
  var narrow = w <= 700;
  var first = narrow ? 122 : 170;
  var keys = narrow ? ['sum', 'avg', 'share'] : ['sum', 'avg', 'max', 'share'];
  var rest = (w - first) / keys.length;
  var colX = function (i) { return x + first + rest * (i + 1) - 12; };
  var heads = { sum: 'ovSum', avg: 'ovAvg', max: 'ovMax', share: 'ovShare' };
  headRow(ctx, x, y, w, [[t('ovValue'), x + 12, 'left']].concat(keys.map(function (k, i) { return [t(heads[k]), colX(i), 'right']; })));
  y += HEAD_H;
  var rowH = delta ? 46 : ROW_H;
  ov.rows.forEach(function (r, i) {
    bodyRow(ctx, x, y, w, rowH, i);
    var mid = delta ? y + 17 : y + rowH / 2 + 1;
    ctx.textBaseline = 'middle';
    font(ctx, narrow ? ROW_FONT : ROW_FONT + 1, 600);
    ctx.textAlign = 'left';
    ctx.fillStyle = C.text;
    ctx.fillText(fit(ctx, t('cat_' + r.category), first - 16), x + 12, delta ? y + rowH / 2 + 1 : mid);
    var values = { sum: fmt.int(r.sum), avg: fmt.int(r.avg), max: fmt.int(r.max), share: fmt.pct(r.share) };
    keys.forEach(function (k, j) {
      font(ctx, ROW_FONT + 1, 600, C.num);
      ctx.textAlign = 'right';
      ctx.fillStyle = k === 'share' ? C.muted : C.figure;
      ctx.fillText(values[k], colX(j), mid);
    });
    if (delta && r.change) {
      font(ctx, 11.5, 500, C.num);
      [[r.change.sum, r.change.sumPct], [r.change.avg, r.change.avgPct]].forEach(function (d, j) {
        ctx.fillStyle = toneColor('sign', d[0]);
        ctx.fillText(fmt.delta(d[0]) + ' · ' + fmt.deltaPct(d[1]), colX(j), y + 34);
      });
    }
    y += rowH;
  });
  /* key figures */
  y += 14;
  var tot = ov.totals;
  var before = ov.before;
  var tiles = [
    ['kpiPlayers', fmt.int(tot.players), before ? fmt.delta(tot.players - before.players) : null, before ? tot.players - before.players : 0],
    ['kpiAlliances', fmt.int(tot.alliances), before ? fmt.delta(tot.alliances - before.alliances) : null, before ? tot.alliances - before.alliances : 0],
    ['kpiDestroyed', fmt.units(tot.unitsDestroyed), before ? '+' + fmt.units(tot.unitsDestroyed - before.unitsDestroyed) : null, 1],
    ['kpiLost', fmt.units(tot.unitsLost), before ? '+' + fmt.units(tot.unitsLost - before.unitsLost) : null, -1],
    ['kpiDebris', fmt.units(tot.debris), before ? '+' + fmt.units(tot.debris - before.debris) : null, 1],
  ];
  var perLine = w > 700 ? 5 : 3;
  var tileGap = 10;
  var tileH = delta ? 70 : 58;
  tiles.forEach(function (tile, i) {
    var line = Math.floor(i / perLine);
    var inLine = Math.min(perLine, tiles.length - line * perLine);
    var tw = (w - (inLine - 1) * tileGap) / inLine;
    var tx = x + (i % perLine) * (tw + tileGap);
    var ty = y + line * (tileH + tileGap);
    roundRect(ctx, tx, ty, tw, tileH, 9);
    var g = ctx.createLinearGradient(0, ty, 0, ty + tileH);
    g.addColorStop(0, C.tileA);
    g.addColorStop(1, C.tileB);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = C.tileStroke;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    font(ctx, narrow ? 9.5 : 10, 600);
    spacing(ctx, narrow ? 0.6 : 1.2);
    ctx.fillStyle = C.muted;
    ctx.fillText(fit(ctx, t(tile[0]).toUpperCase(), tw - 12), tx + tw / 2, ty + 15);
    spacing(ctx, 0);
    font(ctx, 20, 700, C.num);
    ctx.fillStyle = C.text;
    ctx.fillText(tile[1], tx + tw / 2, ty + 37);
    if (tile[2] !== null) {
      font(ctx, 11.5, 500, C.num);
      ctx.fillStyle = tile[3] > 0 ? C.good : tile[3] < 0 ? C.bad : C.muted;
      ctx.fillText(fit(ctx, tile[2] + ' ' + t('thisWeek'), tw - 12), tx + tw / 2, ty + 57);
    }
  });
}

/* Notes below the cards: left and right on the wide poster, one under the other on the narrow one. */
function footerLines(lines, W) {
  return W > 700 ? Math.max(lines.left.length, lines.right.length) : lines.left.length + lines.right.length;
}

function footer(ctx, W, y, lines) {
  ctx.textBaseline = 'alphabetic';
  font(ctx, 12.5, 500);
  var wide = W > 700;
  var max = wide ? (W - 2 * PAD - 20) / 2 : W - 2 * PAD;
  lines.left.forEach(function (l, i) {
    ctx.textAlign = 'left';
    ctx.fillStyle = i ? C.muted : C.text;
    ctx.fillText(fit(ctx, l, max), PAD, y + i * 18);
  });
  var top = wide ? y : y + lines.left.length * 18 + 8;
  lines.right.forEach(function (l, i) {
    ctx.textAlign = wide ? 'right' : 'left';
    ctx.fillStyle = i ? C.muted : C.text;
    ctx.fillText(fit(ctx, l, max), wide ? W - PAD : PAD, top + i * 18);
  });
}

/* Room between the last card and the footer for the planet's horizon. */
var HORIZON = 44;

/**
 * Draws the poster on `canvas`. model: { titleLines, overview, sections, tables, footer: {left, right}, seed };
 * view: { columns, scale, style ('space' or 'classic', the default), t, fmt, sectionTitle }. Returns the size in
 * CSS pixels.
 */
export function drawPoster(canvas, model, view) {
  C = STYLES[view.style] || STYLES.classic;
  var W = view.columns === 2 ? 1000 : 560;
  var probe = canvas.getContext('2d');
  var m = Object.assign({ titleH: 0 }, model);
  /* the title's height does not depend on the text */
  m.titleH = 34 + (W > 700 ? 44 + 36 : 30 + 26) + 58 + 34;
  var lay = layout(m, W, view.columns);
  var horizon = C.planet ? lay.footY - 28 + HORIZON / 2 : 0;
  if (C.planet) lay.footY += HORIZON;
  var H = Math.ceil(lay.footY + footerLines(model.footer, W) * 18 + (W > 700 ? 0 : 8) + (C.planet ? 40 : 30));
  var scale = view.scale || 2;
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  var ctx = probe;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  background(ctx, W, H, model.seed);
  if (C.planet) planet(ctx, W, H, horizon);
  title(ctx, W, model.titleLines);
  lay.blocks.forEach(function (b) {
    card(ctx, b);
    if (b.kind === 'overview') drawOverview(ctx, b, model, view);
    else drawTable(ctx, b, b.table, view);
  });
  footer(ctx, W, lay.footY, model.footer);
  return { width: W, height: H };
}
