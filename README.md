# Palikkakerho (Brick Club)

**Palikkakerho (`brick-club`)** is a lightweight, browser-only 2D Tiled clubhouse portal for the **Brick Family** ecosystem by **Suomen Palikkaharrastajat ry**.

Walk around three connected rooms — **Pääsali (Main Hall)**, **Pelisali (Arcade)**, and **Galleria (MOC Gallery)** — customize your Pipoya or modular Woka avatar with a pet companion, and open any Brick Family app right inside the clubhouse co-website drawer (or in a new tab).

All `.tmj` maps follow **every official WorkAdventure Tiled map rule**, so the exact same maps can also be loaded on real [`play.workadventu.re`](https://play.workadventu.re) instances for open non-commercial events.

## Quick Start

Using [devenv](https://devenv.sh):

```bash
# Enter devenv shell (or prefix commands with `devenv shell --`)
devenv shell

# Initialize git submodules and symlinks
make vendor

# Run elm-format check, elm-review, Elm tests, and JS unit tests
make test

# Start local dev server (http://localhost:5179)
make dev

# Production build (outputs to build/ with relative ./ asset paths)
make build

# Preview production build (http://localhost:4179)
make preview
```

## Rooms & Brick Family Stations

| Room (`public/maps/`) | Stations |
|---|---|
| `main-hall.tmj` — **Pääsali / Main Hall** | **Brick Play**, **Brick Studio**, **Brick Notes**, **Palikkaharrastajat Hub** |
| `arcade.tmj` — **Pelisali / Arcade** | **Brick Racers**, **Brick Sails**, **Brick City** |
| `gallery.tmj` — **Galleria / MOC Gallery** | **Brick Frame**, **Brick Catalog**, **App Directory** |

## Editing Maps & Hosting on Real WorkAdventure

The club maps use standard 32×32 orthogonal Tiled JSON with embedded tilesets (`club-tiles` and `club-furniture`), `start` / `startLayer: true` entry layers, `exitUrl` exit layers, and the compulsory `floorLayer` objectgroup containing `class: "area"` station objects (`openWebsite`, `openWebsiteTrigger: "onaction"`).

- Regenerate assets/maps after modifying scripts:
  ```bash
  node scripts/sync-assets.mjs
  node scripts/generate-club-tileset.mjs
  node scripts/generate-furniture-tileset.mjs
  node scripts/generate-club-maps.mjs
  ```
- Open any `public/maps/*.tmj` directly in [Tiled](https://www.mapeditor.org/).
- Launch on real WorkAdventure for open non-commercial events:
  ```text
  https://play.workadventu.re/_/global/kerhotila.palikkaharrastajat.fi/maps/main-hall.tmj
  ```

## Deployment & Optional Features

- **Live URL:** [`https://kerhotila.palikkaharrastajat.fi/`](https://kerhotila.palikkaharrastajat.fi/) (`public/CNAME`). `build/` also uses strictly relative `./` paths, so it works on both the custom domain and a project subpath (`/<repo>/`).
- **Together mode (optional multiplayer presence):** Solo by default (zero network traffic). Clicking **Yhdessä / Together** opens a WebRTC room via `VITE_SIGNALING_URL` (`https://broadcast-signaling.palikkaharrastajat.workers.dev`). Add `https://kerhotila.palikkaharrastajat.fi` to `notes/signaling/src/cors.ts` when enabling Together presence in production.
- **Architecture & future PocketBase OIDC login plan:** See [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).

## License

Licensed under the **GNU Affero General Public License v3.0 with the Commons Clause** (see [`LICENSE.txt`](./LICENSE.txt)) because it reuses WorkAdventure sprite/furniture assets. See [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md) for full asset attributions (WorkAdventure, Pipoya 32×32 sprites, Outfit font, Feather icons).
