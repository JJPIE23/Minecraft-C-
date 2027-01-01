import * as THREE from "three";
import { BLOCKS, createBlockAtlas, getBlock, getItem } from "./blocks.js";
import { BlockWorld } from "./world.js";
import { PlayerPhysics } from "./physics.js";
import { Inventory, RECIPES } from "./inventory.js";
import { MobSystem } from "./entities.js";
import { RedstoneSystem } from "./redstone.js";

const $=id=>document.getElementById(id);
const canvas=$("game");
const scene=new THREE.Scene();
const skyDay=new THREE.Color(0x8cc9ec),skyNight=new THREE.Color(0x101a32);
scene.background=skyDay.clone();
scene.fog=new THREE.Fog(skyDay.clone(),34,112);
const camera=new THREE.PerspectiveCamera(75,innerWidth/innerHeight,.1,180);
camera.rotation.order="YXZ";
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:"high-performance"});
renderer.setSize(innerWidth,innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7));
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.12;
const hemisphere=new THREE.HemisphereLight(0xdaf0ff,0x586047,1.15);
scene.add(hemisphere);
const sun=new THREE.DirectionalLight(0xffefce,1.7);
sun.position.set(-35,60,25);
scene.add(sun);

const atlas=createBlockAtlas(THREE);
let seed=Number(localStorage.getItem("blockworld-seed-v1"))||912381;
const world=new BlockWorld({THREE,scene,atlas,seed,radius:2});
world.opaqueMaterial.side=THREE.DoubleSide;
const inventory=new Inventory();
let health=20,hunger=20,dayTicks=0,dayNumber=1,level=0;
let physics,mobs,redstone;
let started=false,locked=false,inventoryOpen=false,gameOver=false;
let miningHeld=false,miningProgress=0,miningKey=null,lastAttack=0;
let currentBlock=null,currentMob=null,currentHit=null;
let toastTimer=0,debugVisible=false,fps=0,frames=0,fpsTimer=0;
const keys=Object.create(null);
const outline=new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.01,1.01,1.01)),
  new THREE.LineBasicMaterial({color:0xffedaf,depthTest:true})
);
outline.visible=false;
scene.add(outline);

const heldGroup=new THREE.Group();
const heldArmMaterial=new THREE.MeshLambertMaterial({color:0xb98d73});
const heldItemMaterial=new THREE.MeshLambertMaterial({color:0x8aaf57});
const heldToolMaterial=new THREE.MeshLambertMaterial({color:0x9a805b});
const heldArm=new THREE.Mesh(new THREE.BoxGeometry(.19,.24,.40),heldArmMaterial);
heldArm.position.set(-.12,-.19,.15);
heldGroup.add(heldArm);
const heldBlock=new THREE.Mesh(new THREE.BoxGeometry(.25,.25,.25),heldItemMaterial);
heldBlock.position.set(.08,-.12,-.03);
heldGroup.add(heldBlock);
const heldHandle=new THREE.Mesh(new THREE.BoxGeometry(.055,.37,.055),heldToolMaterial);
heldHandle.position.set(.11,-.12,-.04);
heldHandle.rotation.z=-.28;
heldGroup.add(heldHandle);
const heldHead=new THREE.Mesh(new THREE.BoxGeometry(.27,.075,.09),heldItemMaterial);
heldHead.position.set(.04,.03,-.03);
heldHead.rotation.z=-.25;
heldGroup.add(heldHead);
const heldFood=new THREE.Mesh(new THREE.BoxGeometry(.20,.14,.25),heldItemMaterial);
heldFood.position.set(.10,-.06,-.08);
heldGroup.add(heldFood);
heldGroup.visible=false;
scene.add(heldGroup);

function updateHeldView() {
  const visible=locked&&!inventoryOpen&&!gameOver;
  heldGroup.visible=visible;
  if (!visible) return;
  const offset=new THREE.Vector3(.42,-.37,-.70).applyQuaternion(camera.quaternion);
  heldGroup.position.copy(camera.position).add(offset);
  heldGroup.quaternion.copy(camera.quaternion);
  const stack=inventory.getSelected();
  const item=stack?getItem(stack.id):null;
  const block=stack?getBlock(stack.id):null;
  heldItemMaterial.color.set(item?.color||"#8aaf57");
  heldArm.visible=true;
  heldBlock.visible=!!block&&!item?.tool&&!item?.food;
  heldHandle.visible=!!item?.tool;
  heldHead.visible=!!item?.tool;
  heldFood.visible=!!item?.food;
  if (item?.tool) heldToolMaterial.color.set(item.color||"#9a805b");
}
const raycaster=new THREE.Raycaster();
raycaster.far=5.2;
const center=new THREE.Vector2(0,0);

