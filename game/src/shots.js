/* Emberbound Deck - Deterministic scene presets for visual verification and previewing */
var EB = (typeof globalThis !== 'undefined' && globalThis.EB) || {};
if (typeof globalThis !== 'undefined') globalThis.EB = EB;

(function (EB) {
  'use strict';

  function findNodeOfType(state, type) {
    var nodes = state.map.nodes;
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].type === type) return nodes[i];
    }
    return null;
  }

  function advanceToRow(state, targetRow) {
    var safety = 0;
    while (state.map.available.length > 0 && safety < 12) {
      safety++;
      var id = state.map.available[0];
      var cur = null;
      for (var i = 0; i < state.map.nodes.length; i++) {
        if (state.map.nodes[i].id === id) {
          cur = state.map.nodes[i];
          break;
        }
      }
      if (!cur || cur.row >= targetRow) break;
      cur.visited = true;
      state.map.currentId = cur.id;
      state.floor = cur.row + 1;
      state.map.available = cur.edges.slice();
    }
  }

  function preset(name, app) {
    var seed = 'EMBER-2026';
    var state = EB.Engine.createRun(seed);

    if (name === 'map') {
      advanceToRow(state, 3);
      state.hp = 68;
      state.gold = 142;
      state.deck[0].upgraded = true;
      state.message = 'Floor 3 cleared — choose your next room.';
    } else if (name === 'battle') {
      advanceToRow(state, 3);
      state.floor = 4;
      state.hp = 68;
      state.gold = 142;
      state.deck[0].upgraded = true;
      state.deck.push({ uid: 901, cardId: 'pyre_cleave', upgraded: false });
      state.deck.push({ uid: 902, cardId: 'forge_stance', upgraded: true });
      EB.Engine.startBattle(state, 'battle');
      /* Play one defensive/brand setup so battle visuals show active statuses and selection */
      for (var i = 0; i < state.battle.hand.length; i++) {
        var d = EB.Engine.cardDef(state.battle.hand[i]);
        if (d && d.target === 'none' && d.cost <= 1) {
          EB.Engine.playCard(state, i, null);
          break;
        }
      }
      if (state.battle.enemies.length > 0) {
        state.battle.enemies[0].brand += 4;
        state.battle.enemies[0].vuln += 2;
      }
      state.selected = state.battle.hand.length > 1 ? 1 : 0;
    } else if (name === 'boss') {
      advanceToRow(state, 6);
      state.floor = 8;
      state.hp = 72;
      state.gold = 215;
      state.deck[0].upgraded = true;
      state.deck[4].upgraded = true;
      state.deck.push({ uid: 903, cardId: 'sunburst_nova', upgraded: false });
      state.deck.push({ uid: 904, cardId: 'crimson_lance', upgraded: true });
      state.deck.push({ uid: 905, cardId: 'eternal_kiln', upgraded: false });
      EB.Engine.startBattle(state, 'boss');
      state.battle.playerBlock = 12;
      state.battle.strength = 2;
      state.battle.enemies[0].brand = 6;
      state.battle.enemies[0].vuln = 2;
      state.battle.enemies[0].hp = 108;
    } else if (name === 'reward') {
      state.floor = 3;
      state.hp = 64;
      EB.Engine.startBattle(state, 'elite');
      for (var ei = 0; ei < state.battle.enemies.length; ei++) {
        state.battle.enemies[ei].hp = 0;
      }
      /* Force battle victory path via direct play or synthetic defeat */
      state.battle.enemies[0].hp = 1;
      state.battle.hand.unshift({ uid: 999, cardId: 'sunburst_nova', upgraded: false });
      state.battle.energy = 3;
      EB.Engine.playCard(state, 0, null);
    } else if (name === 'shop') {
      var shopNode = findNodeOfType(state, 'shop');
      if (shopNode) {
        state.map.available = [shopNode.id];
        state.gold = 185;
        EB.Engine.enterNode(state, shopNode.id);
      }
    } else if (name === 'rest') {
      var restNode = findNodeOfType(state, 'rest');
      if (restNode) {
        state.map.available = [restNode.id];
        state.hp = 52;
        EB.Engine.enterNode(state, restNode.id);
      }
    }

    if (app) {
      app.state = state;
      app.ui.showDeck = false;
    }
    return state;
  }

  EB.Shots = {
    preset: preset,
    list: function () {
      return ['map', 'battle', 'boss', 'reward', 'shop', 'rest'];
    }
  };
})(EB);
