const keyOf=(x,y,z)=>x+","+y+","+z;
const coordsOf=key=>key.split(",").map(Number);
const OFFSETS=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
const isWire=id=>id==="redstone_wire"||id==="redstone_wire_on";
const isSource=id=>id==="lever_on"||id==="redstone_torch";
const isLamp=id=>id==="redstone_lamp"||id==="redstone_lamp_on";

export class RedstoneSystem {
  constructor(world) {
    this.world=world;
    this.power=new Map();
    this.recalculate();
  }

  neighbors(x,y,z) {
    return OFFSETS.map(([dx,dy,dz])=>keyOf(x+dx,y+dy,z+dz));
  }

  recalculate() {
    const wires=[];
    const sources=[];
    const lamps=[];
    for (const key of this.world.redstoneNodes) {
      const id=this.world.blocks.get(key);
      if (isWire(id)) wires.push(key);
      else if (isSource(id)) sources.push(key);
      else if (isLamp(id)) lamps.push(key);
    }

    const wireSet=new Set(wires);
    const power=new Map();
    const queue=[];
    const sourceSet=new Set(sources);

    for (const source of sources) {
      const [x,y,z]=coordsOf(source);
      for (const neighbor of this.neighbors(x,y,z)) {
        if (wireSet.has(neighbor)) {
          if ((power.get(neighbor)||0)<15) {
            power.set(neighbor,15);
            queue.push(neighbor);
          }
        }
      }
    }

    while (queue.length) {
      const key=queue.shift();
      const current=power.get(key)||0;
      if (current<=1) continue;
      const [x,y,z]=coordsOf(key);
      for (const neighbor of this.neighbors(x,y,z)) {
        if (!wireSet.has(neighbor)) continue;
        if ((power.get(neighbor)||0)<current-1) {
          power.set(neighbor,current-1);
          queue.push(neighbor);
        }
      }
    }

    this.power=power;
    for (const key of wires) {
      const [x,y,z]=coordsOf(key);
      const current=this.world.blocks.get(key);
      const desired=(power.get(key)||0)>0?"redstone_wire_on":"redstone_wire";
      if (current!==desired) this.world.setBlock(x,y,z,desired);
    }

    for (const key of lamps) {
      const [x,y,z]=coordsOf(key);
      let active=false;
      for (const neighbor of this.neighbors(x,y,z)) {
        if (sourceSet.has(neighbor) || (power.get(neighbor)||0)>0) {
          active=true;
          break;
        }
      }
      const current=this.world.blocks.get(key);
      const desired=active?"redstone_lamp_on":"redstone_lamp";
      if (current!==desired) this.world.setBlock(x,y,z,desired);
    }
  }

  getPower(x,y,z) {
    return this.power.get(keyOf(x,y,z))||0;
  }
}
