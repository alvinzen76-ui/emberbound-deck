/* Emberbound Deck - Mouse, drag-play, and keyboard input controller */
var EB = (typeof globalThis !== 'undefined' && globalThis.EB) || {};
if (typeof globalThis !== 'undefined') globalThis.EB = EB;

(function (EB) {
  'use strict';

  function hitRect(x, y, r) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  function toCanvasCoords(canvas, clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: 0, y: 0 };
    return {
      x: ((clientX - rect.left) / rect.width) * EB.W,
      y: ((clientY - rect.top) / rect.height) * EB.H
    };
  }

  function hitHandCard(x, y, state) {
    if (!state.battle) return -1;
    var hand = state.battle.hand;
    var n = hand.length;
    var topIdx = state.selected >= 0 ? state.selected : state.hover;
    if (topIdx >= 0 && topIdx < n) {
      var topR = EB.Layout.handCardRect(topIdx, n);
      var liftTop = state.selected === topIdx ? -24 : -14;
      if (hitRect(x, y - liftTop, topR)) return topIdx;
    }
    for (var i = n - 1; i >= 0; i--) {
      if (i === topIdx) continue;
      var r = EB.Layout.handCardRect(i, n);
      if (hitRect(x, y, r)) return i;
    }
    return -1;
  }

  function hitEnemy(x, y, state) {
    if (!state.battle) return -1;
    var enemies = state.battle.enemies;
    for (var i = 0; i < enemies.length; i++) {
      if (enemies[i].hp <= 0) continue;
      var r = EB.Layout.enemyRect(i, enemies.length);
      if (hitRect(x, y, { x: r.x - 10, y: r.y - 40, w: r.w + 20, h: r.h + 75 })) {
        return i;
      }
    }
    return -1;
  }

  function hitMapNode(x, y, state) {
    var nodes = state.map.nodes;
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      var pos = EB.Layout.nodeXY(n);
      var r = n.type === 'boss' ? 32 : 24;
      var dx = x - pos.x;
      var dy = y - pos.y;
      if (dx * dx + dy * dy <= r * r) {
        return n;
      }
    }
    return null;
  }

  function playWithSound(state, handIdx, targetIdx) {
    var b = state.battle;
    if (!b || handIdx < 0 || handIdx >= b.hand.length) return false;
    var def = EB.Engine.cardDef(b.hand[handIdx]);
    var ok = EB.Engine.playCard(state, handIdx, targetIdx);
    if (!ok) {
      EB.Audio.play('click');
      return false;
    }
    if (state.screen === 'win') {
      EB.Audio.play('win');
    } else if (def.dmg > 0) {
      EB.Audio.play('hit');
    } else if (def.block > 0) {
      EB.Audio.play('block');
    } else if (def.strength > 0 || def.energy > 0 || def.heal > 0) {
      EB.Audio.play('buff');
    } else {
      EB.Audio.play('card');
    }
    return true;
  }

  function updateHover(x, y, app) {
    var state = app.state;
    var ui = app.ui;
    ui.mouseX = x;
    ui.mouseY = y;
    ui.hoverButton = null;
    ui.hoverRelicIdx = -1;
    ui.hoverNodeId = null;
    ui.hoverEnemyIdx = -1;
    ui.hoverRewardIdx = -1;
    ui.hoverShopIdx = -1;
    ui.hoverRestIdx = -1;
    state.hover = -1;

    if (hitRect(x, y, EB.Layout.topDeckBtnRect())) ui.hoverButton = 'deckBtn';
    else if (hitRect(x, y, EB.Layout.muteBtnRect())) ui.hoverButton = 'muteBtn';
    else if (hitRect(x, y, EB.Layout.newRunBtnRect())) ui.hoverButton = 'newRunBtn';

    for (var ri = 0; ri < state.relics.length && ri < 8; ri++) {
      if (hitRect(x, y, EB.Layout.relicRect(ri))) {
        ui.hoverRelicIdx = ri;
        break;
      }
    }

    if (ui.showDeck) return;

    if (state.screen === 'map') {
      var node = hitMapNode(x, y, state);
      if (node) ui.hoverNodeId = node.id;
    } else if (state.screen === 'battle' && state.battle) {
      if (hitRect(x, y, EB.Layout.endTurnRect())) {
        ui.hoverButton = 'endTurn';
      }
      var eIdx = hitEnemy(x, y, state);
      if (eIdx >= 0) ui.hoverEnemyIdx = eIdx;
      var hIdx = hitHandCard(x, y, state);
      if (hIdx >= 0) state.hover = hIdx;
    } else if (state.screen === 'reward' && state.reward) {
      var rew = state.reward;
      if (rew.isTreasure) {
        if (rew.relic && hitRect(x, y, EB.Layout.treasureRelicRect())) ui.hoverButton = 'treasureRelic';
        else if (hitRect(x, y, EB.Layout.continueRect())) ui.hoverButton = 'continue';
      } else {
        if (rew.relic && !rew.relicClaimed && hitRect(x, y, EB.Layout.rewardRelicRect())) {
          ui.hoverButton = 'rewardRelic';
        }
        var offsetY = rew.relic && !rew.relicClaimed ? 18 : 0;
        for (var rwi = 0; rwi < rew.cards.length; rwi++) {
          var rr = EB.Layout.rewardRect(rwi);
          if (hitRect(x, y, { x: rr.x, y: rr.y + offsetY, w: rr.w, h: rr.h })) {
            ui.hoverRewardIdx = rwi;
            break;
          }
        }
        if (hitRect(x, y, EB.Layout.continueRect())) ui.hoverButton = 'continue';
      }
    } else if (state.screen === 'shop' && state.shop) {
      for (var si = 0; si < 5; si++) {
        if (hitRect(x, y, EB.Layout.shopRect(si))) {
          ui.hoverShopIdx = si;
          break;
        }
      }
      if (hitRect(x, y, EB.Layout.continueRect())) ui.hoverButton = 'continue';
    } else if (state.screen === 'rest') {
      if (hitRect(x, y, EB.Layout.restRect(0))) ui.hoverRestIdx = 0;
      else if (hitRect(x, y, EB.Layout.restRect(1))) ui.hoverRestIdx = 1;
      else if (hitRect(x, y, EB.Layout.continueRect())) ui.hoverButton = 'continue';
    } else if (state.screen === 'win' || state.screen === 'lose') {
      if (hitRect(x, y, EB.Layout.continueRect())) ui.hoverButton = 'continue';
    }
  }

  function handlePointerDown(x, y, app) {
    var state = app.state;
    var ui = app.ui;

    /* Top bar controls */
    if (hitRect(x, y, EB.Layout.topDeckBtnRect())) {
      ui.showDeck = !ui.showDeck;
      EB.Audio.play('click');
      return;
    }
    if (hitRect(x, y, EB.Layout.muteBtnRect())) {
      EB.Audio.toggleMute();
      return;
    }
    if (hitRect(x, y, EB.Layout.newRunBtnRect())) {
      app.startNewRun();
      EB.Audio.play('click');
      return;
    }

    if (ui.showDeck) {
      ui.showDeck = false;
      EB.Audio.play('click');
      return;
    }

    if (state.screen === 'map') {
      var node = hitMapNode(x, y, state);
      if (node && state.map.available.indexOf(node.id) !== -1) {
        EB.Engine.enterNode(state, node.id);
        EB.Audio.play('card');
      }
      return;
    }

    if (state.screen === 'battle' && state.battle) {
      /* Potions */
      for (var pi = 0; pi < 2; pi++) {
        if (pi < state.potions && hitRect(x, y, EB.Layout.potionRect(pi))) {
          if (EB.Engine.usePotion(state, pi)) {
            EB.Audio.play('buff');
          }
          return;
        }
      }

      /* End Turn */
      if (hitRect(x, y, EB.Layout.endTurnRect())) {
        EB.Engine.endTurn(state);
        if (state.screen === 'lose') EB.Audio.play('lose');
        else if (state.screen === 'win') EB.Audio.play('win');
        else EB.Audio.play('turn');
        return;
      }

      /* Enemy click while a card is selected */
      var enemyIdx = hitEnemy(x, y, state);
      if (enemyIdx >= 0 && state.selected >= 0) {
        playWithSound(state, state.selected, enemyIdx);
        return;
      }

      /* Hand card click */
      var cardIdx = hitHandCard(x, y, state);
      if (cardIdx >= 0) {
        var def = EB.Engine.cardDef(state.battle.hand[cardIdx]);
        if (!def || state.battle.energy < def.cost) {
          state.message = 'Not enough energy!';
          EB.Audio.play('click');
          return;
        }
        var aliveCount = 0;
        var soleIdx = -1;
        for (var ei = 0; ei < state.battle.enemies.length; ei++) {
          if (state.battle.enemies[ei].hp > 0) {
            aliveCount++;
            soleIdx = ei;
          }
        }
        if (def.target !== 'enemy') {
          playWithSound(state, cardIdx, null);
        } else if (aliveCount === 1) {
          playWithSound(state, cardIdx, soleIdx);
        } else {
          state.selected = state.selected === cardIdx ? -1 : cardIdx;
          ui.dragCardIdx = cardIdx;
          state.message = state.selected >= 0 ? 'Click an enemy to target ' + def.name + '.' : 'Card deselected.';
          EB.Audio.play('click');
        }
        return;
      }

      /* Clicking empty space deselects */
      state.selected = -1;
      return;
    }

    if (state.screen === 'reward' && state.reward) {
      var rew = state.reward;
      if (rew.isTreasure) {
        if ((rew.relic && hitRect(x, y, EB.Layout.treasureRelicRect())) || hitRect(x, y, EB.Layout.continueRect())) {
          EB.Engine.chooseReward(state, 0);
          EB.Audio.play('coin');
        }
        return;
      }
      if (rew.relic && !rew.relicClaimed && hitRect(x, y, EB.Layout.rewardRelicRect())) {
        EB.Engine.chooseReward(state, 'relic');
        EB.Audio.play('coin');
        return;
      }
      var offsetY = rew.relic && !rew.relicClaimed ? 18 : 0;
      for (var rwi = 0; rwi < rew.cards.length; rwi++) {
        var rr = EB.Layout.rewardRect(rwi);
        if (hitRect(x, y, { x: rr.x, y: rr.y + offsetY, w: rr.w, h: rr.h })) {
          EB.Engine.chooseReward(state, rwi);
          EB.Audio.play('card');
          return;
        }
      }
      if (hitRect(x, y, EB.Layout.continueRect())) {
        EB.Engine.chooseReward(state, null);
        EB.Audio.play('click');
      }
      return;
    }

    if (state.screen === 'shop' && state.shop) {
      for (var si = 0; si < 5; si++) {
        if (hitRect(x, y, EB.Layout.shopRect(si))) {
          if (EB.Engine.buyShop(state, si)) {
            EB.Audio.play('coin');
          } else {
            EB.Audio.play('click');
          }
          return;
        }
      }
      if (hitRect(x, y, EB.Layout.continueRect())) {
        EB.Engine.continueToMap(state);
        EB.Audio.play('click');
      }
      return;
    }

    if (state.screen === 'rest') {
      if (hitRect(x, y, EB.Layout.restRect(0))) {
        EB.Engine.restChoice(state, 'heal');
        EB.Audio.play('buff');
      } else if (hitRect(x, y, EB.Layout.restRect(1))) {
        if (EB.Engine.restChoice(state, 'upgrade')) EB.Audio.play('win');
        else EB.Audio.play('click');
      } else if (hitRect(x, y, EB.Layout.continueRect())) {
        EB.Engine.restChoice(state, 'leave');
        EB.Audio.play('click');
      }
      return;
    }

    if (state.screen === 'win' || state.screen === 'lose') {
      if (hitRect(x, y, EB.Layout.continueRect())) {
        app.startNewRun();
        EB.Audio.play('click');
      }
    }
  }

  function handlePointerUp(x, y, app) {
    var ui = app.ui;
    var state = app.state;
    if (ui.dragCardIdx >= 0 && state.screen === 'battle' && state.battle) {
      var eIdx = hitEnemy(x, y, state);
      if (eIdx >= 0) {
        playWithSound(state, ui.dragCardIdx, eIdx);
      }
    }
    ui.dragCardIdx = -1;
  }

  function bind(canvas, app) {
    canvas.addEventListener('mousemove', function (ev) {
      var pt = toCanvasCoords(canvas, ev.clientX, ev.clientY);
      updateHover(pt.x, pt.y, app);
    });

    canvas.addEventListener('mousedown', function (ev) {
      var pt = toCanvasCoords(canvas, ev.clientX, ev.clientY);
      updateHover(pt.x, pt.y, app);
      handlePointerDown(pt.x, pt.y, app);
    });

    canvas.addEventListener('mouseup', function (ev) {
      var pt = toCanvasCoords(canvas, ev.clientX, ev.clientY);
      handlePointerUp(pt.x, pt.y, app);
    });

    window.addEventListener('keydown', function (ev) {
      var key = ev.key;
      var state = app.state;
      var ui = app.ui;

      if (key === 'Escape') {
        if (ui.showDeck) ui.showDeck = false;
        else state.selected = -1;
        return;
      }
      if (key === 'd' || key === 'D') {
        ui.showDeck = !ui.showDeck;
        EB.Audio.play('click');
        return;
      }
      if (key === 'm' || key === 'M') {
        EB.Audio.toggleMute();
        return;
      }
      if (ui.showDeck) return;

      if (state.screen === 'battle' && state.battle) {
        if (key === ' ' || key === 'e' || key === 'E') {
          ev.preventDefault();
          EB.Engine.endTurn(state);
          if (state.screen === 'lose') EB.Audio.play('lose');
          else if (state.screen === 'win') EB.Audio.play('win');
          else EB.Audio.play('turn');
          return;
        }
        var num = parseInt(key, 10);
        if (num >= 1 && num <= 9 && num <= state.battle.hand.length) {
          var idx = num - 1;
          var def = EB.Engine.cardDef(state.battle.hand[idx]);
          if (def && def.target !== 'enemy') {
            playWithSound(state, idx, null);
          } else {
            var alive = [];
            for (var i = 0; i < state.battle.enemies.length; i++) {
              if (state.battle.enemies[i].hp > 0) alive.push(i);
            }
            if (alive.length === 1) playWithSound(state, idx, alive[0]);
            else {
              state.selected = idx;
              EB.Audio.play('click');
            }
          }
        }
      } else if ((state.screen === 'win' || state.screen === 'lose') && key === 'Enter') {
        app.startNewRun();
      }
    });
  }

  EB.Input = {
    bind: bind,
    updateHover: updateHover,
    handlePointerDown: handlePointerDown
  };
})(EB);