let gameMode="survival";
function createPlayer() {
  physics=new PlayerPhysics({
    camera,world,
    onDamage(amount,source) {
      if (gameMode==="creative"||gameOver) return;
      health=Math.max(0,health-amount);
      showToast(source==="fall"?"You hit the ground too hard":"You took damage");
      updateStatus();
    }
  });
  const surface=world.getSurface(0,7);
  physics.setPosition(0,surface+.501,7);
  physics.yaw=0;physics.pitch=0;
  camera.rotation.set(0,0,0,"YXZ");
}
function createMobs() {
  if (mobs) mobs.dispose();
  mobs=new MobSystem(scene,world,{
    onDamage(amount,source) {
      if (gameMode==="creative"||gameOver) return;
      health=Math.max(0,health-amount);
      showToast(source==="zombie"?"A zombie attacked you":"You took damage");
      updateStatus();
    },
    onDrop(drops) {
      for (const [id,count] of Object.entries(drops)) if (count>0) inventory.add(id,count);
      renderHotbar();
    }
  });
  mobs.spawnInitial(physics);
}
world.loadAround(0,0);
$("seedInput").value=String(seed);
redstone=new RedstoneSystem(world);
createPlayer();
createMobs();

function showToast(message) {
  const el=$("toast");
  el.textContent=message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>el.classList.remove("show"),1600);
}
function stackColor(stack) {
  if (!stack) return "transparent";
  const item=getItem(stack.id);
  return item?.color||"#87958a";
}
function makeSlot(index,stack,selected=false) {
  const button=document.createElement("button");
  button.className="slot"+(selected?" selected":"");
  button.title=stack?(getItem(stack.id)?.name||stack.id)+" ×"+stack.count:"Empty slot";
  const number=document.createElement("span");
  number.className="slot-number";
  number.textContent=index<9?String(index+1):"";
  button.appendChild(number);
  if (stack) {
    const swatch=document.createElement("span");
    swatch.className="swatch";
    swatch.style.background=stackColor(stack);
    button.appendChild(swatch);
    if (stack.count>1) {
      const count=document.createElement("span");
      count.className="count";
      count.textContent=String(stack.count);
      button.appendChild(count);
    }
    const item=getItem(stack.id);
    if (item?.durability) {
      const durability=document.createElement("span");
      durability.className="durability";
      const fill=document.createElement("span");
      const current=stack.durability??item.durability;
      fill.style.width=(100*current/item.durability)+"%";
      durability.appendChild(fill);
      button.appendChild(durability);
    }
  }
  return button;
}
function renderHotbar() {
  const bar=$("hotbar");
  bar.innerHTML="";
  for (let i=0;i<9;i++) {
    const slot=makeSlot(i,inventory.get(i),inventory.selected===i);
    slot.addEventListener("click",()=>{inventory.select(i);renderHotbar();});
    bar.appendChild(slot);
  }
}
function updateStatus() {
  const hearts=$("health"),food=$("hunger");
  hearts.innerHTML="";food.innerHTML="";
  for (let i=0;i<10;i++) {
    const h=document.createElement("span");
    h.className="heart";h.textContent="♥";
    h.style.opacity=health>=i*2+2?1:health>i*2?.55:.2;
    hearts.appendChild(h);
    const f=document.createElement("span");
    f.className="food";f.textContent="●";
    f.style.opacity=hunger>=i*2+2?1:hunger>i*2?.55:.2;
    food.appendChild(f);
  }
  $("experience").textContent=(gameMode==="creative"?"Creative":"Survival")+" · Level "+Math.floor(level);
}
function renderInventory() {
  const grid=$("inventoryGrid");
  grid.innerHTML="";
  for (let i=0;i<36;i++) {
    const slot=makeSlot(i,inventory.get(i),i===inventory.selected);
    slot.addEventListener("click",()=>{
      if (i<9) inventory.select(i);
      else inventory.swap(i,inventory.selected);
      renderInventory();renderHotbar();
    });
    grid.appendChild(slot);
  }
  const list=$("recipeList");
  list.innerHTML="";
  for (const recipe of RECIPES) {
    const row=document.createElement("div");
    row.className="recipe";
    const label=document.createElement("span");
    label.textContent=recipe.name;
    const button=document.createElement("button");
    const canCraft=Object.entries(recipe.ingredients).every(([id,count])=>inventory.count(id)>=count);
    button.textContent="Craft";button.disabled=!canCraft;
    button.addEventListener("click",()=>{
      if (inventory.craft(recipe)) {
        showToast("Crafted "+recipe.name);
        renderInventory();renderHotbar();
      } else showToast("Missing ingredients or inventory space");
    });
    row.append(label,button);
    list.appendChild(row);
  }
}
function toggleInventory(open) {
  inventoryOpen=open;
  $("inventoryScreen").classList.toggle("hidden",!open);
  if (open) {
    $("pauseScreen").classList.add("hidden");
    renderInventory();
    if (document.pointerLockElement) document.exitPointerLock();
  } else if (started&&!gameOver) canvas.requestPointerLock();
}
function enterWorld() {
  started=true;gameOver=false;
  $("startScreen").classList.add("hidden");
  $("pauseScreen").classList.add("hidden");
  $("gameOverScreen").classList.add("hidden");
  $("hud").classList.remove("hidden");
  canvas.requestPointerLock();
}
function returnToTitle() {
  started=false;inventoryOpen=false;gameOver=false;miningHeld=false;
  $("pauseScreen").classList.add("hidden");
  $("inventoryScreen").classList.add("hidden");
  $("gameOverScreen").classList.add("hidden");
  $("hud").classList.add("hidden");
  $("startScreen").classList.remove("hidden");
  if (document.pointerLockElement) document.exitPointerLock();
}
function resetWorld(newSeed) {
  seed=Number(newSeed)||Math.floor(Math.random()*999999999);
  $("seedInput").value=String(seed);
  world.reset(seed);
  redstone=new RedstoneSystem(world);
  inventory.reset();
  health=20;hunger=20;dayTicks=0;dayNumber=1;level=0;
  createPlayer();createMobs();
  miningProgress=0;miningKey=null;
  renderHotbar();updateStatus();
  showToast("New world created · Seed "+seed);
}

