import { getBlock } from "./blocks.js";

const approach=(value,target,amount)=>value<target?Math.min(value+amount,target):Math.max(value-amount,target);

export class PlayerPhysics {
  constructor({camera,world,onDamage=()=>{}}) {
    this.camera=camera;
    this.world=world;
    this.onDamage=onDamage;
    this.x=0;
    this.y=35;
    this.z=0;
    this.vx=0;
    this.vy=0;
    this.vz=0;
    this.yaw=0;
    this.pitch=0;
    this.radius=.30;
    this.height=1.8;
    this.eyeHeight=1.62;
    this.grounded=false;
    this.fallDistance=0;
    this.inWater=false;
    this.inLava=false;
    this.sneaking=false;
  }

  setPosition(x,feetY,z) {
    this.x=x; this.y=feetY; this.z=z;
    this.vx=0; this.vy=0; this.vz=0;
    this.syncCamera();
  }

  syncCamera() {
    this.height=this.sneaking?1.5:1.8;
    this.eyeHeight=this.sneaking?1.35:1.62;
    this.camera.position.set(this.x,this.y+this.eyeHeight,this.z);
  }

  collidesAt(x,feet,z,height=this.height) {
    const minX=Math.floor(x-this.radius+.5), maxX=Math.floor(x+this.radius+.5);
    const minY=Math.floor(feet+.001+.5), maxY=Math.floor(feet+height-.001+.5);
    const minZ=Math.floor(z-this.radius+.5), maxZ=Math.floor(z+this.radius+.5);
    for (let bx=minX;bx<=maxX;bx++) for (let by=minY;by<=maxY;by++) for (let bz=minZ;bz<=maxZ;bz++) {
      const id=this.world.getBlock(bx,by,bz);
      if (!id || !getBlock(id)?.solid) continue;
      if (x+this.radius>bx-.5 && x-this.radius<bx+.5 &&
          feet+height>by-.5 && feet<by+.5 &&
          z+this.radius>bz-.5 && z-this.radius<bz+.5) return true;
    }
    return false;
  }

  fluidAt(x,feet,z) {
    let water=false,lava=false;
    const minX=Math.floor(x-this.radius+.5),maxX=Math.floor(x+this.radius+.5);
    const minY=Math.floor(feet+.1+.5),maxY=Math.floor(feet+this.height*.8+.5);
    const minZ=Math.floor(z-this.radius+.5),maxZ=Math.floor(z+this.radius+.5);
    for (let bx=minX;bx<=maxX;bx++) for (let by=minY;by<=maxY;by++) for (let bz=minZ;bz<=maxZ;bz++) {
      const id=this.world.getBlock(bx,by,bz);
      if (id==="water") water=true;
      if (id==="lava") lava=true;
    }
    return {water,lava};
  }

  moveHorizontal(axis,distance) {
    if (!distance) return;
    const steps=Math.max(1,Math.ceil(Math.abs(distance)/.12));
    const step=distance/steps;
    for (let i=0;i<steps;i++) {
      const nx=axis==="x"?this.x+step:this.x;
      const nz=axis==="z"?this.z+step:this.z;
      if (!this.collidesAt(nx,this.y,nz)) {
        this.x=nx; this.z=nz;
      } else if (this.grounded && !this.collidesAt(nx,this.y+.6,nz)) {
        this.y+=.6;
        this.x=nx; this.z=nz;
      } else {
        if (axis==="x") this.vx=0; else this.vz=0;
        break;
      }
    }
  }

