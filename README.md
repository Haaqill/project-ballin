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

- Press **Q** or **Shift** to transform.
- In Orb mode, hold the left mouse button and pull back to aim.
- Release the left mouse button to launch.
- Orb moves by slingshot momentum, gravity, restitution, and rolling friction.

## Debug & Multi-Level Controls

- **F1**: Toggle debug overlay (FPS, entity count, velocity/normal vectors, contact tiles).
- **F2**: Toggle entity/projectile hitbox visualization.
- **F3**: Toggle god mode (invulnerability to hazards/enemies).
- **F4**: Warp to next checkpoint or goal.
- Completing `level_01.json` automatically advances to `level_02.json`.
