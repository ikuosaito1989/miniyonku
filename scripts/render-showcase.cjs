// Start Vite, then run: CHROMIUM_PATH=/usr/bin/chromium node scripts/render-showcase.cjs [base URL]
const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-gpu-watchdog']});
 try{
  const page=await browser.newPage();await page.goto(process.argv[2]||'http://localhost:5173');
  const images=await page.evaluate(async()=>{
   const THREE=await import('/node_modules/three/build/three.module.js');
   const {buildMachineModel}=await import('/src/game/MachineModel.ts');
   const {legends}=await import('/src/data/legends.ts');
   const {disposeSceneResources}=await import('/src/game/modelFinish.ts');
   const {studioEnvironment}=await import('/src/game/studioEnvironment.ts');
   const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
   renderer.setSize(480,320);renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.22;
   renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
   const scene=new THREE.Scene(),environment=studioEnvironment(renderer);scene.environment=environment.texture;
   const floor=new THREE.Mesh(new THREE.PlaneGeometry(3,3),new THREE.ShadowMaterial({opacity:.65}));floor.rotation.x=-Math.PI/2;floor.position.y=-.003;floor.receiveShadow=true;scene.add(floor);
   scene.add(new THREE.HemisphereLight(0xdceaff,0x252039,2));
   const key=new THREE.DirectionalLight(0xffe2a6,3.5);key.position.set(-.6,1,.55);key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-.35,right:.35,top:.35,bottom:-.35,near:.1,far:3});key.shadow.normalBias=.00015;scene.add(key);
   const rim=new THREE.DirectionalLight(0x708bff,2.6);rim.position.set(.5,.3,-.5);scene.add(rim);
   const camera=new THREE.OrthographicCamera(-.181,.181,.12067,-.12067,.01,5);camera.position.set(-.52,.41,.46);camera.lookAt(0,.043,0);
   const output=[];
   for(const {id,equipment} of legends){
    const car=buildMachineModel(0xf2f3eb,equipment);
    car.traverse(o=>{if(o.isMesh&&!o.userData.isAeroPaint&&!o.userData.noShadow){o.castShadow=true;o.receiveShadow=true;}});
    scene.add(car);
    renderer.render(scene,camera);
    output.push([id,renderer.domElement.toDataURL('image/webp',.96)]);
    scene.remove(car);disposeSceneResources(car);
   }
   renderer.dispose();environment.dispose();return output;
  });
  for(const [id,url] of images)await fs.writeFile(path.resolve(__dirname,`../src/assets/scenery/${id}.webp`),Buffer.from(url.split(',')[1],'base64'));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
