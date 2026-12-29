import {drawOutdoorCourse} from './OutdoorCourseArt';
import {drawVenueFacade} from './VenueFacadeArt';
import Phaser from 'phaser';
import {isVenueOpen,townVenues,townSize,townRoads,townMainRoads,townBlocks,townPlaza,townWalkBounds,townEntranceX,modelShops,type ShopId,type WorldProgress} from '../data/world';
import {artNoise,paintPixelTree} from './PixelArtMaterials';
import {SceneryPen} from './SceneryCanvas';
import {townPaths} from '../data/townPaths';
/** One raster pixel covers two map units; repeating vector detail avoids full-size terrain canvases. */
export const townGroundRasterScale=.5;
const houseImages=import.meta.glob<string>('../assets/scenery/houses/*.webp',{eager:true,query:'?url',import:'default'});
export const townHouseArt=Array.from({length:6},(_,i)=>houseImages[`../assets/scenery/houses/house-${i}.webp`]);
const townShopVariants:Partial<Record<ShopId,'amber'|'green'|'violet'|'red'|'teal'>>={hinata:'amber',wakaba:'green',yuunagi:'violet',akatsuki:'red',torque:'red',velocity:'teal',terrain:'green',endurance:'teal',atelier:'violet'};
const townArenaVariants:Record<string,'occlusion'|'teal'|'violet'|'amber'|'zenith'>={'stadium-5':'teal','stadium-7':'zenith','stadium-9':'violet','stadium-10':'amber'};
function drawTownArena(scene:Phaser.Scene,venue:typeof townVenues[number],progress:WorldProgress){
 const variant=townArenaVariants[venue.id]??'occlusion',key=`civic-arena-${variant}`;
 if(!scene.textures.exists(key)){drawVenueFacade(scene,venue,isVenueOpen(venue,progress));return;}
 scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
 const artHeight=venue.w*(variant==='zenith'?1024/1536:628/1000),artY=venue.y+venue.h-artHeight,depth=artY+artHeight+12;
 scene.add.image(venue.x,artY,key).setOrigin(0).setDisplaySize(venue.w,artHeight).setDepth(depth).setName(`town-arena-${venue.id}-${variant}`);
 // The supplied final arena already includes its own sign.
 if(variant==='zenith')return;
 const name=venue.name.replace('天頂決戦・','天頂決戦\n'),longest=Math.max(...name.split('\n').map(line=>[...line].length));
 const fontSize=Math.max(9,Math.min(18,Math.floor(venue.w*.31/longest)));
 scene.add.text(venue.x+venue.w*.42,artY+artHeight*.62,name,{
  fontFamily:'sans-serif',fontSize:`${fontSize}px`,fontStyle:'bold',color:'#fff2cf',
  align:'center',stroke:'#17345f',strokeThickness:1,lineSpacing:-2,
 }).setOrigin(.5).setRotation(Math.atan2(artHeight*.041,venue.w*.4)).setResolution(2).setDepth(depth+2).setName(`town-arena-sign-${venue.id}`);
}
function drawShopSign(scene:Phaser.Scene,venue:typeof townVenues[number]){
 if(!venue.shopId)return;
 const name=modelShops[venue.shopId].name,characters=[...name].length;
 // Fit even the long specialty-shop names between the crossed-wrench emblems.
 const fontSize=Math.max(8,Math.min(16,Math.floor(venue.w*.27/characters)));
 scene.add.text(venue.x+venue.w*.419,venue.y+venue.h*.515,name,{
  fontFamily:'sans-serif',fontSize:`${fontSize}px`,fontStyle:'bold',color:'#fff2cf',
  align:'center',stroke:'#18345f',strokeThickness:1,
 }).setOrigin(.5).setRotation(Math.atan2(venue.h*.034,venue.w*.508)).setResolution(2).setDepth(venue.y+venue.h+14).setName(`town-shop-sign-${venue.shopId}`);
}
function drawCivicBuildings(scene:Phaser.Scene,progress:WorldProgress){
 const stadium=townVenues.find(v=>v.id==='stadium-5')!,shop=townVenues.find(v=>v.id==='komorebi')!,library=townVenues.find(v=>v.id==='library')!;
 drawTownArena(scene,stadium,progress);
 const storefront=scene.add.image(shop.x,shop.y,'civic-shop-occlusion').setOrigin(0).setDisplaySize(shop.w,shop.h).setDepth(shop.y+shop.h+12);
 scene.textures.get('civic-shop-occlusion').setFilter(Phaser.Textures.FilterMode.LINEAR);
 storefront.setName('civic-shop-foreground');
 drawShopSign(scene,shop);
 if(scene.textures.exists('civic-library')){
  const artHeight=library.w*1086/1448,visibleBottom=1038/1086,artY=library.y+library.h-artHeight*visibleBottom;
  scene.textures.get('civic-library').setFilter(Phaser.Textures.FilterMode.LINEAR);
  scene.add.image(library.x,artY,'civic-library').setOrigin(0).setDisplaySize(library.w,artHeight).setDepth(library.y+library.h+12).setName('civic-library-foreground');
 }
}
function drawModelShopSprite(scene:Phaser.Scene,venue:typeof townVenues[number],open:boolean){
 if(!venue.shopId){drawVenueFacade(scene,venue,open);return;}
 const palette=townShopVariants[venue.shopId],key=palette?`civic-shop-${palette}`:'civic-shop-occlusion';
 if(!scene.textures.exists(key)){drawVenueFacade(scene,venue,open);return;}
 scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
 scene.add.image(venue.x,venue.y,key).setOrigin(0).setDisplaySize(venue.w,venue.h).setDepth(venue.y+venue.h+12).setName(`town-shop-${venue.shopId}-${modelShops[venue.shopId].color.toString(16)}`);
 drawShopSign(scene,venue);
}

