# Torikago Hotel & Mizukasa

Two original side-view action games for the browser, both built around riding elevators.
Plain HTML, CSS and JavaScript with Canvas 2D and Web Audio: no build step, no dependencies.

| Game | Folder | What you do |
|---|---|---|
| **Torikago Hotel** (トリカゴホテル) | [`torikago/`](torikago/) | Trade shots with enemy agents, duck into doors, take back stolen sheet music and escape by swan gondola |
| **Mizukasa** (ミズカサ) | repository root | Climb a flooding greenhouse tower, rescue seedlings and reach the balloon on the roof |

Each game has four stages and works with a keyboard or touch. On-screen text is in Japanese.

## Run locally

Open `torikago/index.html` or `index.html` in a browser, or serve the repository:

```bash
python3 -m http.server 8765
```

- Torikago Hotel: <http://localhost:8765/torikago/>
- Mizukasa: <http://localhost:8765/>

## Controls

| Key | Torikago Hotel | Mizukasa |
|---|---|---|
| ← → / A D | Walk | Walk |
| ↑ / W | Enter a door, call an elevator, ride up | Call an elevator, ride up, climb a vine |
| ↓ / S | Crouch, ride down | Crouch, ride down, climb down a vine |
| Z / J | Shoot | Blow a gust of wind |
| X / K / Space | Jump | Jump |
| P / Esc | Pause | Pause |
| M | Mute | Mute |

Touch devices show on-screen buttons.

The rules, doors and stages of Torikago Hotel are described in [its own README](torikago/README.md).

## How to play Mizukasa

You are Hachi, a flowerpot robot. Collect enough seedlings, stay above the rising water and leave by the balloon on the roof. Your horn does not hurt enemies directly: blow them into an open elevator shaft instead. Some elevators are linked in pairs, so when one goes up the other comes down.

## Deploy to Cloudflare

There is nothing to build. Choose which folder to serve:

| To publish | Build output directory | Result |
|---|---|---|
| Torikago Hotel only | `torikago` | The game is at `/` |
| Both games | `/` | Mizukasa is at `/`, Torikago Hotel at `/torikago/` |

### Pages, from Git

In the Cloudflare dashboard, open **Workers & Pages**, create a Pages application and import this repository. Then set:

| Setting | Value |
|---|---|
| Production branch | `main` |
| Build command | `exit 0` |
| Build output directory | From the table above |

Every push to the production branch deploys the site.

### Pages, from the command line

```bash
npx wrangler pages deploy torikago
```

### Workers

Cloudflare recommends Workers static assets for new static sites. No Worker script is needed:

```bash
npx wrangler deploy --assets ./torikago --name torikago-hotel --compatibility-date 2025-06-01
```

Everything in the served folder is public, including its README and tests.

## Tests

Requires Node.js 20 or later. There is nothing to install.

```bash
node --test
```

The tests check the rules of both games, and an autopilot plays every stage to confirm it can be finished.

## Project layout

Both games use the same file structure:

| File | Purpose |
|---|---|
| `index.html` | Page, menus and styles |
| `stages.js` | Stage data: floors, shafts, walls, enemies, timing |
| `core.js` | Game rules, independent of the DOM, stepped at a fixed 60 updates per second |
| `draw.js` | Canvas rendering |
| `audio.js` | Sound effects and music, synthesized with Web Audio |
| `main.js` | Game flow, input and camera |
| `test/` | Rule tests and the autopilot |

Progress and high scores are kept in the browser's `localStorage`. Fonts load from Google Fonts, with system fonts as a fallback.
