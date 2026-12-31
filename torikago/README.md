# Torikago Hotel

An original side-view action game for the browser. Agents have stolen the sheet music for tomorrow's concert and hidden it around a hotel for birds. Ride the elevators, slip through doors, shoot your way past them and escape before dawn.

*Torikago* (トリカゴ) means "birdcage" in Japanese. On-screen instructions are in Japanese.

Plain HTML, CSS and JavaScript with Canvas 2D and Web Audio: no build step, no dependencies.

## Play

Open `index.html` in a browser, or serve this folder:

```bash
python3 -m http.server 8765
```

Then open <http://localhost:8765/>.

| Key | Action |
|---|---|
| ← → / A D | Walk |
| ↑ / W | Enter a door, call an elevator, ride up |
| ↓ / S | Crouch, ride down |
| Z / J | Shoot (up to three shots in the air) |
| X / K / Space | Jump |
| P / Esc | Pause |
| M | Mute |

Touch devices show on-screen buttons.

## Goal

1. Find every yellow `"SCORE"` door and take back the sheet music. Each part you recover adds its instrument to the soundtrack.
2. Once you have them all, go to `"EXIT"` on the top floor and leave by swan gondola.
3. Be quick. After dawn, more agents come after you.

## Doors

| Label | What it does |
|---|---|
| `"SCORE"` | Holds a piece of sheet music |
| `"DOOR"` | Hides you for up to three seconds. Agents use these doors too |
| `"MOON"` / `"STAR"` | Takes you to the other door with the same sign |
| `"SOUP"` | Restores one point of health, once |
| `"EXIT"` | Leads to the gondola when all the music is recovered |

Coming out of a door knocks away an agent standing in front of it.

## Fighting

- A standing agent fires high: crouch.
- A kneeling agent fires low: jump.
- A dashed line shows the height an agent is aiming at.
- Your shots cancel out enemy shots.
- Falling two floors or more costs health.

## Stages

| Stage | Floors | Sheet music | Time until dawn | Look |
|---|---|---|---|---|
| Lobby (ロビー館) | 6 | 2 | 1:50 | White paper |
| Guest rooms (客室館) | 8 | 3 | 2:10 | Blueprint |
| Clock (時計館) | 9 | 4 | 2:20 | Concrete |
| Grand hall (大ホール館) | 12 | 5 | 2:50 | Black |

## Design

The hotel is drawn as an architectural section, with dimension lines and door swings, and everything is labeled with its own name in quotation marks. Color carries meaning: orange is you, yellow is a goal, and everything else belongs to the building.

The earlier illustrated look is still playable in `old-look/`. It shares the rules, stages and music with the current version.

## Deploy to Cloudflare Pages

This folder is the complete site. Import the repository under **Workers & Pages** in the Cloudflare dashboard and set:

| Setting | Value |
|---|---|
| Production branch | `main` |
| Build command | `exit 0` |
| Build output directory | `torikago`, or `/` if this folder is the root of the repository |

To upload from the command line instead, run this inside the folder:

```bash
npx wrangler pages deploy .
```

## Development

| File | Purpose |
|---|---|
| `index.html` | Page, menus and styles |
| `stages.js` | Stage data: floors, shafts, walls, doors, agents, length of the night |
| `core.js` | Game rules, independent of the DOM |
| `draw.js` | Canvas rendering. Stage colors are at the top |
| `audio.js` | Sound effects and music |
| `main.js` | Game flow, input and camera |

Run the tests with Node.js 20 or later. They check the rules, and an autopilot plays every stage to confirm it can be finished.

```bash
node --test
```
