# Blockworld — Minecraft-inspired browser sandbox

An original, playable 3D voxel sandbox that runs in a modern web browser. It is inspired by the block-building/survival genre, but it is not Mojang's Minecraft source code and does not include Minecraft assets.

## Play

Serve the repository folder locally (opening `index.html` directly may block JavaScript modules):

```bash
python3 -m http.server 8000
```

Then open **http://localhost:8000** in your browser.

The game loads Three.js 0.170.0 from jsDelivr, so an internet connection is required.

## Controls

| Action | Control |
| --- | --- |
| Move | W / A / S / D |
| Look | Mouse |
| Jump | Space |
| Run | Shift |
| Break a block | Left mouse button |
| Place a block | Right mouse button |
| Select a block | 1–7 or mouse wheel |
| Pause | Escape |

## Current features

- 3D procedurally generated block terrain and trees
- First-person mouse look and movement, jumping, and sprinting
- Mine and place grass, dirt, stone, wood, leaves, sand, and planks
- Seven-slot hotbar
- Local browser saving for world edits
- Reset world button

## Project structure

- `index.html` — complete browser game, UI, world generation, and gameplay logic

## Hosting

The game is a static website. It can be hosted using any static web host. For GitHub Pages, enable Pages in the repository settings and select the `main` branch with the root folder as the publishing source (availability for private repositories depends on your GitHub plan and settings).

## Credits and license

The game code in this repository is an original implementation. Three.js is loaded from its official npm distribution/CDN; see [Three.js](https://threejs.org/) and its license for that dependency. No Mojang code, Minecraft textures, sounds, or other proprietary assets are included.
