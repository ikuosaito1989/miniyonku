import {isPracticeCourse} from './data/practiceCourses';
import {SetupDashboard} from './SetupDashboard';
import {bodyPaints} from './data/bodyPaint';
import {isCraftPart} from './data/craftParts';
import {TutorialGuide} from './TutorialGuide';
import {TUTORIAL_PART} from './game/tutorial';
import { lazy, memo, Suspense, useMemo, useState } from 'react';
import {useShallow} from 'zustand/react/shallow';
import { parts } from './data/parts';
import { equipPart } from './game/equipment';
import { equipmentSlots, type EquipmentSlot } from './data/machine';
import { machinePerformance, surfacePerformance } from './game/driving';
import { dirtSurface } from './data/surfaces';
import { useGame } from './game/store';
import './setting.css';
import {partSummary} from './data/partStats';
import { PartDescription } from './PartDescription';
import { PartArtwork } from './PartArtwork';
import { PartCondition } from './PartCondition';
import { SaveControls } from './SaveControls';
import { equippedCondition, batteryLabel, motorFactor, motorLabel, motorWear } from './game/condition';
import {BreakInBench} from './BreakInBench';
import {SeiranLoading} from './WorldTransitionLoading';
import {useSelectedTabScroll} from './useSelectedTabScroll';

const MachinePreview=lazy(()=>import('./MachinePreview'));

