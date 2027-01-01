export const TILE_SIZE = 16;
export const ATLAS_COLUMNS = 8;

const TILE_COLORS = {
  grass_top:"#6ba83f", grass_side:"#745139", dirt:"#805536", stone:"#858783",
  bedrock:"#34383a", sand:"#d8c47d", gravel:"#928f86", clay:"#a6a59a",
  log_side:"#77502d", log_top:"#b08a52", leaves:"#477d35", planks:"#ad7b48",
  water:"#3b82c4", lava:"#ef6b24", coal_ore:"#656a6b", iron_ore:"#a69a87",
  copper_ore:"#b8754c", gold_ore:"#e2bd45", redstone_ore:"#a43e37",
  diamond_ore:"#58b7b2", deepslate:"#4b5159", moss:"#557e3f",
  dripstone:"#9a7058", amethyst:"#9874c5", snow:"#e3edf2", ice:"#9ad5ed",
  glass:"#9cc4c7", crafting_top:"#9a6a3b", crafting_side:"#a77a4b",
  furnace_front:"#777b7d", cobble:"#777a7b", brick:"#9a6250",
  obsidian:"#322b4b", netherrack:"#783e3b", soul_sand:"#6f493b",
  glowstone:"#d6a64e", quartz_ore:"#d6c9b9", lapis_ore:"#365d9c",
  tuff:"#777c73", calcite:"#d8d9d1", mud:"#55483d", rooted_dirt:"#76533c",
  pumpkin:"#d77c25", melon:"#659342", cactus:"#4e8540", snow_grass:"#e8eceb",
  red_mushroom:"#b94c45", brown_mushroom:"#8b6542", torch:"#e7a742",
  berry:"#9e3447", dripstone_tip:"#9d735b", amethyst_block:"#8060a8", sculk:"#174c50", sculk_sensor:"#2c7274", sculk_shrieker:"#263d49", redstone_dust:"#6f2928", redstone_bright:"#e14f3a", lever:"#8a714f", lamp_off:"#71644a", lamp_on:"#efc66c"
};

const TILE_NAMES = Object.keys(TILE_COLORS);
export const TILE_INDEX = Object.fromEntries(TILE_NAMES.map((name, index) => [name, index]));

function hash(x, y, seed = 1) {
  let n = Math.imul(x ^ seed, 0x45d9f3b);
  n = Math.imul(n ^ (y + 0x9e3779b9), 0x45d9f3b);
  n ^= n >>> 16;
  return (n >>> 0) / 4294967295;
}

function shade(hex, amount) {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (n & 255) + amount));
  return "rgb(" + r + "," + g + "," + b + ")";
}

