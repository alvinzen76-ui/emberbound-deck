# Emberbound Deck

[![Competition](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
![Rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/alvinzen76-ui/emberbound-deck/rank.svg)
![Reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/alvinzen76-ui/emberbound-deck/reward.svg)

**Emberbound Deck** is a deterministic, turn-based roguelike deckbuilder built with zero external runtime dependencies on a 1280×720 HTML5 2D Canvas and Web Audio procedural SFX engine.

## About the Game

- **Deck & Starter Build**: Begin each seeded run with 80 HP, 99 Gold, 2 Potions (`Crimson Tonic` and `Ember Draught`), 2 randomized Relics (from 8 total), and a 10-card starter deck (`4× Ember Strike`, `4× Cinder Ward`, `1× Searing Brand`, `1× Spark Jab`). Draft from 28 distinct cards across Common, Uncommon, and Rare tiers, each upgradable at campfires.
- **Hand & Energy**: Each turn restores 3 base Energy and draws 5 cards from your draw pile (reshuffling the discard pile automatically when empty, up to a 10-card hand limit). Cards spend 0–3 Energy to deal damage, build Block, apply **Brand** (burning damage-over-time that triggers at the start of each enemy's turn) or **Vulnerable** (+50% damage taken), grant Strength, restore HP/Energy, or cycle cards. Exhaust and Power cards move to the Exhaust pile for the remainder of battle.
- **Enemy Intents**: Every living enemy telegraphs its next action above its sprite (`ATK`, `DEF`, `STR`, `VULN`) with strength/vulnerable-adjusted values and hover tooltips describing the exact move name and effect.
- **Branching Room Map Ending at Boss**: Climb **The Obsidian Spire** across 8 floors of connected branching paths—**Battle**, **Elite**, **Shop** (Ashen Merchant), **Campfire** (heal 30% HP or forge an upgraded card), and **Treasure** (Ancient Relic Chest)—culminating in the Floor 8 Boss showdown against the **Archon of Ash**.

## How to Play

### Mouse Controls
- **Spire Map**: Click any pulsing available room node connected to your current floor to advance.
- **Battle**:
  - Click a self-targeted or all-enemy card to play it immediately; single-target attacks auto-fire if only one enemy remains alive.
  - When multiple enemies are alive, either **drag** a single-target card onto an enemy or **click the card then click the target enemy** (click empty space to deselect).
  - Click **END TURN** to resolve enemy Brand ticks and telegraphed intents.
  - Click either potion slot beside the Energy orb during battle to consume it.
  - Hover over enemies, relics, or map nodes for contextual tooltips.
- **Top Bar & Post-Battle**: Click **Deck** to inspect your current deck, **SFX: ON/OFF** to toggle procedural Web Audio sound effects, or **New Run** to start a fresh seeded climb. Click cards, bonus relics, merchant offers, or campfire options to claim rewards.

### Keyboard Controls
- **`1`–`9`**: Play or select the corresponding card in your hand (auto-casts non-targeted cards or single-target cards when one enemy remains).
- **`Space` / `E`**: End Turn during battle.
- **`D`**: Toggle the Deck viewer overlay.
- **`M`**: Mute or unmute Web Audio sound effects.
- **`Esc`**: Close the Deck viewer or deselect the currently selected card.
- **`Enter`**: Start a new run from the Victory or Defeat screen.

## Screenshots

1. **[1-cover.jpg](screenshots/1-cover.jpg)** (`?shot=battle&seed=7`) — Mid-climb battle showing hand cards, energy orb, potions, status effects, telegraphed enemy intents, and the Spire mini-map.
2. **[2-map.jpg](screenshots/2-map.jpg)** (`?shot=map&seed=7`) — Branching 8-floor Obsidian Spire room map leading to the Archon of Ash boss node.
3. **[3-reward.jpg](screenshots/3-reward.jpg)** (`?shot=reward&seed=7`) — Victory Spoils screen offering post-battle gold, bonus relic claim, and 3-card draft choices.
4. **[4-boss.jpg](screenshots/4-boss.jpg)** (`?shot=boss&seed=7`) — Floor 8 boss encounter against the Archon of Ash.

## Build & Run Instructions

### Play Locally in Browser
Serve the static `game/` directory with any local HTTP server (no build step or package installation required):

```bash
python3 -m http.server 8000 --directory game
```

Then open `http://localhost:8000/` in a desktop browser (or append a preset query such as `?shot=battle&seed=7`, `?shot=map&seed=7`, `?shot=reward&seed=7`, or `?shot=boss&seed=7`).

### Package Output & Generate `dossier.json`
Requires **Node.js 22+** (uses only the Node standard library and `vendor/makefun-game.ts`):

```bash
# Writes game/, screenshots/, and dossier.json to /output (default)
node main.ts

# Or specify a custom destination directory
MAKEFUN_OUTPUT_DIR=./output node main.ts
```

If any file, size, path-length, or screenshot cap is exceeded, `main.ts` prints a refusal report from `DossierError` and exits with status `1`.