  moveVertical(distance) {
    if (!distance) return;
    const steps=Math.max(1,Math.ceil(Math.abs(distance)/.10));
    const step=distance/steps;
    for (let i=0;i<steps;i++) {
      const nextY=this.y+step;
      if (!this.collidesAt(this.x,nextY,this.z)) {
        this.y=nextY;
        if (step<0) this.fallDistance+=-step;
        continue;
      }
      if (step<0) {
        let top=-Infinity;
        const minX=Math.floor(this.x-this.radius+.5),maxX=Math.floor(this.x+this.radius+.5);
        const minY=Math.floor(nextY+.5),maxY=Math.floor(this.y+.5);
        const minZ=Math.floor(this.z-this.radius+.5),maxZ=Math.floor(this.z+this.radius+.5);
        for (let bx=minX;bx<=maxX;bx++) for (let by=minY;by<=maxY;by++) for (let bz=minZ;bz<=maxZ;bz++) {
          if (this.world.isSolid(bx,by,bz)) top=Math.max(top,by+.5);
        }
        if (top>-Infinity) this.y=top;
        if (this.fallDistance>3) this.onDamage(Math.max(1,Math.floor((this.fallDistance-3)*2)),"fall");
        this.fallDistance=0;
        this.grounded=true;
      } else {
        let bottom=Infinity;
        const minX=Math.floor(this.x-this.radius+.5),maxX=Math.floor(this.x+this.radius+.5);
        const minY=Math.floor(this.y+this.height-.5),maxY=Math.floor(nextY+this.height+.5);
        const minZ=Math.floor(this.z-this.radius+.5),maxZ=Math.floor(this.z+this.radius+.5);
        for (let bx=minX;bx<=maxX;bx++) for (let by=minY;by<=maxY;by++) for (let bz=minZ;bz<=maxZ;bz++) {
          if (this.world.isSolid(bx,by,bz)) bottom=Math.min(bottom,by-.5);
        }
        if (bottom<Infinity) this.y=bottom-this.height;
      }
      this.vy=0;
      return;
    }
    if (distance<0) this.grounded=false;
  }

  tick(input,dt=1/20) {
    this.sneaking=!!input.sneak && !this.inWater;
    const wasGrounded=this.grounded;
    const fluid=this.fluidAt(this.x,this.y,this.z);
    this.inWater=fluid.water;
    this.inLava=fluid.lava;

    let forward=(input.forward?1:0)-(input.back?1:0);
    let strafe=(input.right?1:0)-(input.left?1:0);
    const length=Math.hypot(forward,strafe)||1;
    forward/=length; strafe/=length;
    const sin=Math.sin(this.yaw),cos=Math.cos(this.yaw);
    const directionX=sin*forward+cos*strafe;
    const directionZ=-cos*forward+sin*strafe;
    const sprint=!!input.sprint && input.forward && !this.sneaking && !this.inWater;
    const speed=this.sneaking?1.30:this.inWater?2.0:sprint?5.612:4.317;
    const targetX=directionX*speed,targetZ=directionZ*speed;
    const accel=this.grounded?28:9;
    const friction=this.grounded?18:1.2;
    if (forward||strafe) {
      this.vx=approach(this.vx,targetX,accel*dt);
      this.vz=approach(this.vz,targetZ,accel*dt);
    } else {
      this.vx=approach(this.vx,0,friction*dt);
      this.vz=approach(this.vz,0,friction*dt);
    }

    if (input.jumpPressed && (this.grounded||this.inWater||this.inLava)) {
      this.vy=this.inWater?4.2:8.2;
      this.grounded=false;
      this.fallDistance=0;
    }

    if (this.inWater) {
      this.vy-=7*dt;
      if (input.jump) this.vy=Math.min(this.vy+12*dt,3.2);
      this.vx*=.91; this.vz*=.91; this.vy*=.94;
    } else if (this.inLava) {
      this.vy-=5*dt;
      if (input.jump) this.vy=Math.min(this.vy+10*dt,2.5);
      this.vx*=.8; this.vz*=.8; this.vy*=.9;
    } else {
      this.vy=Math.max(this.vy-28*dt,-48);
    }

    this.moveHorizontal("x",this.vx*dt);
    this.moveHorizontal("z",this.vz*dt);
    this.moveVertical(this.vy*dt);

    if (this.y < -20) {
      this.setPosition(this.x,36,this.z);
      this.onDamage(20,"void");
    }
    this.syncCamera();
    return {grounded:this.grounded,wasGrounded,inWater:this.inWater,inLava:this.inLava,speed:Math.hypot(this.vx,this.vz)};
  }
}