/** Terrain is baked once. Pixel clusters follow a fixed, upper-left daylight. */
export function paintTownGround(c:CanvasRenderingContext2D,chunkX=0,chunkWidth=townSize.width,chunkY=0,chunkHeight=townSize.height){
 const p=new SceneryPen(c),r=p.rect.bind(p),noise=artNoise;
 const chunkEnd=chunkX+chunkWidth,chunkBottom=chunkY+chunkHeight;
 // Keep every repeating mark anchored to world coordinates across terrain chunks.
 const aligned=(start:number,minimum:number,step:number)=>start+Math.max(0,Math.floor((minimum-start)/step))*step;
 // Subtract every road separately: intersections must remain excluded even where roads overlap.
 const clipRoads=(x:number,y:number,w:number,h:number)=>{
  const exclude=(rx:number,ry:number,rw:number,rh:number)=>{
   if(x+w<=rx||x>=rx+rw||y+h<=ry||y>=ry+rh)return;
   c.beginPath();c.rect(0,0,townSize.width,townSize.height);c.rect(rx,ry,rw,rh);c.clip('evenodd');
  };
  for(const road of townMainRoads.vertical)exclude(road.x-70,road.from,140,road.to-road.from);
  for(const road of townMainRoads.horizontal)exclude(road.from,road.y-70,road.to-road.from,140);
 };
 // All paved lots share a world-aligned grid, including building aprons.
 const paving=(x:number,y:number,w:number,h:number)=>{
  if(w<=0||h<=0)return;
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip();clipRoads(x,y,w,h);r(x,y,w,h,'#aaa58f');
  const top=Math.max(y,chunkY),bottom=Math.min(y+h,chunkBottom),left=Math.max(x,chunkX),right=Math.min(x+w,chunkEnd);
  for(let yy=Math.floor(top/26)*26;yy<bottom;yy+=26){const offset=(Math.floor(yy/26)%2)*20;
   for(let xx=Math.floor((left-offset)/40)*40+offset;xx<right;xx+=40){const n=noise(xx,yy,701),tone=['#c0baa1','#b6b39c','#cbc2a8','#acae9a'][n%4];r(xx,yy,36,22,tone);r(xx,yy,36,2,'#ded5b8');r(xx,yy+20,36,2,'#888e7c');if(n%4===0)r(xx+8,yy+8,6,1,'#e5dabc');}
  }
  c.restore();
 };

 r(chunkX,chunkY,chunkWidth,chunkHeight,'#788f62');
 // Wide, quiet colour clusters keep the dense tufts from becoming visual noise.
 const firstGrassX=Math.max(0,Math.floor(chunkX/64)*64);
 for(let y=Math.floor(chunkY/56)*56;y<chunkBottom+56;y+=56)for(let x=firstGrassX;x<chunkEnd+64;x+=64){const n=noise(x,y),color=['#7b9364','#758d60','#7d9467','#748c60'][n%4];for(let row=0;row<6;row++){const inset=[16,7,2,0,5,13][row]+(noise(x,row)%3)*2;r(x+inset,y+row*7,54-inset*2,7,color);for(let edge=0;edge<3;edge++){r(x+inset-2-edge*2,y+row*7+edge*2,2,2,edge%2?color:'#788f62');r(x+54-inset+edge*2,y+row*7+2+edge,2,2,color);}}}
 // Larger clusters reduce busy pixel noise while retaining a natural ground rhythm.
 const firstTuftX=Math.max(0,Math.floor(chunkX/17)*17);
 for(let y=Math.floor(chunkY/18)*18;y<chunkBottom+18;y+=18)for(let x=firstTuftX;x<chunkEnd+17;x+=17){const n=noise(x,y);if(n%5>2)continue;const xx=x+n%5,yy=y+(n>>>4)%5;
  r(xx,yy+2,3+n%3,1,'#617d52');r(xx+1,yy,1,2+n%2,'#a0af77');r(xx+3,yy-1,1,2,'#8da66d');if(n%13===0)r(xx+1,yy+4,2,1,'#bdbe87');
 }
 // Low clumps of clover and buttercups, drawn before paths and pavements.
 for(let y=Math.floor((chunkY-32)/57)*57;y<chunkBottom+12;y+=57){
  for(let x=Math.floor((chunkX-32)/64)*64;x<chunkEnd+12;x+=64){
   const n=noise(x,y,345);
   if(n%5>1)continue;
   const cx=x+n%38,cy=y+(n>>>7)%34;
   for(let i=0;i<7;i++){
    const seed=noise(cx,cy,i),u=cx+seed%25,v=cy+(seed>>>6)%14;
    r(u,v+3,7,3,'#55764d');r(u+1,v,3,4,'#96b06b');r(u+4,v+1,4,3,'#aec17d');
    if(i%3===0){r(u+2,v-2,4,4,n%2?'#eccc68':'#f2e8c4');r(u+3,v-1,2,2,'#e3a451');}
   }
  }
 }
 // Stepped stone shore, reeds and broken reflections.
 for(let y=Math.floor(chunkY/8)*8;y<chunkBottom+8;y+=8){const shore=townSize.width-210+Math.round(Math.sin(y/90)*12/2)*2;r(shore-24,y,40,8,'#87926c');r(shore-12,y,25,8,'#b4ab7c');r(shore-3,y,13,8,'#546c68');r(shore+5,y,townSize.width-shore-5,8,'#427e91');r(shore+12,y,townSize.width-shore-12,3,'#5798a6');
  for(let x=shore+25;x<townSize.width;x+=37){const n=noise(x,y);r(x+n%11,y+4,14+n%9,1,'#8ec3be');r(x+7,y+6,8,1,'#2e677f');if(n%9===0){r(shore-13,y-3,2,10,'#486c53');r(shore-10,y-5,1,11,'#9aa372');}}
 }
 const sidewalk=(x:number,y:number,w:number,h:number,orientation:'v'|'h')=>{
  c.save();clipRoads(x,y,w+4,h+5);
  r(x+3,y+4,w,h,'#263b3b22');r(x,y,w,h,'#8d9a83');
  const cell=orientation==='v'?18:20;
  if(orientation==='v')for(let yy=aligned(y+2,chunkY,cell),row=Math.floor((yy-y-2)/cell);yy<Math.min(y+h-2,chunkBottom);yy+=cell,row++)for(let xx=x+2;xx<x+w-2;xx+=16){const n=noise(xx,yy,221),ww=Math.min(14,x+w-xx-2);r(xx+1,yy+1,ww,cell-2,n%3?'#c2bea2':'#b8b79e');r(xx+1,yy+1,ww,1,'#e0d8bb');r(xx+1,yy+cell-2,ww,1,'#899482');if((row+Math.floor(xx/16))%2===0)r(xx+Math.floor(ww/2),yy+1,1,cell-3,'#89948266');}
  else for(let yy=aligned(y+2,chunkY,12);yy<Math.min(y+h-2,chunkBottom);yy+=12)for(let xx=aligned(66,Math.max(x+2,chunkX),cell);xx<Math.min(x+w-2,chunkEnd);xx+=cell){const n=noise(xx,yy,221),ww=Math.min(cell-2,x+w-xx-2);r(xx+1,yy+1,ww,9,n%3?'#c2bea2':'#b8b79e');r(xx+1,yy+1,ww,1,'#e0d8bb');r(xx+1,yy+9,ww,1,'#899482');if((Math.floor(yy/12)+Math.floor(xx/cell))%2===0)r(xx+1+Math.floor(ww/2),yy+1,1,8,'#89948266');}
  if(orientation==='v'){r(x,y,w,2,'#d6caa5');r(x+w-2,y,2,h,'#747e70');}
  else{r(x,y,w,2,'#d6caa5');r(x,y+h-2,w,2,'#747e70');}
  c.restore();
 };
 const road=(x:number,y:number,w:number,h:number,trimLeft=true,trimRight=true,orientation:'v'|'h'='v')=>{
  if(orientation==='v'){sidewalk(x-42,y,36,h,'v');sidewalk(x+w+6,y,36,h,'v');}
  else{sidewalk(x,y-42,w,36,'h');sidewalk(x,y+h+6,w,36,'h');}
  r(x+4,y+5,w,h,'#34474a55');r(x,y,w,h,'#414f55');r(x+3,y+3,w-6,h-6,'#59666a');r(x+7,y+7,w-14,h-14,'#626f72');
  for(let yy=aligned(y+10,chunkY,11);yy<Math.min(y+h-7,chunkBottom);yy+=11)for(let xx=aligned((orientation==='h'?64:x)+10,chunkX,13);xx<Math.min(x+w-7,chunkEnd);xx+=13){const n=noise(xx,yy);if(n%3===0)r(xx,yy,2,1,n%2?'#85918a':'#51646a');}
  // Irregular aggregate, tire polishing and repairs replace the flat asphalt fill.
  for(let yy=aligned(y+8,chunkY,7);yy<Math.min(y+h-8,chunkBottom);yy+=7)for(let xx=aligned((orientation==='h'?64:x)+8,chunkX,9);xx<Math.min(x+w-8,chunkEnd);xx+=9){const n=noise(xx,yy,91);if(n%4===0)continue;const px=xx+n%6,py=yy+(n>>>5)%5;r(px,py,1+n%3,1,n%3===0?'#abb0a336':n%2?'#34494e36':'#d4c9a21b');if(n%11===0)r(px+1,py+1,2,1,'#253b4230');}
  for(let yy=aligned(y+20,chunkY,67);yy<Math.min(y+h-16,chunkBottom);yy+=67)for(let xx=aligned((orientation==='h'?64:x)+26,chunkX,83);xx<Math.min(x+w-24,chunkEnd);xx+=83){const n=noise(xx,yy,193);if(n%5)continue;const px=xx+n%13,py=yy+(n>>>6)%14;r(px,py,9+n%14,1,'#283f4626');r(px+2,py+1,5+n%9,1,'#aab0a11b');}
  // Raised curbs, chipped paint and paired gutter lines give every road a profile.
  r(x,y,w,3,'#c8c2a0');r(x,y+3,w,1,'#e0d3a5');if(trimLeft)r(x,y+4,2,h-8,'#c8c39c');if(trimRight)r(x+w-3,y+4,3,h-8,'#8e9988');r(x,y+h-4,w,1,'#a7a995');r(x,y+h-3,w,3,'#77877f');
  for(let yy=aligned(y+12,chunkY,22);yy<Math.min(y+h-12,chunkBottom);yy+=22){if(trimLeft){r(x+5,yy,2,8,'#30454b');r(x+6,yy+1,1,6,'#abb1a3');}if(trimRight){r(x+w-8,yy,2,8,'#30454b');r(x+w-7,yy+1,1,6,'#abb1a3');}}
 };
 // Leave the grass texture intact. Only the park gets its own ground cover.
 for(let row=0;row<townRoads.horizontal.length-1;row++)for(let col=0;col<townRoads.vertical.length-1;col++){
  const x0=townRoads.vertical[col]+82,y0=townRoads.horizontal[row]+82,x1=townRoads.vertical[col+1]-82,y1=townRoads.horizontal[row+1]-82;
  if(x1<chunkX||x0>chunkEnd||y1<chunkY||y0>chunkBottom)continue;
  if(col===2&&row===2){
   r(x0+18,y0+18,x1-x0-36,y1-y0-36,'#68845f');r(x0+18,y0+18,x1-x0-36,22,'#c3b99a');r(x0+18,y1-40,x1-x0-36,22,'#c3b99a');r(x0+18,y0+18,22,y1-y0-36,'#c3b99a');r(x1-40,y0+18,22,y1-y0-36,'#c3b99a');
   for(let yy=y0+48;yy<y1-48;yy+=32)for(let xx=x0+48;xx<x1-48;xx+=38){const n=noise(xx,yy,701);r(xx,yy,28,20,n%2?'#64815d':'#718e65');r(xx+4,yy+5,17,2,n%3?'#83a071':'#bdc17e');if(n%5===0)r(xx+13,yy+2,3,4,'#d7b684');}
   const px=x0+244,py=y0+128;r(px-12,py-10,170,116,'#847c63');r(px-7,py-6,160,108,'#c0b48e');r(px,py,146,96,'#4a7c85');r(px+5,py+4,136,84,'#69a0a0');
   for(let i=0;i<22;i++){const n=noise(i,22,703),wx=px+8+n%122,wy=py+8+(n>>>5)%70;r(wx,wy,5+n%10,1,'#bbd3bd');}
  }
 }
 // The same obstacle-checked routes used by the layout checks draw each
 // residential alley, including the optional short dead ends.
 for(const path of townPaths)for(let i=1;i<path.points.length;i++){
  const a=path.points[i-1],b=path.points[i],width=path.kind==='spur'?36:44;
  const x=Math.min(a.x,b.x)-width/2,y=Math.min(a.y,b.y)-width/2,w=Math.abs(a.x-b.x)+width,h=Math.abs(a.y-b.y)+width;
  if(x+w>chunkX&&x<chunkEnd&&y+h>chunkY&&y<chunkBottom)paving(x,y,w,h);
 }
 for(const section of townMainRoads.vertical){const {x,from,to}=section;if(x+118<chunkX||x-118>chunkEnd||to<chunkY||from>chunkBottom)continue;road(x-70,from,140,to-from,true,true,'v');for(let y=aligned(from+16,chunkY,30);y<Math.min(to-16,chunkBottom);y+=30){r(x-2,y,4,13,'#c9bd8d');r(x-1,y,1,11,'#e4d5a5');for(const xx of [x-70,x+63]){r(xx,y,7,1,'#6e8279');r(xx,y+1,7,1,'#d8cfaa');}}
  for(let y=aligned(from+90,chunkY,210);y<Math.min(to-30,chunkBottom);y+=210){r(x+53,y,9,17,'#3d535a');for(let i=0;i<4;i++)r(x+54,y+2+i*4,7,1,'#85958e');}
 }
 for(const section of townMainRoads.horizontal){const {y,from:roadStart,to:roadEnd}=section;if(y+118<chunkY||y-118>chunkBottom)continue;const start=Math.max(roadStart,chunkX),end=Math.min(roadEnd,chunkEnd);if(end>start)road(roadStart,y-70,roadEnd-roadStart,140,true,true,'h');const firstMarker=80+Math.ceil((Math.max(80,chunkX-13)-80)/30)*30;for(let x=firstMarker;x<Math.min(roadEnd,chunkEnd);x+=30){r(x,y-2,13,4,'#c9bd8d');r(x,y-2,12,1,'#e2d3a2');for(const yy of [y-70,y+63])r(x,yy,1,7,'#70847d');}}
 for(const v of townMainRoads.vertical)for(const h of townMainRoads.horizontal){const {x}=v,{y}=h;if(y<v.from||y>v.to||x<h.from||x>h.to||y+64<chunkY||y-64>chunkBottom)continue;r(x-53,y-53,106,106,'#667377');for(let i=0;i<5;i++){r(x-44+i*19,y-64,9,30,'#d8d1b0');r(x-44+i*19,y+34,9,30,'#d8d1b0');}p.ellipse(x+29,y+20,9,7,'#485e64');p.ellipse(x+29,y+19,8,6,'#879188');for(let i=0;i<3;i++)r(x+24,y+16+i*3,10,1,'#596f70');}
 for(const v of townVenues){
  const cx=townEntranceX(v),cy=v.entrance==='south'?v.y+v.h+30:v.y-30,roadY=townMainRoads.horizontal.filter(r=>cx>=r.from&&cx<=r.to).reduce((a,b)=>Math.abs(b.y-cy)<Math.abs(a.y-cy)?b:a).y;
  const pad=v.kind==='outdoor'?{x:v.x-8,y:v.y-8,w:v.w+16,h:v.h+28}:{x:v.x-24,y:v.y-65,w:v.w+48,h:v.h+118};
  const top=Math.min(cy,roadY),bottom=Math.max(cy,roadY);
  const visible=(x:number,y:number,w:number,h:number)=>x+w>chunkX&&x<chunkEnd&&y+h>chunkY&&y<chunkBottom;
  if(visible(pad.x,pad.y,pad.w,pad.h))paving(pad.x,pad.y,pad.w,pad.h);
  if(visible(cx-30,top,60,bottom-top))paving(cx-30,top,60,bottom-top);
 }
 // Small paved front courts link residential doors to the street instead of
 // leaving every building isolated in an uninterrupted grass field.
 for(const b of townBlocks){
  if(b.x+b.w+8<chunkX||b.x-8>chunkEnd||b.y+b.h+64<chunkY||b.y-30>chunkBottom)continue;
  const y=b.y+b.h;
  paving(b.x-12,y+2,b.w+24,62);
  for(const px of [b.x-3,b.x+b.w-17]){r(px,y+20,14,13,'#486c4d');r(px+1,y+19,12,2,'#9caf72');for(let j=0;j<4;j++){const flower=px+2+j*3;r(flower,y+17+(j%2)*2,2,3,j%2?'#cf9390':'#e1ca7d');r(flower,y+21,2,4,'#577b50');}}
 }
 // Dappled cast shadows anchor the buildings without changing the walkable space.
 for(const block of [...townBlocks,...townVenues]){
  if('kind' in block&&block.kind==='outdoor')continue;
  const {x,y,w,h}=block;
  if(x+w+60<chunkX||x>chunkEnd||y+h+34<chunkY||y>chunkBottom)continue;
  c.save();clipRoads(x,y,w+60,h+34);
  for(const depth of [1,.6,.22]){
   const dx=Math.round(depth*48),dy=Math.round(depth*26);
   p.poly([[x,y+h-4],[x+w-5,y+h-4],[x+w-5,y+8],[x+w+dx,y+dy+8],
     [x+w+dx,y+h+dy],[x+dx,y+h+dy]],'#132f4020');
  }
  c.restore();
 }
 // Planting is concentrated inside the pocket park, keeping street lots and sidewalks clear.
 for(let i=0;i<240;i++){const x=townPlaza.x+35+noise(i,1)%620,y=townPlaza.y+28+noise(i,2)%440;if(y<chunkY||y>chunkBottom||townVenues.some(v=>x>v.x-35&&x<v.x+v.w+35&&y>v.y-75&&y<v.y+v.h+70))continue;
  r(x,y,1,6,'#496f50');r(x-2,y+2,2,1,'#a4b87d');r(x+1,y+3,2,1,'#7e9d64');r(x-1,y-2,3,1,i%3?'#d4c18c':'#cd9e99');r(x-2,y-1,5,1,i%3?'#e7d7a4':'#e1b7af');r(x,y-1,1,1,'#f2df9d');
 }
 for(let i=0;i<340;i++){const x=80+noise(i,1)%townSize.width,y=100+noise(i,2)%townSize.height;if(y<chunkY||y>chunkBottom||townVenues.some(v=>x>v.x-35&&x<v.x+v.w+35&&y>v.y-75&&y<v.y+v.h+70)||townRoads.vertical.some(v=>Math.abs(v-x)<86)||townRoads.horizontal.some(v=>Math.abs(v-y)<86))continue;
  r(x,y,1,6,'#496f50');r(x-2,y+2,2,1,'#a4b87d');r(x+1,y+3,2,1,'#7e9d64');r(x-1,y-2,3,1,i%3?'#d4c18c':'#cd9e99');r(x-2,y-1,5,1,i%3?'#e7d7a4':'#e1b7af');r(x,y-1,1,1,'#f2df9d');
 }
}
export function drawTown(scene:Phaser.Scene,progress:WorldProgress){
 // Keep nearby terrain tiles ready while releasing tiles far outside the camera.
 const active=new Map<string,Phaser.GameObjects.Image>();
 const updateGround=()=>{
  const view=scene.cameras.main.worldView,margin=1024;
  for(let y=0;y<townSize.height;y+=2048)for(let x=0;x<townSize.width;x+=2048){
   const width=Math.min(2048,townSize.width-x),height=Math.min(2048,townSize.height-y),key=`midorikawa-ground-21-${x}-${y}`;
   const near=x<view.right+margin&&x+width>view.left-margin&&y<view.bottom+margin&&y+height>view.top-margin;
   if(near&&!active.has(key)){
    if(!scene.textures.exists(key)){
     const texture=scene.textures.createCanvas(key,Math.ceil(width*townGroundRasterScale),Math.ceil(height*townGroundRasterScale))!;
     texture.context.scale(townGroundRasterScale,townGroundRasterScale);texture.context.translate(-x,-y);paintTownGround(texture.context,x,width,y,height);texture.refresh();texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    active.set(key,scene.add.image(x,y,key).setOrigin(0).setDisplaySize(width,height).setDepth(-100));
   }else if(!near&&active.has(key)){
    active.get(key)!.destroy();active.delete(key);scene.textures.remove(key);
   }
  }
 };
 scene.events.on(Phaser.Scenes.Events.POST_UPDATE,updateGround);
 scene.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{scene.events.off(Phaser.Scenes.Events.POST_UPDATE,updateGround);for(const [key,image] of active){image.destroy();scene.textures.remove(key);}active.clear();});
 updateGround();

 const hasCivicArtwork=scene.textures.exists('civic-arena-occlusion')&&scene.textures.exists('civic-shop-occlusion');
 for(const block of townBlocks){
  const key=`town-house-art-${block.style}`;
  if(!scene.textures.exists(key))continue;
  scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
  const size=block.w+64;
  scene.add.image(block.x-32,block.y+block.h+14-size,key).setOrigin(0).setDisplaySize(size,size).setDepth(block.y+block.h);
 }
 if(hasCivicArtwork)drawCivicBuildings(scene,progress);
 const hasLibraryArtwork=scene.textures.exists('civic-library');
 for(const venue of townVenues){
  if(hasCivicArtwork&&(venue.id==='stadium-5'||venue.id==='komorebi'))continue;
  if(hasCivicArtwork&&hasLibraryArtwork&&venue.id==='library')continue;
  if(venue.kind==='outdoor')drawOutdoorCourse(scene,venue,isVenueOpen(venue,progress));else if(venue.kind==='shop')drawModelShopSprite(scene,venue,isVenueOpen(venue,progress));else if(venue.kind==='stadium'&&hasCivicArtwork)drawTownArena(scene,venue,progress);else drawVenueFacade(scene,venue,isVenueOpen(venue,progress));
 }
 // The label sits inside the same building hit area used by tap navigation.
 for(const venue of townVenues){
  if(venue.kind==='outdoor')continue;
  const label=isVenueOpen(venue,progress)?'▼ タップで入る':'▼ タップで確認';
  scene.add.text(townEntranceX(venue),venue.y+venue.h-18,label,{fontFamily:'sans-serif',fontSize:'11px',fontStyle:'bold',color:'#fff3cc',backgroundColor:'#263e50ee',padding:{x:5,y:2},stroke:'#142736',strokeThickness:2})
   .setOrigin(.5).setResolution(2).setDepth(venue.y+venue.h+30).setName(`town-entry-hint-${venue.id}`);
 }
 for(const {x,from,to} of townMainRoads.vertical)for(let y=from+64;y<to-70;y+=180){if(townVenues.some(v=>Math.abs(x-v.x)<v.w+100&&y>v.y-80&&y<v.y+v.h+70))continue;tree(scene,x-100,y);lamp(scene,x+88,y+50);}
 for(let i=0;i<28;i++){const x=110+(i*487)%(townSize.width-220),y=210+(i*337)%(townSize.height-420);if([...townVenues].some(v=>x>v.x-90&&x<v.x+v.w+90&&y>v.y-100&&y<v.y+v.h+90)||townRoads.vertical.some(v=>Math.abs(v-x)<100)||townRoads.horizontal.some(v=>Math.abs(v-y)<100))continue;tree(scene,x,y);tree(scene,x+28,y+34);}
 for(const y of [townWalkBounds.top+8,townWalkBounds.bottom-16])for(let x=100;x<townSize.width-300;x+=125)tree(scene,x,y);
 for(const [x,y] of [[2140,1995],[2660,1995],[2140,2220],[2660,2220],[720,780],[3900,2530]]){if(townVenues.some(v=>x>v.x-90&&x<v.x+v.w+90&&y>v.y-120&&y<v.y+v.h+90))continue;tree(scene,x,y);const key='park-bench-16';if(!scene.textures.exists(key)){const t=scene.textures.createCanvas(key,112,64)!;t.context.scale(2,2);const p=new SceneryPen(t.context);p.shadow(3,14,45,10);for(const xx of [8,40]){p.rect(xx,14,3,15,'#3d5357');p.rect(xx+1,15,1,12,'#8fa19a');}p.rect(3,3,46,9,'#5c5d4a');for(let row=0;row<3;row++){p.gradient(4,3+row*3,44,2,'#c3ab7b','#947f5e');}p.gradient(3,14,46,7,'#d2b589','#8d7a5c');p.material(4,14,44,7,'wood',12);for(const xx of [8,41])p.rect(xx,15,1,1,'#e9d4a7');t.refresh();t.setFilter(Phaser.Textures.FilterMode.NEAREST);}scene.add.image(x+20,y+1,key).setOrigin(0).setDisplaySize(56,32).setDepth(y+24);}
}
function tree(scene:Phaser.Scene,x:number,y:number){
 if(townVenues.some(v=>x>v.x-74&&x<v.x+v.w+74&&y>v.y-130&&y<v.y+v.h+62)||townBlocks.some(b=>x>b.x-62&&x<b.x+b.w+62&&y>b.y-72&&y<b.y+b.h+56))return;
 const variant=artNoise(x,y)%7,key=`pixel-tree-16-${variant}`;if(!scene.textures.exists(key)){const t=scene.textures.createCanvas(key,192,240)!;t.context.scale(2,2);paintPixelTree(t.context,variant);t.refresh();t.setFilter(Phaser.Textures.FilterMode.NEAREST);}
 scene.add.image(x-48,y-104,key).setOrigin(0).setDisplaySize(96,120).setDepth(y+10);
}
function lamp(scene:Phaser.Scene,x:number,y:number){const g=scene.add.graphics().setDepth(y+4);g.fillStyle(0x334951,.15).fillEllipse(x+7,y+2,25,6);g.fillStyle(0x354b56).fillRect(x-4,y-56,8,60).fillRect(x-12,y-59,24,5);g.fillStyle(0x8ca09a).fillRect(x-2,y-53,2,55);g.fillStyle(0xd2c7a4).fillRect(x-1,y-53,1,55);g.fillStyle(0xb7b59b).fillRect(x-8,y-67,16,10);g.fillStyle(0xf1d79d).fillRect(x-6,y-66,12,7);g.fillStyle(0xffefbd).fillRect(x-5,y-66,5,5);g.fillStyle(0x3a5260).fillRect(x-11,y-70,22,4).fillRect(x-8,y-72,16,2).fillRect(x-7,y,14,4);}
