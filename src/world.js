import { BLOCKS, TILE_INDEX, blockTile, getBlock } from "./blocks.js";

export const CHUNK_SIZE = 16;
export const WORLD_MIN_Y = -64;
export const WORLD_HEIGHT = 320;
export const SEA_LEVEL = 63;

const FACE_DATA = [
  { name:"side", normal:[1,0,0], shade:0.82, vertices:[[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5],[.5,-.5,.5]] },
  { name:"side", normal:[-1,0,0], shade:0.72, vertices:[[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5],[-.5,-.5,-.5]] },
  { name:"top", normal:[0,1,0], shade:1.0, vertices:[[-.5,.5,-.5],[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5]] },
  { name:"bottom", normal:[0,-1,0], shade:0.58, vertices:[[-.5,-.5,.5],[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5]] },
  { name:"side", normal:[0,0,1], shade:0.88, vertices:[[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]] },
  { name:"side", normal:[0,0,-1], shade:0.76, vertices:[[.5,-.5,-.5],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5]] }
];

const TRIANGLES = [0,1,2,0,2,3];
const keyOf = (x,y,z) => x + "," + y + "," + z;
const coordsOf = (key) => key.split(",").map(Number);
const chunkKey = (x,z) => x + "," + z;

function smooth(t) { return t*t*(3-2*t); }
function hash3(x,y,z,seed) {
  let n = Math.imul(x|0, 374761393) + Math.imul(y|0, 668265263) + Math.imul(z|0, 2147483647) + Math.imul(seed|0, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n ^= n >>> 16;
  return (n >>> 0) / 4294967295;
}
function hash2(x,z,seed) { return hash3(x, 0, z, seed); }

function valueNoise2(x,z,seed) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = smooth(x-ix), fz = smooth(z-iz);
  const a = hash2(ix,iz,seed), b = hash2(ix+1,iz,seed);
  const c = hash2(ix,iz+1,seed), d = hash2(ix+1,iz+1,seed);
  const ab = a+(b-a)*fx, cd = c+(d-c)*fx;
  return ab+(cd-ab)*fz;
}
function valueNoise3(x,y,z,seed) {
  const ix=Math.floor(x), iy=Math.floor(y), iz=Math.floor(z);
  const fx=smooth(x-ix), fy=smooth(y-iy), fz=smooth(z-iz);
  const c000=hash3(ix,iy,iz,seed), c100=hash3(ix+1,iy,iz,seed);
  const c010=hash3(ix,iy+1,iz,seed), c110=hash3(ix+1,iy+1,iz,seed);
  const c001=hash3(ix,iy,iz+1,seed), c101=hash3(ix+1,iy,iz+1,seed);
  const c011=hash3(ix,iy+1,iz+1,seed), c111=hash3(ix+1,iy+1,iz+1,seed);
  const x00=c000+(c100-c000)*fx, x10=c010+(c110-c010)*fx;
  const x01=c001+(c101-c001)*fx, x11=c011+(c111-c011)*fx;
  const y0=x00+(x10-x00)*fy, y1=x01+(x11-x01)*fy;
  return y0+(y1-y0)*fz;
}
function fbm2(x,z,seed,octaves=4) {
  let total=0, amplitude=.5, frequency=1, weight=0;
  for (let i=0;i<octaves;i++) {
    total+=valueNoise2(x*frequency,z*frequency,seed+i*101)*amplitude;
    weight+=amplitude; amplitude*=.5; frequency*=2;
  }
  return total/weight;
}
function fbm3(x,y,z,seed,octaves=3) {
  let total=0, amplitude=.5, frequency=1, weight=0;
  for (let i=0;i<octaves;i++) {
    total+=valueNoise3(x*frequency,y*frequency,z*frequency,seed+i*139)*amplitude;
    weight+=amplitude; amplitude*=.5; frequency*=2;
  }
  return total/weight;
}

