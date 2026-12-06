<div align="center">

<img src="docs/logo.png" width="128" alt="The Machine, the cursed computer boss of It Remembers" />

# It Remembers

**A boss fight that learns from you.**
Every time you die, the boss remembers how you played and changes how it fights you. If you always dodge left, it starts attacking the left.

> "You always run left. Not this time."

**▶ Play it in your browser:** [lexito-gamerito.itch.io/it-remembers](https://lexito-gamerito.itch.io/it-remembers)

![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Phaser](https://img.shields.io/badge/Phaser_3-1a1a1a?style=for-the-badge&logoColor=white)
![TensorFlow.js](https://img.shields.io/badge/TensorFlow.js-FF6F00?style=for-the-badge&logo=tensorflow&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini_API-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)
![Web Audio](https://img.shields.io/badge/Web_Audio-ff2b3d?style=for-the-badge&logo=audacity&logoColor=white)

</div>

---

## Screenshots
| Phase 1: it predicts your dodge | Phase 2: laser scan |
|:---:|:---:|
| <img src="docs/screen-phase1.png" width="420" alt="The Machine firing a ring of bits while marking where the player will dodge" /> | <img src="docs/screen-phase2.png" width="420" alt="Phase 2, the room turns red and two lasers sweep toward the player" /> |
| **Error popups and viruses** | **Pick a card after you die** |
| <img src="docs/screen-popups.png" width="420" alt="Error windows falling on the player while viruses crawl out of the boss" /> | <img src="docs/screen-cards.png" width="420" alt="The card screen with Firewall, Split Shot and Long Dash" /> |

---

## How it works

1. **You fight.** The game records what you do: which way you dodge, how close you stay, when you attack.
2. **It learns.** A small machine learning model trains on your moves, right in your browser, and tries to predict what you'll do next.
3. **It adapts.** On your next run, the boss uses those predictions to counter you.
4. **It talks.** An LLM writes the boss's lines based on your habits, so it tells you exactly what it noticed.
5. **You adapt too.** Between runs you draw a random upgrade card, so you have to change your style and the boss has to keep up.

Every player fights their own boss. The model lives in your browser, so no two fights are the same.

## Tech

| Part | Tool |
|---|---|
| Game engine | JavaScript + [Phaser 3](https://phaser.io) |
| Player prediction | [TensorFlow.js](https://www.tensorflow.org/js) |
| Boss dialogue | [Google Gemini API](https://ai.google.dev/gemini-api/docs) through a serverless function |
| Pixel art | Aseprite |
| Music and sound effects | Web Audio API, made with code while the game runs (no audio files) |
| Hosting | itch.io |

The Gemini API key never ships with the game. It stays in a small serverless function. If Gemini is busy or hits a limit, the boss falls back to lines we wrote ourselves, so the game never breaks.

## Play it locally

You need [Node.js](https://nodejs.org) (the LTS version).

```bash
npm install     # only the first time
npm run dev     # opens the game at http://localhost:5173
```

Save a file and the game reloads by itself.

To make the version that goes on itch.io, run `npm run build` and zip what's inside the `dist` folder.

## Controls

Made for laptops. No mouse needed.

| Action | Keys |
|---|---|
| Move | WASD |
| Shoot | Arrow keys (hold two for diagonals) |
| Dash | Space or Shift |
| Mute | M |
| Pick a card | Arrow keys, then Space |

The boss sleeps until your first dash, and the controls are painted on the floor around you. You can't be hit while dashing. A mouse also works: left click shoots where you point, right click dashes.

## The boss

The Machine has 10 attacks. The ones marked (AI) use what it learned about how you dodge.

| Attack | What it does |
|---|---|
| Predict (AI) | Marks where you'll dodge, shoots at you to make you move, then fires into the mark |
| Cable slam (AI) | Cables smash the floor where you are and where you'll dodge |
| Firewall (AI) | A wall of bits with one gap, on the side you never go |
| Ram (AI) | Charges at where you'll dodge, then gets dizzy. Hit it then for extra damage |
| Laser scan (AI) | Two beams that sweep toward your favorite dodge. Phase 2 only |
| Error popups (AI) | Windows fall on you and where you'll dodge. Phase 2 only |
| Viruses | Little bugs that chase you. Shoot them. Phase 2 only |
| Ring, fan, spiral | Classic bullet patterns |

When it's down to 40% health it enters phase 2: the room turns red and it gets faster and meaner.

## Upgrade cards

Every time you die you pick 1 of 3 random cards. Cards stack until you beat the boss.

Extra Life, Overclock, Big Shot, Split Shot, Long Dash, Quick Dash, Firewall, Shockwave, and `???`: 50% you get two random cards, 50% you start the next run with one heart less.

## Where things are

| File | What it does |
|---|---|
| `src/config.js` | Every number you might want to tweak: speeds, health, timings |
| `src/scenes/Game.js` | The fight: room, bullets, hits, camera |
| `src/scenes/Hud.js` | Hearts, cards, boss bar, messages |
| `src/scenes/Cards.js` | The pick-a-card screen after you die |
| `src/entities/Player.js` | Moving, dashing, shooting |
| `src/entities/Boss.js` | Boss movement, all attacks, both phases |
| `src/systems/Deck.js` | The upgrade cards and what each one does |
| `src/systems/Recorder.js` | Saves how you play in the browser |
| `src/systems/Audio.js` | The boss theme (both phases) and every sound effect. Volumes are in `src/config.js` |
| `src/systems/Predictor.js` | Guesses your next dash. Counts at first, then uses the TensorFlow.js model |
| `src/systems/DashModel.js` | The TensorFlow.js model. It trains on your dashes between fights |
| `api/boss-lines.js` | Asks Gemini for the boss's lines. Runs on the server, so the API key stays private |
| `src/systems/Dialogue.js` | Gets the Gemini lines for the next run |
| `results.html` | What the boss learned: your fights and how often it guessed your dodge |
| `src/lines.js` | Boss lines for when Gemini isn't available |
| `docs/` | Logo, screenshots and the itch.io banner (`itch-banner.png`, 960 × 300) |
| `tools/make_sprites.py` | Draws every sprite. Run it again after changing a color or shape |

To wipe what the boss remembers and your cards, open the browser console and type `forgetEverything()`.

## Status

- [x] Art direction and boss design
- [x] Player movement and boss fight
- [x] Recording player moves
- [x] Prediction model (TensorFlow.js)
- [x] Boss dialogue with Gemini
- [x] Upgrade cards
- [x] Music and sound effects
- [ ] Publish on itch.io

## Team

- **Alex Gamero** ([@alex-gamero](https://github.com/alex-gamero))
- **Helena Porras** ([@helenaporras940-crypto](https://github.com/helenaporras940-crypto))

Built as the final project for CST8400, Analysis and Design using Emerging Technologies, at Algonquin College.
