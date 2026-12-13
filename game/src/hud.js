/* Emberbound Deck - Top HUD bar, message ribbon, Deck viewer overlay, and hover tooltips */
var EB = (typeof globalThis !== 'undefined' && globalThis.EB) || {};
if (typeof globalThis !== 'undefined') globalThis.EB = EB;

(function (EB) {
  'use strict';

  function drawTopBar(ctx, state, ui) {
    var pal = EB.PAL;
    var fillRR = EB.Render.fillRoundRect;

    fillRR(ctx, 0, 0, EB.W, EB.Layout.TOP_BAR_H, 0, 'rgba(15, 10, 31, 0.94)', pal.border, 1.5);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pal.coral;
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText('\u2739 EMBERBOUND', 18, 27);

    /* HP Pill with proportional vitality bar fill */
    var hpRatio = state.maxHp > 0 ? Math.max(0, Math.min(1, state.hp / state.maxHp)) : 0;
    fillRR(ctx, 206, 10, 126, 34, 8, '#23173d', pal.crimson, 1.5);
    if (hpRatio > 0) {
      fillRR(ctx, 208, 12, Math.max(8, Math.round(122 * hpRatio)), 30, 6, 'rgba(224, 72, 99, 0.28)');
    }
    ctx.fillStyle = pal.crimson;
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('\u2665', 218, 27);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(state.hp + ' / ' + state.maxHp, 238, 27);

    /* Gold Pill */
    fillRR(ctx, 342, 10, 94, 34, 8, '#23173d', pal.gold, 1.4);
    ctx.fillStyle = pal.gold;
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('\u25c8 ' + state.gold + 'g', 354, 27);

    /* Relics */
    for (var ri = 0; ri < state.relics.length && ri < 8; ri++) {
      var relic = EB.RELIC_MAP[state.relics[ri]];
      if (!relic) continue;
      var rr = EB.Layout.relicRect(ri);
      var hov = ui && ui.hoverRelicIdx === ri;
      fillRR(ctx, rr.x, rr.y, rr.w, rr.h, 7, hov ? '#3c296e' : '#241845', hov ? pal.gold : pal.borderBright, 1.4);
      ctx.fillStyle = pal.gold;
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(relic.icon, rr.x + rr.w / 2, rr.y + rr.h / 2 + 1);
    }

    /* Floor / Turn Pill */
    fillRR(ctx, 872, 10, 160, 34, 8, '#20153c', pal.border, 1.2);
    ctx.textAlign = 'center';
    ctx.fillStyle = pal.parchment;
    ctx.font = 'bold 12.5px sans-serif';
    var turnStr = state.screen === 'battle' && state.battle ? ' \u2022 T' + state.battle.turn : '';
    ctx.fillText('Floor ' + state.floor + '/8' + turnStr, 952, 27);

    /* Deck button */
    var db = EB.Layout.topDeckBtnRect();
    var dbHov = ui && ui.hoverButton === 'deckBtn';
    fillRR(ctx, db.x, db.y, db.w, db.h, 8, dbHov ? '#3c296e' : '#261a47', ui && ui.showDeck ? pal.gold : pal.violet, 1.4);
    ctx.fillStyle = pal.parchment;
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('Deck (' + state.deck.length + ')', db.x + db.w / 2, db.y + db.h / 2);

    /* Mute button */
    var mb = EB.Layout.muteBtnRect();
    var mbHov = ui && ui.hoverButton === 'muteBtn';
    var muted = EB.Audio && EB.Audio.isMuted ? EB.Audio.isMuted() : false;
    fillRR(ctx, mb.x, mb.y, mb.w, mb.h, 8, mbHov ? '#3c296e' : '#261a47', muted ? pal.parchmentMuted : pal.teal, 1.4);
    ctx.fillStyle = pal.parchment;
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(muted ? 'SFX: OFF' : 'SFX: ON', mb.x + mb.w / 2, mb.y + mb.h / 2);

    /* New Run button */
    var nb = EB.Layout.newRunBtnRect();
    var nbHov = ui && ui.hoverButton === 'newRunBtn';
    fillRR(ctx, nb.x, nb.y, nb.w, nb.h, 8, nbHov ? '#5c263f' : '#2f1938', pal.coral, 1.4);
    ctx.fillStyle = pal.parchment;
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('New Run', nb.x + nb.w / 2, nb.y + nb.h / 2);
  }

  function drawMessageBanner(ctx, state) {
    if (!state.message) return;
    var cx = state.screen === 'battle' ? 552 : 640;
    var y = 69;
    if (state.screen === 'map' || state.screen === 'reward' || state.screen === 'shop' || state.screen === 'rest') {
      return;
    }
    ctx.save();
    ctx.font = 'bold 13px sans-serif';
    var msgW = ctx.measureText(state.message).width;
    var w = Math.min(660, Math.max(290, Math.ceil(msgW) + 46));
    EB.Render.fillRoundRect(ctx, cx - w / 2, y - 14, w, 28, 14, 'rgba(15, 9, 30, 0.92)', EB.PAL.borderBright, 1.4);
    ctx.fillStyle = EB.PAL.parchment;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.message, cx, y);
    ctx.restore();
  }

  function drawDeckOverlay(ctx, state, ui) {
    if (!ui || !ui.showDeck) return;
    var pal = EB.PAL;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 6, 20, 0.86)';
    ctx.fillRect(0, 0, EB.W, EB.H);

    EB.Render.fillRoundRect(ctx, 80, 62, 1120, 624, 16, '#1a1133', pal.gold, 2);

    var atkCount = 0;
    var defCount = 0;
    var skillCount = 0;
    var upgCount = 0;
    for (var di = 0; di < state.deck.length; di++) {
      var dDef = EB.Engine.cardDef(state.deck[di]);
      if (!dDef) continue;
      if (dDef.upgraded) upgCount++;
      if (dDef.type === 'attack') atkCount++;
      else if (dDef.type === 'defend') defCount++;
      else skillCount++;
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pal.gold;
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText('YOUR DECK (' + state.deck.length + ' CARDS)', 640, 92);

    ctx.fillStyle = pal.parchmentMuted;
    ctx.font = '12.5px sans-serif';
    ctx.fillText(
      atkCount + ' Attack \u2022 ' + defCount + ' Defend \u2022 ' + skillCount + ' Skill/Power \u2022 ' + upgCount + ' Upgraded',
      640,
      115
    );

    var closeRect = { x: 1090, y: 78, w: 92, h: 34 };
    EB.Render.fillRoundRect(ctx, closeRect.x, closeRect.y, closeRect.w, closeRect.h, 8, '#3b245e', pal.coral, 1.5);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('CLOSE', closeRect.x + closeRect.w / 2, closeRect.y + closeRect.h / 2);

    var maxShow = Math.min(state.deck.length, 18);
    var cols = 6;
    var cw = 152;
    var ch = 164;
    var gapX = 20;
    var gapY = 12;
    var startX = 640 - (cols * cw + (cols - 1) * gapX) / 2;
    var startY = 136;

    for (var i = 0; i < maxShow; i++) {
      var row = Math.floor(i / cols);
      var col = i % cols;
      var x = startX + col * (cw + gapX);
      var y = startY + row * (ch + gapY);
      EB.Render.drawCard(ctx, state.deck[i], {
        x: x,
        y: y,
        w: cw,
        h: ch,
        cx: x + cw / 2,
        cy: y + ch / 2,
        angle: 0
      }, { playable: true });
    }

    ctx.fillStyle = pal.parchmentMuted;
    ctx.font = '12.5px sans-serif';
    var footer = state.deck.length > maxShow
      ? '+ ' + (state.deck.length - maxShow) + ' more cards in deck \u2022 Click anywhere or press [Esc] / [D] to close'
      : 'Click anywhere or press [Esc] / [D] to close';
    ctx.fillText(footer, 640, 668);
    ctx.restore();
  }

  function drawTooltip(ctx, state, ui) {
    if (!ui || ui.showDeck) return;
    var title = '';
    var body = '';
    var tx = ui.mouseX || 0;
    var ty = ui.mouseY || 0;

    if (ui.hoverRelicIdx >= 0 && state.relics[ui.hoverRelicIdx]) {
      var r = EB.RELIC_MAP[state.relics[ui.hoverRelicIdx]];
      if (r) {
        title = r.icon + ' ' + r.name;
        body = r.text;
      }
    } else if (ui.hoverButton === 'deckBtn') {
      title = 'Inspect Deck [D]';
      body = 'View all ' + state.deck.length + ' cards in your current Spire deck.';
    } else if (ui.hoverButton === 'muteBtn') {
      title = 'Toggle Audio [M]';
      body = 'Mute or unmute procedural Web Audio sound effects.';
    } else if (ui.hoverButton === 'newRunBtn') {
      title = 'Start New Run';
      body = 'Begin a fresh seeded climb from Floor 1.';
    } else if (ui.hoverButton === 'endTurn') {
      title = 'End Turn [Space / E]';
      body = 'Discard remaining hand and resolve enemy intents.';
    } else if (state.screen === 'map' && ui.hoverNodeId) {
      var nodes = state.map.nodes;
      for (var i = 0; i < nodes.length; i++) {
        if (nodes[i].id === ui.hoverNodeId) {
          var n = nodes[i];
          var labels = {
            battle: 'Battle Room',
            elite: 'Elite Encounter',
            shop: 'Ashen Merchant',
            rest: 'Ember Campfire',
            treasure: 'Treasure Chest',
            boss: 'Boss: Archon of Ash'
          };
          var avail = state.map.available.indexOf(n.id) !== -1;
          title = labels[n.type] || n.type;
          body = avail ? 'Floor ' + (n.row + 1) + ' \u2022 Click to enter' : (n.visited ? 'Floor ' + (n.row + 1) + ' \u2022 Visited' : 'Floor ' + (n.row + 1) + ' \u2022 Locked');
          break;
        }
      }
    } else if (state.screen === 'battle' && state.battle && ui.hoverEnemyIdx >= 0) {
      var e = state.battle.enemies[ui.hoverEnemyIdx];
      if (e && e.hp > 0 && e.intent) {
        title = e.name + ' (' + e.hp + '/' + e.maxHp + ' HP)';
        var moveText = '';
        if (e.intent.kind === 'attack') {
          moveText = 'ATK ' + EB.Engine.intentDamage(state, e) + ' (' + e.intent.label + ')';
        } else if (e.intent.kind === 'defend') {
          moveText = 'DEF ' + e.intent.value + ' (' + e.intent.label + ')';
        } else if (e.intent.kind === 'buff') {
          moveText = 'STR +' + e.intent.value + ' (' + e.intent.label + ')';
        } else {
          moveText = 'VULN +' + e.intent.value + ' (' + e.intent.label + ')';
        }
        var extras = [];
        if (e.block > 0) extras.push('Block ' + e.block);
        if (e.brand > 0) extras.push('Brand ' + e.brand);
        if (e.vuln > 0) extras.push('Vuln ' + e.vuln);
        body = 'Intent: ' + moveText + (extras.length ? ' \u2022 ' + extras.join(', ') : '');
      }
    }

    if (!title) return;
    ctx.save();
    ctx.font = '12px sans-serif';
    var lines = EB.Render.wrapLines(ctx, body, 290);
    ctx.font = 'bold 13px Georgia, serif';
    var titleW = ctx.measureText(title).width;
    ctx.font = '12px sans-serif';
    var maxLineW = titleW;
    for (var li = 0; li < lines.length; li++) {
      maxLineW = Math.max(maxLineW, ctx.measureText(lines[li]).width);
    }

    var w = Math.max(200, Math.min(324, Math.ceil(maxLineW) + 26));
    var h = 36 + lines.length * 16;
    var x = Math.max(12, Math.min(EB.W - w - 12, tx + 16));
    var y = Math.max(60, Math.min(EB.H - h - 12, ty + 16));

    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    EB.Render.fillRoundRect(ctx, x, y, w, h, 8, 'rgba(14, 9, 28, 0.96)', EB.PAL.gold, 1.6);

    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = EB.PAL.gold;
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText(title, x + 12, y + 17);
    ctx.fillStyle = EB.PAL.parchment;
    ctx.font = '12px sans-serif';
    for (var bi = 0; bi < lines.length; bi++) {
      ctx.fillText(lines[bi], x + 12, y + 36 + bi * 16);
    }
    ctx.restore();
  }

  function draw(ctx, state, ui) {
    drawTopBar(ctx, state, ui);
    drawMessageBanner(ctx, state);
    drawDeckOverlay(ctx, state, ui);
    drawTooltip(ctx, state, ui);
  }

  EB.HUD = {
    draw: draw
  };
})(EB);