function terrainInfo(x,z,seed) {
  const temperature=fbm2(x*.004,z*.004,seed+11,3);
  const humidity=fbm2(x*.006+80,z*.006-40,seed+29,3);
  const continents=fbm2(x*.008,z*.008,seed+51,4);
  const detail=fbm2(x*.028,z*.028,seed+72,3);
  const ridge=1-Math.abs(fbm2(x*.012+13,z*.012-7,seed+91,3)*2-1);
  const height=Math.floor(61+(continents-.45)*29+(detail-.5)*8+(ridge-.4)*5);
  let biome="plains";
  if (temperature<.29) biome="snowy";
  else if (temperature>.67 && humidity<.38) biome="desert";
  else if (humidity>.61) biome="forest";
  else if (humidity>.52) biome="birch_forest";
  else if (temperature>.59 && humidity>.4) biome="savanna";
  return { height:Math.max(42,Math.min(86,height)), temperature, humidity, biome };
}

function isCave(x,y,z,seed,height) {
  if (y<=-58 || y>=height-2) return false;
  const broad=valueNoise3(x*.036,y*.048,z*.036,seed+300);
  const n1=valueNoise2(x*.026,z*.026,seed+340);
  const n2=valueNoise2(x*.031+40,z*.031-20,seed+370);
  const cheese=broad>.70 && y>8;
  const spaghetti=Math.abs(Math.sin(x*.092+n1*7+y*.025)*Math.sin(z*.083+n2*7-y*.031))<.035;
  const noodle=Math.abs(Math.sin(x*.055+n2*5+z*.018)+Math.sin(z*.052+n1*5-y*.035))<.052;
  const carver=Math.abs(valueNoise3(x*.060,y*.030,z*.060,seed+410)-.5)<.045;
  const ravine=Math.abs(Math.sin((x*.042+z*.009)+n1*2.4))<.018 && y<height-5 && y>9 && Math.abs(y-(height*.50+Math.sin(z*.08)*5))<14;
  return cheese || spaghetti || noodle || carver || ravine;
}

function biomeColorShade(biome) {
  if (biome==="desert") return 0xe2d18e;
  if (biome==="snowy") return 0xdce9ee;
  if (biome==="savanna") return 0xb6a76a;
  if (biome==="forest") return 0x6ba64f;
  return 0xffffff;
}

