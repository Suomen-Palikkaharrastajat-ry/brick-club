# Brick Club (`brick-club`) — Developer & Agent Guide

**Palikkakerho (`brick-club`)** is the 2D clubhouse portal for **Suomen Palikkaharrastajat ry**, deployed to `https://kerhotila.palikkaharrastajat.fi/`.

- **UI language:** Finnish-only (no language switcher).
- **Stack:** Elm 0.19.1 UI shell (`src/`) + HTML5 Canvas 2D Tiled map engine (`club-engine.js`) + Vite (`vite.config.mjs`) + Nix `devenv` (`devenv.nix`).
- **WorkAdventure compatibility:** Every generated `public/maps/*.tmj` follows official WorkAdventure rules so the same maps also run on `play.workadventu.re`.

---

## 1. Common Commands

Always run Elm/Node/Vite commands inside `devenv shell -- <command>`:

```bash
devenv shell -- make vendor     # Init submodules (local sibling fallback) & symlinks
devenv shell -- make check      # elm-format --validate + elm-review
devenv shell -- make elm-test   # Run Elm unit tests (tests/*.elm)
devenv shell -- make js-test    # Run all *.test.mjs tests via node --test
devenv shell -- make test       # check + elm-test + js-test
devenv shell -- make dev        # Vite dev server on port 5179 (WATCH_PORT=5179)
devenv shell -- make build      # Production build to build/ (relative ./ paths)
devenv shell -- make preview    # Serve build/ on port 4179 (PREVIEW_PORT=4179)
devenv shell -- make format     # Auto-format Elm + treefmt
```

Test API in dev/preview: open `/?testApi=1` (optional `&map=main-hall|arcade|members`) to expose `window.__brickClubTest` (`snapshot()`, `switchRoom()`, `walkToTile()`, `activateZone()`, `setAvatar()`, `triggerSpeech()`, `getChatHistory()`).

---

## 2. How to Update Clubroom Maps (ADOM-like ASCII Source)

The canonical source of truth for all 3 clubhouse room layouts is **[`maps/clubrooms.md`](./maps/clubrooms.md)**.

### Pipeline
```
maps/clubrooms.md  ──▶  scripts/ascii-map-parser.mjs  ──▶  scripts/generate-club-maps.mjs  ──▶  public/maps/*.tmj
```

