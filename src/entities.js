import * as THREE from "three";

function makeMaterial(color) {
  return new THREE.MeshLambertMaterial({color, flatShading:true});
}

export class MobSystem {
  constructor(scene,world,{onDamage=()=>{},onDrop=()=>{}}={}) {
    this.scene=scene;
    this.world=world;
    this.onDamage=onDamage;
    this.onDrop=onDrop;
    this.mobs=[];
    this.parts=[];
    this.clock=0;
    this.spawnTimer=0;
    this.geometry=new THREE.BoxGeometry(1,1,1);
    this.materials={
      pig:makeMaterial(0xe5a2a0), pigSnout:makeMaterial(0xc97e7e),
      sheep:makeMaterial(0xe8e5d7), wool:makeMaterial(0xd4d0c4),
      zombie:makeMaterial(0x438b72), skin:makeMaterial(0x77a879),
      pants:makeMaterial(0x343f61), dark:makeMaterial(0x252b28),
      eye:makeMaterial(0xf7f0db)
    };
  }

  createMob(type,x,z) {
    const group=new THREE.Group();
    const hostile=type==="zombie";
    const bodyMat=type==="pig"?this.materials.pig:type==="sheep"?this.materials.wool:this.materials.zombie;
    const headMat=type==="pig"?this.materials.pig:this.materials.skin;
    const body=new THREE.Mesh(this.geometry,bodyMat);
    body.scale.set(type==="sheep"?1.05:.85,.58,1.18);
    body.position.set(0,.83,0);
    group.add(body);

    const head=new THREE.Mesh(this.geometry,headMat);
    head.scale.set(.48,.48,.48);
    head.position.set(0,1.05,-.70);
    group.add(head);

    if (type==="pig") {
      const snout=new THREE.Mesh(this.geometry,this.materials.pigSnout);
      snout.scale.set(.28,.20,.13); snout.position.set(0,.99,-.98); group.add(snout);
    }
    if (type==="sheep") {
      const woolCap=new THREE.Mesh(this.geometry,this.materials.wool);
      woolCap.scale.set(.55,.18,.55); woolCap.position.set(0,1.33,-.70); group.add(woolCap);
    }
    if (hostile) {
      const armMaterial=this.materials.zombie;
      for (const side of [-1,1]) {
        const arm=new THREE.Mesh(this.geometry,armMaterial);
        arm.scale.set(.19,.62,.20); arm.position.set(side*.55,.82,-.04);
        arm.rotation.x=-.22; group.add(arm);
      }
      const eye1=new THREE.Mesh(this.geometry,this.materials.eye);
      eye1.scale.set(.08,.07,.035); eye1.position.set(-.12,1.12,-.95); group.add(eye1);
      const eye2=eye1.clone(); eye2.position.x=.12; group.add(eye2);
    }

    const legs=[];
    const legMaterial=hostile?this.materials.pants:type==="pig"?this.materials.pig:this.materials.dark;
    for (const sx of [-1,1]) for (const sz of [-1,1]) {
      const leg=new THREE.Mesh(this.geometry,legMaterial);
      leg.scale.set(.20,.43,.20);
      leg.position.set(sx*.25,.25,sz*.37);
      group.add(leg);
      legs.push(leg);
    }

    const ground=this.world.getSurface(Math.floor(x),Math.floor(z));
    const mob={
      type,group,legs,hostile,hp:hostile?20:10,
      x,y:ground+.5,z,vx:0,vz:0,
      direction:Math.random()*Math.PI*2,
      turnTimer:1+Math.random()*3,
      attackTimer:0,
      alive:true
    };
    group.position.set(x,mob.y,z);
    group.userData.mob=mob;
    for (const child of group.children) {
      child.userData.mob=mob;
      this.parts.push(child);
    }
    this.scene.add(group);
    this.mobs.push(mob);
    return mob;
  }

  spawnInitial(player) {
    const candidates=[];
    for (let x=-16;x<=16;x+=4) for (let z=-16;z<=16;z+=4) {
      const dist=Math.hypot(x-player.x,z-player.z);
      if (dist<7 || dist>20) continue;
      const ground=this.world.getSurface(x,z);
      const id=this.world.getBlock(x,ground+1,z);
      if (!id && ground>8) candidates.push([x,z]);
    }
    for (let i=0;i<Math.min(5,candidates.length);i++) {
      const choice=Math.floor(Math.random()*candidates.length);
      const [x,z]=candidates.splice(choice,1)[0];
      this.createMob(Math.random()>.5?"pig":"sheep",x,z);
    }
  }

