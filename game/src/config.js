/* Emberbound Deck - Global configuration, palette, PRNG, card/enemy/relic data, and layout geometry */
var EB = (typeof globalThis !== 'undefined' && globalThis.EB) || {};
if (typeof globalThis !== 'undefined') globalThis.EB = EB;

(function (EB) {
  'use strict';

  EB.W = 1280;
  EB.H = 720;

  EB.PAL = {
    bg: '#17102b',
    bgDeep: '#0e091d',
    bgGlow: '#261748',
    panel: '#221740',
    panelAlt: '#2c1f50',
    border: '#4d3a82',
    borderBright: '#7256b8',
    coral: '#ff6b4a',
    coralBright: '#ff9678',
    coralDeep: '#a63324',
    gold: '#ffc94d',
    goldDeep: '#b57b1b',
    teal: '#2fd4c4',
    tealDeep: '#187572',
    violet: '#8b6cff',
    violetBright: '#bba6ff',
    violetDeep: '#3a2470',
    parchment: '#f3e5c3',
    parchmentMuted: '#c5b48c',
    ink: '#1a112b',
    crimson: '#e04863',
    heal: '#5be090',
    upgrade: '#86f7a8',
    shadow: 'rgba(8, 4, 18, 0.72)'
  };
  EB.PALETTE = EB.PAL;

  EB.hashSeed = function (seed) {
    if (typeof seed === 'number' && Number.isFinite(seed)) {
      return (seed >>> 0) || 0x9e3779b9;
    }
    var str = String(seed == null ? 'emberbound' : seed);
    if (!str.length) str = 'emberbound';
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) || 0x9e3779b9;
  };

  /* Counter-indexed mulberry32 mixing step so RNG state is inspectable without hidden integer closures */
  EB.mulberry32At = function (seedHash, counter) {
    var idx = (counter >>> 0) + 1;
    var a = ((seedHash >>> 0) + Math.imul(idx, 0x6d2b79f5)) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  EB.mulberry32 = function (seed) {
    var a = EB.hashSeed(seed) | 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  function makeCard(spec) {
    return {
      id: spec.id,
      name: spec.name,
      cost: spec.cost,
      type: spec.type,
      rarity: spec.rarity,
      text: spec.text,
      icon: spec.icon,
      target: spec.target,
      dmg: spec.dmg || 0,
      block: spec.block || 0,
      draw: spec.draw || 0,
      energy: spec.energy || 0,
      heal: spec.heal || 0,
      strength: spec.strength || 0,
      vuln: spec.vuln || 0,
      brand: spec.brand || 0,
      exhaust: !!spec.exhaust,
      up: spec.up
    };
  }

  EB.CARDS = [
    /* Common (12 cards) */
    makeCard({
      id: 'ember_strike',
      name: 'Ember Strike',
      cost: 1,
      type: 'attack',
      rarity: 'common',
      text: 'Deal 6 dmg.',
      icon: '\u2694',
      target: 'enemy',
      dmg: 6,
      up: { dmg: 9, block: 0, text: 'Deal 9 dmg.' }
    }),
    makeCard({
      id: 'cinder_ward',
      name: 'Cinder Ward',
      cost: 1,
      type: 'defend',
      rarity: 'common',
      text: 'Gain 5 block.',
      icon: '\u26e8',
      target: 'none',
      block: 5,
      up: { dmg: 0, block: 8, text: 'Gain 8 block.' }
    }),
    makeCard({
      id: 'spark_jab',
      name: 'Spark Jab',
      cost: 0,
      type: 'attack',
      rarity: 'common',
      text: 'Deal 3 dmg. Draw 1.',
      icon: '\u26a1',
      target: 'enemy',
      dmg: 3,
      draw: 1,
      up: { dmg: 5, block: 0, draw: 1, text: 'Deal 5 dmg. Draw 1.' }
    }),
    makeCard({
      id: 'searing_brand',
      name: 'Searing Brand',
      cost: 1,
      type: 'attack',
      rarity: 'common',
      text: 'Deal 4 dmg. Apply 4 Brand.',
      icon: '\u2739',
      target: 'enemy',
      dmg: 4,
      brand: 4,
      up: { dmg: 6, block: 0, brand: 6, text: 'Deal 6 dmg. Apply 6 Brand.' }
    }),
    makeCard({
      id: 'ash_sweep',
      name: 'Ash Sweep',
      cost: 1,
      type: 'attack',
      rarity: 'common',
      text: 'Deal 5 dmg to ALL foes.',
      icon: '\u2734',
      target: 'all',
      dmg: 5,
      up: { dmg: 8, block: 0, text: 'Deal 8 dmg to ALL foes.' }
    }),
    makeCard({
      id: 'crackling_feint',
      name: 'Crackling Feint',
      cost: 1,
      type: 'attack',
      rarity: 'common',
      text: 'Deal 5 dmg. Apply 2 Vuln.',
      icon: '\u25c8',
      target: 'enemy',
      dmg: 5,
      vuln: 2,
      up: { dmg: 7, block: 0, vuln: 3, text: 'Deal 7 dmg. Apply 3 Vuln.' }
    }),
    makeCard({
      id: 'hearth_guard',
      name: 'Hearth Guard',
      cost: 1,
      type: 'defend',
      rarity: 'common',
      text: 'Gain 4 block. Draw 1.',
      icon: '\u2756',
      target: 'none',
      block: 4,
      draw: 1,
      up: { dmg: 0, block: 7, draw: 1, text: 'Gain 7 block. Draw 1.' }
    }),
    makeCard({
      id: 'twin_cinders',
      name: 'Twin Cinders',
      cost: 2,
      type: 'attack',
      rarity: 'common',
      text: 'Deal 12 dmg. Gain 4 block.',
      icon: '\u2726',
      target: 'enemy',
      dmg: 12,
      block: 4,
      up: { dmg: 16, block: 6, text: 'Deal 16 dmg. Gain 6 block.' }
    }),
    makeCard({
      id: 'stoke_the_coal',
      name: 'Stoke the Coal',
      cost: 0,
      type: 'skill',
      rarity: 'common',
      text: 'Gain 1 Energy. Exhaust.',
      icon: '\u2600',
      target: 'none',
      energy: 1,
      exhaust: true,
      up: { dmg: 0, block: 0, energy: 2, text: 'Gain 2 Energy. Exhaust.' }
    }),
    makeCard({
      id: 'smolder_hex',
      name: 'Smolder Hex',
      cost: 1,
      type: 'skill',
      rarity: 'common',
      text: 'Apply 2 Vuln & 3 Brand.',
      icon: '\u263e',
      target: 'enemy',
      vuln: 2,
      brand: 3,
      up: { dmg: 0, block: 0, vuln: 3, brand: 5, text: 'Apply 3 Vuln & 5 Brand.' }
    }),
    makeCard({
      id: 'kindling_draw',
      name: 'Kindling Draw',
      cost: 1,
      type: 'skill',
      rarity: 'common',
      text: 'Gain 3 block. Draw 2.',
      icon: '\u2727',
      target: 'none',
      block: 3,
      draw: 2,
      up: { dmg: 0, block: 5, draw: 3, text: 'Gain 5 block. Draw 3.' }
    }),
    makeCard({
      id: 'iron_bellows',
      name: 'Iron Bellows',
      cost: 2,
      type: 'defend',
      rarity: 'common',
      text: 'Gain 12 block.',
      icon: '\u25c6',
      target: 'none',
      block: 12,
      up: { dmg: 0, block: 16, text: 'Gain 16 block.' }
    }),

    /* Uncommon (10 cards) */
    makeCard({
      id: 'pyre_cleave',
      name: 'Pyre Cleave',
      cost: 2,
      type: 'attack',
      rarity: 'uncommon',
      text: 'Deal 11 dmg & 3 Brand to ALL.',
      icon: '\u2738',
      target: 'all',
      dmg: 11,
      brand: 3,
      up: { dmg: 15, block: 0, brand: 5, text: 'Deal 15 dmg & 5 Brand to ALL.' }
    }),
    makeCard({
      id: 'forge_stance',
      name: 'Forge Stance',
      cost: 1,
      type: 'power',
      rarity: 'uncommon',
      text: 'Gain 2 Strength. Exhaust.',
      icon: '\u2696',
      target: 'none',
      strength: 2,
      exhaust: true,
      up: { dmg: 0, block: 0, strength: 3, text: 'Gain 3 Strength. Exhaust.' }
    }),
    makeCard({
      id: 'flare_dash',
      name: 'Flare Dash',
      cost: 1,
      type: 'defend',
      rarity: 'uncommon',
      text: 'Gain 7 block & 1 Energy.',
      icon: '\u2316',
      target: 'none',
      block: 7,
      energy: 1,
      up: { dmg: 0, block: 10, energy: 1, text: 'Gain 10 block & 1 Energy.' }
    }),
    makeCard({
      id: 'crimson_lance',
      name: 'Crimson Lance',
      cost: 2,
      type: 'attack',
      rarity: 'uncommon',
      text: 'Deal 15 dmg. Apply 2 Vuln.',
      icon: '\u2666',
      target: 'enemy',
      dmg: 15,
      vuln: 2,
      up: { dmg: 20, block: 0, vuln: 3, text: 'Deal 20 dmg. Apply 3 Vuln.' }
    }),
    makeCard({
      id: 'charcoal_tonic',
      name: 'Charcoal Tonic',
      cost: 1,
      type: 'skill',
      rarity: 'uncommon',
      text: 'Heal 5 HP. Gain 4 block. Exh.',
      icon: '\u2625',
      target: 'none',
      heal: 5,
      block: 4,
      exhaust: true,
      up: { dmg: 0, block: 6, heal: 8, text: 'Heal 8 HP. Gain 6 block. Exh.' }
    }),
    makeCard({
      id: 'wildfire_chant',
      name: 'Wildfire Chant',
      cost: 1,
      type: 'skill',
      rarity: 'uncommon',
      text: 'Apply 5 Brand to ALL foes.',
      icon: '\u2742',
      target: 'all',
      brand: 5,
      up: { dmg: 0, block: 0, brand: 8, text: 'Apply 8 Brand to ALL foes.' }
    }),
    makeCard({
      id: 'obsidian_veil',
      name: 'Obsidian Veil',
      cost: 1,
      type: 'defend',
      rarity: 'uncommon',
      text: 'Gain 9 block. Exhaust.',
      icon: '\u2660',
      target: 'none',
      block: 9,
      exhaust: true,
      up: { dmg: 0, block: 13, text: 'Gain 13 block. Exhaust.' }
    }),
    makeCard({
      id: 'ember_volley',
      name: 'Ember Volley',
      cost: 1,
      type: 'attack',
      rarity: 'uncommon',
      text: 'Deal 9 dmg. Draw 1.',
      icon: '\u2736',
      target: 'enemy',
      dmg: 9,
      draw: 1,
      up: { dmg: 12, block: 0, draw: 1, text: 'Deal 12 dmg. Draw 1.' }
    }),
    makeCard({
      id: 'vital_spark',
      name: 'Vital Spark',
      cost: 0,
      type: 'skill',
      rarity: 'uncommon',
      text: 'Heal 3 HP. Draw 1. Exhaust.',
      icon: '\u273f',
      target: 'none',
      heal: 3,
      draw: 1,
      exhaust: true,
      up: { dmg: 0, block: 0, heal: 5, draw: 2, text: 'Heal 5 HP. Draw 2. Exhaust.' }
    }),
    makeCard({
      id: 'magma_wall',
      name: 'Magma Wall',
      cost: 2,
      type: 'defend',
      rarity: 'uncommon',
      text: 'Gain 10 block & 1 Strength.',
      icon: '\u269c',
      target: 'none',
      block: 10,
      strength: 1,
      up: { dmg: 0, block: 14, strength: 2, text: 'Gain 14 block & 2 Strength.' }
    }),

    /* Rare (6 cards) */
    makeCard({
      id: 'sunburst_nova',
      name: 'Sunburst Nova',
      cost: 3,
      type: 'attack',
      rarity: 'rare',
      text: 'Deal 22 dmg & 6 Brand to ALL.',
      icon: '\u273a',
      target: 'all',
      dmg: 22,
      brand: 6,
      up: { dmg: 28, block: 0, brand: 9, text: 'Deal 28 dmg & 9 Brand to ALL.' }
    }),
    makeCard({
      id: 'phoenix_rite',
      name: 'Phoenix Rite',
      cost: 2,
      type: 'power',
      rarity: 'rare',
      text: 'Gain 3 Str & heal 6. Exhaust.',
      icon: '\u272a',
      target: 'none',
      strength: 3,
      heal: 6,
      exhaust: true,
      up: { dmg: 0, block: 0, strength: 4, heal: 9, text: 'Gain 4 Str & heal 9. Exhaust.' }
    }),
    makeCard({
      id: 'astral_surge',
      name: 'Astral Surge',
      cost: 0,
      type: 'skill',
      rarity: 'rare',
      text: 'Gain 2 Energy. Draw 2. Exh.',
      icon: '\u2735',
      target: 'none',
      energy: 2,
      draw: 2,
      exhaust: true,
      up: { dmg: 0, block: 0, energy: 2, draw: 3, text: 'Gain 2 Energy. Draw 3. Exh.' }
    }),
    makeCard({
      id: 'cataclysm_edge',
      name: 'Cataclysm Edge',
      cost: 3,
      type: 'attack',
      rarity: 'rare',
      text: 'Deal 28 dmg. Apply 3 Vuln.',
      icon: '\u2604',
      target: 'enemy',
      dmg: 28,
      vuln: 3,
      up: { dmg: 36, block: 0, vuln: 4, text: 'Deal 36 dmg. Apply 4 Vuln.' }
    }),
    makeCard({
      id: 'eternal_kiln',
      name: 'Eternal Kiln',
      cost: 2,
      type: 'defend',
      rarity: 'rare',
      text: 'Gain 16 block, 1 E, Draw 1.',
      icon: '\u2605',
      target: 'none',
      block: 16,
      energy: 1,
      draw: 1,
      up: { dmg: 0, block: 22, energy: 1, draw: 2, text: 'Gain 22 block, 1 E, Draw 2.' }
    }),
    makeCard({
      id: 'soul_cauterize',
      name: 'Soul Cauterize',
      cost: 1,
      type: 'attack',
      rarity: 'rare',
      text: 'Deal 10 dmg, Heal 4, 4 Brand.',
      icon: '\u269a',
      target: 'enemy',
      dmg: 10,
      heal: 4,
      brand: 4,
      exhaust: true,
      up: { dmg: 14, block: 0, heal: 6, brand: 6, text: 'Deal 14 dmg, Heal 6, 6 Brand.' }
    })
  ];

  EB.CARD_MAP = {};
  for (var ci = 0; ci < EB.CARDS.length; ci++) {
    EB.CARD_MAP[EB.CARDS[ci].id] = EB.CARDS[ci];
  }

  EB.ENEMIES = [
    {
      id: 'cinder_imp',
      name: 'Cinder Imp',
      hp: 24,
      kind: 'imp',
      hue: '#ff6b4a',
      tier: 'normal',
      moves: [
        { kind: 'attack', value: 6, label: 'Scorch Claw' },
        { kind: 'debuff', value: 2, label: 'Ash Hex' },
        { kind: 'attack', value: 8, label: 'Ember Spit' }
      ]
    },
    {
      id: 'gloom_wisp',
      name: 'Gloom Wisp',
      hp: 28,
      kind: 'wisp',
      hue: '#8b6cff',
      tier: 'normal',
      moves: [
        { kind: 'attack', value: 5, label: 'Void Spark' },
        { kind: 'debuff', value: 2, label: 'Astral Chill' },
        { kind: 'defend', value: 7, label: 'Mist Shroud' }
      ]
    },
    {
      id: 'slag_brute',
      name: 'Slag Brute',
      hp: 44,
      kind: 'brute',
      hue: '#e8823c',
      tier: 'normal',
      moves: [
        { kind: 'attack', value: 10, label: 'Molten Slam' },
        { kind: 'defend', value: 8, label: 'Basalt Shell' },
        { kind: 'buff', value: 2, label: 'Stoke Rage' }
      ]
    },
    {
      id: 'lantern_wisp',
      name: 'Lantern Wisp',
      hp: 32,
      kind: 'wisp',
      hue: '#2fd4c4',
      tier: 'normal',
      moves: [
        { kind: 'attack', value: 7, label: 'Soul Flare' },
        { kind: 'buff', value: 2, label: 'Kindle Aura' },
        { kind: 'defend', value: 6, label: 'Prism Ward' }
      ]
    },
    {
      id: 'ashen_knight',
      name: 'Ashen Knight',
      hp: 52,
      kind: 'knight',
      hue: '#d9536f',
      tier: 'normal',
      moves: [
        { kind: 'attack', value: 11, label: 'Cinder Cleave' },
        { kind: 'defend', value: 10, label: 'Charred Aegis' },
        { kind: 'buff', value: 3, label: 'Oath of Ash' }
      ]
    },
    {
      id: 'crucible_brute',
      name: 'Crucible Golem',
      hp: 76,
      kind: 'brute',
      hue: '#ffc94d',
      tier: 'elite',
      moves: [
        { kind: 'attack', value: 14, label: 'Anvil Crush' },
        { kind: 'defend', value: 12, label: 'Forge Plate' },
        { kind: 'buff', value: 3, label: 'Overheat' },
        { kind: 'debuff', value: 2, label: 'Slag Curse' }
      ]
    },
    {
      id: 'pyre_paladin',
      name: 'Pyre Templar',
      hp: 72,
      kind: 'knight',
      hue: '#ff5e8a',
      tier: 'elite',
      moves: [
        { kind: 'attack', value: 13, label: 'Judgment Brand' },
        { kind: 'debuff', value: 3, label: 'Shatter Seal' },
        { kind: 'defend', value: 11, label: 'Solar Bastion' },
        { kind: 'buff', value: 2, label: 'Sun Litany' }
      ]
    },
    {
      id: 'archon_of_ash',
      name: 'Archon of Ash',
      hp: 135,
      kind: 'boss',
      hue: '#ff4b5c',
      tier: 'boss',
      moves: [
        { kind: 'attack', value: 16, label: 'Sovereign Flare' },
        { kind: 'defend', value: 14, label: 'Obsidian Crown' },
        { kind: 'buff', value: 3, label: 'Awaken Furnace' },
        { kind: 'debuff', value: 2, label: 'Cinder Verdict' },
        { kind: 'attack', value: 20, label: 'Cataclysmic Gaze' }
      ]
    }
  ];

  EB.ENEMY_MAP = {};
  for (var ei = 0; ei < EB.ENEMIES.length; ei++) {
    EB.ENEMY_MAP[EB.ENEMIES[ei].id] = EB.ENEMIES[ei];
  }

  EB.RELICS = [
    {
      id: 'ember_core',
      name: 'Ember Core',
      icon: '\u2739',
      text: 'Start each battle with +1 Strength.'
    },
    {
      id: 'ashen_buckle',
      name: 'Ashen Buckle',
      icon: '\u26e8',
      text: 'Start each battle with 6 Block.'
    },
    {
      id: 'gilded_compass',
      name: 'Gilded Compass',
      icon: '\u2756',
      text: 'Gain +15 Gold after winning each battle.'
    },
    {
      id: 'crimson_vial',
      name: 'Crimson Vial',
      icon: '\u2625',
      text: 'Heal 5 HP after winning each battle.'
    },
    {
      id: 'quill_of_sparks',
      name: 'Quill of Sparks',
      icon: '\u2726',
      text: 'Draw 1 extra card on Turn 1.'
    },
    {
      id: 'obsidian_flint',
      name: 'Obsidian Flint',
      icon: '\u25c8',
      text: 'Apply 2 Brand to all foes at battle start.'
    },
    {
      id: 'sunstone_charm',
      name: 'Sunstone Charm',
      icon: '\u2600',
      text: 'Start Turn 1 of battle with +1 Energy.'
    },
    {
      id: 'velvet_ledger',
      name: 'Velvet Ledger',
      icon: '\u2696',
      text: 'Shop prices are reduced by 20%.'
    }
  ];

  EB.RELIC_MAP = {};
  for (var ri = 0; ri < EB.RELICS.length; ri++) {
    EB.RELIC_MAP[EB.RELICS[ri].id] = EB.RELICS[ri];
  }

  EB.Layout = {
    SIDEBAR_X: 1105,
    SIDEBAR_W: 175,
    TOP_BAR_H: 54,

    handCardRect: function (i, n) {
      var w = 148;
      var h = 182;
      var center = 560;
      var maxSpan = 740;
      var step = n > 1 ? Math.min(130, (maxSpan - w) / (n - 1)) : 0;
      var totalW = w + step * Math.max(0, n - 1);
      var startX = center - totalW / 2;
      var mid = (n - 1) / 2;
      var dist = i - mid;
      var angle = n > 1 ? dist * 0.028 : 0;
      var arcFactor = n > 6 ? 1.1 : 2.1;
      var arcY = Math.min(16, Math.abs(dist) * Math.abs(dist) * arcFactor);
      var x = Math.round(startX + i * step);
      var y = Math.round(520 + arcY);
      return { x: x, y: y, w: w, h: h, angle: angle, cx: x + w / 2, cy: y + h / 2 };
    },

    enemyRect: function (i, n) {
      var count = Math.max(1, n || 1);
      if (count === 1) {
        return { x: 755, y: 215, w: 190, h: 210, cx: 850, cy: 320 };
      }
      if (count === 2) {
        var cx2 = i === 0 ? 730 : 960;
        var y2 = i === 0 ? 235 : 225;
        return { x: cx2 - 80, y: y2, w: 160, h: 195, cx: cx2, cy: y2 + 97 };
      }
      var centers = [690, 850, 1010];
      var ys = [242, 224, 248];
      var cx3 = centers[i] != null ? centers[i] : 690 + i * 155;
      var y3 = ys[i] != null ? ys[i] : 235;
      return { x: cx3 - 68, y: y3, w: 136, h: 184, cx: cx3, cy: y3 + 92 };
    },

    playerRect: function () {
      return { x: 175, y: 235, w: 150, h: 190, cx: 250, cy: 330 };
    },

    endTurnRect: function () {
      return { x: 942, y: 452, w: 146, h: 46 };
    },

    energyOrb: function () {
      return { cx: 86, cy: 626, r: 42 };
    },

    deckPileRect: function () {
      return { x: 46, y: 472, w: 80, h: 92 };
    },

    discardPileRect: function () {
      return { x: 995, y: 558, w: 82, h: 96 };
    },

    exhaustPileRect: function () {
      return { x: 1002, y: 510, w: 68, h: 36 };
    },

    potionRect: function (i) {
      return { x: 152 + i * 54, y: 644, w: 46, h: 46 };
    },

    rewardRect: function (i) {
      return { x: 325 + i * 220, y: 235, w: 190, h: 245 };
    },

    rewardRelicRect: function () {
      return { x: 470, y: 136, w: 340, h: 66 };
    },

    treasureRelicRect: function () {
      return { x: 465, y: 245, w: 350, h: 165 };
    },

    shopRect: function (i) {
      if (i === 4) {
        return { x: 465, y: 468, w: 350, h: 64 };
      }
      return { x: 205 + i * 222, y: 190, w: 184, h: 240 };
    },

    restRect: function (i) {
      if (i === 2) {
        return EB.Layout.continueRect();
      }
      return { x: 330 + i * 350, y: 235, w: 270, h: 220 };
    },

    continueRect: function () {
      return { x: 515, y: 560, w: 250, h: 54 };
    },

    topDeckBtnRect: function () {
      return { x: 750, y: 10, w: 108, h: 34 };
    },

    muteBtnRect: function () {
      return { x: 1044, y: 10, w: 104, h: 34 };
    },

    newRunBtnRect: function () {
      return { x: 1158, y: 10, w: 108, h: 34 };
    },

    relicRect: function (i) {
      return { x: 448 + i * 36, y: 11, w: 30, h: 30 };
    },

    nodeXY: function (node) {
      if (node && typeof node.x === 'number' && typeof node.y === 'number' && node.x >= 180 && node.x <= 1100) {
        return { x: node.x, y: node.y };
      }
      var row = node ? node.row : 0;
      var col = node ? node.col : 0;
      var cols = node && node.cols ? node.cols : 1;
      var xMin = 240;
      var xMax = 1040;
      var x = cols <= 1 ? 640 : xMin + (col / (cols - 1)) * (xMax - xMin);
      var y = 615 - (row / 7) * 495;
      return { x: Math.round(x), y: Math.round(y) };
    },

    miniNodeXY: function (node) {
      var nx = node && typeof node.x === 'number' ? (node.x - 180) / (1100 - 180) : 0.5;
      if (nx < 0) nx = 0;
      if (nx > 1) nx = 1;
      var row = node ? node.row : 0;
      var ny = 1 - row / 7;
      return {
        x: Math.round(1126 + nx * (1256 - 1126)),
        y: Math.round(145 + ny * 490)
      };
    }
  };
})(EB);
