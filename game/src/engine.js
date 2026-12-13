/* Emberbound Deck - Pure headless turn-based roguelike deckbuilder engine (no DOM dependencies) */
var EB = (typeof globalThis !== 'undefined' && globalThis.EB) || {};
if (typeof globalThis !== 'undefined') globalThis.EB = EB;

(function (EB) {
  'use strict';

  var STARTER_CARDS = [
    'ember_strike', 'ember_strike', 'ember_strike', 'ember_strike',
    'cinder_ward', 'cinder_ward', 'cinder_ward', 'cinder_ward',
    'searing_brand', 'spark_jab'
  ];

  function cloneObj(src) {
    var out = {};
    var keys = Object.keys(src);
    for (var i = 0; i < keys.length; i++) {
      out[keys[i]] = src[keys[i]];
    }
    return out;
  }

  function nextUid(state) {
    var uid = state._nextUid || 1;
    state._nextUid = uid + 1;
    return uid;
  }

  function hasRelic(state, relicId) {
    if (!state || !state.relics) return false;
    return state.relics.indexOf(relicId) !== -1;
  }

  function pushLog(state, text) {
    state.log.push(text);
    if (state.log.length > 40) {
      state.log.shift();
    }
  }

  function pushFloater(state, x, y, text, color) {
    state.floaters.push({
      x: x,
      y: y,
      text: text,
      color: color || EB.PAL.parchment,
      life: 1.1,
      maxLife: 1.1,
      vy: -42
    });
  }

  function randInt(rand, min, max) {
    return min + Math.floor(rand() * (max - min + 1));
  }

  function shuffle(arr, rand) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function cardDef(inst) {
    if (!inst) return null;
    var cardId = typeof inst === 'string' ? inst : inst.cardId;
    var base = EB.CARD_MAP[cardId];
    if (!base) return null;
    var def = cloneObj(base);
    def.baseName = base.name;
    def.upgraded = !!(typeof inst === 'object' && inst.upgraded);
    if (def.upgraded && base.up) {
      var upKeys = Object.keys(base.up);
      for (var i = 0; i < upKeys.length; i++) {
        def[upKeys[i]] = base.up[upKeys[i]];
      }
      def.name = base.name + '+';
    }
    return def;
  }

  function generateMap(state) {
    var rows = 8;
    var nodes = [];
    var byRow = [];
    var r, c;

    for (r = 0; r < rows; r++) {
      var count = r === rows - 1 ? 1 : 3 + Math.floor(state.rand() * 2);
      var rowList = [];
      for (c = 0; c < count; c++) {
        var type = 'battle';
        if (r === rows - 1) {
          type = 'boss';
        } else if (r === 0) {
          type = 'battle';
        } else {
          var roll = state.rand();
          if (r === 6) {
            if (roll < 0.45) type = 'rest';
            else if (roll < 0.72) type = 'shop';
            else type = 'battle';
          } else if (r === 1) {
            if (roll < 0.62) type = 'battle';
            else if (roll < 0.80) type = 'shop';
            else if (roll < 0.92) type = 'rest';
            else type = 'treasure';
          } else {
            if (roll < 0.45) type = 'battle';
            else if (roll < 0.62) type = 'elite';
            else if (roll < 0.76) type = 'shop';
            else if (roll < 0.89) type = 'rest';
            else type = 'treasure';
          }
        }

        var baseXY = EB.Layout.nodeXY({ row: r, col: c, cols: count });
        var jx = r === rows - 1 ? 0 : Math.round((state.rand() - 0.5) * 34);
        var jy = r === 0 || r === rows - 1 ? 0 : Math.round((state.rand() - 0.5) * 18);
        var nx = Math.max(210, Math.min(1070, baseXY.x + jx));
        var ny = Math.max(108, Math.min(624, baseXY.y + jy));

        var node = {
          id: 'r' + r + 'c' + c,
          row: r,
          col: c,
          cols: count,
          x: nx,
          y: ny,
          type: type,
          edges: [],
          visited: false
        };
        nodes.push(node);
        rowList.push(node);
      }
      byRow.push(rowList);
    }

    /* Guarantee at least one elite, shop, rest, and treasure across rows 1..6 */
    var required = ['elite', 'shop', 'rest', 'treasure'];
    for (var qi = 0; qi < required.length; qi++) {
      var reqType = required[qi];
      var exists = false;
      for (var ni = 0; ni < nodes.length; ni++) {
        if (nodes[ni].type === reqType) {
          exists = true;
          break;
        }
      }
      if (!exists) {
        var targetRow = reqType === 'rest' ? 6 : 2 + Math.floor(state.rand() * 4);
        var candidates = byRow[targetRow];
        var placed = false;
        for (var ci = 0; ci < candidates.length; ci++) {
          if (candidates[ci].type === 'battle') {
            candidates[ci].type = reqType;
            placed = true;
            break;
          }
        }
        if (!placed && candidates.length > 0) {
          candidates[0].type = reqType;
        }
      }
    }

    /* Connect each row r to row r + 1 nearest columns, non-crossing and guaranteeing full reachability */
    for (r = 0; r < rows - 1; r++) {
      var curRow = byRow[r];
      var nextRow = byRow[r + 1];
      var incoming = {};
      var maxAssigned = 0;

      for (c = 0; c < curRow.length; c++) {
        var cur = curRow[c];
        if (nextRow.length === 1) {
          cur.edges.push(nextRow[0].id);
          incoming[nextRow[0].id] = true;
          continue;
        }
        var norm = curRow.length === 1 ? 0.5 : c / (curRow.length - 1);
        var ideal = Math.round(norm * (nextRow.length - 1));
        if (ideal < maxAssigned) ideal = maxAssigned;
        if (ideal >= nextRow.length) ideal = nextRow.length - 1;

        cur.edges.push(nextRow[ideal].id);
        incoming[nextRow[ideal].id] = true;

        /* Branch optionally to next adjacent column without crossing subsequent nodes */
        var canBranchRight = ideal + 1 < nextRow.length && state.rand() < 0.48;
        if (canBranchRight) {
          cur.edges.push(nextRow[ideal + 1].id);
          incoming[nextRow[ideal + 1].id] = true;
          maxAssigned = ideal;
        } else {
          maxAssigned = ideal;
        }
      }

      /* Ensure every node on row r + 1 has at least one incoming edge */
      for (var k = 0; k < nextRow.length; k++) {
        var target = nextRow[k];
        if (incoming[target.id]) continue;
        var bestIdx = 0;
        var bestDist = Infinity;
        for (c = 0; c < curRow.length; c++) {
          var dx = Math.abs(curRow[c].x - target.x);
          if (dx < bestDist) {
            bestDist = dx;
            bestIdx = c;
          }
        }
        if (curRow[bestIdx].edges.indexOf(target.id) === -1) {
          curRow[bestIdx].edges.push(target.id);
        }
        incoming[target.id] = true;
      }
    }

    var available = [];
    for (c = 0; c < byRow[0].length; c++) {
      available.push(byRow[0][c].id);
    }

    return {
      rows: rows,
      nodes: nodes,
      currentId: null,
      available: available
    };
  }

  function findNode(state, id) {
    var nodes = state.map.nodes;
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].id === id) return nodes[i];
    }
    return null;
  }

  function rollIntent(state, enemy, isFirst) {
    var def = EB.ENEMY_MAP[enemy.defId];
    if (!def || !def.moves.length) return;
    var moves = def.moves;
    var pick = Math.floor(state.rand() * moves.length);
    if (!isFirst && enemy.lastMoveIdx === pick && moves.length > 1) {
      pick = (pick + 1 + Math.floor(state.rand() * (moves.length - 1))) % moves.length;
    }
    if (isFirst && moves[pick].kind === 'defend' && moves.length > 1 && state.rand() < 0.5) {
      pick = 0;
    }
    enemy.lastMoveIdx = pick;
    var m = moves[pick];
    enemy.intent = {
      kind: m.kind,
      value: m.value,
      label: m.label
    };
  }

  function intentDamage(state, enemy) {
    if (!enemy || !enemy.intent || enemy.intent.kind !== 'attack') return 0;
    var dmg = enemy.intent.value + (enemy.strength || 0);
    if (state && state.playerVuln > 0) {
      dmg = Math.floor(dmg * 1.5);
    }
    return Math.max(0, dmg);
  }

  function spawnEnemy(state, defId, scale) {
    var def = EB.ENEMY_MAP[defId];
    var hp = Math.max(12, Math.round(def.hp * scale));
    var enemy = {
      uid: nextUid(state),
      defId: def.id,
      name: def.name,
      kind: def.kind,
      hue: def.hue,
      hp: hp,
      maxHp: hp,
      block: 0,
      strength: 0,
      vuln: 0,
      brand: 0,
      intent: null,
      lastMoveIdx: -1
    };
    rollIntent(state, enemy, true);
    return enemy;
  }

  function pickWeightedCards(state, count, eliteBias) {
    var chosen = [];
    var usedIds = {};
    var safety = 0;
    while (chosen.length < count && safety < 100) {
      safety++;
      var r = state.rand();
      var rarity = 'common';
      if (eliteBias) {
        if (r < 0.25) rarity = 'rare';
        else if (r < 0.72) rarity = 'uncommon';
      } else {
        if (r < 0.14) rarity = 'rare';
        else if (r < 0.52) rarity = 'uncommon';
      }
      var pool = [];
      for (var i = 0; i < EB.CARDS.length; i++) {
        var c = EB.CARDS[i];
        if (c.rarity === rarity && !usedIds[c.id]) pool.push(c);
      }
      if (!pool.length) {
        for (var j = 0; j < EB.CARDS.length; j++) {
          if (!usedIds[EB.CARDS[j].id]) pool.push(EB.CARDS[j]);
        }
      }
      if (!pool.length) break;
      var card = pool[Math.floor(state.rand() * pool.length)];
      usedIds[card.id] = true;
      chosen.push(card);
    }
    return chosen;
  }

  function pickUnownedRelic(state) {
    var pool = [];
    for (var i = 0; i < EB.RELICS.length; i++) {
      if (!hasRelic(state, EB.RELICS[i].id)) pool.push(EB.RELICS[i]);
    }
    if (!pool.length) return null;
    return pool[Math.floor(state.rand() * pool.length)];
  }

  function createRun(seed) {
    var seedStr = seed != null && seed !== '' ? String(seed) : 'EMBER-101';
    var seedHash = EB.hashSeed(seedStr);
    var state = {
      seed: seedStr,
      seedHash: seedHash,
      rngState: 0,
      rand: null,
      screen: 'map',
      floor: 0,
      hp: 80,
      maxHp: 80,
      gold: 99,
      deck: [],
      relics: [],
      potions: 2,
      map: null,
      battle: null,
      reward: null,
      shop: null,
      log: [],
      floaters: [],
      message: 'Choose a starting battle on the bottom row.',
      turn: 0,
      selected: -1,
      hover: -1,
      playerVuln: 0,
      _nextUid: 1
    };

    state.rand = function () {
      var val = EB.mulberry32At(state.seedHash, state.rngState);
      state.rngState = (state.rngState + 1) >>> 0;
      return val;
    };

    for (var i = 0; i < STARTER_CARDS.length; i++) {
      state.deck.push({
        uid: nextUid(state),
        cardId: STARTER_CARDS[i],
        upgraded: false
      });
    }

    var relicPool = EB.RELICS.slice();
    shuffle(relicPool, state.rand);
    state.relics = [relicPool[0].id, relicPool[1].id];

    state.map = generateMap(state);
    pushLog(state, 'Run seeded "' + state.seed + '". Select a room to climb.');
    return state;
  }

  function drawCards(state, count) {
    var b = state.battle;
    if (!b) return 0;
    var drawn = 0;
    var maxHand = 10;
    for (var i = 0; i < count; i++) {
      if (b.hand.length >= maxHand) {
        pushLog(state, 'Hand is full (10 cards).');
        break;
      }
      if (b.drawPile.length === 0) {
        if (b.discard.length === 0) break;
        while (b.discard.length > 0) {
          b.drawPile.push(b.discard.pop());
        }
        shuffle(b.drawPile, state.rand);
        pushLog(state, 'Reshuffled discard pile.');
      }
      b.hand.push(b.drawPile.pop());
      drawn++;
    }
    return drawn;
  }

  function startBattle(state, kind) {
    var battleKind = kind || 'battle';
    var enemies = [];
    var scale = 0.86 + Math.max(0, state.floor - 1) * 0.065;

    if (battleKind === 'boss') {
      enemies.push(spawnEnemy(state, 'archon_of_ash', 1 + Math.max(0, state.floor - 7) * 0.04));
    } else if (battleKind === 'elite') {
      var elites = ['crucible_brute', 'pyre_paladin'];
      var eliteId = elites[Math.floor(state.rand() * elites.length)];
      enemies.push(spawnEnemy(state, eliteId, scale));
      if (state.floor >= 4 && state.rand() < 0.6) {
        var minionId = state.rand() < 0.5 ? 'cinder_imp' : 'gloom_wisp';
        enemies.push(spawnEnemy(state, minionId, scale * 0.85));
      }
    } else {
      var normals = ['cinder_imp', 'gloom_wisp', 'slag_brute', 'lantern_wisp', 'ashen_knight'];
      var nCount = state.floor <= 2 ? 2 : (state.rand() < 0.55 ? 2 : 3);
      var maxTierIdx = state.floor <= 1 ? 3 : normals.length;
      for (var i = 0; i < nCount; i++) {
        var defId = normals[Math.floor(state.rand() * maxTierIdx)];
        enemies.push(spawnEnemy(state, defId, scale));
      }
    }

    var drawPile = [];
    for (var d = 0; d < state.deck.length; d++) {
      drawPile.push(cloneObj(state.deck[d]));
    }
    shuffle(drawPile, state.rand);

    state.playerVuln = 0;
    state.turn = 1;
    state.selected = -1;
    state.hover = -1;
    state.screen = 'battle';
    state.reward = null;
    state.shop = null;
    state.battle = {
      kind: battleKind,
      enemies: enemies,
      drawPile: drawPile,
      hand: [],
      discard: [],
      exhaustPile: [],
      energy: 3,
      maxEnergy: 3,
      playerBlock: 0,
      strength: 0,
      turn: 1
    };

    if (hasRelic(state, 'ember_core')) {
      state.battle.strength += 1;
    }
    if (hasRelic(state, 'ashen_buckle')) {
      state.battle.playerBlock += 6;
    }
    if (hasRelic(state, 'sunstone_charm')) {
      state.battle.energy += 1;
    }
    if (hasRelic(state, 'obsidian_flint')) {
      for (var ei = 0; ei < enemies.length; ei++) {
        enemies[ei].brand += 2;
      }
    }

    var initialDraw = 5 + (hasRelic(state, 'quill_of_sparks') ? 1 : 0);
    drawCards(state, initialDraw);

    var label = battleKind === 'boss' ? 'Boss Battle' : (battleKind === 'elite' ? 'Elite Encounter' : 'Battle');
    state.message = label + ' — Turn 1. Play cards or End Turn.';
    pushLog(state, label + ' started on Floor ' + state.floor + '.');
    return true;
  }

  function livingEnemies(b) {
    var list = [];
    for (var i = 0; i < b.enemies.length; i++) {
      if (b.enemies[i].hp > 0) list.push(i);
    }
    return list;
  }

  function applyDamageToEnemy(state, enemy, enemyIdx, rawDmg) {
    var b = state.battle;
    var dmg = rawDmg + b.strength;
    if (enemy.vuln > 0) {
      dmg = Math.floor(dmg * 1.5);
    }
    if (dmg < 0) dmg = 0;

    var blocked = Math.min(enemy.block, dmg);
    enemy.block -= blocked;
    var hpDmg = dmg - blocked;
    enemy.hp = Math.max(0, enemy.hp - hpDmg);

    var rect = EB.Layout.enemyRect(enemyIdx, b.enemies.length);
    if (hpDmg > 0) {
      pushFloater(state, rect.cx, rect.y + 32, '-' + hpDmg, enemy.vuln > 0 ? EB.PAL.gold : EB.PAL.coral);
    } else if (blocked > 0) {
      pushFloater(state, rect.cx, rect.y + 32, 'Blocked', EB.PAL.teal);
    }
    return hpDmg;
  }

  function handleBattleVictory(state) {
    var b = state.battle;
    if (!b) return;
    var kind = b.kind;
    state.selected = -1;
    state.hover = -1;
    state.playerVuln = 0;

    if (kind === 'boss') {
      state.battle = null;
      state.reward = null;
      state.screen = 'win';
      state.message = 'Victory! You defeated the Archon of Ash!';
      pushLog(state, 'Boss slain! The Spire is conquered.');
      return;
    }

    var gold = kind === 'elite' ? randInt(state.rand, 38, 52) : randInt(state.rand, 18, 28);
    if (hasRelic(state, 'gilded_compass')) {
      gold += 15;
    }
    state.gold += gold;

    if (hasRelic(state, 'crimson_vial') && state.hp < state.maxHp) {
      var healed = Math.min(state.maxHp - state.hp, 5);
      state.hp += healed;
      pushLog(state, 'Crimson Vial healed ' + healed + ' HP.');
    }

    var cardChoices = pickWeightedCards(state, 3, kind === 'elite');
    var bonusRelic = kind === 'elite' ? pickUnownedRelic(state) : null;

    state.battle = null;
    state.reward = {
      gold: gold,
      cards: cardChoices,
      relic: bonusRelic,
      relicClaimed: false,
      skipped: false,
      isTreasure: false
    };
    state.screen = 'reward';
    state.message = 'Victory! Earned ' + gold + ' Gold. Draft a card or skip.';
    pushLog(state, 'Won battle (+' + gold + ' Gold).');
  }

  function playCard(state, handIdx, targetIdx) {
    if (!state || state.screen !== 'battle' || !state.battle) return false;
    var b = state.battle;
    if (handIdx < 0 || handIdx >= b.hand.length) return false;

    var inst = b.hand[handIdx];
    var def = cardDef(inst);
    if (!def) return false;

    if (b.energy < def.cost) {
      state.message = 'Not enough energy for ' + def.name + '.';
      return false;
    }

    var resolvedTarget = targetIdx;
    if (def.target === 'enemy') {
      var alive = livingEnemies(b);
      if (alive.length === 0) return false;
      if (resolvedTarget == null || resolvedTarget < 0) {
        if (alive.length === 1) {
          resolvedTarget = alive[0];
        } else {
          state.message = 'Select a target enemy for ' + def.name + '.';
          return false;
        }
      } else {
        if (!b.enemies[resolvedTarget] || b.enemies[resolvedTarget].hp <= 0) {
          return false;
        }
      }
    }

    b.energy -= def.cost;
    b.hand.splice(handIdx, 1);
    state.selected = -1;

    var pRect = EB.Layout.playerRect();

    if (def.dmg > 0) {
      if (def.target === 'all') {
        for (var i = 0; i < b.enemies.length; i++) {
          if (b.enemies[i].hp > 0) {
            applyDamageToEnemy(state, b.enemies[i], i, def.dmg);
          }
        }
      } else if (def.target === 'enemy') {
        applyDamageToEnemy(state, b.enemies[resolvedTarget], resolvedTarget, def.dmg);
      }
    }

    if (def.block > 0) {
      b.playerBlock += def.block;
      pushFloater(state, pRect.cx, pRect.y + 30, '+' + def.block + ' Block', EB.PAL.teal);
    }

    if (def.heal > 0) {
      var healed = Math.min(state.maxHp - state.hp, def.heal);
      state.hp += healed;
      pushFloater(state, pRect.cx, pRect.y + 8, '+' + healed + ' HP', EB.PAL.heal);
    }

    if (def.strength > 0) {
      b.strength += def.strength;
      pushFloater(state, pRect.cx, pRect.y + 54, '+' + def.strength + ' Str', EB.PAL.gold);
    }

    if (def.energy > 0) {
      b.energy += def.energy;
      var orb = EB.Layout.energyOrb();
      pushFloater(state, orb.cx, orb.cy - 45, '+' + def.energy + ' Energy', EB.PAL.gold);
    }

    if (def.vuln > 0) {
      if (def.target === 'all') {
        for (var vi = 0; vi < b.enemies.length; vi++) {
          if (b.enemies[vi].hp > 0) {
            b.enemies[vi].vuln += def.vuln;
            var vr = EB.Layout.enemyRect(vi, b.enemies.length);
            pushFloater(state, vr.cx, vr.y + 56, '+' + def.vuln + ' Vuln', EB.PAL.violetBright);
          }
        }
      } else if (def.target === 'enemy' && b.enemies[resolvedTarget] && b.enemies[resolvedTarget].hp > 0) {
        b.enemies[resolvedTarget].vuln += def.vuln;
        var vrt = EB.Layout.enemyRect(resolvedTarget, b.enemies.length);
        pushFloater(state, vrt.cx, vrt.y + 56, '+' + def.vuln + ' Vuln', EB.PAL.violetBright);
      }
    }

    if (def.brand > 0) {
      if (def.target === 'all') {
        for (var bi = 0; bi < b.enemies.length; bi++) {
          if (b.enemies[bi].hp > 0) {
            b.enemies[bi].brand += def.brand;
            var br = EB.Layout.enemyRect(bi, b.enemies.length);
            pushFloater(state, br.cx, br.y + 76, '+' + def.brand + ' Brand', EB.PAL.coralBright);
          }
        }
      } else if (def.target === 'enemy' && b.enemies[resolvedTarget] && b.enemies[resolvedTarget].hp > 0) {
        b.enemies[resolvedTarget].brand += def.brand;
        var brt = EB.Layout.enemyRect(resolvedTarget, b.enemies.length);
        pushFloater(state, brt.cx, brt.y + 76, '+' + def.brand + ' Brand', EB.PAL.coralBright);
      }
    }

    if (def.draw > 0) {
      drawCards(state, def.draw);
    }

    if (def.exhaust || def.type === 'power') {
      b.exhaustPile.push(inst);
    } else {
      b.discard.push(inst);
    }

    var targetLabel = def.target === 'enemy' && b.enemies[resolvedTarget] ? ' -> ' + b.enemies[resolvedTarget].name : '';
    pushLog(state, 'Played ' + def.name + targetLabel + '.');
    state.message = 'Played ' + def.name + '.';

    if (livingEnemies(b).length === 0) {
      handleBattleVictory(state);
    }

    return true;
  }

  function endTurn(state) {
    if (!state || state.screen !== 'battle' || !state.battle) return false;
    var b = state.battle;

    while (b.hand.length > 0) {
      b.discard.push(b.hand.pop());
    }
    state.selected = -1;
    state.hover = -1;

    var pRect = EB.Layout.playerRect();

    for (var i = 0; i < b.enemies.length; i++) {
      var e = b.enemies[i];
      if (e.hp <= 0) continue;

      var eRect = EB.Layout.enemyRect(i, b.enemies.length);
      e.block = 0;

      /* Brand ticks at the start of each enemy's turn */
      if (e.brand > 0) {
        var burn = e.brand;
        e.hp = Math.max(0, e.hp - burn);
        e.brand = Math.max(0, e.brand - 1);
        pushFloater(state, eRect.cx, eRect.y + 36, '-' + burn + ' Brand', EB.PAL.coralBright);
        pushLog(state, e.name + ' takes ' + burn + ' Brand damage.');
        if (e.hp <= 0) {
          pushLog(state, e.name + ' succumbed to Brand!');
          continue;
        }
      }

      if (e.intent) {
        if (e.intent.kind === 'attack') {
          var dmg = intentDamage(state, e);
          var blocked = Math.min(b.playerBlock, dmg);
          b.playerBlock -= blocked;
          var hpLoss = dmg - blocked;
          state.hp = Math.max(0, state.hp - hpLoss);
          if (hpLoss > 0) {
            pushFloater(state, pRect.cx, pRect.y + 24, '-' + hpLoss, EB.PAL.crimson);
            pushLog(state, e.name + ' used ' + e.intent.label + ' for ' + hpLoss + ' dmg.');
          } else {
            pushFloater(state, pRect.cx, pRect.y + 24, 'Blocked!', EB.PAL.teal);
            pushLog(state, e.name + ' attacked, fully blocked.');
          }
        } else if (e.intent.kind === 'defend') {
          e.block += e.intent.value;
          pushFloater(state, eRect.cx, eRect.y + 32, '+' + e.intent.value + ' Block', EB.PAL.teal);
          pushLog(state, e.name + ' used ' + e.intent.label + ' (+' + e.intent.value + ' Block).');
        } else if (e.intent.kind === 'buff') {
          e.strength += e.intent.value;
          pushFloater(state, eRect.cx, eRect.y + 32, '+' + e.intent.value + ' Str', EB.PAL.gold);
          pushLog(state, e.name + ' used ' + e.intent.label + ' (+' + e.intent.value + ' Str).');
        } else if (e.intent.kind === 'debuff') {
          state.playerVuln += e.intent.value;
          pushFloater(state, pRect.cx, pRect.y + 56, '+' + e.intent.value + ' Vuln', EB.PAL.violetBright);
          pushLog(state, e.name + ' cast ' + e.intent.label + ' (+' + e.intent.value + ' Vuln).');
        }
      }

      if (e.vuln > 0) {
        e.vuln = Math.max(0, e.vuln - 1);
      }

      if (state.hp <= 0) break;
    }

    if (state.hp <= 0) {
      state.screen = 'lose';
      state.battle = null;
      state.message = 'Defeated on Floor ' + state.floor + '. Start a new run!';
      pushLog(state, 'You were defeated.');
      return true;
    }

    if (livingEnemies(b).length === 0) {
      handleBattleVictory(state);
      return true;
    }

    if (state.playerVuln > 0) {
      state.playerVuln = Math.max(0, state.playerVuln - 1);
    }

    b.turn += 1;
    state.turn = b.turn;
    b.energy = b.maxEnergy;
    b.playerBlock = 0;

    drawCards(state, 5);
    for (var j = 0; j < b.enemies.length; j++) {
      if (b.enemies[j].hp > 0) {
        rollIntent(state, b.enemies[j], false);
      }
    }

    state.message = 'Turn ' + b.turn + ' — Play cards or End Turn.';
    return true;
  }

  function usePotion(state, slot) {
    if (!state || state.screen !== 'battle' || !state.battle) return false;
    if (state.potions <= 0) return false;
    var b = state.battle;
    var pRect = EB.Layout.playerRect();
    state.potions -= 1;

    if (slot === 1) {
      b.energy += 1;
      b.playerBlock += 6;
      pushFloater(state, pRect.cx, pRect.y + 20, '+1 E & +6 Blk', EB.PAL.gold);
      pushLog(state, 'Drank Ember Draught (+1 Energy, +6 Block).');
      state.message = 'Ember Draught restored 1 Energy and 6 Block!';
    } else {
      var healAmt = Math.min(state.maxHp - state.hp, 12);
      state.hp += healAmt;
      pushFloater(state, pRect.cx, pRect.y + 20, '+' + healAmt + ' HP', EB.PAL.heal);
      pushLog(state, 'Drank Crimson Tonic (+' + healAmt + ' HP).');
      state.message = 'Crimson Tonic restored ' + healAmt + ' HP!';
    }
    return true;
  }

  function enterNode(state, id) {
    if (!state || state.screen !== 'map') return false;
    if (state.map.available.indexOf(id) === -1) return false;
    var node = findNode(state, id);
    if (!node) return false;

    state.map.currentId = id;
    state.map.available = [];
    node.visited = true;
    state.floor = node.row + 1;
    state.selected = -1;
    state.hover = -1;

    if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
      return startBattle(state, node.type);
    }

    if (node.type === 'shop') {
      var shopCards = pickWeightedCards(state, 4, false);
      var discount = hasRelic(state, 'velvet_ledger') ? 0.8 : 1;
      var offers = [];
      for (var i = 0; i < shopCards.length; i++) {
        var c = shopCards[i];
        var basePrice = c.rarity === 'rare' ? 115 : (c.rarity === 'uncommon' ? 75 : 48);
        basePrice += randInt(state.rand, -5, 10);
        offers.push({
          cardId: c.id,
          upgraded: false,
          price: Math.max(20, Math.round(basePrice * discount)),
          sold: false
        });
      }
      var healPrice = Math.round(35 * discount);
      state.shop = {
        cards: offers,
        heal: {
          amount: Math.round(state.maxHp * 0.25),
          price: healPrice,
          used: false
        }
      };
      state.screen = 'shop';
      state.message = 'Ashen Merchant — Spend gold on cards or mending.';
      pushLog(state, 'Visited Merchant on Floor ' + state.floor + '.');
      return true;
    }

    if (node.type === 'rest') {
      state.screen = 'rest';
      state.message = 'Ember Campfire — Heal 30% HP or Upgrade a card.';
      pushLog(state, 'Rested at Campfire on Floor ' + state.floor + '.');
      return true;
    }

    if (node.type === 'treasure') {
      var relic = pickUnownedRelic(state);
      var bonusGold = 30 + (relic ? 0 : 35);
      state.gold += bonusGold;
      state.reward = {
        gold: bonusGold,
        cards: relic ? [] : pickWeightedCards(state, 3, true),
        relic: relic,
        relicClaimed: false,
        skipped: false,
        isTreasure: true
      };
      state.screen = 'reward';
      state.message = relic
        ? 'Treasure Chest! Claim ' + relic.name + ' (+' + bonusGold + ' Gold).'
        : 'Treasure Vault! Earned ' + bonusGold + ' Gold & rare cards.';
      pushLog(state, 'Opened Treasure Chest (+' + bonusGold + ' Gold).');
      return true;
    }

    return false;
  }

  function claimRelic(state) {
    if (!state.reward || !state.reward.relic || state.reward.relicClaimed) return false;
    var relic = state.reward.relic;
    if (!hasRelic(state, relic.id)) {
      state.relics.push(relic.id);
    }
    state.reward.relicClaimed = true;
    pushLog(state, 'Acquired Relic: ' + relic.name + '.');
    state.message = 'Acquired ' + relic.name + '!';
    return true;
  }

  function chooseReward(state, iOrNull) {
    if (!state || state.screen !== 'reward' || !state.reward) return false;
    var rew = state.reward;

    if (iOrNull === 'relic') {
      if (!rew.relic || rew.relicClaimed) return false;
      claimRelic(state);
      if (rew.isTreasure) {
        continueToMap(state);
      }
      return true;
    }

    if (iOrNull === null || iOrNull === undefined) {
      if (rew.isTreasure && rew.relic && !rew.relicClaimed) {
        claimRelic(state);
      }
      rew.skipped = true;
      continueToMap(state);
      return true;
    }

    if (rew.isTreasure && rew.relic && !rew.relicClaimed && iOrNull === 0) {
      claimRelic(state);
      continueToMap(state);
      return true;
    }

    if (typeof iOrNull === 'number' && iOrNull >= 0 && iOrNull < rew.cards.length) {
      var chosen = rew.cards[iOrNull];
      if (rew.relic && !rew.relicClaimed) {
        claimRelic(state);
      }
      state.deck.push({
        uid: nextUid(state),
        cardId: chosen.id,
        upgraded: false
      });
      pushLog(state, 'Drafted ' + chosen.name + ' into deck.');
      continueToMap(state);
      return true;
    }

    return false;
  }

  function buyShop(state, i) {
    if (!state || state.screen !== 'shop' || !state.shop) return false;
    var shop = state.shop;

    if (i === 4 || i === 'heal') {
      if (shop.heal.used) return false;
      if (state.gold < shop.heal.price) {
        state.message = 'Not enough gold for healing.';
        return false;
      }
      if (state.hp >= state.maxHp) {
        state.message = 'HP is already full.';
        return false;
      }
      state.gold -= shop.heal.price;
      var healed = Math.min(state.maxHp - state.hp, shop.heal.amount);
      state.hp += healed;
      shop.heal.used = true;
      pushLog(state, 'Bought mending (+' + healed + ' HP) for ' + shop.heal.price + ' Gold.');
      state.message = 'Healed ' + healed + ' HP!';
      return true;
    }

    if (typeof i === 'number' && i >= 0 && i < shop.cards.length) {
      var offer = shop.cards[i];
      if (!offer || offer.sold) return false;
      if (state.gold < offer.price) {
        state.message = 'Not enough gold for that card.';
        return false;
      }
      state.gold -= offer.price;
      offer.sold = true;
      state.deck.push({
        uid: nextUid(state),
        cardId: offer.cardId,
        upgraded: !!offer.upgraded
      });
      var def = cardDef(offer);
      pushLog(state, 'Bought ' + def.name + ' for ' + offer.price + ' Gold.');
      state.message = 'Purchased ' + def.name + '!';
      return true;
    }

    return false;
  }

  function restChoice(state, choice) {
    if (!state || state.screen !== 'rest') return false;

    if (choice === 'heal') {
      var healAmt = Math.round(state.maxHp * 0.3);
      var gained = Math.min(state.maxHp - state.hp, healAmt);
      state.hp += gained;
      pushLog(state, 'Rested by campfire (+' + gained + ' HP).');
      continueToMap(state);
      return true;
    }

    if (choice === 'upgrade') {
      var upgradedCard = null;
      for (var i = 0; i < state.deck.length; i++) {
        var inst = state.deck[i];
        var base = EB.CARD_MAP[inst.cardId];
        if (!inst.upgraded && base && base.up) {
          inst.upgraded = true;
          upgradedCard = base.name;
          break;
        }
      }
      if (!upgradedCard) {
        state.message = 'All cards in your deck are already upgraded.';
        return false;
      }
      pushLog(state, 'Forged ' + upgradedCard + '+!');
      continueToMap(state);
      return true;
    }

    if (choice === 'leave') {
      pushLog(state, 'Left the campfire.');
      continueToMap(state);
      return true;
    }

    return false;
  }

  function continueToMap(state) {
    if (!state) return false;
    var cur = state.map.currentId ? findNode(state, state.map.currentId) : null;
    state.map.available = cur ? cur.edges.slice() : state.map.available;
    state.battle = null;
    state.reward = null;
    state.shop = null;
    state.selected = -1;
    state.hover = -1;
    state.screen = 'map';
    state.message = 'Floor ' + state.floor + ' cleared — choose your next room.';
    return true;
  }

  EB.Engine = {
    cardDef: cardDef,
    createRun: createRun,
    enterNode: enterNode,
    startBattle: startBattle,
    drawCards: drawCards,
    shuffle: shuffle,
    playCard: playCard,
    endTurn: endTurn,
    usePotion: usePotion,
    chooseReward: chooseReward,
    buyShop: buyShop,
    restChoice: restChoice,
    continueToMap: continueToMap,
    intentDamage: intentDamage,
    hasRelic: hasRelic,
    pushFloater: pushFloater,
    pushLog: pushLog
  };
})(EB);