$("playButton").addEventListener("click",()=>{
  const chosen=Number($("seedInput").value)||seed;
  if (chosen!==world.seed) resetWorld(chosen);
  enterWorld();
});
$("resetButton").addEventListener("click",()=>{
  resetWorld(Number($("seedInput").value)||Math.floor(Math.random()*999999999));
  enterWorld();
});
$("resumeButton").addEventListener("click",enterWorld);
$("pauseInventoryButton").addEventListener("click",()=>toggleInventory(true));
$("pauseNewButton").addEventListener("click",()=>{
  resetWorld(Math.floor(Math.random()*999999999));enterWorld();
});
$("titleButton").addEventListener("click",returnToTitle);
$("closeInventory").addEventListener("click",()=>toggleInventory(false));
$("respawnButton").addEventListener("click",()=>{
  health=20;hunger=18;gameOver=false;
  const surface=world.getSurface(0,7);
  physics.setPosition(0,surface+.501,7);physics.vy=0;
  $("gameOverScreen").classList.add("hidden");
  canvas.requestPointerLock();
});
$("gameOverTitle").addEventListener("click",returnToTitle);

document.addEventListener("pointerlockchange",()=>{
  locked=document.pointerLockElement===canvas;
  if (!locked) { miningHeld=false;miningProgress=0;miningKey=null; }
  if (!locked&&started&&!inventoryOpen&&!gameOver) $("pauseScreen").classList.remove("hidden");
  if (locked) $("pauseScreen").classList.add("hidden");
});
document.addEventListener("mousemove",event=>{
  if (!locked) return;
  physics.yaw-=event.movementX*.0022;
  physics.pitch-=event.movementY*.0022;
  physics.pitch=Math.max(-Math.PI/2+.02,Math.min(Math.PI/2-.02,physics.pitch));
  camera.rotation.set(physics.pitch,physics.yaw,0,"YXZ");
});

