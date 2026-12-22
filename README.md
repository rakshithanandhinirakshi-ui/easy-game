# Alpine Icefield

A single-screen 2D cartoon HTML5 Canvas game built with vanilla JavaScript featuring an illustrated snowy mountain basin, glaciers, crevasses, varied bridges, pyrometer filament matching, controllable kiln zones, fragile energy cores, dynamic winter hazards, and gradually thickening drifting fog.

## Project Structure

```text
.
├── index.html          # Page shell and ordered script loader
├── styles.css          # Responsive 16:9 single-screen framing
├── README.md           # Project overview and controls
└── src/
    ├── config.js       # Canvas dimensions, bounds, palette, tuning constants
    ├── levels.js       # 4 progressive levels, difficulty curve & unlock saving
    ├── state.js        # Game state factory, phase transitions, reset helpers
    ├── input.js        # Keyboard (Arrow/WASD/E/Q/F/P/R) and pointer handling
    ├── environment.js  # Alpine scenery, clouds, snow, drifting fog & beacons
    ├── hazards.js      # Crevasses, bridges, cornices, falling snow, slick ice
    ├── collision.js    # Sprite-based AABB collision, MTV solver & hitbox view
    ├── pyrometers.js   # Pyrometer assemblies, 4-color filaments & energy cores
    ├── kilns.js        # Controllable kiln zones with safe-range drift & HUD strip
    ├── audio.js        # Procedural Web Audio winter music, footsteps & SFX
    ├── menu.js         # Main menu screen, Play/Instructions/Restart & controls
    ├── entities.js     # Player animations, movement physics, solid props, crystals
    ├── renderer.js     # HiDPI canvas setup, layered render pipeline, HUD/overlays
    ├── game.js         # requestAnimationFrame fixed-timestep main loop
    └── main.js         # Application entry point
```

## Controls

- **Move**: `W A S D` or `Arrow Keys` (diagonal-normalized with smooth opposite-key reversal)
- **Interact**: `E`, `Space`, `Enter`, or click directly on a **Red / Blue / Green / Yellow** filament plug, colored socket, or pyrometer console (match identical colors to regulate each bridge and protect its fragile energy core; mismatches spike temperature and shake the core), or near props like the signpost, brazier, snowman, and chest
- **Regulate Kiln Zones**: `Q` / `−` to cool, `F` / `+` to heat, `E` to balance nearby kiln — or click the **`−` / `+`** buttons directly on each kiln or the bottom status strip (`K1`, `K2`, `K3`)
- **Hazards & Visibility**: Avoid falling into crevasses, watch northern mountain cornices and falling snow targets, steer across slick mirror-ice patches and slush mounds, and keep systems balanced as drifting fog gradually thickens (`Clear` → `Mist` → `Foggy` → `Dense` → `Whiteout`)
- **Level Select**: Click `L1`–`L4` on the title screen (or press `1`–`4`) to jump to any unlocked level; completing each level unlocks the next (saved in `localStorage`)
- **Start / Next / Retry**: `Space`, `Enter`, any movement key, or click the canvas
- **Menu & Help**: Press `I` on the main menu to open/close **How to Play** & keyboard controls (or click `HOW TO PLAY`)
- **Pause / Resume**: `P` or `Escape`
- **Mute / Unmute Audio**: `M` (toggles winter music & sound effects)
- **Toggle Hitboxes**: `C` (inspect sprite collision boxes, bridge decks/rails, assemblies, and kilns)
- **Quick Reset**: `R`

## Running

Open `index.html` directly in any modern browser, or serve the directory with a local static server. No build step or external dependencies are required.
