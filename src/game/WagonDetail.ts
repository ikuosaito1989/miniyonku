import * as THREE from 'three';
import {StaticInstances} from './StaticInstances';

// Dimensions in millimetres, in the existing K660 shell's local coordinate system.
// All colours and trim are instanced together, including the pair of door mirrors.
export function wagonDetail(car:THREE.Group,paint:number){
  const trim=new StaticInstances(),ink=0x202e3b,steel=0x91a9b3,amber=0xf69d37;
  const mm=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z).multiplyScalar(.001);
  const strip=(x:number,y:number,z:number,w:number,h:number,d:number,color:number,tilt=0)=>{
    trim.add('wagon-trim',()=>new THREE.BoxGeometry(),()=>new THREE.MeshStandardMaterial({roughness:.43,metalness:.16}),
      mm(x,y,z),mm(w,h,d),color,new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt,0,0)));
  };
  // Recessed grille, polished horizontal blades, indicator lenses and bumper inserts.
  strip(0,70,121,105,17,3,ink);
  for(const y of [65,69,73])strip(0,y,123,42,1.5,1,steel);
  strip(0,70,124,7,6,1,0x387597);
  strip(0,70,125,5,1.5,1,0xe2ebdf);
  strip(0,50,129,67,6,1,0x141d26);
  strip(0,68,-121,76,11,2,ink);
  strip(0,68,-123,26,10,2,0xe7c454);
  strip(0,113,-96,41,2,1,0xee6349);
  for(const side of [-1,1]){
    strip(side*50,71,124,5,11,3,amber);
    strip(side*36,75,125,22,1.3,1,0xffffff);
    strip(side*43,50,129,12,4,2,steel);
    strip(side*43,67,-125,14,3,1,0xffcd72);
    // Windscreen surrounds, wiper blades and stamped bonnet lines.
    for(const z of [-93,45])strip(side*49,97,z,6,40,7,paint);
    strip(side*50,80,-24,3,4,138,ink);
    strip(side*50,114,-24,3,3,138,ink);
    strip(side*21,82,48,34,1.6,2,ink);
    strip(side*43,78,85,1.4,1,56,steel);
    strip(side*35,78,55,15,1.3,5,ink);
    strip(side*54,84,37,12,3,5,ink);
    strip(side*62,88,37,7,11,10,ink);
    strip(side*62,88,42,6,9,2,paint);
    strip(side*62,88,31,5,8,1,steel);
    for(const z of [-92,-20,44])strip(side*56,61,z,1,28,1.2,0x475562);
    strip(side*56,62,-9,1.8,6,167,0x283d50);
    strip(side*56,67,-9,1.8,1.5,167,amber);
    strip(side*56,49,-7,2,4,86,ink);
    strip(side*56,74,-44,2,4,14,ink);
    strip(side*56,70,69,2,3,8,amber);
    // Rolled edges along the gutters and raised ribs on the roof.
    strip(side*51,123,-24,2,2,144,steel);
    for(const x of [14,32])strip(side*x,122.5,-28,3,1.8,111,paint);
    for(const x of [14,32])strip(side*x,80,47,19,1,1.5,0x101419,-.1);
  }
  trim.finish(car);
}
