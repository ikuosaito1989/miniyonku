import * as THREE from 'three';

/** Markings are painted once per preview. No per-frame canvas work. */
export function inspectionStage(scene:THREE.Scene){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  const ctx=canvas.getContext('2d')!;
  ctx.translate(512,512);
  const light=ctx.createRadialGradient(-100,-100,30,0,0,510);
  light.addColorStop(0,'#718694');light.addColorStop(.74,'#455d6d');light.addColorStop(1,'#1d3242');
  ctx.fillStyle=light;ctx.fillRect(-512,-512,1024,1024);
  for(let n=0;n<120;n++){
    ctx.rotate(Math.PI/60);
    ctx.fillStyle=n%10===0?'#ffe191':'#aacddd';
    ctx.fillRect(-1,455,n%10===0?6:2,n%10===0?24:11);
  }
  for(const r of [210,320,424,491]){
    ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);
    ctx.lineWidth=r>460?5:2;
    ctx.strokeStyle=r>460?'#81d6f7':'#e4f8ff4d';ctx.stroke();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const rim=new THREE.Mesh(new THREE.CylinderGeometry(.18,.183,.012,96),
    new THREE.MeshStandardMaterial({color:0x31485c,metalness:.65,roughness:.33}));
  rim.position.y=-.0095;
  const top=new THREE.Mesh(new THREE.CircleGeometry(.18,96),new THREE.MeshStandardMaterial({map,roughness:.68,metalness:.15}));
  top.rotation.x=-Math.PI/2;top.position.y=-.003;top.receiveShadow=true;
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(5,5),new THREE.MeshStandardMaterial({color:0x0d1d2d,roughness:.68}));
  ground.position.y=-.016;ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;
  scene.add(ground,rim,top);
}