function selectedTool() {
  const stack=inventory.getSelected();
  return stack?getItem(stack.id):null;
}
function getCurrentTarget() {
  raycaster.setFromCamera(center,camera);
  const chunks=[];
  for (const chunk of world.chunks.values()) {
    if (chunk.mesh) chunks.push(chunk.mesh);
    if (chunk.fluidMesh) chunks.push(chunk.fluidMesh);
  }
  const blockHits=raycaster.intersectObjects(chunks,false);
  let blockHit=null,block=null;
  if (blockHits.length) {
    const hit=blockHits[0],n=hit.face.normal;
    const x=Math.floor(hit.point.x+.5-n.x*.01);
    const y=Math.floor(hit.point.y+.5-n.y*.01);
    const z=Math.floor(hit.point.z+.5-n.z*.01);
    const id=world.getBlock(x,y,z);
    if (id) { blockHit=hit;block={x,y,z,id}; }
  }
  const mobHit=mobs.raycast(raycaster);
  if (mobHit&&(!blockHit||mobHit.distance<blockHit.distance)) {
    return {type:"mob",mob:mobHit.mob,hit:mobHit};
  }
  return block?{type:"block",block,hit:blockHit}:null;
}
function updateTarget() {
  const result=getCurrentTarget();
  currentBlock=result?.type==="block"?result.block:null;
  currentMob=result?.type==="mob"?result.mob:null;
  currentHit=result?.hit||null;
  if (currentBlock) {
    outline.position.set(currentBlock.x,currentBlock.y,currentBlock.z);
    outline.visible=true;
    $("targetName").textContent=getBlock(currentBlock.id)?.name||currentBlock.id;
  } else if (currentMob) {
    outline.visible=false;
    $("targetName").textContent=currentMob.type==="zombie"?"Zombie":currentMob.type==="sheep"?"Sheep":"Pig";
  } else {
    outline.visible=false;
    const held=inventory.getSelected();
    $("targetName").textContent=held?(getItem(held.id)?.name||held.id):"Empty hand";
  }
}
function miningSeconds(block,tool) {
  const def=getBlock(block.id);
  if (!def||def.hardness<0) return Infinity;
  if (def.hardness===0) return .05;
  const correct=!def.tool||tool?.tool===def.tool;
  const effective=correct&&tool?.tool===def.tool?(tool.speed||2):1;
  const tierOkay=!def.tier||(tool?.tier??-1)>=def.tier;
  const divisor=correct&&tierOkay?effective:.2;
  return Math.max(.08,def.hardness*1.5/divisor);
}
function breakCurrentBlock() {
  if (!currentBlock) return;
  const block={...currentBlock};
  const def=getBlock(block.id),tool=selectedTool();
  const canHarvest=!def.tool||(tool?.tool===def.tool&&(tool?.tier??-1)>=(def.tier||0));
  if (world.setBlock(block.x,block.y,block.z,null)) {
    redstone.recalculate();
    if (canHarvest&&def.drop) {
      const left=inventory.add(def.drop,1);
      if (left) showToast("Inventory full");
    } else showToast("Block broken");
    if (tool?.tool) inventory.damageSelected(1);
    level+=.02;renderHotbar();
    miningProgress=0;miningKey=null;updateTarget();
  }
}
function tryAttackMob() {
  if (!currentMob||!currentMob.alive) return false;
  const now=performance.now();
  if (now-lastAttack<440) return true;
  lastAttack=now;
  const tool=selectedTool();
  const damage=tool?.tool==="sword"?6:tool?.tool==="axe"?5:4;
  mobs.attack(currentMob,damage,{x:physics.x,z:physics.z});
  if (tool?.durability) inventory.damageSelected(1);
  renderHotbar();
  return true;
}
function placeOrEat() {
  if (currentBlock&&(currentBlock.id==="lever"||currentBlock.id==="lever_on")) {
    const next=currentBlock.id==="lever"?"lever_on":"lever";
    world.setBlock(currentBlock.x,currentBlock.y,currentBlock.z,next);
    redstone.recalculate();
    showToast(next==="lever_on"?"Lever switched on":"Lever switched off");
    return;
  }
  const stack=inventory.getSelected();
  if (!stack) return;
  const item=getItem(stack.id);
  if (item?.food) {
    if (hunger>=20) { showToast("You're not hungry");return; }
    const food=inventory.useFood();
    hunger=Math.min(20,hunger+food);
    renderHotbar();updateStatus();showToast("You ate "+item.name);return;
  }
  const def=getBlock(stack.id);
  if (!def||def.fluid||stack.id==="bedrock") { showToast("That item cannot be placed");return; }
  if (!currentBlock||!currentHit?.face) return;
  const normal=currentHit.face.normal;
  const x=currentBlock.x+Math.round(normal.x);
  const y=currentBlock.y+Math.round(normal.y);
  const z=currentBlock.z+Math.round(normal.z);
  if (def.solid&&physics.collidesAt(x,y,z)) { showToast("Can't place a block inside yourself");return; }
  if (world.setBlock(x,y,z,stack.id)) {
    redstone.recalculate();
    inventory.consumeSelected(1);renderHotbar();showToast(def.name+" placed");
  }
}
function dropSelected() {
  const stack=inventory.getSelected();
  if (!stack) return;
  const itemName=getItem(stack.id)?.name||stack.id;
  stack.count--;
  if (stack.count<=0) inventory.slots[inventory.selected]=null;
  inventory.save();showToast("Dropped "+itemName);renderHotbar();
}