function createGeometry(THREE, data) {
  if (!data.positions.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(data.positions,3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(data.normals,3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(data.uvs,2));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(data.colors,3));
  geometry.setIndex(data.indices);
  geometry.computeBoundingSphere();
  return geometry;
}

function emptyGeometryData() {
  return { positions:[], normals:[], uvs:[], colors:[], indices:[] };
}

export class BlockWorld {
  constructor({ THREE, scene, atlas, seed=912381, radius=2 }) {
    this.THREE=THREE;
    this.scene=scene;
    this.seed=Number(seed)||912381;
    this.radius=radius;
    this.blocks=new Map();
    this.surfaceCache=new Map();
    this.redstoneNodes=new Set();
    this.chunks=new Map();
    this.edits={};
    this.opaqueMaterial=new THREE.MeshLambertMaterial({map:atlas, vertexColors:true});
    this.fluidMaterial=new THREE.MeshLambertMaterial({map:atlas, vertexColors:true, transparent:true, opacity:.72, depthWrite:false});
    this.lastChunkX=Infinity;
    this.lastChunkZ=Infinity;
    try { this.edits=JSON.parse(localStorage.getItem("blockworld-world-v2")||"{}"); } catch(error) { this.edits={}; }
    localStorage.setItem("blockworld-seed-v1",String(this.seed));
  }

  getBlock(x,y,z) {
    if (y<WORLD_MIN_Y || y>=WORLD_HEIGHT) return null;
    return this.blocks.get(keyOf(Math.floor(x),Math.floor(y),Math.floor(z))) || null;
  }

  getBiome(x,z) { return terrainInfo(Math.floor(x),Math.floor(z),this.seed).biome; }

  getSurface(x,z) {
    const cacheKey=Math.floor(x)+","+Math.floor(z);
    if (this.surfaceCache.has(cacheKey)) return this.surfaceCache.get(cacheKey);
    for (let y=WORLD_HEIGHT-1;y>=WORLD_MIN_Y;y--) {
      const id=this.getBlock(x,y,z);
      const def=id&&getBlock(id);
      if (def?.solid && id!=="leaves") { this.surfaceCache.set(cacheKey,y); return y; }
    }
    this.surfaceCache.set(cacheKey,WORLD_MIN_Y);
    return WORLD_MIN_Y;
  }

  isSolid(x,y,z) {
    const id=this.getBlock(x,y,z);
    return !!(id && getBlock(id)?.solid);
  }

  isFluid(x,y,z) {
    const id=this.getBlock(x,y,z);
    return !!(id && getBlock(id)?.fluid);
  }

  _put(x,y,z,id,chunk,overwrite=true) {
    if (y<WORLD_MIN_Y || y>=WORLD_HEIGHT || !BLOCKS[id]) return;
    const key=keyOf(x,y,z);
    if (!overwrite && this.blocks.has(key)) return;
    this.blocks.set(key,id);
    chunk.keys.add(key);
    if (id.startsWith("redstone_") || id==="lever" || id==="lever_on") this.redstoneNodes.add(key);
  }

  _removeRaw(key,chunk) {
    this.blocks.delete(key);
    this.redstoneNodes.delete(key);
    chunk.keys.delete(key);
  }

  loadAround(x,z) {
    const cx=Math.floor(x/CHUNK_SIZE), cz=Math.floor(z/CHUNK_SIZE);
    if (cx===this.lastChunkX && cz===this.lastChunkZ) return;
    this.lastChunkX=cx; this.lastChunkZ=cz;
    const added=[];
    for (let dx=-this.radius;dx<=this.radius;dx++) {
      for (let dz=-this.radius;dz<=this.radius;dz++) {
        const key=chunkKey(cx+dx,cz+dz);
        if (!this.chunks.has(key)) {
          const chunk={cx:cx+dx,cz:cz+dz,key,keys:new Set(),mesh:null,fluidMesh:null};
          this.chunks.set(key,chunk);
          this.generateChunk(chunk);
          added.push(chunk);
        }
      }
    }
    const changed=new Set(added.map(chunk=>chunk.key));
    for (const chunk of added) {
      for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const neighbor=this.chunks.get(chunkKey(chunk.cx+dx,chunk.cz+dz));
        if (neighbor) changed.add(neighbor.key);
      }
    }
    for (const key of changed) {
      const chunk=this.chunks.get(key);
      if (chunk) this.buildChunk(chunk);
    }

    const unload=[];
    for (const [key,chunk] of this.chunks) {
      if (Math.abs(chunk.cx-cx)>this.radius+1 || Math.abs(chunk.cz-cz)>this.radius+1) unload.push(chunk);
    }
    for (const chunk of unload) this.unloadChunk(chunk);
  }

  generateChunk(chunk) {
    const startX=chunk.cx*CHUNK_SIZE, startZ=chunk.cz*CHUNK_SIZE;
    for (let lx=0;lx<CHUNK_SIZE;lx++) {
      for (let lz=0;lz<CHUNK_SIZE;lz++) {
        const x=startX+lx, z=startZ+lz;
        const info=terrainInfo(x,z,this.seed);
        const surface=info.height;
        for (let y=WORLD_MIN_Y;y<=surface;y++) {
          let id;
          if (y===WORLD_MIN_Y) id="bedrock";
          else if (isCave(x,y,z,this.seed,surface)) {
            const caveRegion=fbm2(x*.013,z*.013,this.seed+700,2);
            const aquifer=fbm3(x*.045,y*.055,z*.045,this.seed+730,2);
            if (y<=-52 && hash3(x,y,z,this.seed+743)>.55) id="lava";
            else if (y<SEA_LEVEL-1 && aquifer<.28) id="water";
            else id=null;

            if (id===null && y>-58 && y<surface-5) {
              if (caveRegion>.69 && info.humidity>.42 && y>18 && y<40) {
                if (hash3(x,y,z,this.seed+749)>.992) id="glow_berries";
                else if (hash3(x,y,z,this.seed+751)>.988) id="moss";
              } else if (caveRegion<.27 && hash3(x,y,z,this.seed+757)>.991) {
                id="pointed_dripstone";
              } else if (y<0 && caveRegion>.32 && caveRegion<.55) {
                const deepRoll=hash3(x,y,z,this.seed+761);
                if (deepRoll>.9995) id="sculk_shrieker";
                else if (deepRoll>.996) id="sculk_sensor";
                else if (deepRoll>.965) id="sculk";
              } else if (y<0 && hash3(x,y,z,this.seed+762)>.997) {
                id="amethyst";
              }
            }
          } else if (y===surface) {
            if (info.biome==="desert") id="sand";
            else if (info.biome==="snowy") id="snow";
            else id="grass";
          } else if (y>=surface-3) {
            if (info.biome==="desert") id="sand";
            else if (info.biome==="snowy" && y===surface-1) id="dirt";
            else id="dirt";
          } else if (y<0) {
            id="deepslate";
          } else {
            const ore=hash3(x,y,z,this.seed+801);
            if (y< -20 && ore<.0032) id="diamond_ore";
            else if (y<16 && ore<.006) id="redstone_ore";
            else if (y<32 && ore<.009) id="gold_ore";
            else if (y<40 && ore<.014) id="lapis_ore";
            else if (y<55 && ore<.026) id="iron_ore";
            else if (y<60 && ore<.040) id="copper_ore";
            else if (ore<.058) id="coal_ore";
            else if (hash3(x,y,z,this.seed+802)>.997) id="tuff";
            else id="stone";
          }
          if (id) this._put(x,y,z,id,chunk);
        }

        if (surface<SEA_LEVEL) {
          for (let waterY=surface+1;waterY<=SEA_LEVEL;waterY++) this._put(x,waterY,z,"water",chunk);
        }

        if (surface>SEA_LEVEL+1 && (info.biome==="forest" || info.biome==="birch_forest")) {
          if (lx>2 && lx<13 && lz>2 && lz<13 && hash2(x,z,this.seed+901)>.982) {
            const ground=surface+(info.biome==="snowy"?1:0);
            const trunk=4+Math.floor(hash2(x,z,this.seed+902)*2);
            for (let ty=1;ty<=trunk;ty++) this._put(x,ground+ty,z,"log",chunk);
            for (let dx=-2;dx<=2;dx++) for (let dz=-2;dz<=2;dz++) for (let dy=-1;dy<=2;dy++) {
              if (Math.abs(dx)+Math.abs(dz)+Math.max(0,dy)*.7<=3.4 && !(dx===0&&dz===0&&dy<1)) {
                this._put(x+dx,ground+trunk+dy,z+dz,"leaves",chunk);
              }
            }
          }
        } else if (surface>SEA_LEVEL+1 && info.biome==="desert" && lx>2 && lx<13 && lz>2 && lz<13 && hash2(x,z,this.seed+911)>.993) {
          this._put(x,surface+1,z,"cactus",chunk);
          this._put(x,surface+2,z,"cactus",chunk);
        } else if (surface>SEA_LEVEL+1 && (info.biome==="plains" || info.biome==="savanna") && hash2(x,z,this.seed+913)>.976) {
          this._put(x,surface+1,z,"grass_plant",chunk);
        }
      }
    }

    // Apply saved player edits after natural terrain and decorations are generated.
    this.tryGeode(chunk);
    for (const [key,id] of Object.entries(this.edits)) {
      const [x,y,z]=coordsOf(key);
      if (Math.floor(x/CHUNK_SIZE)===chunk.cx && Math.floor(z/CHUNK_SIZE)===chunk.cz) {
        if (this.blocks.has(key)) this.blocks.delete(key);
        chunk.keys.delete(key);
        if (id) this._put(x,y,z,id,chunk);
      }
    }
  }

  tryGeode(chunk) {
    if (hash2(chunk.cx,chunk.cz,this.seed+1201)<.993) return;
    const cx=chunk.cx*CHUNK_SIZE+5+Math.floor(hash2(chunk.cx,chunk.cz,this.seed+1202)*6);
    const cz=chunk.cz*CHUNK_SIZE+5+Math.floor(hash2(chunk.cz,chunk.cx,this.seed+1203)*6);
    const cy=13+Math.floor(hash2(chunk.cx+17,chunk.cz-11,this.seed+1204)*12);
    for (let dx=-4;dx<=4;dx++) for (let dy=-4;dy<=4;dy++) for (let dz=-4;dz<=4;dz++) {
      const d=Math.sqrt(dx*dx+dy*dy+dz*dz);
      if (d>4.15) continue;
      const x=cx+dx,y=cy+dy,z=cz+dz;
      if (Math.floor(x/CHUNK_SIZE)!==chunk.cx || Math.floor(z/CHUNK_SIZE)!==chunk.cz) continue;
      const key=keyOf(x,y,z);
      if (d>3.55) this._put(x,y,z,"deepslate",chunk);
      else if (d>2.85) this._put(x,y,z,"calcite",chunk);
      else if (d>2.1) this._put(x,y,z,"amethyst",chunk);
      else this._removeRaw(key,chunk);
    }
  }

  buildChunk(chunk) {
    const opaque=emptyGeometryData(), fluid=emptyGeometryData();
    const startX=chunk.cx*CHUNK_SIZE, startZ=chunk.cz*CHUNK_SIZE;
    for (const key of chunk.keys) {
      const id=this.blocks.get(key);
      if (!id) continue;
      const def=getBlock(id);
      if (!def) continue;
      const [x,y,z]=coordsOf(key);
      const data=def.fluid?fluid:opaque;
      const tint=def.fluid?(id==="lava"?[1,.56,.3]:[.72,.86,1]):[1,1,1];
      if (def.shape==="cross") {
        this.addCross(data,x,y,z,blockTile(id,"side"),tint);
        continue;
      }
      if (def.shape==="flat") {
        const flatFace={name:"top",normal:[0,1,0],vertices:[[-.5,-.47,-.5],[-.5,-.47,.5],[.5,-.47,.5],[.5,-.47,-.5]]};
        this.addFace(data,x,y,z,flatFace,blockTile(id,"top"),1,tint);
        continue;
      }
      for (const face of FACE_DATA) {
        const nx=x+face.normal[0], ny=y+face.normal[1], nz=z+face.normal[2];
        const neighborId=this.getBlock(nx,ny,nz);
        const neighbor=neighborId&&getBlock(neighborId);
        if (neighbor && (neighbor.occludes || (def.fluid && neighbor.fluid))) continue;
        const tile=blockTile(id,face.name);
        this.addFace(data,x,y,z,face,tile,face.shade,tint);
      }
    }

    const geometry=createGeometry(this.THREE,opaque);
    if (chunk.mesh) {
      this.scene.remove(chunk.mesh);
      chunk.mesh.geometry.dispose();
      chunk.mesh=null;
    }
    if (geometry) {
      chunk.mesh=new this.THREE.Mesh(geometry,this.opaqueMaterial);
      chunk.mesh.frustumCulled=true;
      this.scene.add(chunk.mesh);
    }

    const fluidGeometry=createGeometry(this.THREE,fluid);
    if (chunk.fluidMesh) {
      this.scene.remove(chunk.fluidMesh);
      chunk.fluidMesh.geometry.dispose();
      chunk.fluidMesh=null;
    }
    if (fluidGeometry) {
      chunk.fluidMesh=new this.THREE.Mesh(fluidGeometry,this.fluidMaterial);
      chunk.fluidMesh.renderOrder=2;
      chunk.fluidMesh.frustumCulled=true;
      this.scene.add(chunk.fluidMesh);
    }
  }

  addFace(data,x,y,z,face,tile,shade,tint) {
    const base=data.positions.length/3;
    for (let i=0;i<4;i++) {
      const v=face.vertices[i];
      data.positions.push(x+v[0],y+v[1],z+v[2]);
      data.normals.push(...face.normal);
      const tx=tile%8, ty=Math.floor(tile/8);
      const u0=tx/8, u1=(tx+1)/8;
      const v1=1-ty/8, v0=1-(ty+1)/8;
      const uv=[[u0,v0],[u0,v1],[u1,v1],[u1,v0]][i];
      data.uvs.push(uv[0],uv[1]);
      data.colors.push(shade*tint[0],shade*tint[1],shade*tint[2]);
    }
    for (const i of TRIANGLES) data.indices.push(base+i);
  }

  addCross(data,x,y,z,tile,tint) {
    const definitions=[
      [[-.42,-.5,-.42],[.42,-.5,.42],[.42,.5,.42],[-.42,.5,-.42]],
      [[.42,-.5,-.42],[-.42,-.5,.42],[-.42,.5,.42],[.42,.5,-.42]]
    ];
    for (const vertices of definitions) {
      const base=data.positions.length/3;
      for (let i=0;i<4;i++) {
        const v=vertices[i];
        data.positions.push(x+v[0],y+v[1],z+v[2]);
        data.normals.push(0,0,1);
        const uvs=[[0,0],[0,1],[1,1],[1,0]][i];
        const tileX=tile%8,tileY=Math.floor(tile/8);
        data.uvs.push((tileX+uvs[0])/8,1-(tileY+1-uvs[1])/8);
        data.colors.push(.95*tint[0],.95*tint[1],.95*tint[2]);
      }
      data.indices.push(base,base+1,base+2,base,base+2,base+3);
    }
  }

  setBlock(x,y,z,id) {
    x=Math.floor(x); y=Math.floor(y); z=Math.floor(z);
    if (y<WORLD_MIN_Y || y>=WORLD_HEIGHT) return false;
    const cx=Math.floor(x/CHUNK_SIZE),cz=Math.floor(z/CHUNK_SIZE);
    const key=chunkKey(cx,cz);
    if (!this.chunks.has(key)) this.loadAround(x,z);
    const chunk=this.chunks.get(key);
    if (!chunk) return false;
    const blockKey=keyOf(x,y,z);
    const old=this.blocks.get(blockKey);
    if (old===id) return false;
    if (old) {
      this.blocks.delete(blockKey);
      this.redstoneNodes.delete(blockKey);
      chunk.keys.delete(blockKey);
    }
    if (id && BLOCKS[id]) {
      this.blocks.set(blockKey,id);
      chunk.keys.add(blockKey);
      if (id.startsWith("redstone_") || id==="lever" || id==="lever_on") this.redstoneNodes.add(blockKey);
      this.edits[blockKey]=id;
      this.surfaceCache.delete(x+","+z);
    } else {
      this.edits[blockKey]=null;
      this.surfaceCache.delete(x+","+z);
    }
    try { localStorage.setItem("blockworld-world-v2",JSON.stringify(this.edits)); } catch(error) {}
    this.rebuildAt(x,z);
    return true;
  }

  rebuildAt(x,z) {
    const cx=Math.floor(x/CHUNK_SIZE),cz=Math.floor(z/CHUNK_SIZE);
    const targets=[[cx,cz]];
    if (x-cx*CHUNK_SIZE===0) targets.push([cx-1,cz]);
    if (x-cx*CHUNK_SIZE===15) targets.push([cx+1,cz]);
    if (z-cz*CHUNK_SIZE===0) targets.push([cx,cz-1]);
    if (z-cz*CHUNK_SIZE===15) targets.push([cx,cz+1]);
    for (const [tx,tz] of targets) {
      const chunk=this.chunks.get(chunkKey(tx,tz));
      if (chunk) this.buildChunk(chunk);
    }
  }

  unloadChunk(chunk) {
    if (chunk.mesh) {
      this.scene.remove(chunk.mesh);
      chunk.mesh.geometry.dispose();
    }
    if (chunk.fluidMesh) {
      this.scene.remove(chunk.fluidMesh);
      chunk.fluidMesh.geometry.dispose();
    }
    for (const key of chunk.keys) { this.blocks.delete(key); this.redstoneNodes.delete(key); }
    this.chunks.delete(chunk.key);
    for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const neighbor=this.chunks.get(chunkKey(chunk.cx+dx,chunk.cz+dz));
      if (neighbor) this.buildChunk(neighbor);
    }
  }

  reset(seed=this.seed) {
    for (const chunk of this.chunks.values()) {
      if (chunk.mesh) { this.scene.remove(chunk.mesh); chunk.mesh.geometry.dispose(); }
      if (chunk.fluidMesh) { this.scene.remove(chunk.fluidMesh); chunk.fluidMesh.geometry.dispose(); }
    }
    this.chunks.clear();
    this.blocks.clear();
    this.surfaceCache.clear();
    this.redstoneNodes.clear();
    this.edits={};
    this.seed=Number(seed)||Math.floor(Math.random()*99999999);
    localStorage.setItem("blockworld-seed-v1",String(this.seed));
    this.lastChunkX=Infinity;
    this.lastChunkZ=Infinity;
    localStorage.removeItem("blockworld-world-v2");
    this.loadAround(0,0);
  }

  dispose() {
    for (const chunk of this.chunks.values()) {
      if (chunk.mesh) { this.scene.remove(chunk.mesh); chunk.mesh.geometry.dispose(); }
      if (chunk.fluidMesh) { this.scene.remove(chunk.fluidMesh); chunk.fluidMesh.geometry.dispose(); }
    }
    this.chunks.clear();
    this.blocks.clear();
    this.opaqueMaterial.dispose();
    this.fluidMaterial.dispose();
  }
}

export { keyOf, coordsOf, terrainInfo, hash2, hash3 };
