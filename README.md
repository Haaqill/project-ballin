# UNIT-B Platformer Prototype

Phase 1 foundation for a 2D HTML5 Canvas platformer.

## Run

The project uses ES Modules and therefore should be served over HTTP.

```bash
npx serve .
```

Or:

```bash
python -m http.server 8080
```

Then open `http://localhost:8080`.

Press **Space** or click to enter the demo. Move with **A/D** or the arrow keys.

Phase 2 includes tilemap loading and Biped movement:

- Move: **A/D** or arrow keys
- Jump: **W**, **Up**, or **Space** (hold/release affects jump height)
- Reload level: **R**

Phase 3 Orb controls:

- Press **Q** to transform and **Shift** to dash.
- In Orb mode, hold the left mouse button and pull back to aim.
- Release the left mouse button to launch.
- Orb moves by slingshot momentum, gravity, restitution, and rolling friction.

## Debug & Multi-Level Controls

- **F1**: Toggle debug overlay (FPS, entity count, velocity/normal vectors, contact tiles).
- **F2**: Toggle entity/projectile hitbox visualization.
- **F3**: Toggle god mode (invulnerability to hazards/enemies).
- **F4**: Warp to next checkpoint or goal.
- Completing `level_01.json` automatically advances to `level_02.json`.

## Upload as ZIP

Before uploading after editing a level JSON file, regenerate the browser modules:

```bash
node scripts/build-level-modules.mjs
```

Create the ZIP with `index.html` at its root and include the complete `assets/`, `css/`, and `js/` directories. The game loads level data from JavaScript modules at runtime instead of requesting `.json` files, avoiding hosts that deny JSON requests with HTTP 403.

## Mobile and desktop controls

On-screen buttons work with touch and mouse and light up with the keyboard. Open settings with the gear or **O** to set opacity, size, side swap, vibration and effects. Drag on the game screen to aim the Orb.

Before zipping, run `node scripts/stamp-version.mjs` so players do not get old cached files.