  raycast(raycaster) {
    if (!this.parts.length) return null;
    const hits=raycaster.intersectObjects(this.parts,false);
    if (!hits.length) return null;
    return {distance:hits[0].distance,mob:hits[0].object.userData.mob,point:hits[0].point};
  }

  attack(mob,damage=4,from={x:0,z:0}) {
    if (!mob || !mob.alive) return false;
    mob.hp-=damage;
    const dx=mob.x-from.x,dz=mob.z-from.z,len=Math.hypot(dx,dz)||1;
    mob.vx+=(dx/len)*5;
    mob.vz+=(dz/len)*5;
    mob.group.scale.set(1.06,.94,1.06);
    setTimeout(()=>{ if (mob.alive) mob.group.scale.set(1,1,1); },110);
    if (mob.hp<=0) this.kill(mob);
    return true;
  }

  kill(mob) {
    if (!mob.alive) return;
    mob.alive=false;
    this.scene.remove(mob.group);
    this.parts=this.parts.filter(part=>part.userData.mob!==mob);
    this.mobs=this.mobs.filter(item=>item!==mob);
    const drops=mob.type==="pig"?{bread:0,raw_pork:1}:mob.type==="sheep"?{wool:1}: {rotten_flesh:1};
    this.onDrop(drops,mob.x,mob.y,mob.z);
  }

  tick(dt,player,isNight) {
    this.clock+=dt;
    this.spawnTimer+=dt;
    if (isNight && this.spawnTimer>8 && this.mobs.filter(mob=>mob.hostile).length<5) {
      this.spawnTimer=0;
      for (let i=0;i<3;i++) {
        const angle=Math.random()*Math.PI*2;
        const x=Math.floor(player.x+Math.cos(angle)*(12+Math.random()*8));
        const z=Math.floor(player.z+Math.sin(angle)*(12+Math.random()*8));
        const ground=this.world.getSurface(x,z);
        if (!this.world.getBlock(x,ground+1,z) && ground>4) this.createMob("zombie",x,z);
      }
    }
    for (const mob of [...this.mobs]) {
      mob.turnTimer-=dt;
      mob.attackTimer=Math.max(0,mob.attackTimer-dt);
      const dx=player.x-mob.x,dz=player.z-mob.z;
      const dist=Math.hypot(dx,dz);
      if (mob.hostile && isNight && dist<18) {
        mob.direction=Math.atan2(dx,-dz);
        if (dist<1.45 && mob.attackTimer<=0) {
          mob.attackTimer=1.3;
          this.onDamage(2,"zombie");
        }
      } else if (!mob.hostile && dist<5) {
        mob.direction=Math.atan2(-dx,dz);
        mob.turnTimer=.7;
      } else if (mob.turnTimer<=0) {
        mob.direction+=((Math.random()-.5)*2.4);
        mob.turnTimer=1.5+Math.random()*4;
      }

      const speed=mob.hostile?1.45:.7;
      const moveX=Math.sin(mob.direction)*speed*dt+mob.vx*dt;
      const moveZ=-Math.cos(mob.direction)*speed*dt+mob.vz*dt;
      const nx=mob.x+moveX,nz=mob.z+moveZ;
      const ground=this.world.getSurface(Math.floor(nx),Math.floor(nz));
      const groundId=this.world.getBlock(Math.floor(nx),ground+1,Math.floor(nz));
      if (!groundId && ground>3 && Math.abs(ground+.5-mob.y)<1.2) {
        mob.x=nx; mob.z=nz; mob.y+=(ground+.5-mob.y)*Math.min(1,dt*8);
      } else {
        mob.direction+=Math.PI*(.6+Math.random()*.4);
      }
      mob.vx*=.86; mob.vz*=.86;
      mob.group.position.set(mob.x,mob.y,mob.z);
      mob.group.rotation.y=mob.direction;
      const swing=Math.sin(this.clock*8+mob.x)*.38;
      mob.legs.forEach((leg,index)=>{ leg.rotation.x=index%2===0?swing:-swing; });
    }
  }

  dispose() {
    for (const mob of this.mobs) this.scene.remove(mob.group);
    this.mobs.length=0;
    this.parts.length=0;
    this.geometry.dispose();
    Object.values(this.materials).forEach(material=>material.dispose());
  }
}
