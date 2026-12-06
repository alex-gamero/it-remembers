<div align="center">

<img src="docs/logo.png" width="128" alt="The Machine, the cursed computer boss of It Remembers" />

# It Remembers

**A boss fight that learns from you.**
Every time you die, the boss remembers how you played and changes how it fights you. If you always dodge left, it starts attacking the left.

> "You always run left. Not this time."

[Start a fight](#start-a-fight) · [Choose your boss](#choose-your-boss) · [Read your results](#read-your-results) · [Enable Gemini](#enable-gemini-dialogue)

</div>

## Start a fight

From the repository folder, run:

```bash
npm install
npm run dev
```

Open the local URL printed in the terminal. Dash to wake The Machine. After a loss, press **Space** and pick one of three upgrade cards. Cards stack until you win. Both modes work with authored dialogue as soon as the game starts.

## Choose your boss

| | Adaptive boss | Control boss |
|---|---|---|
| Open on the game server | `/index.html` | `/index.html?mode=control` |
| Predict attack | Marks the expected landing spot and shows the predicted direction and confidence when a forecast is available | Shows **Target Lock** and aims at your current position |
| Dialogue | Optional Gemini lines based on previous fights and cards | Authored lines |
| Progress | Keeps its own deck and fight history | Keeps a separate deck and fight history |

**What the adaptive boss learns.** After four recorded dashes, it can guess your most frequent direction. Once it has at least 20, a small TensorFlow.js model trains before the next fight, using up to the latest 400 dashes. It considers your previous two dash directions in that run, distance and side relative to the boss, health, and boss phase. Six attacks use the forecast. The percentage shown during **Predict** is the boss’s confidence in that single guess.

## Read your results

The victory or defeat screen shows the mode, run number, elapsed time, volleys fired, dashes, hits taken, and boss HP left. Press **V** or click **Playtest Results** to inspect the fight. You can also open `/results.html` on the same game server.

<img src="docs/screen-results.png" width="680" alt="Playtest results showing the fight recap, adaptive and control win rates, and dash prediction scores" />

*Example with illustrative runs. Your results come from completed fights saved in your browser.*

| On the results page | How to read it |
|---|---|
| **Fight recap** | Use the run selector to revisit a victory or defeat in either mode. Boss HP left shows how close you came to winning. |
| **Player win rate** | Wins divided by completed fights in each mode. Read the fight counts alongside the percentages, especially early in a playtest. |
| **Dash prediction accuracy** | Compares the trained model with the most-frequent-direction guess on adaptive runs. For example, **7/12** means seven correct predictions out of twelve scored dashes. Each guess is scored before that dash enters memory. **No forecasts** means there was nothing to score. |
| **Export CSV** | Downloads both modes’ labeled runs, including time to first shot and mean time between volleys in milliseconds. |

For a class playtest, use the same browser and game URL throughout each player’s session. Give each player the same number of runs per mode and alternate which mode players try first. Export the CSV from each browser. Older saves can still train the adaptive boss, but runs saved before mode labels were added are excluded from the comparison.

## Controls

Made for laptops. No mouse needed.

| Action | Keys |
|---|---|
| Move | WASD |
| Shoot | Arrow keys (hold two for diagonals) |
| Dash | Space or Shift |
| Mute | M |
| Open results after a fight | V |
| Pick a card | Arrow keys, then Space |

The boss sleeps until your first dash, and the controls are painted on the floor around you. You can't be hit while dashing. A mouse also works: left click shoots where you point, right click dashes.

## Screenshots

| Phase 1: it predicts your dodge | Phase 2: laser scan |
|:---:|:---:|
| <img src="docs/screen-phase1.png" width="420" alt="The Machine firing a ring of bits while marking where the player will dodge" /> | <img src="docs/screen-phase2.png" width="420" alt="Phase 2, the room turns red and two lasers sweep toward the player" /> |
| **Error popups and viruses** | **Pick a card after you die** |
| <img src="docs/screen-popups.png" width="420" alt="Error windows falling on the player while viruses crawl out of the boss" /> | <img src="docs/screen-cards.png" width="420" alt="The card screen with Firewall, Split Shot and Long Dash" /> |

---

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

## Enable Gemini dialogue

1. From the repository folder, copy `.env.example` to `.env.local`. Keep any existing key if the file already exists.
2. Set the three values below. Replace the placeholder with your private API key and use a model enabled for your Google AI Studio project.
3. Run `npx vercel dev` from that same folder and open the URL it prints.

```dotenv
GEMINI_API_KEY=your_private_key_here
GEMINI_MODELS=gemini-3.1-flash-lite
VITE_DIALOGUE_URL=/api/boss-lines
```

**Check it in the game.** In adaptive mode, lose a fight and pick a card. Open the browser console and look for `Run 2 Gemini: gemini-3.1-flash-lite` (the run number and model may differ). This confirms the game received generated lines. The first fight uses authored dialogue.

The server function sends Gemini a short summary of dash counts, recent outcomes, and cards. It asks for a pack of lines for the next run. If a pack is late or unavailable, the fight continues with authored lines. To configure fallback models, list up to three model IDs in `GEMINI_MODELS`, separated by commas in preference order.

### Build and publish

Run `npm test` for the automated checks and `npm run build` for the production game. To upload to itch.io, zip the **contents** of `dist` so that `index.html` sits at the root of the archive.

For live dialogue on itch.io, deploy the function with the two `GEMINI_` variables on the server. Build the game with `VITE_DIALOGUE_URL` set to the full HTTPS function URL. Set `DIALOGUE_ORIGINS` on the function host to the exact origin of the game’s iframe. Keep the API key server-side.

## Tech

| Part | Tool |
|---|---|
| Game engine | JavaScript + [Phaser 3](https://phaser.io) |
| Player prediction | [TensorFlow.js](https://www.tensorflow.org/js) |
| Boss dialogue | [Google Gemini API](https://ai.google.dev/gemini-api/docs) through a serverless function |
| Pixel art | Aseprite |
| Music and sound effects | Web Audio API, made with code while the game runs (no audio files) |
| Planned game hosting | itch.io |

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
| `src/systems/Predictor.js` | Selects the dash forecast and trains the browser model between fights |
| `src/systems/DashModel.js` | Trains the TensorFlow.js model and predicts dash directions |
| `api/boss-lines.js` | Requests and validates Gemini dialogue on the server |
| `src/systems/Dialogue.js` | Loads a dialogue pack for the next run |
| `results.html`, `src/results.js`, `src/results.css` | Fight recap, mode comparison, prediction scores, and CSV export |
| `src/lines.js` | Boss lines for when Gemini isn't available |
| `docs/` | Logo, screenshots and the itch.io banner (`itch-banner.png`, 960 × 300) |
| `tools/make_sprites.py` | Draws every sprite. Run it again after changing a color or shape |

To wipe what the boss remembers and your cards, open the browser console and type `forgetEverything()`.

## Status

- [x] Art direction and boss design
- [x] Player movement and boss fight
- [x] Recording player moves
- [x] TensorFlow.js dash prediction with a frequency fallback
- [x] Gemini dialogue endpoint with per-run packs and authored fallback lines
- [x] Upgrade cards
- [x] Music and sound effects
- [x] Control mode, end-of-fight recap, playtest results, and CSV export
- [ ] Publish on itch.io

## Team

- **Alex Gamero** ([@alex-gamero](https://github.com/alex-gamero))
- **Helena Porras** ([@helenaporras940-crypto](https://github.com/helenaporras940-crypto))

Built as the final project for CST8400, Analysis and Design using Emerging Technologies, at Algonquin College.