canvas.addEventListener("mousedown",event=>{
  if (!locked||inventoryOpen) return;
  if (event.button===0) {
    updateTarget();
    if (currentMob) { tryAttackMob();return; }
    miningHeld=true;miningProgress=0;
    miningKey=currentBlock?[currentBlock.x,currentBlock.y,currentBlock.z].join(","):null;
  } else if (event.button===2) {
    updateTarget();placeOrEat();
  }
});
window.addEventListener("mouseup",event=>{
  if (event.button===0) {
    miningHeld=false;miningProgress=0;miningKey=null;
    $("mineFill").style.width="0%";
  }
});
canvas.addEventListener("contextmenu",event=>event.preventDefault());
window.addEventListener("wheel",event=>{
  if (!locked) return;
  inventory.select(inventory.selected+(event.deltaY>0?1:-1));renderHotbar();
},{passive:true});

let jumpPressed=false;
document.addEventListener("keydown",event=>{
  if (["Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(event.code)) event.preventDefault();
  keys[event.code]=true;
  if (event.repeat) return;
  if (event.code.startsWith("Digit")) {
    const number=Number(event.code.slice(5));
    if (number>=1&&number<=9) { inventory.select(number-1);renderHotbar(); }
  }
  if (event.code==="KeyE"&&started&&!gameOver) toggleInventory(!inventoryOpen);
  if (event.code==="KeyQ"&&locked) dropSelected();
  if (event.code==="F3") { debugVisible=!debugVisible;$("debug").classList.toggle("hidden",!debugVisible); }
  if (event.code==="Space") jumpPressed=true;
});
document.addEventListener("keyup",event=>{keys[event.code]=false;});
window.addEventListener("blur",()=>{
  Object.keys(keys).forEach(key=>keys[key]=false);miningHeld=false;
});
function inputState() {
  return {
    forward:!!(keys.KeyW||keys.ArrowUp),
    back:!!(keys.KeyS||keys.ArrowDown),
    left:!!(keys.KeyA||keys.ArrowLeft),
    right:!!(keys.KeyD||keys.ArrowRight),
    jump:!!keys.Space,jumpPressed,
    sprint:!!(keys.ShiftLeft||keys.ShiftRight),
    sneak:!!(keys.ControlLeft||keys.ControlRight)
  };
}

let tickCounter=0;
function simulationTick() {
  const input=inputState();
  physics.tick(input,1/20);
  jumpPressed=false;
  world.loadAround(physics.x,physics.z);
  if (gameMode!=="creative") {
    if (tickCounter%600===0&&(Math.abs(physics.vx)+Math.abs(physics.vz))>.3) hunger=Math.max(0,hunger-(input.sprint?2:1));
    if (physics.inLava&&tickCounter%20===0) health=Math.max(0,health-2);
    if (hunger>=18&&health<20&&tickCounter%80===0) health=Math.min(20,health+1);
    if (hunger===0&&health>1&&tickCounter%80===0) health--;
  }
  if (tickCounter%10===0) { updateStatus(); redstone.recalculate(); }
  const time=dayTicks/24000;
  const isNight=time>.54&&time<.96;
  mobs.tick(1/20,physics,isNight);
  if (health<=0&&!gameOver) {
    gameOver=true;miningHeld=false;
    $("gameOverScreen").classList.remove("hidden");
    if (document.pointerLockElement) document.exitPointerLock();
  }
  tickCounter++;
  dayTicks++;
  if (dayTicks>=24000) {dayTicks=0;dayNumber++;}
}
function updateSky() {
  const phase=(dayTicks/24000)*Math.PI*2;
  const daylight=Math.max(0,Math.sin(phase));
  const mix=.17+daylight*.83;
  const sky=skyNight.clone().lerp(skyDay,mix);
  scene.background.copy(sky);scene.fog.color.copy(sky);
  hemisphere.intensity=.28+daylight*1.22;
  sun.intensity=.05+daylight*2.05;
  sun.position.set(Math.cos(phase)*55,Math.sin(phase)*65,25);
  sun.color.set(daylight>.25?0xffefcf:0x9bb8e8);
}
function updateHud() {
  const x=Math.floor(physics.x),y=Math.floor(physics.y),z=Math.floor(physics.z);
  const biome=world.getBiome(x,z).replace("_"," ");
  const hours=Math.floor((dayTicks/1000+6)%24);
  const minutes=Math.floor((dayTicks%1000)/1000*60);
  const timeText=String(hours).padStart(2,"0")+":"+String(minutes).padStart(2,"0");
  $("worldInfo").innerHTML=biome+" · X "+x+" Y "+y+" Z "+z+"<br>Day "+dayNumber+" · "+timeText;
  if (debugVisible) {
    $("debug").textContent="Blockworld Debug\n"+
      "XYZ: "+physics.x.toFixed(2)+" / "+physics.y.toFixed(2)+" / "+physics.z.toFixed(2)+"\n"+
      "Chunk: "+Math.floor(physics.x/16)+", "+Math.floor(physics.z/16)+"   Biome: "+biome+"\n"+
      "Chunks: "+world.chunks.size+"   Blocks: "+world.blocks.size+"\n"+
      "FPS: "+fps+"   TPS: 20\n"+
      "Velocity: "+physics.vx.toFixed(2)+", "+physics.vy.toFixed(2)+", "+physics.vz.toFixed(2)+"\n"+
      "Seed: "+world.seed+"   Time: "+timeText;
  }
}
function updateMining(dt) {
  if (!locked||!miningHeld||!currentBlock) {
    if (!miningHeld) {miningProgress=0;miningKey=null;}
    $("mineFill").style.width=(miningProgress*100)+"%";
    return;
  }
  const key=[currentBlock.x,currentBlock.y,currentBlock.z].join(",");
  if (key!==miningKey) {miningKey=key;miningProgress=0;}
  const duration=miningSeconds(currentBlock,selectedTool());
  if (Number.isFinite(duration)) miningProgress+=dt/duration;
  $("mineFill").style.width=Math.min(100,miningProgress*100)+"%";
  if (miningProgress>=1) breakCurrentBlock();
}

let last=performance.now(),accumulator=0,targetTimer=0,skyTimer=0;
function animate(now) {
  requestAnimationFrame(animate);
  updateHeldView();
  const frameDelta=Math.min((now-last)/1000,.1);
  last=now;
  frames++;fpsTimer+=frameDelta;
  if (fpsTimer>=1) {fps=Math.round(frames/fpsTimer);frames=0;fpsTimer=0;}
  if (locked&&!inventoryOpen&&!gameOver) {
    accumulator+=frameDelta;
    while (accumulator>=1/20) {simulationTick();accumulator-=1/20;}
    targetTimer+=frameDelta;
    if (targetTimer>.065) {updateTarget();targetTimer=0;}
    updateMining(frameDelta);
    skyTimer+=frameDelta;
    if (skyTimer>.15) {updateSky();updateHud();skyTimer=0;}
  }
  renderer.render(scene,camera);
}
window.addEventListener("resize",()=>{
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7));
});
renderHotbar();updateStatus();updateSky();
requestAnimationFrame(animate);
