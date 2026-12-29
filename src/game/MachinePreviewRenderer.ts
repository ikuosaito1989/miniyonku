import {physicalRenderer,modelLighting,configureShadow} from './sceneLighting';
import {contactShadowTexture,createContactShadow} from './contactShadow';
import {disposeSceneResources} from './modelFinish';
import { studioEnvironment } from './studioEnvironment';
import * as THREE from 'three';
import type { Equipment } from '../data/machine';
import { buildMachineModel } from './MachineModel';
import { bodyDesign } from '../data/bodies';
import {inspectionStage} from './inspectionStage';
import {machinePreviewKey} from './machinePreviewKey';

// レースと同じモデルを使用。描画は装備・角度・サイズ変更時だけ行う。
export class MachinePreviewRenderer {
  private renderer:THREE.WebGLRenderer;
  private scene=new THREE.Scene();
  private camera=new THREE.OrthographicCamera(-.25,.25,.16,-.16,.01,10);
  private environment:THREE.WebGLRenderTarget;
  private model:THREE.Group|null=null;
  private observer:ResizeObserver;
  private yaw=0;
  private contact:THREE.Mesh;
  private pointer:{id:number;x:number}|null=null;
  private modelKey:string|null=null;
  private frame=0;
  constructor(private host:HTMLElement){
    const compact=window.matchMedia('(pointer: coarse)').matches||window.innerWidth<=720;
    this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
    this.renderer.setClearColor(0x1c2931);this.renderer.setPixelRatio(Math.min(devicePixelRatio,compact?1.5:2));
    physicalRenderer(this.renderer);
    this.environment=studioEnvironment(this.renderer);this.scene.environment=this.environment.texture;
    inspectionStage(this.scene);
    const canvas=this.renderer.domElement;
    canvas.setAttribute('role','img');canvas.setAttribute('aria-label','装着中のマシンの3Dプレビュー');
    canvas.addEventListener('pointerdown',this.pointerDown);canvas.addEventListener('pointermove',this.pointerMove);
    canvas.addEventListener('pointerup',this.pointerUp);canvas.addEventListener('pointercancel',this.pointerUp);
    host.append(canvas);
    const key=modelLighting(this.scene,true);configureShadow(key,.3,compact?512:1024);
    this.contact=createContactShadow(contactShadowTexture(),.32);this.contact.position.y=-.002;this.scene.add(this.contact);
    this.camera.position.set(-.45,.42,.55);this.camera.lookAt(0,.05,0);
    this.observer=new ResizeObserver(this.resize);this.observer.observe(host);this.resize();
  }
  setEquipment(equipment:Equipment,bodyPaint:number|null=null){
    const key=machinePreviewKey(equipment,bodyPaint);if(this.modelKey===key)return;
    if(this.model){this.scene.remove(this.model);disposeSceneResources(this.model);}
    this.model=buildMachineModel(Number.parseInt(bodyDesign(equipment.body).color.slice(1),16),equipment,'stock',bodyPaint??undefined);this.model.rotation.y=this.yaw;
    this.modelKey=key;
    this.model.traverse(object=>{if(object instanceof THREE.Mesh){const decal=object.userData.isAeroPaint===true||object.userData.noShadow===true;object.castShadow=!decal;object.receiveShadow=!decal;}});
    this.scene.add(this.model);this.render();
  }
  rotate(amount:number){this.yaw+=amount;if(this.model)this.model.rotation.y=this.yaw;this.contact.rotation.z=-this.yaw;if(!this.frame)this.frame=requestAnimationFrame(()=>{this.frame=0;this.render();});}
  reset(){this.setView(false);this.rotate(-this.yaw);}
  setView(top:boolean){
    if(top){this.camera.position.set(0,.8,0);this.camera.up.set(0,0,-1);}
    else{this.camera.position.set(-.45,.42,.55);this.camera.up.set(0,1,0);}
    this.camera.lookAt(0,.05,0);
    this.resize();
  }
  private render(){this.renderer.render(this.scene,this.camera);}
  private resize=()=>{
    const width=Math.max(1,this.host.clientWidth),height=Math.max(1,this.host.clientHeight),aspect=width/height;
    const viewHeight=Math.max(this.camera.up.z===-1?.36:.28,.36/aspect);
    this.camera.left=-viewHeight*aspect/2;this.camera.right=viewHeight*aspect/2;this.camera.top=viewHeight/2;this.camera.bottom=-viewHeight/2;
    this.camera.updateProjectionMatrix();this.renderer.setSize(width,height);this.render();
  };
  private pointerDown=(event:PointerEvent)=>{
    if(event.button!==0)return;
    this.pointer={id:event.pointerId,x:event.clientX};this.renderer.domElement.setPointerCapture(event.pointerId);
  };
  private pointerMove=(event:PointerEvent)=>{
    if(this.pointer?.id!==event.pointerId)return;
    this.rotate((event.clientX-this.pointer.x)*.012);this.pointer.x=event.clientX;
  };
  private pointerUp=(event:PointerEvent)=>{if(this.pointer?.id===event.pointerId)this.pointer=null;};
  dispose(){
    if(this.frame)cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    const canvas=this.renderer.domElement;
    canvas.removeEventListener('pointerdown',this.pointerDown);canvas.removeEventListener('pointermove',this.pointerMove);
    canvas.removeEventListener('pointerup',this.pointerUp);canvas.removeEventListener('pointercancel',this.pointerUp);
    disposeSceneResources(this.scene);
    this.environment.dispose();
    this.renderer.dispose();this.renderer.forceContextLoss();canvas.remove();
  }
}
