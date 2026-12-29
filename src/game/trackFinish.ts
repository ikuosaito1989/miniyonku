import * as THREE from 'three';

/** Two strips, one for moulded plastic and one for grit. T follows the actual lane path. */
export function runningSurfaceMap(){
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=1024;
  const c=canvas.getContext('2d')!;
  c.fillStyle='#fff';c.fillRect(0,0,512,1024);
  let seed=77;
  const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  for(const base of [0,256]){
    // Light occlusion against both walls. Keep the centre free of bright reflections.
    const shade=c.createLinearGradient(base,0,base+256,0);
    for(const [t,value] of [[0,.38],[.08,.12],[.19,.02],[.5,0],[.81,.02],[.92,.12],[1,.38]])
      shade.addColorStop(t,`rgba(32,47,59,${value})`);
    c.fillStyle=shade;c.fillRect(base,0,256,1024);
  }
  for(let n=0;n<20000;n++){
    const x=260+random()*244,y=random()*1024;
    c.fillStyle=n%2?'#4929163a':'#955e3726';
    c.fillRect(x,y,random()*4+1,random()*5+1);
    if(n%4===0){
      c.fillStyle='#432f2160';c.fillRect(x,y,5,3);
      c.fillStyle='#fff8e7a8';c.fillRect(x,y-1,4,2);
    }
  }
  for(const x of [52,204])for(let n=0;n<240;n++){
    c.fillStyle='#32425009';c.fillRect(x+(random()-.5)*27,random()*990,random()*2,4+random()*30);
  }
  c.fillStyle='#35455733';c.fillRect(0,12,256,1.6);
  const surface=new THREE.CanvasTexture(canvas);
  surface.colorSpace=THREE.SRGBColorSpace;surface.wrapT=THREE.RepeatWrapping;surface.anisotropy=4;
  return surface;
}

/** One draw for all wheels. Render-only flecks die in under a quarter of a second. */
export class GravelSpray{
  private particles=Array.from({length:96},()=>({age:1,origin:new THREE.Vector3(),velocity:new THREE.Vector3()}));
  private mesh=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshBasicMaterial(),this.particles.length);
  private dummy=new THREE.Object3D();
  private cursor=0;
  private last=new Map<string,number>();
  constructor(scene:THREE.Scene){
    this.mesh.name='gravel-spray';this.mesh.frustumCulled=false;this.mesh.count=0;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for(let i=0;i<this.particles.length;i++)this.mesh.setColorAt(i,new THREE.Color([0xae814d,0xd9ae7c,0x926b49][i%3]));
    scene.add(this.mesh);
  }
  emit(id:string,distance:number,speed:number,position:THREE.Vector3,forward:THREE.Vector3,side:THREE.Vector3,up:THREE.Vector3){
    if(speed<.45||Math.abs((this.last.get(id)??-1)-distance)<.055)return;
    this.last.set(id,distance);
    for(const sign of [-1,1]){
      const n=this.cursor++,p=this.particles[n%this.particles.length];
      p.age=0;
      p.origin.copy(position).addScaledVector(side,sign*.067).addScaledVector(forward,-.099);
      p.velocity.copy(forward).multiplyScalar(-Math.min(speed*.18,.6)).addScaledVector(side,sign*.08)
        .addScaledVector(up,.42+((n*71)%17)*.024);
    }
  }
  step(seconds:number){
    let count=0;
    const o=this.dummy;
    for(const p of this.particles){
      const t=p.age+=seconds;
      if(t>=.22)continue;
      o.position.copy(p.origin).addScaledVector(p.velocity,t);
      o.position.y-=2.6*t*t;
      o.scale.setScalar(.006*(1-t/.22));o.updateMatrix();
      this.mesh.setMatrixAt(count++,o.matrix);
    }
    this.mesh.count=count;
    if(count)this.mesh.instanceMatrix.needsUpdate=true;
  }
}