function SettingViewContent(){
  const {equipment,inventory,equip,applyQuickSetup,close,units,selectedUnits,exchangeReusable,breakIn,notice,officialQualified,officialSpeedWon,officialDirtWon,location,startOfficialRace,wakabaCup,technicalCup,finalCup,zenithCup,bodyPaint,setBodyPaint}=useGame(useShallow(s=>({equipment:s.equipment,inventory:s.inventory,equip:s.equip,applyQuickSetup:s.applyQuickSetup,close:s.close,units:s.units,selectedUnits:s.selectedUnits,exchangeReusable:s.exchangeReusable,breakIn:s.breakIn,notice:s.notice,officialQualified:s.officialQualified,officialSpeedWon:s.officialSpeedWon,officialDirtWon:s.officialDirtWon,location:s.location,startOfficialRace:s.startOfficialRace,wakabaCup:s.wakabaCup,technicalCup:s.technicalCup,finalCup:s.finalCup,zenithCup:s.zenithCup,bodyPaint:s.bodyPaint,setBodyPaint:s.setBodyPaint})));
  const tutorialStage=useGame(s=>s.tutorialStage);
  const [quickSetupMessage,setQuickSetupMessage]=useState('');
  const runQuickSetup=(profile:'speed'|'offroad'|'balanced')=>{applyQuickSetup(profile);setQuickSetupMessage(profile==='speed'?'最高速型に組み替えました。':profile==='offroad'?'悪路型に組み替えました。':'バランス型に組み替えました。')};
  const [slot,setSlot]=useState<EquipmentSlot>(tutorialStage==='equip'?'gear':'motor');
  const slotTabs=useSelectedTabScroll<HTMLElement>(slot);
  const jump=(target:string)=>{
    const section=slotTabs.current?.closest('.setting-screen')?.querySelector<HTMLElement>(target);
    section?.scrollIntoView({block:'start'});
    section?.focus({preventScroll:true});
  };
  const category=equipmentSlots[slot].category;
  const freePart=category==='motor'?'motor-rescue':category==='battery'?'battery-recharge':null;
  const [cursor,setCursor]=useState<string|null>(null);
  const current=parts.find(p=>p.id===equipment[slot])!;
  const craftKind=cursor&&isCraftPart(cursor,'body')?'body':cursor&&isCraftPart(cursor,'chassis')?'chassis':null;
  const resolvedCursor=craftKind&&cursor&&!inventory[cursor]?Object.keys(inventory).find(id=>inventory[id]>0&&isCraftPart(id,craftKind))??cursor:cursor;
  const selected=parts.find(p=>p.id===resolvedCursor&&p.category===category&&(inventory[p.id]>0||p.id===freePart))??current;
  const condition=useMemo(()=>equippedCondition(equipment,units,selectedUnits),[equipment,units,selectedUnits]);
  const performance=useMemo(()=>machinePerformance(equipment,condition),[equipment,condition]);
  const previewEquipment=useMemo(()=>selected.id===equipment[slot]?equipment:equipPart(equipment,selected.id===freePart?{...inventory,[selected.id]:1}:inventory,selected.id,slot),[equipment,inventory,selected.id,freePart,slot]);
  const preview=useMemo(()=>previewEquipment===equipment?performance:machinePerformance(previewEquipment,equippedCondition(previewEquipment,units,selectedUnits)),[previewEquipment,equipment,performance,units,selectedUnits]);
  const dirt=useMemo(()=>surfacePerformance(performance,dirtSurface),[performance]),previewDirt=useMemo(()=>preview===performance?dirt:surfacePerformance(preview,dirtSurface),[preview,performance,dirt]);
  const owned=useMemo(()=>parts.filter(p=>p.category===category&&(inventory[p.id]>0||p.id===freePart)).sort((a,b)=>b.price-a.price),[category,inventory,freePart]);
  return <section className="setting-screen" role="dialog" aria-modal="true" aria-labelledby="setting-title" onKeyDown={e=>{
    if(e.key!=='Tab')return;
    const controls=Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),summary,input')).filter(c=>c.getClientRects().length);
    const first=controls[0],last=controls[controls.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
  }}>
    <header><div><small>{(location==='stadium-5'||location==='stadium-9'||location==='stadium-10'||location==='stadium-7')?'OFFICIAL / RACE PIT':'MACHINE LAB'}</small><h1 id="setting-title">マシン セッティング</h1></div>{officialQualified&&(location==='stadium-5'||location==='stadium-9'||location==='stadium-10'||location==='stadium-7')&&(location==='stadium-7'?zenithCup.results.length<1:location==='stadium-10'?finalCup.results.length<1:location==='stadium-9'?technicalCup.results.length<1:wakabaCup.results.length<2)&&<button onClick={startOfficialRace}>{location==='stadium-7'?'天頂決戦へ':location==='stadium-10'?'緑川グランプリ決勝へ':location==='stadium-9'?'第3公式大会へ':wakabaCup.results.length===1?'第2戦・オフロードへ':'第1戦・高速レースへ'}</button>}<button autoFocus onClick={close}>{location==='town'?'街に戻る':location==='library'?'図書館に戻る':isPracticeCourse(location)?'会場に戻る':(location==='stadium-5'||location==='stadium-9'||location==='stadium-10'||location==='stadium-7')?'会場に戻る':'店に戻る'}</button></header>
    <nav className="pit-links" aria-label="セッティング内の移動">
      <button onClick={()=>jump('.quick-setup')}>組み立て</button>
      <button onClick={()=>jump('.machine-monitor')}>外観・色</button>
      <button onClick={()=>jump('.setting-slot-tabs')}>部品交換</button>
      <button onClick={()=>jump('.condition-panel')}>整備</button>
      <button onClick={close}>戻る</button>
    </nav>
    <section tabIndex={-1} className="quick-setup" aria-label="かんたんセッティング"><div><h2>かんたん組み立て</h2><p>所持パーツから自動選択します。購入はせず、今の装備はいつでも戻せます。</p>{quickSetupMessage&&<p className="quick-setup-status" role="status" aria-live="polite">{quickSetupMessage}</p>}</div><div className="quick-setup-buttons"><button onClick={()=>runQuickSetup('speed')}>最高速型</button><button onClick={()=>runQuickSetup('offroad')}>悪路型</button><button onClick={()=>runQuickSetup('balanced')}>バランス型</button></div></section>
    <TutorialGuide context="setting" onSelectSlot={slot=>{setSlot(slot);setCursor(null);}}/>
    {officialQualified&&(location==='stadium-5'||location==='stadium-9'||location==='stadium-10'||location==='stadium-7')&&<p className="notice">{(location==='stadium-7'?zenithCup.results.length>=1:location==='stadium-10'?finalCup.results.length>=1:location==='stadium-9'?technicalCup.results.length>=1:wakabaCup.results.length>=2)?'この公式大会は出場済みです。再出場はできません。次の模型店・大会へ向けて整備しよう。':location==='stadium-7'?'最後の天頂決戦。縦ループのトルク、砂地の接地、着地の制振と長距離電池を揃えよう。2位以内の完走でゲームクリア。':location==='stadium-10'?'次は緑川グランプリ決勝。スパイラル・ジャンプ・連続S字に向けて旋回と着地を整えよう。2位以内であかつき模型店を開放、3位以下はゲームオーバー。一度限りの勝負です。':location==='stadium-9'?'次は連続コーナーの第3公式大会。4:1・スポンジ・低重心・ローラー・ウェイトなど、昔のパーツで旋回を整えよう。':wakabaCup.results.length===1?'次は第2戦・オフロード。第1戦の順位は記録済み。悪路用タイヤ・高トルクモーター・ダンパー・2段ローラーを準備しよう。':'次は第1戦・長距離高速舗装。軽い舗装用タイヤと高速ギア、長持ちする電池を準備しよう。ブロックタイヤは舗装で抵抗が増えます。'}</p>}
    <div className="setting-layout"><section className="setting-panel machine-specs"><dl><dt>WEIGHT</dt><dd>{(performance.mass*1000).toFixed(1)} <small>g</small></dd><dt>DRIVE FORCE</dt><dd>{performance.stallForce.toFixed(2)} <small>N</small></dd><dt>FREE SPEED</dt><dd>{(performance.freeSpeed*3.6).toFixed(1)} <small>km/h</small></dd></dl><p>装備中</p></section><nav ref={slotTabs} tabIndex={-1} className="setting-panel setting-slot-tabs" aria-label="装備する部位（横にスクロールできます）">{(Object.keys(equipmentSlots) as EquipmentSlot[]).map(c=><button key={c} aria-pressed={c===slot} onClick={()=>{setSlot(c);setCursor(null);useGame.getState().inspectTutorial(c);
        if(window.matchMedia('(pointer:coarse),(max-width:720px)').matches)jump('.setting-part-browser');}}><span>{equipmentSlots[c].label}</span><strong>{parts.find(p=>p.id===equipment[c])?.name}</strong></button>)}</nav>
      <section tabIndex={-1} className="machine-monitor setting-panel"><div className="monitor-heading">WEIGHT = {(preview.mass*1000).toFixed(1)} g <small>{selected.id===current.id?'装着中':'交換プレビュー'}</small></div><Suspense fallback={<SeiranLoading label="マシンを読み込んでいます" compact inline/>}><MachinePreview equipment={previewEquipment} bodyPaint={bodyPaint}/></Suspense><div className="monitor-caption">{equipmentSlots[slot].label}：{selected.name}</div><details className="body-paint-panel"><summary>ボディカラーを変える</summary><p>好きな色に塗り替えよう。無料で変更でき、走行性能は変わりません。</p><div className="body-paint-options"><button aria-pressed={bodyPaint===null} onClick={()=>setBodyPaint(null)}>元の色</button>{bodyPaints.map(([name,color])=><button key={name} aria-label={name} aria-pressed={bodyPaint===color} onClick={()=>setBodyPaint(color)}><span style={{backgroundColor:'#'+color.toString(16).padStart(6,'0')}}/>{name}</button>)}</div><label className="body-paint-custom">自由に色を選ぶ <input type="color" aria-label="自由に色を選ぶ" value={'#'+(bodyPaint??0xe34242).toString(16).padStart(6,'0')} onChange={event=>setBodyPaint(parseInt(event.target.value.slice(1),16))}/></label></details></section>
      <SetupDashboard current={performance} preview={preview} comparing={selected.id!==current.id}/>
      <div className="setting-part-browser"><section tabIndex={-1} className="setting-panel setting-explanation" aria-live="polite"><h2>{selected.name} の説明</h2><p className="part-comparison-guide">選べる同種パーツで比較。目印は装着中です。</p><PartDescription part={selected} peers={owned} reference={current}/></section>
      <section className="setting-panel setting-options"><h2>{equipmentSlots[slot].label} / 所持パーツ</h2><div className="part-cards">{owned.map(p=><button key={p.id} data-part-id={p.id} disabled={p.id!==freePart&&p.id!==equipment[slot]&&equipPart(equipment,inventory,p.id,slot)===equipment} className={`${selected.id===p.id?'focused':''} ${tutorialStage==='equip'&&p.id===TUTORIAL_PART?'tutorial-target':''}`} onFocus={()=>setCursor(p.id)} onMouseEnter={()=>setCursor(p.id)} onClick={()=>{if(p.id===freePart&&!inventory[p.id])exchangeReusable(p.category==='motor'?'motor':'battery');else equip(p.id,slot);setCursor(p.id);}}><PartCondition part={p} equipped={Object.values(equipment).includes(p.id)} seconds={(units[p.id]?.find(unit=>unit.id===(p.category==='motor'?selectedUnits.motor:selectedUnits.battery))??units[p.id]?.[0])?.seconds??0}/><PartArtwork part={p}/><span>{p.name}</span><span className="part-card-description">{partSummary(p)}</span><small>{equipment[slot]===p.id?'◆ 装着中':p.id!==freePart&&equipPart(equipment,inventory,p.id,slot)===equipment?'他の枠で使用中':p.id===freePart&&!inventory[p.id]?'無料で装着':'交換する'}{inventory[p.id]?` · 所持セット ${inventory[p.id]}`:''}</small></button>)}{Array.from({length:Math.max(0,5-owned.length)},(_,i)=><div className="empty-card" key={i}><span className="card-lamps"><i/><i/></span><strong>NO PART</strong><small>未所持</small></div>)}</div><p>パーツは種類ごとに1個まで所持できます。その他①〜③には異なる種類を最大3個、同時装着できます。外すときは「補助パーツなし」を選択。重量と効果はすべて加算・合成されます。所持パーツを選ぶと交換できます。ローラーは1セット所持していれば、前・中・後へ個別に装着できます。同じ種類を3か所に使うこともできます。</p></section>
      </div><section className="setting-panel setting-details" aria-live="polite"><h2>交換前後の比較</h2><dl><div><dt>総重量</dt><dd>{(performance.mass*1000).toFixed(1)} → {(preview.mass*1000).toFixed(1)} g</dd></div><div><dt>理論無負荷速度</dt><dd>{(performance.freeSpeed*3.6).toFixed(1)} → {(preview.freeSpeed*3.6).toFixed(1)} km/h</dd></div><div><dt>停止時駆動力</dt><dd>{performance.stallForce.toFixed(2)} → {preview.stallForce.toFixed(2)} N</dd></div><div><dt>舗装の旋回限界</dt><dd>{performance.lateralLimit.toFixed(1)} → {preview.lateralLimit.toFixed(1)} m/s²</dd></div><div><dt>悪路の駆動伝達率</dt><dd>{(dirt.traction*100).toFixed(0)} → {(previewDirt.traction*100).toFixed(0)} %</dd></div><div><dt>悪路の追加抵抗</dt><dd>{dirt.resistance.toFixed(3)} → {previewDirt.resistance.toFixed(3)} N</dd></div></dl><p>ひなたは砂利・砂地のダートコース。悪路の接地・抵抗と制振装備が実際の走行に影響します。こもれび・あおぞら・公式杯第1戦は舗装路です。</p><small>左：現在 / 右：選択パーツ装着時。実走速度は抵抗・コーナー・重量で変化します。</small></section>

      <section tabIndex={-1} className="setting-panel condition-panel"><h2>コンディション</h2><p>電池残量 {batteryLabel(equipment.battery,condition.batterySeconds)} ／ モーター：{motorLabel(condition.motorSeconds,equipment.motor)}・性能 {(motorFactor(condition.motorSeconds,equipment.motor)*100).toFixed(1)}%・摩耗 {(motorWear(condition.motorSeconds,equipment.motor)*100).toFixed(1)}%</p><p>ブレークインは約60秒でピーク。60〜180秒は好調を維持し、それ以降は摩耗します。レース・ブレークインの使用時間を個体別に引き継ぎます。</p>
        <p>全パーツは種類ごとに1個まで所持できます。モーター・電池は作業台で付け替えられます。同じ種類を再購入するとその種類だけ新品に交換します。他の種類のブレークイン状態・摩耗・電池残量は保持します。</p>
        <div className="condition-units"><h3>無料の救済パーツへの交換</h3><p>モーター・電池ともに他の種類を残したまま装着します。リユースモーターは低出力・消耗なし、リチウムセルは出力95%・残量固定です。</p><button disabled={equipment.motor==='motor-rescue'} onClick={()=>exchangeReusable('motor')}>無料リユースモーターを装着（他のモーターは保持）</button><button disabled={equipment.battery==='battery-recharge'} onClick={()=>exchangeReusable('battery')}>無料リチウムセルを装着（他の電池は保持）</button></div>
        <BreakInBench seconds={condition.motorSeconds} factor={motorFactor(condition.motorSeconds,equipment.motor)} disabled={parts.find(part=>part.id===equipment.motor)?.specs.wear===0} onBreakIn={breakIn} notice={notice}/><small>新品購入時は使用時間0秒で自動装着。同種だけ交換し、他の種類のブレークイン状態・摩耗・電池残量は保持します。変更はこのブラウザへ自動保存されます。</small>
      </section>
    </div><footer>装備は交換時に即時反映されます。次のレースはこのセッティングで走行します。<SaveControls/></footer>
  </section>;
}
export const SettingView=memo(SettingViewContent);