1. **Edit the room layout** inside the fenced ` ```ascii room:main-hall `, ` ```ascii room:arcade `, or ` ```ascii room:members ` block in `maps/clubrooms.md`.
   - Every row in a room must have the exact same character width (`main-hall`: 28×20, `arcade`: 30×18, `members`: 26×18).
   - Multi-tile furniture blocks match their visual footprint:
     - `DD` / `dd` (2×2 block) → `TableBrown` / `TableDarkBrown` (2×3 sprite anchored at `y - 1`, solid 2×2 collision + computer screen on `furnitureTop`).
     - `t` (1×1) → compact workbench table (`TableSmallWhite` / `TableSmallGrey` + laptop/screen, solid 1×1).
     - `BB` / `bb` (2×2 block) → `ShelfBig` / `Shelf` (solid 2×2).
     - `UU` (2×1) / `nn` (2×1) / `[` / `]` / `c` / `o` → **walkable lounge seating** (ZERO collisions so players walk onto seats in WorkAdventure & `brick-club`).
     - `1`–`7` → glowing station portal pad(s). For standard desk stations, the generator creates a `4×2` zone in front of the desk; for building tables (`surroundTable` in `ROOM_SPECS`), the digit pair is the solid `2×1` table itself and the generator stamps the custom building-table sprite + a `4×3` all-around joining zone (`.... / .xx. / ....`) with walkable pads on all 4 sides!
     - `P` (row 1) → room-themed wall posters/frames (`spec.wallArt`); `A` → `ArcadeCabinet`; `N` → `NewspaperStand`; `L` → `FloorLamp`.
     - `+` → doorway exit strip (`exit-to-*`); `<` / `>` → corridor arrows & named entry spawns (`from-*`); `@` → default `start` spawn.
     - Surface accents (`:` carpet/rug/stud mat, `=` pier, `-`/`|`/`X`/`%` roads, `,` accent floor) are automatically inherited underneath seating, props, and pads surrounded on 2+ sides by that surface.
2. **Regenerate `.tmj` maps & validate:**
   ```bash
   node scripts/generate-club-maps.mjs
   devenv shell -- make js-test
   ```
   - `ascii-map-parser.test.mjs` asserts that committed `public/maps/*.tmj` match `maps/clubrooms.md` byte-for-byte.
   - `maps-validation.test.mjs` enforces all WorkAdventure & `brick-club` invariants.

### Adding, Renaming, or Removing a Station
Keep these 5 places in sync:
1. `maps/clubrooms.md` (digit glyph `1`–`7`, desk `DD`/`dd`/`t`, and room legend).
2. `scripts/generate-club-maps.mjs` (`ROOM_SPECS[roomId].stations`, `deskProps`, and `workbenchTable`).
3. `src/Club/Catalog.elm` (`allStations` list, URLs, room assignment, category, workbench carry URL).
4. `src/Club/I18n.elm` (`stationTitle`, `stationDescription`).
5. `maps-validation.test.mjs` (`expectedStations`) and `tests/ClubCatalogTest.elm`.

---

## 3. How to Update Tiles & Furniture Atlases

All maps embed exactly two 32×32 tilesets (no external `.tsx` files, required by WorkAdventure):

### A. Base Procedural Tileset (`club-tiles.png`, `firstgid: 1`, GIDs 1–96)
- **Generator:** [`scripts/generate-club-tileset.mjs`](./scripts/generate-club-tileset.mjs) (pure Node.js + `zlib`, zero external deps).
- **Output:** `public/assets/tilesets/club-tiles.png` (512×192 px = 16 columns × 6 rows).
- **Tile layout (0-based local ID; Tiled GID = ID + 1):**
  - Row 0 (`0..15`): Floors (wood, stone, slate, carpet, honey wood, arcade border)
  - Row 1 (`16..31`): LEGO 2×2 stud baseplate mats
  - Row 2 (`32..47`): Walls, windows, LEGO accent strips, wainscot, corners
  - Row 3 (`48..63`): Doorway arches, welcome mat, directional arrows, thresholds
  - Row 4 (`64..79`): Theme accents (checkered finish, roads, harbor water, pier, grass, flowers)
  - Row 5 (`80..95`): Portal pads, wall shadow, and **local tile `95` (GID `96`) = invisible `collides: true` tile** (do not repurpose!)
- **To add or edit a base tile:**
  1. Draw the tile in `scripts/generate-club-tileset.mjs`.
  2. Add/update its constant in `GID` inside `scripts/generate-club-maps.mjs` (and wire it in `compileAsciiRoom` if it uses a new ASCII glyph).
  3. Rebuild both:
     ```bash
     node scripts/generate-club-tileset.mjs
     node scripts/generate-club-maps.mjs
     devenv shell -- make js-test
     ```

### B. Furniture Sprite Atlas (`club-furniture.png`, `firstgid: 97`, GIDs 97+)
- **Source PNGs:**
  - WorkAdventure collections under `public/assets/collections/{Furniture,Office}/` (synced from sibling `../workadventu.re` via `node scripts/sync-assets.mjs`).
  - Custom Brick Club pixel-art sprites under `public/assets/collections/ClubArt/` (extracted from `art/tiles-candidates/` concept sheets via `nix shell nixpkgs#imagemagick --command node scripts/prepare-club-art.mjs`).
- **Packer:** [`scripts/generate-furniture-tileset.mjs`](./scripts/generate-furniture-tileset.mjs) (pure Node.js + `zlib`).
- **Outputs:**
  - `public/assets/tilesets/club-furniture.png` (16 columns × dynamic rows, 32×32 aligned)
  - `scripts/furniture-atlas-meta.json` (sprite keys → `tileCol`, `tileRow`, `tilesW`, `tilesH`)
- **To add a new furniture sprite:**
  1. Place the 32px-multiple transparent PNG under `public/assets/collections/` (or extract from a concept sheet in `art/` via `scripts/prepare-club-art.mjs`).
  2. Register `['SpriteKey', 'Collection/Path.png']` in `SPRITE_KEYS` in `scripts/generate-furniture-tileset.mjs`.
  3. Reference `'SpriteKey'` in `scripts/generate-club-maps.mjs` (remember: **zero collisions** on any `Couch*`, `Armchair*`, `Chair*`, or `Pouf*` sprite!).
  4. Rebuild atlas + maps and test:
     ```bash
     node scripts/generate-furniture-tileset.mjs
     node scripts/generate-club-maps.mjs
     devenv shell -- make js-test
     ```

### C. Character Sprites, Wokas & Companions
- Run `node scripts/sync-assets.mjs` (requires sibling `../workadventu.re` checkout) to refresh `public/assets/woka-catalog.json`, Pipoya presets, modular Woka layers, companions, and furniture source PNGs.
- Verify with `devenv shell -- make js-test` (`woka-catalog.json` test ensures every referenced relative `./` path exists on disk).

---

## 4. WorkAdventure & Runtime Invariants

Never break these checks (enforced by `maps-validation.test.mjs`):
- Orthogonal 32×32 `.tmj`, embedded tilesets only, valid `tilesetCopyright` on every tileset.
- `floorLayer` objectgroup exists, `abovePlayer` tilelayer is placed **after** `floorLayer`.
- Every `start` and `startLayer: true` tile is walkable (`collisions === 0`).
- Every `exitUrl` doorway tile is walkable (`collisions === 0`, `walls === 0`) and targets an existing map + `#<startLayer>`.
- Every `floorLayer` station `area` object has zero overlap with `collisions` and includes `openWebsiteTrigger: "onaction"` + `openWebsitePolicy` with sensor permissions (`accelerometer; gyroscope; magnetometer; gamepad; camera`).
- Every seating tile (`Couch*`, `Armchair*`, `Chair*`, `Pouf*`) has `collisions === 0` (at least 16 walkable seat tiles per room).
- All runtime asset URLs stay relative (`./...`) so `build/` works both at `kerhotila.palikkaharrastajat.fi` and on subpath previews.

---

## 5. Key Runtime Modules

| File | Responsibility |
|---|---|
| `src/Main.elm`, `src/Ports.elm` | Elm TEA state, room/member login gating, Together welcome & daily tip, carried build state, tilt prompt flag. |
| `src/Club/View.elm` | Top HUD, mobile single-row bar + `☰` menu, right-hand/full-screen station iframe drawer, bottom prompt, virtual joystick container, modals. |
| `club-engine.js` | HTML5 Canvas 2D Tiled map renderer, A* tap-to-walk (`pathfinding.js`), WASD + continuous `setTouchVector`, door transitions, remote visitors, carried-build badge. |
| `club-virtual-joystick.js` | Delegated pointer-capture free-axis circular thumbstick (`[data-club-joystick="true"]`) driving `engine.setTouchVector(x, y)`. |
| `club-tilt-relay.js` | Top-level iOS Safari `DeviceOrientationEvent.requestPermission()` gesture hook + `postMessage` (`brick-club:device-orientation`) relay into embedded `brick-racer` and `brick-sails` iframes. |
| `club-sync.js` | Single shared WebRTC room (`KERHOTILA`) presence, chat, invites, and member moderation via `broadcast-signaling`. |
| `club-pocketbase.js` | PocketBase OIDC cloud avatar profile load/save (`club_profiles` collection, migration in `pocketbase/pb_migrations/`). |
