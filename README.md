# Blockworld — Java-inspired browser voxel sandbox

Blockworld is an original browser-based voxel game built with JavaScript and Three.js. It takes inspiration from Minecraft Java Edition's world structure and gameplay systems, but it is **not** Mojang's source code, does not use Minecraft's proprietary assets, and is not a feature-complete Minecraft clone.

## Play online

**GitHub Pages:** https://jjpie23.github.io/Minecraft-C-/

The site is deployed automatically from the `main` branch using GitHub Actions.

## Run locally

From the repository root:

```bash
python3 -m http.server 8000
```

Open http://localhost:8000 in a modern browser. Three.js 0.170.0 is loaded from jsDelivr, so an internet connection is required.

## Controls

| Action | Control |
| --- | --- |
| Move | W / A / S / D |
| Look | Mouse |
| Jump | Space |
| Sprint | Shift |
| Sneak | Ctrl |
| Mine / attack | Hold left mouse button |
| Place / eat / use lever | Right mouse button |
| Select hotbar slot | 1–9 or mouse wheel |
| Inventory and quick crafting | E |
| Drop selected stack | Q |
| Debug information | F3 |
| Pause | Escape |

## Engine and world

- Chunked voxel world with 16×16 horizontal chunks and streaming around the player.
- Java-like build-height bounds: Y = -64 through Y = 319 (384 blocks).
- Procedural seeded terrain with plains, forests, birch forests, savanna, desert, and snowy regions.
- Ocean water fills low-lying terrain to the sea level.
- Pixel-style 16×16 block textures generated into a nearest-filtered texture atlas.
- Exposed-face chunk meshing to avoid rendering the hidden faces between neighboring blocks.
- Day/night lighting, atmospheric fog, block selection outline, and first-person held block/tool models.

## Caves and underground generation

The world generator combines several tunnel and cavern patterns:

- Large cheese-like caverns.
- Winding spaghetti tunnels.
- Thin noodle tunnels.
- Carver-like passages.
- Narrow ravine-like cuts.

Underground features include water aquifers, deep lava pockets, coal/iron/copper/gold/redstone/lapis/diamond ore, tuff, amethyst geodes, lush-cave moss and glow berries, dripstone formations, and Deep Dark sculk pockets.

Cave shape and cave-region decoration are generated separately, so the different tunnel shapes can intersect the cave regions.

## Blocks, items, and interaction

The block registry stores block names, hardness, preferred tools, harvest tiers, collision/occlusion, drops, fluid flags, and texture faces. Current blocks include common terrain, wood, ores, deepslate, glass, ice, water, lava, crafting tables, furnaces, geode materials, sculk, and redstone components.

Mining uses held-block progress, hardness, tool speed, and harvest-tier checks. Items are stackable, tools have durability, and mined blocks can add their configured drops to the inventory.

## Player physics and survival

- A 20-tick-per-second simulation step.
- First-person mouse look and camera movement.
- Horizontal acceleration, friction, sprinting, sneaking, jumping, gravity, and terminal falling speed.
- Player AABB collision with solid blocks, basic step-up handling, fall damage, and void respawn.
- Water movement and buoyancy, with lava damage.
- Health and hunger bars, food consumption, basic regeneration/starvation, and death/respawn.

Movement and collision are a simplified recreation; they are not byte-for-byte equivalent to the Java Edition client physics.

## Inventory, crafting, and redstone

- 36 inventory slots, with the first nine slots forming the hotbar.
- Persistent inventory and world edits using browser local storage.
- Quick recipes for planks, sticks, crafting tables, wooden and stone tools, torches, redstone dust, redstone torches, and levers.
- Basic redstone networks: levers and redstone torches power adjacent dust, signal strength fades along connected dust, and dust can update connected lamp states.

The crafting interface is a quick-recipe panel rather than the full Java Edition 2×2 / crafting-table 3×3 grid. Redstone repeaters, comparators, pistons, and the full Java signal/update rules are not implemented yet.

## Entities

The current prototype includes passive pigs and sheep, plus hostile zombies that can appear at night. Mobs have simple movement, wandering, chasing, attacks, health, drops, and a basic hit/knockback response.

## Current limitations

This is a growing engine foundation, not a complete recreation of every Java Edition feature. It does not currently include full multiplayer/server synchronization, Nether and End dimensions, villages and villagers, a complete mob roster, full farming/brewing/enchanting, furnace smelting, command blocks, full redstone behavior, flowing fluid simulation, or Java-version-identical world generation and lighting.

## Source layout

- `index.html` — game interface and menus.
- `src/main.js` — renderer, input, HUD, gameplay loop, mining, item placement, survival, and UI.
- `src/blocks.js` — block/item registry and generated pixel texture atlas.
- `src/world.js` — chunk storage, terrain/biome/cave generation, meshing, persistence, and streaming.
- `src/physics.js` — player movement, collision, jumping, falling, and fluid movement.
- `src/inventory.js` — item stacks, inventory persistence, and quick recipes.
- `src/entities.js` — passive and hostile mob behavior.
- `src/redstone.js` — basic wire power propagation and lamp state updates.
- `.github/workflows/pages.yml` — automatic GitHub Pages deployment.

## Credits

The code in this repository is an independent original implementation. Three.js is loaded from its official npm distribution through jsDelivr; see https://threejs.org/ and the Three.js license for dependency details. No Mojang code, Minecraft textures, sounds, or other proprietary game assets are included.
