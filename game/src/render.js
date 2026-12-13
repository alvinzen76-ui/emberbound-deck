/* Emberbound Deck - Procedural Canvas 2D renderer for map, battle, cards, enemies, and screens */
var EB = (typeof globalThis !== 'undefined' && globalThis.EB) || {};
if (typeof globalThis !== 'undefined') globalThis.EB = EB;

(function (EB) {
  'use strict';

  var particles = [];
  var PARTICLE_COUNT = 34;

  function initParticles() {
    if (particles.length) return;
    var rng = EB.mulberry32('ember-bg-sparks');
    for (var i = 0; i < PARTICLE_COUNT; i++) {
      particles.push({
        x: rng() * EB.W,
        y: rng() * EB.H,
        r: 1 + rng() * 2.2,
        vy: 12 + rng() * 24,
        vx: (rng() - 0.5) * 14,
        phase: rng() * Math.PI * 2,
        alpha: 0.18 + rng() * 0.45,
        gold: rng() < 0.35
      });
    }
  }

  function updateEffects(state, dt) {
    initParticles();
    var step = Math.min(0.05, dt || 0.016);
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      p.y -= p.vy * step;
      p.x += (p.vx + Math.sin(p.phase + p.y * 0.02) * 8) * step;
      if (p.y < -10) {
        p.y = EB.H + 10;
        p.x = ((p.x % EB.W) + EB.W) % EB.W;
      }
    }
    if (state && state.floaters) {
      for (var fi = state.floaters.length - 1; fi >= 0; fi--) {
        var f = state.floaters[fi];
        f.life -= step;
        f.y += (f.vy || -40) * step;
        if (f.life <= 0) {
          state.floaters.splice(fi, 1);
        }
      }
    }
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function fillRoundRect(ctx, x, y, w, h, r, fill, stroke, lineW) {
    roundRectPath(ctx, x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineW || 1.5;
      ctx.stroke();
    }
  }

  function wrapLines(ctx, text, maxW) {
    var words = String(text || '').split(' ');
    var lines = [];
    var cur = '';
    for (var i = 0; i < words.length; i++) {
      var test = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width <= maxW || !cur) {
        cur = test;
      } else {
        lines.push(cur);
        cur = words[i];
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function drawBackground(ctx, state, t) {
    initParticles();
    var pal = EB.PAL;
    var grad = ctx.createRadialGradient(EB.W * 0.45, EB.H * 0.36, 40, EB.W * 0.5, EB.H * 0.5, 760);
    var isBoss = state.screen === 'battle' && state.battle && state.battle.kind === 'boss';
    grad.addColorStop(0, isBoss ? '#34163b' : '#261947');
    grad.addColorStop(0.55, pal.bg);
    grad.addColorStop(1, pal.bgDeep);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, EB.W, EB.H);

    /* Subtle gothic spire arches */
    ctx.save();
    ctx.strokeStyle = isBoss ? 'rgba(255, 107, 74, 0.08)' : 'rgba(139, 108, 255, 0.08)';
    ctx.lineWidth = 2;
    var archPositions = [180, 460, 740, 1020];
    for (var i = 0; i < archPositions.length; i++) {
      var ax = archPositions[i];
      ctx.beginPath();
      ctx.moveTo(ax - 95, EB.H);
      ctx.lineTo(ax - 95, 220);
      ctx.quadraticCurveTo(ax, 95, ax + 95, 220);
      ctx.lineTo(ax + 95, EB.H);
      ctx.stroke();
    }

    /* Ambient floating embers */
    for (var pi = 0; pi < particles.length; pi++) {
      var p = particles[pi];
      var pulse = 0.65 + 0.35 * Math.sin(t * 2.5 + p.phase);
      ctx.globalAlpha = p.alpha * pulse;
      ctx.fillStyle = p.gold ? pal.gold : pal.coral;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function typeColor(type) {
    if (type === 'attack') return EB.PAL.coral;
    if (type === 'defend') return EB.PAL.teal;
    if (type === 'power') return EB.PAL.gold;
    return EB.PAL.violet;
  }

  function rarityBorder(rarity) {
    if (rarity === 'rare') return EB.PAL.gold;
    if (rarity === 'uncommon') return EB.PAL.teal;
    return '#6b5aa0';
  }

  /* Refine battle & reward layout geometry so hand cards clear the bottom edge,
     scaled enemies clear the End Turn button, and bonus relics clear reward text */
  if (EB.Layout) {
    if (typeof EB.Layout.handCardRect === 'function') {
      var baseHandCardRect = EB.Layout.handCardRect;
      EB.Layout.handCardRect = function (i, n) {
        var r = baseHandCardRect(i, n);
        var lift = 30;
        return {
          x: r.x,
          y: r.y - lift,
          w: r.w,
          h: r.h,
          angle: r.angle,
          cx: r.cx,
          cy: r.cy - lift
        };
      };
    }
    EB.Layout.enemyRect = function (i, n) {
      var count = Math.max(1, n || 1);
      if (count === 1) {
        return { x: 755, y: 204, w: 190, h: 204, cx: 850, cy: 306 };
      }
      if (count === 2) {
        var cx2 = i === 0 ? 730 : 960;
        var y2 = i === 0 ? 218 : 210;
        return { x: cx2 - 80, y: y2, w: 160, h: 184, cx: cx2, cy: y2 + 92 };
      }
      var centers = [690, 850, 1010];
      var ys = [212, 196, 216];
      var cx3 = centers[i] != null ? centers[i] : 690 + i * 155;
      var y3 = ys[i] != null ? ys[i] : 212;
      return { x: cx3 - 68, y: y3, w: 136, h: 176, cx: cx3, cy: y3 + 88 };
    };
    EB.Layout.endTurnRect = function () {
      return { x: 942, y: 460, w: 146, h: 44 };
    };
    EB.Layout.rewardRelicRect = function () {
      return { x: 450, y: 174, w: 380, h: 62 };
    };
  }

  function drawCard(ctx, instOrDef, rect, opts) {
    opts = opts || {};
    var def = instOrDef.text ? instOrDef : EB.Engine.cardDef(instOrDef);
    if (!def) return;

    var w = rect.w;
    var h = rect.h;
    var accent = typeColor(def.type);
    var rBorder = rarityBorder(def.rarity);
    var liftY = opts.selected ? -24 : (opts.hovered ? -14 : 0);
    var scale = opts.selected ? 1.07 : (opts.hovered ? 1.04 : 1);

    ctx.save();
    ctx.translate(rect.cx, rect.cy + liftY);
    if (rect.angle && !opts.hovered && !opts.selected) {
      ctx.rotate(rect.angle);
    }
    ctx.scale(scale, scale);

    if (opts.dimmed) {
      ctx.globalAlpha = 0.62;
    }

    /* Drop shadow & selection halo */
    if (opts.selected) {
      ctx.shadowColor = EB.PAL.gold;
      ctx.shadowBlur = 22;
    } else if (opts.hovered) {
      ctx.shadowColor = accent;
      ctx.shadowBlur = 16;
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 5;
    }

    var x = -w / 2;
    var y = -h / 2;

    /* Card outer body */
    var bodyGrad = ctx.createLinearGradient(0, y, 0, y + h);
    bodyGrad.addColorStop(0, '#2c1f50');
    bodyGrad.addColorStop(1, '#18102d');
    fillRoundRect(ctx, x, y, w, h, 12, bodyGrad, opts.selected ? EB.PAL.gold : rBorder, opts.selected ? 2.8 : 2);

    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    /* Inner top accent stripe */
    fillRoundRect(ctx, x + 5, y + 5, w - 10, 24, 6, 'rgba(14, 9, 29, 0.78)', accent, 1);

    /* Card name */
    ctx.fillStyle = def.upgraded ? EB.PAL.upgrade : EB.PAL.parchment;
    ctx.font = 'bold ' + (w < 160 ? 12 : 13.5) + 'px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.name, 10, y + 17, w - 38);

    /* Cost orb top-left */
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + 14, y + 15, 13, 0, Math.PI * 2);
    ctx.fillStyle = opts.playable === false ? '#453c61' : EB.PAL.gold;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = EB.PAL.ink;
    ctx.stroke();
    ctx.fillStyle = opts.playable === false ? '#b7a9d4' : EB.PAL.ink;
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(def.cost), x + 14, y + 16);
    ctx.restore();

    /* Art medallion positioned so type pill cleanly clears the parchment text box */
    var artY = y + h * 0.345;
    var artR = Math.min(w * 0.165, h * 0.145);
    var artGrad = ctx.createRadialGradient(0, artY, 4, 0, artY, artR * 1.3);
    artGrad.addColorStop(0, accent);
    artGrad.addColorStop(1, 'rgba(23, 16, 43, 0.9)');
    ctx.beginPath();
    ctx.arc(0, artY, artR, 0, Math.PI * 2);
    ctx.fillStyle = artGrad;
    ctx.fill();
    ctx.strokeStyle = rBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = EB.PAL.parchment;
    ctx.font = Math.round(artR * 1.15) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.icon, 0, artY + 1);

    /* Type pill */
    ctx.fillStyle = accent;
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(def.type.toUpperCase() + (def.exhaust ? ' \u2022 EXH' : ''), 0, artY + artR + 11);

    /* Parchment description plaque with larger, higher-contrast text */
    var boxY = y + h * 0.605;
    var boxH = h * 0.35;
    fillRoundRect(ctx, x + 8, boxY, w - 16, boxH, 7, EB.PAL.parchment, '#b89f6b', 1.2);

    ctx.fillStyle = EB.PAL.ink;
    ctx.font = 'bold ' + (w < 160 ? 12 : 13.5) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    var lines = wrapLines(ctx, def.text, w - 22);
    var lineH = w < 160 ? 15 : 17;
    var startTextY = boxY + (boxH - lines.length * lineH) / 2;
    for (var li = 0; li < lines.length; li++) {
      ctx.fillText(lines[li], 0, startTextY + li * lineH);
    }

    if (opts.sold) {
      ctx.fillStyle = 'rgba(14, 9, 29, 0.72)';
      roundRectPath(ctx, x, y, w, h, 12);
      ctx.fill();
      ctx.fillStyle = EB.PAL.coral;
      ctx.font = 'bold 20px sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText('SOLD', 0, 0);
    }

    ctx.restore();
  }

  function drawNodeSymbol(ctx, type, x, y, r, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.font = 'bold ' + Math.round(r * 1.05) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var sym = '\u2694';
    if (type === 'elite') sym = '\u272a';
    else if (type === 'shop') sym = '\u2696';
    else if (type === 'rest') sym = '\u2739';
    else if (type === 'treasure') sym = '\u2756';
    else if (type === 'boss') sym = '\u2604';
    ctx.fillText(sym, x, y + 1);
    ctx.restore();
  }

  function nodeColor(type) {
    if (type === 'boss') return EB.PAL.crimson;
    if (type === 'elite') return EB.PAL.gold;
    if (type === 'shop') return EB.PAL.teal;
    if (type === 'rest') return EB.PAL.heal;
    if (type === 'treasure') return EB.PAL.gold;
    return EB.PAL.coral;
  }

  function drawMap(ctx, state, ui, t) {
    var pal = EB.PAL;
    var map = state.map;

    /* Map parchment/spire panel */
    fillRoundRect(ctx, 130, 72, 1020, 622, 16, 'rgba(28, 19, 52, 0.84)', pal.border, 2);

    ctx.fillStyle = pal.parchment;
    ctx.font = 'bold 18px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE OBSIDIAN SPIRE', 640, 92);

    /* Floor row labels on left */
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'right';
    for (var r = 0; r < map.rows; r++) {
      var sampleNode = { row: r, col: 0, cols: 1 };
      var rowPos = EB.Layout.nodeXY(sampleNode);
      ctx.fillStyle = r === 7 ? pal.gold : pal.parchmentMuted;
      ctx.fillText(r === 7 ? 'BOSS' : 'FL ' + (r + 1), 172, rowPos.y + 4);
      ctx.strokeStyle = 'rgba(139, 108, 255, 0.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(184, rowPos.y);
      ctx.lineTo(1096, rowPos.y);
      ctx.stroke();
    }

    /* Map nodes lookup */
    var byId = {};
    for (var i = 0; i < map.nodes.length; i++) {
      byId[map.nodes[i].id] = map.nodes[i];
    }

    /* Draw edges */
    for (var ni = 0; ni < map.nodes.length; ni++) {
      var n = map.nodes[ni];
      var p1 = EB.Layout.nodeXY(n);
      for (var ei = 0; ei < n.edges.length; ei++) {
        var target = byId[n.edges[ei]];
        if (!target) continue;
        var p2 = EB.Layout.nodeXY(target);
        var isActiveEdge = n.id === map.currentId && map.available.indexOf(target.id) !== -1;
        var isVisitedEdge = n.visited && target.visited;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        var midY = (p1.y + p2.y) / 2;
        ctx.bezierCurveTo(p1.x, midY, p2.x, midY, p2.x, p2.y);

        if (isActiveEdge) {
          ctx.strokeStyle = pal.gold;
          ctx.lineWidth = 3.2;
          ctx.setLineDash([8, 5]);
          ctx.lineDashOffset = -t * 28;
        } else if (isVisitedEdge) {
          ctx.strokeStyle = 'rgba(255, 201, 77, 0.65)';
          ctx.lineWidth = 2.6;
        } else {
          ctx.strokeStyle = 'rgba(139, 108, 255, 0.34)';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 5]);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    /* Draw nodes */
    for (var k = 0; k < map.nodes.length; k++) {
      var node = map.nodes[k];
      var pos = EB.Layout.nodeXY(node);
      var isAvail = map.available.indexOf(node.id) !== -1;
      var isCurrent = map.currentId === node.id;
      var isHover = ui && ui.hoverNodeId === node.id;
      var baseR = node.type === 'boss' ? 28 : 20;
      var col = nodeColor(node.type);

      ctx.save();
      if (isAvail) {
        var pulse = 1 + 0.14 * Math.sin(t * 5);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, (baseR + 7) * pulse, 0, Math.PI * 2);
        ctx.strokeStyle = pal.gold;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      if (isCurrent) {
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, baseR + 6, 0, Math.PI * 2);
        ctx.strokeStyle = pal.teal;
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(pos.x, pos.y, isHover && isAvail ? baseR + 3 : baseR, 0, Math.PI * 2);
      ctx.fillStyle = node.visited ? '#2a1d4a' : (isAvail ? '#392666' : '#1b1332');
      ctx.fill();
      ctx.lineWidth = isAvail ? 2.6 : 1.6;
      ctx.strokeStyle = node.visited ? pal.parchmentMuted : (isAvail ? col : 'rgba(139, 108, 255, 0.5)');
      ctx.stroke();

      drawNodeSymbol(ctx, node.type, pos.x, pos.y, baseR, node.visited ? pal.parchmentMuted : col);

      if (node.visited) {
        ctx.fillStyle = pal.gold;
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('\u2713', pos.x + baseR - 2, pos.y - baseR + 4);
      }

      if (node.type === 'boss') {
        fillRoundRect(ctx, pos.x + 38, pos.y - 12, 128, 24, 12, 'rgba(38, 14, 34, 0.92)', pal.crimson, 1.4);
        ctx.fillStyle = pal.parchment;
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('ARCHON OF ASH', pos.x + 102, pos.y);
      }
      ctx.restore();
    }

    /* Map Legend bar at bottom */
    var legend = [
      { type: 'battle', label: 'Battle' },
      { type: 'elite', label: 'Elite' },
      { type: 'shop', label: 'Shop' },
      { type: 'rest', label: 'Campfire' },
      { type: 'treasure', label: 'Treasure' },
      { type: 'boss', label: 'Boss' }
    ];
    var lx = 290;
    for (var li = 0; li < legend.length; li++) {
      var item = legend[li];
      var lc = nodeColor(item.type);
      drawNodeSymbol(ctx, item.type, lx, 667, 13, lc);
      ctx.fillStyle = pal.parchmentMuted;
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.label, lx + 14, 667);
      lx += 126;
    }
  }

  function drawPlayerSprite(ctx, rect, t) {
    var cx = rect.cx;
    var cy = rect.cy + Math.sin(t * 2.2) * 3;
    var pal = EB.PAL;

    ctx.save();
    /* Ground shadow & rune disc */
    ctx.beginPath();
    ctx.ellipse(rect.cx, rect.y + rect.h - 14, 52, 14, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(47, 212, 196, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    /* Cloak body */
    ctx.beginPath();
    ctx.moveTo(cx - 34, rect.y + rect.h - 18);
    ctx.quadraticCurveTo(cx - 28, cy - 10, cx - 12, cy - 35);
    ctx.lineTo(cx + 14, cy - 35);
    ctx.quadraticCurveTo(cx + 32, cy - 8, cx + 38, rect.y + rect.h - 18);
    ctx.closePath();
    var cloakGrad = ctx.createLinearGradient(cx, cy - 40, cx, rect.y + rect.h);
    cloakGrad.addColorStop(0, '#4f3399');
    cloakGrad.addColorStop(1, '#20133d');
    ctx.fillStyle = cloakGrad;
    ctx.fill();
    ctx.strokeStyle = pal.gold;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    /* Hood & glowing eyes */
    ctx.beginPath();
    ctx.arc(cx, cy - 46, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#332066';
    ctx.fill();
    ctx.strokeStyle = pal.violetBright;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx + 2, cy - 45, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#110a22';
    ctx.fill();

    ctx.fillStyle = pal.gold;
    ctx.beginPath();
    ctx.arc(cx - 2, cy - 45, 2.5, 0, Math.PI * 2);
    ctx.arc(cx + 7, cy - 45, 2.5, 0, Math.PI * 2);
    ctx.fill();

    /* Ember staff & floating flame */
    ctx.strokeStyle = '#a37b4b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx + 36, rect.y + rect.h - 16);
    ctx.lineTo(cx + 46, cy - 58);
    ctx.stroke();

    var flameR = 11 + Math.sin(t * 6) * 1.8;
    var fGrad = ctx.createRadialGradient(cx + 46, cy - 66, 2, cx + 46, cy - 66, flameR * 1.6);
    fGrad.addColorStop(0, '#fff2b0');
    fGrad.addColorStop(0.5, pal.coral);
    fGrad.addColorStop(1, 'rgba(255, 107, 74, 0)');
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.arc(cx + 46, cy - 66, flameR * 1.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawEnemySprite(ctx, enemy, rect, t, isTargeted) {
    var cx = rect.cx;
    var bob = Math.sin(t * 2.6 + enemy.uid) * 4;
    var cy = rect.cy + bob;
    var hue = enemy.hue || EB.PAL.coral;
    var figScale = 1.35;
    var pivotY = cy - 6;

    ctx.save();
    /* Ground shadow scaled to match larger enemy silhouette */
    ctx.beginPath();
    ctx.ellipse(rect.cx, rect.y + rect.h - 12, rect.w * 0.42, 13, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.fill();

    if (isTargeted) {
      ctx.strokeStyle = EB.PAL.gold;
      ctx.lineWidth = 2.5;
      var pad = 2;
      var bx = rect.x + pad;
      var by = rect.y + pad;
      var bw = rect.w - pad * 2;
      var bh = rect.h - pad * 2;
      ctx.strokeRect(bx, by, bw, bh);
    }

    /* Scale enemy figures up ~35% around their visual center */
    ctx.translate(cx, pivotY);
    ctx.scale(figScale, figScale);
    ctx.translate(-cx, -pivotY);

    if (enemy.kind === 'imp') {
      /* Wings */
      ctx.fillStyle = '#331c4a';
      ctx.strokeStyle = hue;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy - 10);
      ctx.lineTo(cx - 52, cy - 36);
      ctx.lineTo(cx - 40, cy + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx + 12, cy - 10);
      ctx.lineTo(cx + 52, cy - 36);
      ctx.lineTo(cx + 40, cy + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      /* Body & horns */
      ctx.beginPath();
      ctx.arc(cx, cy + 6, 26, 0, Math.PI * 2);
      ctx.fillStyle = '#2b1840';
      ctx.fill();
      ctx.strokeStyle = hue;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx - 14, cy - 16);
      ctx.lineTo(cx - 24, cy - 40);
      ctx.lineTo(cx - 4, cy - 20);
      ctx.moveTo(cx + 14, cy - 16);
      ctx.lineTo(cx + 24, cy - 40);
      ctx.lineTo(cx + 4, cy - 20);
      ctx.fillStyle = hue;
      ctx.fill();

      ctx.fillStyle = EB.PAL.gold;
      ctx.beginPath();
      ctx.arc(cx - 9, cy + 2, 3.5, 0, Math.PI * 2);
      ctx.arc(cx + 9, cy + 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (enemy.kind === 'wisp') {
      /* Ethereal floating core + orbiting shards */
      var wGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 44);
      wGrad.addColorStop(0, '#ffffff');
      wGrad.addColorStop(0.45, hue);
      wGrad.addColorStop(1, 'rgba(23, 16, 43, 0)');
      ctx.fillStyle = wGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 44, 0, Math.PI * 2);
      ctx.fill();

      for (var s = 0; s < 4; s++) {
        var ang = t * 1.8 + (s * Math.PI) / 2;
        var sx = cx + Math.cos(ang) * 34;
        var sy = cy + Math.sin(ang) * 18;
        ctx.fillStyle = hue;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 8);
        ctx.lineTo(sx + 6, sy);
        ctx.lineTo(sx, sy + 8);
        ctx.lineTo(sx - 6, sy);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#120a24';
      ctx.beginPath();
      ctx.arc(cx - 7, cy - 2, 3, 0, Math.PI * 2);
      ctx.arc(cx + 7, cy - 2, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (enemy.kind === 'brute') {
      /* Heavy basalt golem */
      fillRoundRect(ctx, cx - 44, cy - 38, 88, 92, 16, '#2a1d3d', hue, 2.2);
      fillRoundRect(ctx, cx - 54, cy - 22, 18, 56, 8, '#382552', hue, 1.5);
      fillRoundRect(ctx, cx + 36, cy - 22, 18, 56, 8, '#382552', hue, 1.5);

      /* Glowing core & eyes */
      ctx.beginPath();
      ctx.arc(cx, cy + 12, 14, 0, Math.PI * 2);
      ctx.fillStyle = hue;
      ctx.fill();

      ctx.fillStyle = '#ffe58f';
      ctx.fillRect(cx - 18, cy - 24, 12, 5);
      ctx.fillRect(cx + 6, cy - 24, 12, 5);
    } else if (enemy.kind === 'knight') {
      /* Armored sentinel */
      ctx.beginPath();
      ctx.moveTo(cx - 32, cy + 52);
      ctx.lineTo(cx - 24, cy - 30);
      ctx.lineTo(cx, cy - 52);
      ctx.lineTo(cx + 24, cy - 30);
      ctx.lineTo(cx + 32, cy + 52);
      ctx.closePath();
      ctx.fillStyle = '#251a40';
      ctx.fill();
      ctx.strokeStyle = hue;
      ctx.lineWidth = 2;
      ctx.stroke();

      /* Visor glow */
      ctx.fillStyle = hue;
      ctx.fillRect(cx - 12, cy - 32, 24, 4);

      /* Sword on side */
      ctx.strokeStyle = EB.PAL.parchment;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 38, cy + 36);
      ctx.lineTo(cx - 46, cy - 44);
      ctx.stroke();
    } else {
      /* Boss: Archon of Ash */
      var haloR = 68 + Math.sin(t * 3) * 3;
      ctx.strokeStyle = 'rgba(255, 75, 92, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy - 8, haloR, 0, Math.PI * 2);
      ctx.stroke();

      for (var hi = 0; hi < 8; hi++) {
        var ha = t * 0.7 + (hi * Math.PI) / 4;
        ctx.fillStyle = EB.PAL.gold;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ha) * haloR, cy - 8 + Math.sin(ha) * haloR, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      /* Mantle */
      ctx.beginPath();
      ctx.moveTo(cx - 56, cy + 62);
      ctx.lineTo(cx - 34, cy - 42);
      ctx.lineTo(cx, cy - 68);
      ctx.lineTo(cx + 34, cy - 42);
      ctx.lineTo(cx + 56, cy + 62);
      ctx.closePath();
      var bGrad = ctx.createLinearGradient(cx, cy - 68, cx, cy + 62);
      bGrad.addColorStop(0, '#5a1e44');
      bGrad.addColorStop(1, '#1c0f2e');
      ctx.fillStyle = bGrad;
      ctx.fill();
      ctx.strokeStyle = EB.PAL.gold;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      /* Crown + core */
      ctx.fillStyle = EB.PAL.coral;
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = EB.PAL.gold;
      ctx.fillRect(cx - 14, cy - 38, 10, 5);
      ctx.fillRect(cx + 4, cy - 38, 10, 5);
    }
    ctx.restore();
  }

  function drawHpBar(ctx, cx, y, w, hp, maxHp, block, label) {
    var x = cx - w / 2;
    fillRoundRect(ctx, x, y, w, 16, 8, '#100a1f', EB.PAL.border, 1.2);
    var ratio = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
    if (ratio > 0) {
      fillRoundRect(ctx, x + 2, y + 2, Math.max(6, (w - 4) * ratio), 12, 6, block > 0 ? EB.PAL.teal : EB.PAL.coral);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hp + ' / ' + maxHp, cx, y + 8);

    if (block > 0) {
      fillRoundRect(ctx, x - 34, y - 3, 30, 22, 6, EB.PAL.tealDeep, EB.PAL.teal, 1.5);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('\u26e8' + block, x - 19, y + 8);
    }

    if (label) {
      ctx.fillStyle = EB.PAL.parchment;
      ctx.font = 'bold 13px Georgia, serif';
      ctx.fillText(label, cx, y - 12);
    }
  }

  function drawStatusPills(ctx, cx, y, items) {
    if (!items.length) return;
    var totalW = 0;
    for (var i = 0; i < items.length; i++) {
      totalW += items[i].w + (i > 0 ? 6 : 0);
    }
    var x = cx - totalW / 2;
    for (var j = 0; j < items.length; j++) {
      var it = items[j];
      fillRoundRect(ctx, x, y, it.w, 20, 6, it.bg, it.border, 1.2);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(it.text, x + it.w / 2, y + 10);
      x += it.w + 6;
    }
  }

  function drawEnemyIntent(ctx, state, enemy, rect) {
    if (!enemy.intent) return;
    var intent = enemy.intent;
    var bg = '#331020';
    var border = '#ff785a';
    var iconColor = '#ff8a6b';
    var icon = '\u2694';
    var label = '';

    if (intent.kind === 'attack') {
      var dmg = EB.Engine.intentDamage(state, enemy);
      icon = '\u2694';
      label = 'ATK ' + dmg;
      bg = '#331020';
      border = '#ff785a';
      iconColor = '#ff957a';
    } else if (intent.kind === 'defend') {
      icon = '\u26e8';
      label = 'DEF ' + intent.value;
      bg = '#0d2a30';
      border = '#3be8d6';
      iconColor = '#5df5e5';
    } else if (intent.kind === 'buff') {
      icon = '\u2726';
      label = 'STR +' + intent.value;
      bg = '#2e210b';
      border = '#ffd25e';
      iconColor = '#ffd25e';
    } else if (intent.kind === 'debuff') {
      icon = '\u25c8';
      label = 'VULN +' + intent.value;
      bg = '#23133d';
      border = '#c7b5ff';
      iconColor = '#d4c6ff';
    }

    ctx.save();
    ctx.font = 'bold 13px sans-serif';
    var iconStr = icon + ' ';
    var iconW = ctx.measureText(iconStr).width;
    var labelW = ctx.measureText(label).width;
    var bw = Math.max(96, Math.ceil(iconW + labelW) + 26);
    var bh = 28;
    var bx = rect.cx - bw / 2;
    var by = rect.y - 44;

    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 2;
    fillRoundRect(ctx, bx, by, bw, bh, 9, bg, border, 2);

    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    var startX = rect.cx - (iconW + labelW) / 2;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = iconColor;
    ctx.fillText(iconStr, startX, by + bh / 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, startX + iconW, by + bh / 2);
    ctx.restore();
  }

  function drawMiniMap(ctx, state, t) {
    var sx = EB.Layout.SIDEBAR_X;
    var sw = EB.Layout.SIDEBAR_W;
    ctx.save();
    fillRoundRect(ctx, sx, 54, sw, EB.H - 54, 0, 'rgba(18, 12, 34, 0.94)', EB.PAL.border, 1.5);

    ctx.fillStyle = EB.PAL.parchment;
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPIRE MAP', sx + sw / 2, 78);
    ctx.fillStyle = EB.PAL.parchmentMuted;
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('Floor ' + state.floor + ' / 8', sx + sw / 2, 98);

    var map = state.map;
    var byId = {};
    for (var i = 0; i < map.nodes.length; i++) {
      byId[map.nodes[i].id] = map.nodes[i];
    }

    function miniPos(node) {
      var nx = node && typeof node.x === 'number' ? (node.x - 180) / (1100 - 180) : 0.5;
      if (nx < 0) nx = 0;
      if (nx > 1) nx = 1;
      var row = node ? node.row : 0;
      var ny = 1 - row / 7;
      return {
        x: Math.round(sx + 44 + nx * (sw - 62)),
        y: Math.round(146 + ny * 458)
      };
    }

    /* Floor tick labels along the left gutter of the mini-map */
    for (var r = 0; r < map.rows; r++) {
      var rowPos = miniPos({ row: r, x: 180 });
      var isCurFloor = (r + 1 === state.floor) || (state.floor === 0 && r === 0);
      ctx.strokeStyle = isCurFloor ? 'rgba(255, 201, 77, 0.25)' : 'rgba(139, 108, 255, 0.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx + 38, rowPos.y);
      ctx.lineTo(sx + sw - 12, rowPos.y);
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 9.5px sans-serif';
      ctx.fillStyle = r === 7 ? EB.PAL.gold : (isCurFloor ? EB.PAL.parchment : '#8f7eb3');
      ctx.fillText(r === 7 ? 'BOSS' : 'F' + (r + 1), sx + 8, rowPos.y);
    }

    for (var ni = 0; ni < map.nodes.length; ni++) {
      var n = map.nodes[ni];
      var p1 = miniPos(n);
      for (var ei = 0; ei < n.edges.length; ei++) {
        var target = byId[n.edges[ei]];
        if (!target) continue;
        var p2 = miniPos(target);
        ctx.strokeStyle = n.visited && target.visited ? EB.PAL.gold : 'rgba(139, 108, 255, 0.36)';
        ctx.lineWidth = n.visited && target.visited ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
    }

    for (var k = 0; k < map.nodes.length; k++) {
      var node = map.nodes[k];
      var pos = miniPos(node);
      var isCur = map.currentId === node.id;
      var isAvail = map.available.indexOf(node.id) !== -1;
      var col = nodeColor(node.type);
      var rad = node.type === 'boss' ? 8 : 5;

      if (isCur) {
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, rad + 4 + Math.sin(t * 5) * 1.5, 0, Math.PI * 2);
        ctx.strokeStyle = EB.PAL.gold;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (isAvail) {
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, rad + 3, 0, Math.PI * 2);
        ctx.strokeStyle = EB.PAL.teal;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(pos.x, pos.y, rad, 0, Math.PI * 2);
      ctx.fillStyle = isCur ? EB.PAL.gold : (node.visited ? col : '#2b1e4d');
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      if (node.type === 'boss') {
        ctx.fillStyle = EB.PAL.gold;
        ctx.font = 'bold 9.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('ARCHON', pos.x, pos.y - 16);
      }
    }

    /* Compact room legend at the base of the sidebar */
    fillRoundRect(ctx, sx + 10, 628, sw - 20, 78, 8, 'rgba(26, 18, 48, 0.9)', EB.PAL.border, 1.2);
    var miniLegend = [
      { type: 'battle', label: 'Battle' },
      { type: 'elite', label: 'Elite' },
      { type: 'shop', label: 'Shop' },
      { type: 'rest', label: 'Camp' },
      { type: 'treasure', label: 'Relic' },
      { type: 'boss', label: 'Boss' }
    ];
    for (var li = 0; li < miniLegend.length; li++) {
      var item = miniLegend[li];
      var lCol = li % 2;
      var lRow = Math.floor(li / 2);
      var lx = sx + 22 + lCol * 74;
      var ly = 644 + lRow * 22;
      ctx.beginPath();
      ctx.arc(lx, ly, 4, 0, Math.PI * 2);
      ctx.fillStyle = nodeColor(item.type);
      ctx.fill();
      ctx.fillStyle = EB.PAL.parchmentMuted;
      ctx.font = '10.5px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.label, lx + 9, ly);
    }
    ctx.restore();
  }

  function drawBattle(ctx, state, ui, t) {
    var b = state.battle;
    if (!b) return;
    var pal = EB.PAL;

    /* Arena floor plate */
    ctx.save();
    ctx.fillStyle = 'rgba(34, 23, 64, 0.45)';
    ctx.beginPath();
    ctx.ellipse(555, 430, 480, 58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(139, 108, 255, 0.2)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    /* Player */
    var pRect = EB.Layout.playerRect();
    drawPlayerSprite(ctx, pRect, t);
    drawHpBar(ctx, pRect.cx, pRect.y + pRect.h + 12, 160, state.hp, state.maxHp, b.playerBlock, 'Arcanist');

    var pStatuses = [];
    if (b.strength > 0) pStatuses.push({ text: 'Str +' + b.strength, w: 58, bg: '#5a3a16', border: pal.gold });
    if (state.playerVuln > 0) pStatuses.push({ text: 'Vuln ' + state.playerVuln, w: 62, bg: '#3e2466', border: pal.violet });
    drawStatusPills(ctx, pRect.cx, pRect.y + pRect.h + 36, pStatuses);

    /* Enemies */
    for (var i = 0; i < b.enemies.length; i++) {
      var e = b.enemies[i];
      if (e.hp <= 0) continue;
      var eRect = EB.Layout.enemyRect(i, b.enemies.length);
      var isHoverEnemy = ui && ui.hoverEnemyIdx === i;
      drawEnemySprite(ctx, e, eRect, t, isHoverEnemy && state.selected >= 0);
      drawEnemyIntent(ctx, state, e, eRect);
      drawHpBar(ctx, eRect.cx, eRect.y + eRect.h + 12, Math.min(168, eRect.w + 10), e.hp, e.maxHp, e.block, e.name);

      var eStatuses = [];
      if (e.strength > 0) eStatuses.push({ text: 'Str +' + e.strength, w: 54, bg: '#5a3a16', border: pal.gold });
      if (e.vuln > 0) eStatuses.push({ text: 'Vuln ' + e.vuln, w: 58, bg: '#3e2466', border: pal.violet });
      if (e.brand > 0) eStatuses.push({ text: '\u2739 ' + e.brand, w: 52, bg: '#611d20', border: pal.coral });
      drawStatusPills(ctx, eRect.cx, eRect.y + eRect.h + 36, eStatuses);
    }

    /* Targeting line when an enemy-targeted card is selected */
    if (state.selected >= 0 && state.selected < b.hand.length) {
      var selDef = EB.Engine.cardDef(b.hand[state.selected]);
      if (selDef && selDef.target === 'enemy') {
        var cRect = EB.Layout.handCardRect(state.selected, b.hand.length);
        var tx = ui && ui.mouseX != null ? ui.mouseX : 850;
        var ty = ui && ui.mouseY != null ? ui.mouseY : 320;
        if (ui && ui.hoverEnemyIdx >= 0 && b.enemies[ui.hoverEnemyIdx] && b.enemies[ui.hoverEnemyIdx].hp > 0) {
          var er = EB.Layout.enemyRect(ui.hoverEnemyIdx, b.enemies.length);
          tx = er.cx;
          ty = er.cy;
        }
        ctx.save();
        ctx.strokeStyle = pal.gold;
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 6]);
        ctx.lineDashOffset = -t * 40;
        ctx.beginPath();
        ctx.moveTo(cRect.cx, cRect.y - 16);
        ctx.quadraticCurveTo((cRect.cx + tx) / 2, Math.min(cRect.y, ty) - 80, tx, ty);
        ctx.stroke();
        ctx.restore();
      }
    }

    /* Energy Orb */
    var orb = EB.Layout.energyOrb();
    var orbGrad = ctx.createRadialGradient(orb.cx - 10, orb.cy - 10, 4, orb.cx, orb.cy, orb.r);
    orbGrad.addColorStop(0, b.energy > 0 ? '#ffe58f' : '#584b7a');
    orbGrad.addColorStop(0.55, b.energy > 0 ? pal.coral : '#332852');
    orbGrad.addColorStop(1, '#1d1338');
    ctx.beginPath();
    ctx.arc(orb.cx, orb.cy, orb.r, 0, Math.PI * 2);
    ctx.fillStyle = orbGrad;
    ctx.fill();
    ctx.strokeStyle = b.energy > 0 ? pal.gold : pal.border;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.energy + '/' + b.maxEnergy, orb.cx, orb.cy - 2);
    ctx.fillStyle = pal.parchmentMuted;
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText('ENERGY', orb.cx, orb.cy + 20);

    /* Potions next to Energy orb */
    for (var pi = 0; pi < 2; pi++) {
      var pr = EB.Layout.potionRect(pi);
      var hasPot = pi < state.potions;
      fillRoundRect(ctx, pr.x, pr.y, pr.w, pr.h, 10, hasPot ? '#2a1d4d' : '#160f29', hasPot ? (pi === 0 ? pal.heal : pal.gold) : pal.border, 1.5);
      ctx.fillStyle = hasPot ? (pi === 0 ? pal.heal : pal.gold) : '#594b7a';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(pi === 0 ? '\u2625' : '\u2739', pr.x + pr.w / 2, pr.y + 18);
      ctx.font = '9px sans-serif';
      ctx.fillStyle = hasPot ? pal.parchment : '#594b7a';
      ctx.fillText(pi === 0 ? '+12HP' : '+1E/6B', pr.x + pr.w / 2, pr.y + 37);
    }

    /* Draw Pile */
    var dp = EB.Layout.deckPileRect();
    fillRoundRect(ctx, dp.x, dp.y, dp.w, dp.h, 9, '#241845', pal.violet, 1.8);
    ctx.fillStyle = pal.parchment;
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(String(b.drawPile.length), dp.x + dp.w / 2, dp.y + 38);
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = pal.violetBright;
    ctx.fillText('DRAW', dp.x + dp.w / 2, dp.y + 68);

    /* Discard & Exhaust Piles */
    var disc = EB.Layout.discardPileRect();
    fillRoundRect(ctx, disc.x, disc.y, disc.w, disc.h, 9, '#241845', pal.coral, 1.8);
    ctx.fillStyle = pal.parchment;
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(String(b.discard.length), disc.x + disc.w / 2, disc.y + 38);
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = pal.coralBright;
    ctx.fillText('DISCARD', disc.x + disc.w / 2, disc.y + 68);

    if (b.exhaustPile.length > 0) {
      var exh = EB.Layout.exhaustPileRect();
      fillRoundRect(ctx, exh.x, exh.y, exh.w, exh.h, 6, '#1a1230', pal.parchmentMuted, 1.2);
      ctx.fillStyle = pal.parchmentMuted;
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('EXH: ' + b.exhaustPile.length, exh.x + exh.w / 2, exh.y + exh.h / 2);
    }

    /* End Turn button */
    var et = EB.Layout.endTurnRect();
    var etHover = ui && ui.hoverButton === 'endTurn';
    fillRoundRect(ctx, et.x, et.y, et.w, et.h, 10, etHover ? pal.coral : '#472359', pal.gold, 2);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText('END TURN', et.x + et.w / 2, et.y + et.h / 2 + 1);

    /* Hand Cards (draw hovered/selected last so it rises on top cleanly) */
    var n = b.hand.length;
    var topIdx = state.selected >= 0 ? state.selected : state.hover;
    for (var hi = 0; hi < n; hi++) {
      if (hi === topIdx) continue;
      var cInst = b.hand[hi];
      var cDef = EB.Engine.cardDef(cInst);
      var rect = EB.Layout.handCardRect(hi, n);
      drawCard(ctx, cDef, rect, {
        playable: b.energy >= cDef.cost,
        dimmed: b.energy < cDef.cost
      });
    }
    if (topIdx >= 0 && topIdx < n) {
      var tInst = b.hand[topIdx];
      var tDef = EB.Engine.cardDef(tInst);
      var tRect = EB.Layout.handCardRect(topIdx, n);
      drawCard(ctx, tDef, tRect, {
        hovered: state.hover === topIdx,
        selected: state.selected === topIdx,
        playable: b.energy >= tDef.cost,
        dimmed: b.energy < tDef.cost
      });
    }

    /* Mini-Map Sidebar */
    drawMiniMap(ctx, state, t);
  }

  function drawReward(ctx, state, ui) {
    var rew = state.reward;
    if (!rew) return;
    var pal = EB.PAL;

    fillRoundRect(ctx, 180, 88, 920, 560, 18, 'rgba(28, 19, 52, 0.92)', pal.gold, 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (rew.isTreasure) {
      ctx.fillStyle = pal.gold;
      ctx.font = 'bold 28px Georgia, serif';
      ctx.fillText('ANCIENT RELIC CHEST', 640, 134);
      ctx.fillStyle = pal.parchment;
      ctx.font = '16px sans-serif';
      ctx.fillText('Claimed +' + rew.gold + ' Gold!', 640, 172);

      if (rew.relic) {
        var tr = EB.Layout.treasureRelicRect();
        var hov = ui && ui.hoverButton === 'treasureRelic';
        fillRoundRect(ctx, tr.x, tr.y, tr.w, tr.h, 14, hov ? '#382766' : '#241845', pal.gold, 2.4);
        ctx.fillStyle = pal.gold;
        ctx.font = 'bold 42px sans-serif';
        ctx.fillText(rew.relic.icon, tr.x + tr.w / 2, tr.y + 46);
        ctx.fillStyle = pal.parchment;
        ctx.font = 'bold 20px Georgia, serif';
        ctx.fillText(rew.relic.name, tr.x + tr.w / 2, tr.y + 94);
        ctx.fillStyle = pal.parchmentMuted;
        ctx.font = '14px sans-serif';
        ctx.fillText(rew.relic.text, tr.x + tr.w / 2, tr.y + 128);
      }

      var cr = EB.Layout.continueRect();
      var hovC = ui && ui.hoverButton === 'continue';
      fillRoundRect(ctx, cr.x, cr.y, cr.w, cr.h, 10, hovC ? pal.coral : '#382561', pal.gold, 2);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 16px Georgia, serif';
      ctx.fillText(rew.relic && !rew.relicClaimed ? 'CLAIM & CONTINUE' : 'CONTINUE', cr.x + cr.w / 2, cr.y + cr.h / 2);
      return;
    }

    ctx.fillStyle = pal.gold;
    ctx.font = 'bold 26px Georgia, serif';
    ctx.fillText('VICTORY SPOILS', 640, 118);
    ctx.fillStyle = pal.parchment;
    ctx.font = '15px sans-serif';
    ctx.fillText('Earned +' + rew.gold + ' Gold \u2022 Choose 1 card to add to your deck', 640, 148);

    if (rew.relic && !rew.relicClaimed) {
      var rr = EB.Layout.rewardRelicRect();
      var hovRel = ui && ui.hoverButton === 'rewardRelic';
      fillRoundRect(ctx, rr.x, rr.y, rr.w, rr.h, 10, hovRel ? '#3b2868' : '#261a47', pal.gold, 1.8);
      ctx.fillStyle = pal.gold;
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(rew.relic.icon + ' Bonus Relic: ' + rew.relic.name + ' (Click to Claim)', rr.x + rr.w / 2, rr.y + 21);
      ctx.fillStyle = pal.parchmentMuted;
      ctx.font = '12px sans-serif';
      ctx.fillText(rew.relic.text, rr.x + rr.w / 2, rr.y + 43);
    }

    for (var i = 0; i < rew.cards.length; i++) {
      var rect = EB.Layout.rewardRect(i);
      var cardRect = {
        x: rect.x,
        y: rect.y + (rew.relic && !rew.relicClaimed ? 18 : 0),
        w: rect.w,
        h: rect.h,
        cx: rect.x + rect.w / 2,
        cy: rect.y + rect.h / 2 + (rew.relic && !rew.relicClaimed ? 18 : 0),
        angle: 0
      };
      drawCard(ctx, rew.cards[i], cardRect, {
        hovered: ui && ui.hoverRewardIdx === i,
        playable: true
      });
    }

    var skipR = EB.Layout.continueRect();
    var skipHov = ui && ui.hoverButton === 'continue';
    fillRoundRect(ctx, skipR.x, skipR.y, skipR.w, skipR.h, 10, skipHov ? '#463278' : '#281c4a', pal.borderBright, 1.8);
    ctx.fillStyle = pal.parchment;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText('SKIP CARD', skipR.x + skipR.w / 2, skipR.y + skipR.h / 2);
  }

  function drawShop(ctx, state, ui) {
    var shop = state.shop;
    if (!shop) return;
    var pal = EB.PAL;

    fillRoundRect(ctx, 130, 82, 1020, 566, 18, 'rgba(28, 19, 52, 0.92)', pal.teal, 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pal.teal;
    ctx.font = 'bold 26px Georgia, serif';
    ctx.fillText('ASHEN MERCHANT', 640, 118);
    ctx.fillStyle = pal.gold;
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('Your Gold: ' + state.gold + 'g', 640, 148);

    for (var i = 0; i < shop.cards.length; i++) {
      var offer = shop.cards[i];
      var rect = EB.Layout.shopRect(i);
      var cardRect = {
        x: rect.x,
        y: rect.y,
        w: rect.w,
        h: rect.h - 28,
        cx: rect.x + rect.w / 2,
        cy: rect.y + (rect.h - 28) / 2,
        angle: 0
      };
      var def = EB.Engine.cardDef(offer);
      drawCard(ctx, def, cardRect, {
        hovered: !offer.sold && ui && ui.hoverShopIdx === i,
        playable: !offer.sold && state.gold >= offer.price,
        sold: offer.sold
      });

      var canBuy = !offer.sold && state.gold >= offer.price;
      fillRoundRect(ctx, rect.x + 28, rect.y + rect.h - 22, rect.w - 56, 26, 8, '#17102b', canBuy ? pal.gold : pal.border, 1.4);
      ctx.fillStyle = offer.sold ? pal.parchmentMuted : (canBuy ? pal.gold : pal.crimson);
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(offer.sold ? 'OWNED' : offer.price + ' Gold', rect.x + rect.w / 2, rect.y + rect.h - 9);
    }

    var healRect = EB.Layout.shopRect(4);
    var heal = shop.heal;
    var healCan = !heal.used && state.gold >= heal.price && state.hp < state.maxHp;
    var healHov = ui && ui.hoverShopIdx === 4;
    fillRoundRect(ctx, healRect.x, healRect.y, healRect.w, healRect.h, 12, healHov && healCan ? '#244542' : '#1b2c3b', healCan ? pal.heal : pal.border, 1.8);
    ctx.fillStyle = heal.used ? pal.parchmentMuted : pal.heal;
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText(
      heal.used ? 'MENDING USED' : '\u2625 Mend +' + heal.amount + ' HP  (' + heal.price + ' Gold)',
      healRect.x + healRect.w / 2,
      healRect.y + healRect.h / 2
    );

    var cont = EB.Layout.continueRect();
    var hovC = ui && ui.hoverButton === 'continue';
    fillRoundRect(ctx, cont.x, cont.y, cont.w, cont.h, 10, hovC ? pal.coral : '#382561', pal.gold, 2);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText('LEAVE SHOP', cont.x + cont.w / 2, cont.y + cont.h / 2);
  }

  function drawRest(ctx, state, ui, t) {
    var pal = EB.PAL;
    fillRoundRect(ctx, 180, 88, 920, 560, 18, 'rgba(28, 19, 52, 0.92)', pal.heal, 2);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pal.gold;
    ctx.font = 'bold 28px Georgia, serif';
    ctx.fillText('EMBER CAMPFIRE', 640, 134);

    /* Campfire glow icon */
    var glowR = 26 + Math.sin(t * 6) * 3;
    var cGrad = ctx.createRadialGradient(640, 184, 3, 640, 184, glowR * 1.5);
    cGrad.addColorStop(0, '#fff2b0');
    cGrad.addColorStop(0.5, pal.coral);
    cGrad.addColorStop(1, 'rgba(255, 107, 74, 0)');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.arc(640, 184, glowR * 1.5, 0, Math.PI * 2);
    ctx.fill();

    var r0 = EB.Layout.restRect(0);
    var h0 = ui && ui.hoverRestIdx === 0;
    fillRoundRect(ctx, r0.x, r0.y, r0.w, r0.h, 14, h0 ? '#234242' : '#1b2c3d', pal.heal, 2);
    ctx.fillStyle = pal.heal;
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('\u2625', r0.x + r0.w / 2, r0.y + 52);
    ctx.fillStyle = pal.parchment;
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('REST & MEND', r0.x + r0.w / 2, r0.y + 105);
    var healAmt = Math.round(state.maxHp * 0.3);
    ctx.fillStyle = pal.parchmentMuted;
    ctx.font = '14px sans-serif';
    ctx.fillText('Heal +' + healAmt + ' HP (' + state.hp + ' \u2192 ' + Math.min(state.maxHp, state.hp + healAmt) + ')', r0.x + r0.w / 2, r0.y + 144);

    var r1 = EB.Layout.restRect(1);
    var h1 = ui && ui.hoverRestIdx === 1;
    var nextUp = null;
    for (var i = 0; i < state.deck.length; i++) {
      var inst = state.deck[i];
      if (!inst.upgraded && EB.CARD_MAP[inst.cardId] && EB.CARD_MAP[inst.cardId].up) {
        nextUp = EB.CARD_MAP[inst.cardId].name;
        break;
      }
    }
    fillRoundRect(ctx, r1.x, r1.y, r1.w, r1.h, 14, h1 && nextUp ? '#422c66' : '#261a47', nextUp ? pal.gold : pal.border, 2);
    ctx.fillStyle = nextUp ? pal.gold : pal.parchmentMuted;
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('\u2692', r1.x + r1.w / 2, r1.y + 52);
    ctx.fillStyle = pal.parchment;
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('FORGE CARD', r1.x + r1.w / 2, r1.y + 105);
    ctx.fillStyle = nextUp ? pal.upgrade : pal.parchmentMuted;
    ctx.font = '14px sans-serif';
    ctx.fillText(nextUp ? 'Upgrade: ' + nextUp + '+' : 'All cards upgraded', r1.x + r1.w / 2, r1.y + 144);

    var r2 = EB.Layout.restRect(2);
    var h2 = ui && ui.hoverButton === 'continue';
    fillRoundRect(ctx, r2.x, r2.y, r2.w, r2.h, 10, h2 ? pal.coral : '#382561', pal.borderBright, 1.8);
    ctx.fillStyle = pal.parchment;
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText('LEAVE CAMPFIRE', r2.x + r2.w / 2, r2.y + r2.h / 2);
  }

  function drawEndScreen(ctx, state, ui) {
    var win = state.screen === 'win';
    var pal = EB.PAL;
    fillRoundRect(ctx, 240, 110, 800, 520, 20, 'rgba(24, 15, 44, 0.94)', win ? pal.gold : pal.crimson, 2.5);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = win ? pal.gold : pal.coral;
    ctx.font = 'bold 38px Georgia, serif';
    ctx.fillText(win ? 'VICTORY IN THE SPIRE' : 'CLAIMED BY ASH', 640, 180);

    ctx.fillStyle = pal.parchment;
    ctx.font = '16px sans-serif';
    ctx.fillText(
      win ? 'The Archon of Ash has fallen. Your deck burns eternal.' : 'The embers fade, yet another climb awaits.',
      640,
      230
    );

    var stats = [
      'Floor Reached: ' + state.floor + ' / 8',
      'Final HP: ' + state.hp + ' / ' + state.maxHp,
      'Deck Size: ' + state.deck.length + ' cards',
      'Relics Held: ' + state.relics.length,
      'Gold Collected: ' + state.gold + 'g',
      'Run Seed: ' + state.seed
    ];
    for (var i = 0; i < stats.length; i++) {
      ctx.fillStyle = i % 2 === 0 ? pal.parchment : pal.parchmentMuted;
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(stats[i], 640, 286 + i * 34);
    }

    var cr = EB.Layout.continueRect();
    var hov = ui && ui.hoverButton === 'continue';
    fillRoundRect(ctx, cr.x, cr.y, cr.w, cr.h, 12, hov ? pal.coral : '#472566', pal.gold, 2);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText('START NEW RUN', cr.x + cr.w / 2, cr.y + cr.h / 2);
  }

  function drawFloaters(ctx, state) {
    if (!state.floaters || !state.floaters.length) return;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (var i = 0; i < state.floaters.length; i++) {
      var f = state.floaters[i];
      var alpha = Math.max(0, Math.min(1, f.life / (f.maxLife || 1)));
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 18px sans-serif';
      ctx.strokeStyle = '#0e081a';
      ctx.lineWidth = 4;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color || EB.PAL.gold;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();
  }

  function draw(ctx, state, ui) {
    var t = (ui && ui.time) || 0;
    drawBackground(ctx, state, t);

    if (state.screen === 'map') {
      drawMap(ctx, state, ui, t);
    } else if (state.screen === 'battle') {
      drawBattle(ctx, state, ui, t);
    } else if (state.screen === 'reward') {
      drawReward(ctx, state, ui);
    } else if (state.screen === 'shop') {
      drawShop(ctx, state, ui);
    } else if (state.screen === 'rest') {
      drawRest(ctx, state, ui, t);
    } else if (state.screen === 'win' || state.screen === 'lose') {
      drawEndScreen(ctx, state, ui);
    }

    drawFloaters(ctx, state);
  }

  EB.Render = {
    draw: draw,
    drawCard: drawCard,
    updateEffects: updateEffects,
    fillRoundRect: fillRoundRect,
    roundRectPath: roundRectPath,
    wrapLines: wrapLines,
    nodeColor: nodeColor
  };
})(EB);
