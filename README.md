# Minecraft-C-

This repository integrates **Cuberite**, an independent, open-source Minecraft-compatible server implementation written in C++.

> This is not Mojang's proprietary Minecraft client or official game source code. Cuberite is a separate server implementation.

## Source code

- Upstream project: https://github.com/cuberite/cuberite
- Local submodule path: `vendor/Cuberite`
- Upstream license: Apache License 2.0 (see the upstream `LICENSE` file)

The Cuberite source is pinned as a Git submodule so this repository tracks a specific upstream revision without copying or misrepresenting Mojang's proprietary code.

## Clone with source

Clone this repository and its Cuberite source together:

```bash
git clone --recurse-submodules https://github.com/JJPIE23/Minecraft-C-.git
```

For an existing clone:

```bash
git submodule update --init --recursive
```

To update Cuberite deliberately:

```bash
cd vendor/Cuberite
git fetch origin
git checkout master
cd ../..
git add vendor/Cuberite
git commit -m "Update Cuberite source"
```

## Project direction

Cuberite provides server-side Minecraft-compatible functionality. A native PC game client or a clean-room Minecraft-style engine would be a separate project and is not included here.