export function createBlockAtlas(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = TILE_SIZE * ATLAS_COLUMNS;
  canvas.height = TILE_SIZE * ATLAS_COLUMNS;
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.imageSmoothingEnabled = false;

  TILE_NAMES.forEach((name, index) => {
    const ox = (index % ATLAS_COLUMNS) * TILE_SIZE;
    const oy = Math.floor(index / ATLAS_COLUMNS) * TILE_SIZE;
    const base = TILE_COLORS[name];
    ctx.fillStyle = base;
    ctx.fillRect(ox, oy, TILE_SIZE, TILE_SIZE);

    for (let y = 0; y < TILE_SIZE; y++) {
      for (let x = 0; x < TILE_SIZE; x++) {
        const noise = hash(x + index * 19, y + index * 37, 73);
        const amount = Math.floor((noise - 0.5) * 38);
        if (noise > 0.76 || noise < 0.16) {
          ctx.fillStyle = shade(base, amount);
          ctx.fillRect(ox + x, oy + y, 1, 1);
        }
      }
    }

    if (name === "grass_side") {
      ctx.fillStyle = "#72ad45";
      ctx.fillRect(ox, oy, 16, 4);
      ctx.fillStyle = "#8cc45a";
      for (let x = 0; x < 16; x += 4) ctx.fillRect(ox + x, oy + 3, 2, 2);
      ctx.fillStyle = "#5a8f39";
      for (let x = 1; x < 16; x += 5) ctx.fillRect(ox + x, oy + 5, 2, 1);
    } else if (name === "log_side") {
      ctx.fillStyle = "#4f351f";
      for (let x = 2; x < 16; x += 5) ctx.fillRect(ox + x, oy, 1, 16);
      ctx.fillStyle = "#a67b49";
      for (let x = 4; x < 16; x += 7) ctx.fillRect(ox + x, oy, 2, 16);
    } else if (name === "log_top") {
      ctx.strokeStyle = "#785633";
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + 2.5, oy + 2.5, 11, 11);
      ctx.strokeRect(ox + 5.5, oy + 5.5, 5, 5);
    } else if (name === "leaves" || name === "moss") {
      ctx.fillStyle = name === "leaves" ? "#6b9e45" : "#84a45b";
      for (let i = 0; i < 18; i++) {
        const px = Math.floor(hash(i, index, 31) * 15);
        const py = Math.floor(hash(index, i, 47) * 15);
        ctx.fillRect(ox + px, oy + py, 2, 2);
      }
    } else if (name.endsWith("_ore")) {
      ctx.fillStyle = "#45494b";
      ctx.fillRect(ox + 3, oy + 3, 3, 3);
      ctx.fillStyle = base;
      for (let i = 0; i < 7; i++) {
        const px = Math.floor(hash(i, index, 21) * 14);
        const py = Math.floor(hash(index, i, 29) * 14);
        ctx.fillRect(ox + px, oy + py, 2, 2);
      }
    } else if (name === "water" || name === "ice") {
      ctx.fillStyle = "rgba(255,255,255,.25)";
      ctx.fillRect(ox + 2, oy + 3, 8, 1);
      ctx.fillRect(ox + 7, oy + 9, 6, 1);
    } else if (name === "glass") {
      ctx.clearRect(ox, oy, 16, 16);
      ctx.fillStyle = "rgba(155,211,221,.26)";
      ctx.fillRect(ox, oy, 16, 16);
      ctx.strokeStyle = "#c6e5e6";
      ctx.strokeRect(ox + 1.5, oy + 1.5, 13, 13);
      ctx.fillStyle = "#e0f7f4";
      ctx.fillRect(ox + 3, oy + 3, 1, 5);
    } else if (name === "glowstone" || name === "amethyst_block") {
      ctx.fillStyle = shade(base, 35);
      ctx.fillRect(ox + 2, oy + 2, 4, 4);
      ctx.fillRect(ox + 10, oy + 9, 4, 5);
    } else if (name === "torch") {
      ctx.fillStyle = "#754a2b";
      ctx.fillRect(ox + 7, oy + 5, 3, 10);
      ctx.fillStyle = "#ffd35a";
      ctx.fillRect(ox + 6, oy + 2, 5, 5);
    } else if (name === "grass_top") {
      ctx.fillStyle = "#8ac65a";
      for (let i = 0; i < 12; i++) {
        const px = Math.floor(hash(i, index, 11) * 15);
        const py = Math.floor(hash(index, i, 17) * 15);
        ctx.fillRect(ox + px, oy + py, 1, 1);
      }
    }
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

export const BLOCKS = {
  grass: { id:"grass", name:"Grass Block", hardness:0.6, tool:null, solid:true, occludes:true, top:"grass_top", side:"grass_side", bottom:"dirt", drop:"dirt" },
  dirt: { id:"dirt", name:"Dirt", hardness:0.5, tool:"shovel", solid:true, occludes:true, top:"dirt", side:"dirt", bottom:"dirt", drop:"dirt" },
  stone: { id:"stone", name:"Stone", hardness:1.5, tool:"pickaxe", tier:0, solid:true, occludes:true, top:"stone", side:"stone", bottom:"stone", drop:"cobblestone" },
  cobblestone: { id:"cobblestone", name:"Cobblestone", hardness:2, tool:"pickaxe", solid:true, occludes:true, top:"cobble", side:"cobble", bottom:"cobble", drop:"cobblestone" },
  bedrock: { id:"bedrock", name:"Bedrock", hardness:-1, tool:null, solid:true, occludes:true, top:"bedrock", side:"bedrock", bottom:"bedrock", drop:null },
  sand: { id:"sand", name:"Sand", hardness:0.5, tool:"shovel", solid:true, occludes:true, top:"sand", side:"sand", bottom:"sand", drop:"sand", gravity:true },
  gravel: { id:"gravel", name:"Gravel", hardness:0.6, tool:"shovel", solid:true, occludes:true, top:"gravel", side:"gravel", bottom:"gravel", drop:"gravel", gravity:true },
  clay: { id:"clay", name:"Clay", hardness:0.6, tool:"shovel", solid:true, occludes:true, top:"clay", side:"clay", bottom:"clay", drop:"clay" },
  log: { id:"log", name:"Oak Log", hardness:2, tool:"axe", solid:true, occludes:true, top:"log_top", side:"log_side", bottom:"log_top", drop:"log" },
  leaves: { id:"leaves", name:"Oak Leaves", hardness:0.2, tool:"hoe", solid:true, occludes:false, top:"leaves", side:"leaves", bottom:"leaves", drop:"leaves", translucent:true },
  planks: { id:"planks", name:"Oak Planks", hardness:2, tool:"axe", solid:true, occludes:true, top:"planks", side:"planks", bottom:"planks", drop:"planks" },
  coal_ore: { id:"coal_ore", name:"Coal Ore", hardness:3, tool:"pickaxe", tier:0, solid:true, occludes:true, top:"coal_ore", side:"coal_ore", bottom:"coal_ore", drop:"coal" },
  iron_ore: { id:"iron_ore", name:"Iron Ore", hardness:3, tool:"pickaxe", tier:1, solid:true, occludes:true, top:"iron_ore", side:"iron_ore", bottom:"iron_ore", drop:"raw_iron" },
  copper_ore: { id:"copper_ore", name:"Copper Ore", hardness:3, tool:"pickaxe", tier:1, solid:true, occludes:true, top:"copper_ore", side:"copper_ore", bottom:"copper_ore", drop:"raw_copper" },
  gold_ore: { id:"gold_ore", name:"Gold Ore", hardness:3, tool:"pickaxe", tier:2, solid:true, occludes:true, top:"gold_ore", side:"gold_ore", bottom:"gold_ore", drop:"raw_gold" },
  redstone_ore: { id:"redstone_ore", name:"Redstone Ore", hardness:3, tool:"pickaxe", tier:1, solid:true, occludes:true, top:"redstone_ore", side:"redstone_ore", bottom:"redstone_ore", drop:"redstone" },
  diamond_ore: { id:"diamond_ore", name:"Diamond Ore", hardness:3, tool:"pickaxe", tier:2, solid:true, occludes:true, top:"diamond_ore", side:"diamond_ore", bottom:"diamond_ore", drop:"diamond" },
  lapis_ore: { id:"lapis_ore", name:"Lapis Lazuli Ore", hardness:3, tool:"pickaxe", tier:1, solid:true, occludes:true, top:"lapis_ore", side:"lapis_ore", bottom:"lapis_ore", drop:"lapis_lazuli" },
  deepslate: { id:"deepslate", name:"Deepslate", hardness:3, tool:"pickaxe", tier:1, solid:true, occludes:true, top:"deepslate", side:"deepslate", bottom:"deepslate", drop:"cobbled_deepslate" },
  moss: { id:"moss", name:"Moss Block", hardness:0.1, tool:null, solid:true, occludes:true, top:"moss", side:"moss", bottom:"moss", drop:"moss" },
  dripstone: { id:"dripstone", name:"Dripstone Block", hardness:1.5, tool:"pickaxe", solid:true, occludes:true, top:"dripstone", side:"dripstone", bottom:"dripstone", drop:"dripstone" },
  amethyst: { id:"amethyst", name:"Amethyst Block", hardness:1.5, tool:"pickaxe", solid:true, occludes:true, top:"amethyst_block", side:"amethyst_block", bottom:"amethyst_block", drop:"amethyst" },
  snow: { id:"snow", name:"Snow Block", hardness:0.2, tool:"shovel", solid:true, occludes:true, top:"snow", side:"snow", bottom:"snow", drop:"snowball" },
  ice: { id:"ice", name:"Ice", hardness:0.5, tool:"pickaxe", solid:true, occludes:false, top:"ice", side:"ice", bottom:"ice", drop:null, translucent:true, slippery:true },
  glass: { id:"glass", name:"Glass", hardness:0.3, tool:null, solid:true, occludes:false, top:"glass", side:"glass", bottom:"glass", drop:null, translucent:true },
  water: { id:"water", name:"Water", hardness:100, tool:null, solid:false, occludes:false, top:"water", side:"water", bottom:"water", drop:null, fluid:true, translucent:true },
  lava: { id:"lava", name:"Lava", hardness:100, tool:null, solid:false, occludes:false, top:"lava", side:"lava", bottom:"lava", drop:null, fluid:true, translucent:true, emissive:0xff6328 },
  crafting_table: { id:"crafting_table", name:"Crafting Table", hardness:2.5, tool:"axe", solid:true, occludes:true, top:"crafting_top", side:"crafting_side", bottom:"planks", drop:"crafting_table" },
  furnace: { id:"furnace", name:"Furnace", hardness:3.5, tool:"pickaxe", solid:true, occludes:true, top:"stone", side:"furnace_front", bottom:"stone", drop:"furnace" },
  obsidian: { id:"obsidian", name:"Obsidian", hardness:50, tool:"pickaxe", tier:3, solid:true, occludes:true, top:"obsidian", side:"obsidian", bottom:"obsidian", drop:"obsidian" },
  netherrack: { id:"netherrack", name:"Netherrack", hardness:0.4, tool:"pickaxe", solid:true, occludes:true, top:"netherrack", side:"netherrack", bottom:"netherrack", drop:"netherrack" },
  glowstone: { id:"glowstone", name:"Glowstone", hardness:0.3, tool:null, solid:true, occludes:true, top:"glowstone", side:"glowstone", bottom:"glowstone", drop:"glowstone", emissive:0xffc86a },
  tuff: { id:"tuff", name:"Tuff", hardness:1.5, tool:"pickaxe", solid:true, occludes:true, top:"tuff", side:"tuff", bottom:"tuff", drop:"tuff" },
  calcite: { id:"calcite", name:"Calcite", hardness:0.75, tool:"pickaxe", solid:true, occludes:true, top:"calcite", side:"calcite", bottom:"calcite", drop:"calcite" },
  mud: { id:"mud", name:"Mud", hardness:0.5, tool:"shovel", solid:true, occludes:true, top:"mud", side:"mud", bottom:"mud", drop:"mud" },
  rooted_dirt: { id:"rooted_dirt", name:"Rooted Dirt", hardness:0.5, tool:"shovel", solid:true, occludes:true, top:"rooted_dirt", side:"rooted_dirt", bottom:"rooted_dirt", drop:"rooted_dirt" },
  pumpkin: { id:"pumpkin", name:"Pumpkin", hardness:1, tool:"axe", solid:true, occludes:true, top:"pumpkin", side:"pumpkin", bottom:"pumpkin", drop:"pumpkin" },
  melon: { id:"melon", name:"Melon", hardness:1, tool:"axe", solid:true, occludes:true, top:"melon", side:"melon", bottom:"melon", drop:"melon" },
  cactus: { id:"cactus", name:"Cactus", hardness:0.4, tool:null, solid:true, occludes:false, top:"cactus", side:"cactus", bottom:"cactus", drop:"cactus" },
  glow_berries: { id:"glow_berries", name:"Glow Berries", hardness:0.1, tool:null, solid:false, occludes:false, top:"berry", side:"berry", bottom:"berry", drop:"glow_berries", shape:"cross", emissive:0xffad49 },
  torch: { id:"torch", name:"Torch", hardness:0, tool:null, solid:false, occludes:false, top:"torch", side:"torch", bottom:"torch", drop:"torch", shape:"cross", emissive:0xffbd60 },
  pointed_dripstone: { id:"pointed_dripstone", name:"Pointed Dripstone", hardness:1.5, tool:"pickaxe", solid:false, occludes:false, top:"dripstone_tip", side:"dripstone_tip", bottom:"dripstone_tip", drop:"pointed_dripstone", shape:"cross" },
  sculk: { id:"sculk", name:"Sculk", hardness:0.2, tool:"hoe", solid:true, occludes:true, top:"sculk", side:"sculk", bottom:"sculk", drop:"sculk" },
  sculk_sensor: { id:"sculk_sensor", name:"Sculk Sensor", hardness:1.5, tool:"hoe", solid:true, occludes:true, top:"sculk_sensor", side:"sculk_sensor", bottom:"sculk", drop:"sculk_sensor" },
  sculk_shrieker: { id:"sculk_shrieker", name:"Sculk Shrieker", hardness:3, tool:"hoe", solid:true, occludes:true, top:"sculk_shrieker", side:"sculk_shrieker", bottom:"sculk", drop:"sculk_shrieker" },
  redstone_wire: { id:"redstone_wire", name:"Redstone Dust", hardness:0, tool:null, solid:false, occludes:false, top:"redstone_dust", side:"redstone_dust", bottom:"redstone_dust", drop:"redstone", shape:"flat" },
  redstone_wire_on: { id:"redstone_wire_on", name:"Powered Redstone Dust", hardness:0, tool:null, solid:false, occludes:false, top:"redstone_bright", side:"redstone_bright", bottom:"redstone_bright", drop:"redstone", shape:"flat" },
  redstone_torch: { id:"redstone_torch", name:"Redstone Torch", hardness:0, tool:null, solid:false, occludes:false, top:"torch", side:"torch", bottom:"torch", drop:"redstone_torch", shape:"cross", emissive:0xff9b45 },
  lever: { id:"lever", name:"Lever", hardness:0.5, tool:"pickaxe", solid:false, occludes:false, top:"lever", side:"lever", bottom:"lever", drop:"lever", shape:"cross" },
  lever_on: { id:"lever_on", name:"Lever (On)", hardness:0.5, tool:"pickaxe", solid:false, occludes:false, top:"lever", side:"lever", bottom:"lever", drop:"lever", shape:"cross" },
  redstone_lamp: { id:"redstone_lamp", name:"Redstone Lamp", hardness:0.3, tool:null, solid:true, occludes:true, top:"lamp_off", side:"lamp_off", bottom:"lamp_off", drop:"redstone_lamp" },
  redstone_lamp_on: { id:"redstone_lamp_on", name:"Powered Redstone Lamp", hardness:0.3, tool:null, solid:true, occludes:true, top:"lamp_on", side:"lamp_on", bottom:"lamp_on", drop:"redstone_lamp" },
  grass_plant: { id:"grass_plant", name:"Grass", hardness:0, tool:null, solid:false, occludes:false, top:"grass_top", side:"grass_top", bottom:"grass_top", drop:null, shape:"cross" }
};

export const ITEMS = {
  coal: { name:"Coal", stack:64, color:"#25292b" },
  raw_iron: { name:"Raw Iron", stack:64, color:"#b8a792" },
  raw_copper: { name:"Raw Copper", stack:64, color:"#bc7952" },
  raw_gold: { name:"Raw Gold", stack:64, color:"#e2bc43" },
  diamond: { name:"Diamond", stack:64, color:"#57d6cc" },
  redstone: { name:"Redstone Dust", stack:64, color:"#b33e38" },
  lapis_lazuli: { name:"Lapis Lazuli", stack:64, color:"#426eb7" },
  amethyst: { name:"Amethyst Shard", stack:64, color:"#a780d4" },
  clay: { name:"Clay Ball", stack:64, color:"#b8b5a8" },
  snowball: { name:"Snowball", stack:16, color:"#e8f1f4" },
  bread: { name:"Bread", stack:64, color:"#c99549", food:5 },
  stick: { name:"Stick", stack:64, color:"#9b7146" },
  wooden_pickaxe: { name:"Wooden Pickaxe", stack:1, color:"#b78b59", tool:"pickaxe", tier:0, speed:2, durability:59 },
  stone_pickaxe: { name:"Stone Pickaxe", stack:1, color:"#8b8d8a", tool:"pickaxe", tier:1, speed:4, durability:131 },
  iron_pickaxe: { name:"Iron Pickaxe", stack:1, color:"#c2c5c1", tool:"pickaxe", tier:2, speed:6, durability:250 },
  wooden_axe: { name:"Wooden Axe", stack:1, color:"#b78b59", tool:"axe", tier:0, speed:2, durability:59 },
  wooden_shovel: { name:"Wooden Shovel", stack:1, color:"#b78b59", tool:"shovel", tier:0, speed:2, durability:59 },
  torch: { name:"Torch", stack:64, color:"#e7ad55" },
  raw_pork: { name:"Raw Porkchop", stack:64, color:"#cf8d83" },
  cooked_pork: { name:"Cooked Porkchop", stack:64, color:"#a75d3e", food:8 },
  wool: { name:"White Wool", stack:64, color:"#e2e0d6" },
  rotten_flesh: { name:"Rotten Flesh", stack:64, color:"#795b42", food:4 },
  wheat: { name:"Wheat", stack:64, color:"#d6b94f" },
  cobbled_deepslate: { name:"Cobbled Deepslate", stack:64, color:"#454a50" },
  ...Object.fromEntries(Object.entries(BLOCKS).filter(([id, def]) => def.drop || def.solid).map(([id, def]) => [id, { name:def.name, stack:64, color:TILE_COLORS[def.side] || "#888888" }]))
};

export function getBlock(id) {
  return BLOCKS[id] || null;
}

export function getItem(id) {
  return ITEMS[id] || (BLOCKS[id] ? { name:BLOCKS[id].name, stack:64, color:TILE_COLORS[BLOCKS[id].side] || "#888888" } : null);
}

export function blockTile(id, face) {
  const def = BLOCKS[id];
  if (!def) return TILE_INDEX.stone;
  const tile = face === "top" ? def.top : face === "bottom" ? def.bottom : def.side;
  return TILE_INDEX[tile] ?? TILE_INDEX.stone;
}
