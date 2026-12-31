# Torikago Hotel

![Torikago Hotel key art: an orange bird in a black hat faces a crow agent in a hotel corridor](og.jpg)

An original side-view action game for the browser. Agents have stolen the sheet music for tomorrow's concert and hidden it around a hotel for birds. Ride the elevators, slip through doors, shoot your way past them and escape before dawn.

*Torikago* (トリカゴ) means "birdcage" in Japanese. On-screen instructions are in Japanese.

Plain HTML, CSS and JavaScript with Canvas 2D and Web Audio: no build step, no dependencies.

## Play

Open `index.html` in a browser, or serve the repository:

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

![The player leaves the roof of the hotel in the swan gondola](screenshots/escape.png)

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

| Lobby | Guest rooms |
|---|---|
| ![Lobby stage drawn on white paper: the player has just taken back the piano part](screenshots/lobby.png) | ![Guest rooms stage drawn as a blueprint: the player and an agent trade shots along a corridor](screenshots/guest-rooms.png) |
| **Clock** | **Grand hall** |
| ![Clock stage in concrete gray: a three-hit combo beside a pair of linked elevators](screenshots/clock.png) | ![Grand hall stage in black: the player shoots at an owl agent from an elevator](screenshots/grand-hall.png) |

## Design

The hotel is drawn as an architectural section, with dimension lines and door swings, and everything is labeled with its own name in quotation marks. Color carries meaning: orange is you, yellow is a goal, and everything else belongs to the building.

The earlier illustrated look is still playable in `old-look/`. It shares the rules, stages and music with the current version.

## Deploy to Cloudflare

There is nothing to build. The repository root is the complete site.

### Pages, from Git

In the Cloudflare dashboard, open **Workers & Pages**, create a Pages application and import this repository. Then set:

| Setting | Value |
|---|---|
| Production branch | `main` |
| Build command | `exit 0` |
| Build output directory | `/` |

Every push to the production branch deploys the site. Everything in the repository is public on the site, including this README and the tests.

### From the command line

Run one of these in the repository root. They upload the folder as it is on your disk, so files that are not in Git can end up online too.

```bash
# Pages
npx wrangler pages deploy .

# Workers static assets, which Cloudflare recommends for new static sites
npx wrangler deploy --assets . --name torikago-hotel --compatibility-date 2025-06-01
```

### Link previews

Social networks only load preview images from absolute URLs, so `index.html` contains the address `https://torikago-hotel.pages.dev/`. If the site gets a different address, replace it in the `og:url`, `og:image` and JSON-LD lines at the top of that file.

## Development

| File | Purpose |
|---|---|
| `index.html` | Page, menus and styles |
| `stages.js` | Stage data: floors, shafts, walls, doors, agents, length of the night |
| `core.js` | Game rules, independent of the DOM, stepped at a fixed 60 updates per second |
| `draw.js` | Canvas rendering. Stage colors are at the top |
| `audio.js` | Sound effects and music, synthesized with Web Audio |
| `main.js` | Game flow, input and camera |
| `old-look/` | The earlier illustrated look |
| `test/` | Rule tests and the autopilot |
| `og.jpg` | Link preview image, 1200 × 630 |
| `favicon.ico`, `icon-*.png`, `apple-touch-icon.png`, `site.webmanifest` | Icons and home screen settings |
| `screenshots/` | Images used in this README |

Run the tests with Node.js 20 or later. They check the rules, and an autopilot plays every stage to confirm it can be finished.

```bash
node --test
```

Progress and high scores are kept in the browser's `localStorage`. Fonts load from Google Fonts, with system fonts as a fallback.
