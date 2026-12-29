import {useDisplay} from './game/preferences';
import {tutorialActive} from './game/tutorial';
import {queueOnlineRecord,useOnlineStatus} from './game/onlineLeaderboard';
import {raceSubmission} from './game/onlineRecords';
import {isPracticeCourse} from './data/practiceCourses';
import {isRecordEquipmentEligible} from './game/timeRecords';
import {yuunagiTimeLimit} from './data/yuunagiCircuit';
import { CupScore } from './CupScore';
import {cupComplete,cupPlayerPlace} from './game/cup';
import { raceIntroDuration, raceIntroAt, courseIntroduction } from './game/raceIntro';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useGame } from './game/store';
import { TrialRenderer } from './game/TrialRenderer';
import { defaultRaceZoom, raceZoomSteps } from './data/raceCamera';
import { canViewRaceResults, countdownNumber, createRaceState, officialTime, rankRacers } from './game/race';
import { getCircuitTrack } from './data/circuit';
import { officialRace, officialRounds } from './data/officialRace';
import { currentShop, modelShops } from './data/world';
import './trial.css';
import { createFinishPresentation } from './game/finishPresentation';
import { equippedCondition, batteryLabel, motorFactor } from './game/condition';
import { RaceRanking } from './RaceRanking';
import { nextShopRace } from './data/shopHints';
import { AudioControls } from './GameAudio';
import { useAudioSettings } from './game/audioSettings';
import starterPortrait from './assets/portraits/starter-pop.webp';
import { prizesForCircuit } from './data/economy';
import { SeiranLoading } from './WorldTransitionLoading';

function clock(seconds:number,roundUp=false){
  const centiseconds=roundUp?Math.ceil(seconds*100-1e-7):Math.floor(seconds*100);
  return `${String(Math.floor(centiseconds/6000)).padStart(2,'0')}:${String(Math.floor(centiseconds/100)%60).padStart(2,'0')}.${String(centiseconds%100).padStart(2,'0')}`;
}

function StarterPortrait(){
  return <img className="starter-portrait" src={starterPortrait} alt="" decoding="async" aria-hidden="true"/>;
}

export default function TrialView(){
  const host=useRef<HTMLDivElement>(null);
  const renderer=useRef<TrialRenderer|null>(null);
  const skippedRace=useRef(false);
  const equipment=useGame(s=>s.equipment);
  const close=useGame(s=>s.close);
  const courseIntroPreview=useGame(s=>s.courseIntroPreview),closeCourseIntroPreview=useGame(s=>s.closeCourseIntroPreview);
  const tutorialStage=useGame(s=>s.tutorialStage);
  const prize=useGame(s=>s.lastPrize);
  const money=useGame(s=>s.money);
  const qualificationNotice=useGame(s=>s.qualificationNotice);
  const legendChallenge=useGame(s=>s.legendChallengeActive);
  const villainChallenge=useGame(s=>s.villainChallengeActive),thirdShopNotice=useGame(s=>s.thirdShopNotice);
  const aozoraWon=useGame(s=>s.aozoraWon),villainDefeated=useGame(s=>s.villainDefeated);
  const officialChallenge=useGame(s=>s.officialChallengeActive),officialQualificationNotice=useGame(s=>s.officialQualificationNotice);
  const online=useGame(s=>s.onlineChallenge),mob=useGame(s=>s.mobChallenge),raceChoice=useGame(s=>s.raceChoiceCircuit),exhibition=!!online||!!mob;
  const replay=useGame(s=>s.officialReplayActive),recordEligible=isRecordEquipmentEligible(equipment);
  const cheatUsed=useGame(s=>s.cheatUsed);
  const challenge=online||replay?'time-attack' as const:officialChallenge?'official' as const:legendChallenge?true:villainChallenge?'villain' as const:false;
  const outdoor=useGame(s=>s.outdoorCourse);
  const location=useGame(s=>s.location),noRewards=!!online||!!mob&&location.startsWith('stadium-'),shop=courseIntroPreview&&isPracticeCourse(courseIntroPreview)?modelShops[courseIntroPreview]:outdoor?modelShops[outdoor]:officialChallenge?modelShops.hinata:currentShop(location);
  const officialRound=useGame(s=>s.officialRound),wakabaCup=useGame(s=>s.wakabaCup),technicalCup=useGame(s=>s.technicalCup),finalCup=useGame(s=>s.finalCup),zenithCup=useGame(s=>s.zenithCup),gameOver=useGame(s=>s.gameOver),thirdQualified=useGame(s=>s.thirdOfficialQualified);
  const grandprix=location==='stadium-10',zenith=location==='stadium-7';
  const cup=zenith?zenithCup:grandprix?finalCup:location==='stadium-9'?technicalCup:wakabaCup,kind=zenith?'zenith' as const:grandprix?'final' as const:location==='stadium-9'?'technical' as const:'wakaba' as const;
  const circuitId=courseIntroPreview??online?.circuitId??mob??(officialChallenge?officialRounds[officialRound].circuitId:shop.circuitId);
  const raceName=online?'オンライン上位装備との対戦':mob?'CPUとの対戦':officialChallenge?(zenith?officialRounds.zenith.name:grandprix?officialRounds.final.name:location==='stadium-9'?officialRounds.technical.name:`${officialRace.name}・${officialRounds[officialRound].name}`):'';
  const timeTrial=circuitId==='trail'&&!exhibition,finalQualified=useGame(s=>s.finalQualified),bestTime=useGame(s=>s.yuunagiBestTime);
  const pointToPoint=getCircuitTrack(circuitId).open;
  const raceClock=(seconds:number)=>clock(seconds,timeTrial);
  const prizes=prizesForCircuit(circuitId);
  const {circuit,circuitLength,sampleLanePath}=getCircuitTrack(circuitId);
  const [state,setState]=useState(()=>createRaceState(equipment,useGame.getState().raceSeed,undefined,challenge,circuitId,useGame.getState().bodyPaint,useGame.getState().playerName||undefined));
  const [intro,setIntro]=useState(()=>raceIntroAt(0));
  const introducing=intro.stage!=='done';
  const introduction=courseIntroduction(circuitId,officialChallenge);
  const [finish,setFinish]=useState(createFinishPresentation);
  const showSpeed=useDisplay(s=>s.showSpeed);
  const [cameraZoom,setCameraZoom]=useState(defaultRaceZoom);
  const [rendererReady,setRendererReady]=useState(false);
  const lastFollowZoom=useRef(defaultRaceZoom);
  const overview=cameraZoom===0;
  const [error,setError]=useState('');
  const onlineMessage=useOnlineStatus(s=>s.message);
  const [skipped,setSkipped]=useState(false);

  useEffect(()=>{
    setRendererReady(false);
    skippedRace.current=false;
    lastFollowZoom.current=defaultRaceZoom;
    const stored=useGame.getState();
    const condition=equippedCondition(equipment,stored.units,stored.selectedUnits);
    setState(createRaceState(equipment,stored.raceSeed,condition,challenge,circuitId,stored.bodyPaint,stored.playerName||undefined));setFinish(createFinishPresentation());setError('');setCameraZoom(defaultRaceZoom);setIntro(raceIntroAt(0));
    const raceAttempt=useGame.getState().raceAttempt;
    let submitted=false;
    let secondFrame=0;
    const firstFrame=requestAnimationFrame(()=>{secondFrame=requestAnimationFrame(()=>{
      try{renderer.current=new TrialRenderer(host.current!,equipment,race=>{
        useGame.getState().settleRace(raceAttempt,race);
        if(!submitted&&race.racers.find(r=>r.id==='player')?.driving.status==='finished'){
          submitted=true;
          const current=useGame.getState(),record=raceSubmission(race,current.playerName,skippedRace.current);
          if(record&&!current.eventReplay&&!tutorialActive(current.tutorialStage))void queueOnlineRecord(record);
          else useOnlineStatus.setState({message:skippedRace.current?'裏技でスキップしたレースはオンライン登録対象外です。':tutorialActive(current.tutorialStage)?'チュートリアル中はオンライン登録対象外です。':'星皇装備、または対象外の記録のためオンライン登録しません。'});
        }
        setState(race);
      },setFinish,condition,stored.raceSeed,challenge,circuitId,setIntro,stored.bodyPaint,online?.records??null,!!mob,stored.playerName||undefined);
      const instance=renderer.current;
      const audio=useAudioSettings.getState();instance.setSound(audio.enabled,audio.volume);
      void instance.ready.then(()=>{if(renderer.current===instance){
        if(!courseIntroPreview&&useDisplay.getState().skipIntro)instance.skipIntro();
        setRendererReady(true);
      }}).catch(()=>{
        if(renderer.current!==instance)return;
        instance.dispose();renderer.current=null;setError('3D表示を開始できませんでした。WebGL対応ブラウザで再試行してください。');setRendererReady(true);
      });}
      catch{setError('3D表示を開始できませんでした。WebGL対応ブラウザで再試行してください。');setRendererReady(true);}
    });});
    return()=>{cancelAnimationFrame(firstFrame);cancelAnimationFrame(secondFrame);renderer.current?.dispose();renderer.current=null;};
  },[equipment,challenge,circuitId,online,mob]);
  useEffect(()=>useAudioSettings.subscribe((state,previous)=>{
    if(state.enabled!==previous.enabled||state.volume!==previous.volume)renderer.current?.setSound(state.enabled,state.volume);
  }),[]);

  const requestClose=useCallback(()=>{
    if(courseIntroPreview){closeCourseIntroPreview();return;}
    if(!error&&state.phase!=='finished'&&!window.confirm(`レースを終了して${exhibition?(raceChoice?'対戦相手の選択':'コース記録'):outdoor?'街':officialChallenge||isPracticeCourse(location)?'会場':'模型店'}に戻りますか？\n${officialChallenge&&!replay?'公式戦は一度限りです。このレースは棄権として記録され、やり直せません。':'途中で戻ると、このレースの賞金は受け取れません。'}`))return;
    close();
  },[close,error,state.phase,officialChallenge,replay,exhibition,raceChoice,outdoor,location,courseIntroPreview,closeCourseIntroPreview]);
  const skipIntro=useCallback(()=>renderer.current?.skipIntro(),[]);
  const replayIntro=useCallback(()=>renderer.current?.replayIntro(),[]);
  const start=useCallback(()=>renderer.current?.start(),[]);
  const showRaceResults=useCallback(()=>renderer.current?.showResults(true),[]);
  const skipRace=useCallback(()=>{skippedRace.current=true;setSkipped(true);renderer.current?.skipRace();},[]);
  const adjustZoom=(delta:number)=>{
    const next=Math.max(0,Math.min(raceZoomSteps-1,cameraZoom+delta));
    if(next>0)lastFollowZoom.current=next;
    setCameraZoom(next);
    renderer.current?.setCameraZoom(next);
  };
  useEffect(()=>{
    const handleKey=(event:KeyboardEvent)=>{
      if(courseIntroPreview){if(event.key==='Escape'){event.preventDefault();requestClose();}return;}
      if(event.key==='Escape'){event.preventDefault();if(!event.repeat)requestClose();return;}
      if(event.target instanceof Element&&event.target.closest('[data-audio-controls]'))return;
      if(event.repeat&&['KeyZ','Enter','Space'].includes(event.code)){event.preventDefault();return;}
      if(error)return;
      if(event.target instanceof HTMLButtonElement&&event.code!=='KeyZ')return;
      if(canViewRaceResults(state)&&finish.stage!=='results'&&['KeyZ','Enter','Space'].includes(event.code)){
        event.preventDefault();showRaceResults();return;
      }
      if(state.phase==='finished'||(state.phase!=='ready'&&state.playerStartOffset!==null))return;
      if(['KeyZ','Enter','Space'].includes(event.code)){event.preventDefault();start();}
    };
    window.addEventListener('keydown',handleKey);
    return()=>window.removeEventListener('keydown',handleKey);
  },[state.phase,state.playerStartOffset,state.racers,finish.stage,error,start,showRaceResults,requestClose,courseIntroPreview]);

  const ready=state.phase==='ready';
  const counting=state.phase==='countdown';
  const finished=state.phase==='finished';
  const player=state.racers.find(r=>r.id==='player')!;
  const driving=player.driving;
  const waitingForLaunch=!ready&&!finished&&state.playerStartOffset===null&&driving.status==='ready';
  const waitingForGo=state.phase==='running'&&waitingForLaunch;
  const playerTime=officialTime(state,player);
  const penaltyText=state.falseStartPenalty>0?`フライング加算 +${state.falseStartPenalty.toFixed(2)}秒`:'';
  const playerPath=sampleLanePath(driving.distance,player.lane);
  const standings=rankRacers(state);
  const position=standings.findIndex(r=>r.id==='player')+1;
  const showResults=finish.stage==='results',showTally=finish.stage==='tally';
  const canViewResults=canViewRaceResults(state)&&!showResults&&!error;
  const lastArrival=finish.arrivals.at(-1);
  const lastFinisher=state.racers.find(r=>r.id===lastArrival?.id);
  const firstFinisher=state.racers.find(r=>r.id===finish.arrivals[0]?.id);
  const winner=standings.find(r=>r.driving.status==='finished');
  const recentGoal=lastArrival&&lastArrival.age<1.8;
  const message=error||(courseIntroPreview?(introducing?'コース紹介を表示しています。この表示からレースは始まりません。':'紹介をもう一度見るか、掲示板へ戻れます。'):tutorialStage==='racing'&&ready&&!introducing?'まずは「カウント開始」。3カウントのあと、GOが出たら「発進」を押そう！':introducing?'レース場を紹介します。紹介の後は、カウント開始を押すまで発進しません。':showTally?'全マシンの走行が終了！ フライング加算も含めて、公式記録を集計しています。':
    showResults?(timeTrial?(driving.status==='finished'?(playerTime<=yuunagiTimeLimit?'規定40秒をクリア！ 第4公式大会・緑川グランプリの出場権を獲得！':'40秒を超えたよ。セッティングを変えて何度でも再挑戦しよう。'):'今回は完走できなかったよ。旋回とジャンプ着地を見直して再挑戦しよう。'):legendChallenge?'伝説の2人は異次元の速さ！ 背中が遠い……この悔しさを次の挑戦につなげよう。':villainChallenge?(position===1&&driving.status==='finished'?'黒岩 豪に勝利！ ひなた模型店への紹介状を手に入れた。模型店に戻って黒岩の話を聞こう。':'黒岩 豪との勝負は敗北。店内の黒岩に話しかければ、準備して再挑戦できるよ。'):driving.status==='out'?(driving.stopReason==='retired'?'レースを終了しました。未完走のためリタイアです。':driving.stopReason==='lapped'?'周回遅れでリタイア。セッティングを見直して挑戦しよう！':driving.stopReason==='loop'?'縦ループを登り切れずバック。トルクとギアを見直そう。':driving.stopReason==='climb'?'坂を登れずバック。トルク・ギア・車体重量を見直そう。':driving.stopReason==='blocked'?'マシンが進めず停止。電池・駆動力・路面に合うタイヤを見直そう。':driving.stopReason==='overspeed'?'スピード超過でコースアウト。最高速と安定性を見直そう。':driving.stopReason==='battery'?'今回は電池切れ。電池を交換しよう！':'今回はコースアウト。次は完走を目指そう！'):`最終結果！ あなたは ${position}位。公式記録は ${raceClock(playerTime)}${penaltyText?`（${penaltyText}込み）`:''}。`):
    ready?'画面をタップでカウント開始 → GOで再タップして発進！':
    counting?(state.falseStartPenalty>0?`${penaltyText}。GOより早く発進した分を記録に加えるよ。`:`${countdownNumber(state)}…… GOまで待とう。今押すとフライングだよ！`):
    canViewResults&&driving.status==='ready'?'先頭がゴール！「レースを終了」で結果へ進めるよ。':
    waitingForGo?'GO！ 画面のどこでもタップして発進！':
    driving.status==='finished'?`ゴール！ 記録は ${raceClock(playerTime)}。画面をタップすると結果を見られます。`:
    driving.status==='out'?`${driving.stopReason==='lapped'?'周回遅れでリタイア。':driving.stopReason==='battery'?'電池切れで停止。':driving.stopReason==='loop'?'縦ループを登れずバック。':driving.stopReason==='climb'?'坂を登れずバック。':driving.stopReason==='blocked'?'進めず停止。':driving.stopReason==='overspeed'?'スピード超過でコースアウト！':'コースアウト！'}「レースを終了」で結果へ進めるよ。`:
    canViewResults?'先頭がゴール！「レースを終了」で今の走行を終えて結果へ進めるよ。':
    recentGoal?`${lastFinisher?.name}、ゴールイン！ 公式タイム ${raceClock(officialTime(state,lastFinisher!))}。${state.falseStartPenalty>0?'最終順位は加算後のタイムで決まります。':''}`:
    finished?'全車のゴールを確認！ まもなく最終結果を発表します。':
    finish.stage==='approach'?'いよいよ最終ストレート！ 先頭のマシンがゴールへ飛び込んでくる！':
    state.time<2?'スタート！ GOからの反応時間も記録に含まれるよ。':timeTrial?`ゴールまで残り${Math.max(0,circuitLength-driving.distance).toFixed(0)}m。規定40秒以内を目指そう！`:playerPath.changing?`レーンチェンジ！ ${playerPath.from+1}コースから ${playerPath.to+1}コースへ。５周で全レーンを走るよ。`:`あなたは現在 ${position}位！ 自分のマシンの上の黄色い印が目印だよ。`);

  return <section className="trial retro-race" data-course-preview={courseIntroPreview?'true':undefined} data-camera={overview?'overview':'broadcast'} data-time-trial={timeTrial||replay} aria-label={courseIntroPreview?'コース紹介':mob?'CPUとの対戦':noRewards?(online?'オンライン対戦・賞金なし':'CPU対戦・賞金なし'):legendChallenge?'レジェンド挑戦レース':villainChallenge?'黒岩 豪との挑戦レース':replay?'公式コースのタイムアタック':timeTrial?'一本道タイムアタック':'5台の3Dレース'} data-phase={introducing?'introduction':state.phase} data-intro-stage={intro.stage} data-finish-stage={finish.stage} onClick={event=>{
    if(courseIntroPreview)return;
    // 操作ボタン自身の処理と二重発火させない。カメラ・音・退出も発進しない。
    if(event.target instanceof Element&&event.target.closest('button,a,input,select,textarea,[data-audio-controls]'))return;
    if(canViewResults)showRaceResults();
    else if(!error&&(ready||waitingForLaunch))start();
  }}>
    <header className="race-header"><h2>{exhibition?raceName:officialChallenge?raceName:legendChallenge?'レジェンド挑戦':villainChallenge?'黒岩 豪からの挑戦':circuit.name}<span>{exhibition?`${state.racers.length}台・${online?'オンライン上位装備との対戦':'CPUとの対戦'}`:replay?'公式コース・1台タイムアタック':timeTrial?'一本道・1台タイムアタック':pointToPoint?'一本道・5台レース':`${circuit.lanes}レーン・${circuit.laps}周レース`}</span></h2><nav aria-label="レース操作">
      <AudioControls/>
      <div className="race-zoom-controls" role="group" aria-label="レース画面の拡大率"><button aria-label="縮小" disabled={introducing||cameraZoom===0} onClick={()=>adjustZoom(-1)}>−</button><button className="race-view-toggle" disabled={introducing} aria-label={overview?'追従視点に戻す':'コース全景に切り替え'} onClick={()=>adjustZoom(overview?lastFollowZoom.current:-cameraZoom)}>{overview?'追従':<>全景<small>{cameraZoom+1}/{raceZoomSteps}</small></>}</button><button aria-label="拡大" disabled={introducing||cameraZoom===raceZoomSteps-1} onClick={()=>adjustZoom(1)}>＋</button></div>
      <button onClick={requestClose}>{courseIntroPreview?'掲示板へ戻る':exhibition?(raceChoice?'相手選択へ':'記録へ'):outdoor?'街へ':officialChallenge||isPracticeCourse(location)?'会場へ':'模型店へ'}</button>
    </nav></header>
    {!courseIntroPreview&&!introducing&&(online?<RaceRanking race={state}/>:replay?<div className="time-trial-target"><span>クリア後・タイムアタック</span><span>{recordEligible?'記録対象：星皇なし':'星皇装着・記録対象外'}</span></div>:timeTrial?<div className="time-trial-target"><span>規定 <strong>{yuunagiTimeLimit.toFixed(2)}秒以内</strong></span><span>{bestTime!==null?`自己ベスト ${(Math.ceil(bestTime*100-1e-7)/100).toFixed(2)}秒`:'初挑戦'}</span><span>{finalQualified?'出場権獲得済み':'クリアで第4大会出場権'}</span></div>:<RaceRanking race={state}/>)}
    <div className="race-viewport">
      <div className="trial-canvas" ref={host}/>
      {!rendererReady&&!error&&<SeiranLoading label="3Dコースを準備しています" compact/>}
      <div className="race-scanlines"/>
      {introducing&&!error&&<section className={`race-intro race-intro-${intro.stage}`} aria-label="レース場紹介">
        <div className="race-intro-heading"><span>COURSE INTRODUCTION</span><p>{exhibition?raceName:officialChallenge?raceName:shop.name}</p><h2>{introduction.name}</h2></div>
        <div className="race-intro-caption" key={intro.stage}><span>{intro.stage==='overview'?'コース全景':intro.stage==='tour'?'コースの見どころ':'スターティンググリッド'}</span><p>{intro.stage==='overview'?`${exhibition?`${state.racers.length}台・${online?'オンライン上位装備との対戦':'CPUとの対戦'}`:replay?'公式コース・1台タイムアタック':timeTrial?'一本道・1台タイムアタック':pointToPoint?'一本道・5台レース':`${introduction.lanes}レーン・${introduction.laps}周`} ／ 全長 約${introduction.distance}m`:intro.stage==='tour'?introduction.feature:introduction.advice}</p><small>{introduction.surface} ／ {pointToPoint?'全長':'1周'} 約{introduction.lapLength}m ／ {noRewards?(online?'オンライン対戦・賞金なし':'CPU対戦・賞金なし'):legendChallenge?'特別レース・賞金なし':`${timeTrial?'完走賞':'1位賞金'} ${introduction.winnerPrize.toLocaleString('ja-JP')}円`}</small></div>
        {!courseIntroPreview&&<button className="race-intro-skip" onClick={skipIntro}>紹介をスキップ</button>}
        <div className="race-intro-progress" aria-hidden="true"><i style={{transform:`scaleX(${intro.age/raceIntroDuration})`}}/></div>
      </section>}
      {!introducing&&!error&&!showTally&&!showResults&&<><div className="race-condition">電池 {batteryLabel(player.equipment.battery,player.performance.batterySeconds+driving.time)} ／ モーター {(motorFactor(player.performance.motorSeconds+driving.time,player.equipment.motor)*100).toFixed(1)}%</div>
        <div className="race-lane">{playerPath.changing?`${playerPath.from+1} → ${playerPath.to+1}`:playerPath.lane+1}コース <span>あなた・{playerPath.changing?'レーンチェンジ中':timeTrial?'タイムアタック':zenith?'天頂決戦':grandprix?'グランプリ決勝':circuitId==='forge'?'最強たちとの試走':'入門マシン'}</span></div>
        {ready&&!overview&&<div className="race-start-mark" aria-hidden="true">READY</div>}
        {counting&&<div className="race-countdown" aria-label={`スタートまで ${countdownNumber(state)}`} key={countdownNumber(state)}>{countdownNumber(state)}</div>}
        {state.phase==='running'&&(state.time<1||waitingForGo)&&<div className="race-go" aria-hidden="true">GO!</div>}
        {penaltyText&&<div className="race-penalty" role="note">{penaltyText}</div>}
        {recentGoal&&<div className="race-goal-in">GOAL IN! <span>{lastFinisher?.name}</span></div>}
        <div className="race-timing" aria-label="走行状況">{firstFinisher?<><span>TIME <b>{raceClock(playerTime)}</b></span><span>{timeTrial?'規定':finished?'WINNER':'先着TIME'} <b>{raceClock(timeTrial?yuunagiTimeLimit:officialTime(state,finished?winner!:firstFinisher))}</b></span></>:<><span>POS <b>{ready||counting?'—':position} / {state.racers.length}</b></span><span>{pointToPoint?'残り':'LAP'} <b>{pointToPoint?`${Math.max(0,circuitLength-driving.distance).toFixed(0)}m`:`${Math.min(circuit.laps,Math.floor(driving.distance/circuitLength)+1)} / ${circuit.laps}`}</b></span><span>TIME <b>{raceClock(playerTime)}</b></span>{showSpeed&&<span className="race-speed"><b>{(driving.speed*3.6).toFixed(1)}</b> km/h</span>}</>}</div>
      </>}
      {showTally&&<section className="race-tally" aria-label="記録集計中"><span>セイラン</span><h3>レース記録を集計中…</h3><p>公式タイムで最終順位を確定します</p></section>}
      {showResults&&<section className="race-results" aria-label="レース最終結果"><p className="result-eyebrow">{officialChallenge?(zenith?'天頂決戦・ゼニス・クラウン':grandprix?'緑川グランプリ決勝会場':location==='stadium-9'?'星空公式レース会場':'若葉公式レース会場'):shop.name}</p><h3>{officialChallenge?raceName:circuit.name} <span>レース結果</span></h3>
        {winner&&<p className="result-winner">{timeTrial?'TIME ATTACK':'WINNER'} <strong>{winner.name}</strong> <b>{raceClock(officialTime(state,winner))}</b></p>}
        <table><thead><tr><th>{timeTrial?'判定':'順位'}</th><th>マシン</th><th>スタート</th><th>公式タイム</th></tr></thead><tbody>{standings.map((r,i)=><tr key={r.id} className={r.id==='player'?'result-player':''}><td style={{whiteSpace:'nowrap'}}>{r.driving.status==='out'?'—':timeTrial?officialTime(state,r)<=yuunagiTimeLimit?'クリア':'超過':i+1}</td><td><i style={{backgroundColor:`#${r.color.toString(16).padStart(6,'0')}`}}/>{r.name}</td><td>{r.lane+1}コース</td><td>{r.driving.status==='out'?(r.driving.stopReason==='retired'?'未完走':r.driving.stopReason==='lapped'?'周回遅れ':r.driving.stopReason==='battery'?'BATTERY EMPTY':'COURSE OUT'):raceClock(officialTime(state,r))}</td></tr>)}</tbody></table>
        {skipped&&<p className="result-note" role="status">裏技モードでレースをスキップしました。</p>}
        <p className="result-note" role="status">{recordEligible?'星皇なしの完走は歴代タイムの記録対象です。':'星皇シリーズ装着：この走行は歴代タイムに記録されません。'}{replay?' クリア後の再走なので、大会結果・クリア状態は変わりません。':''}</p>
        {driving.status==='finished'&&<p className="result-note" role="status">{onlineMessage}</p>}
        <p className="result-note">{penaltyText?`${penaltyText}を公式タイムに反映済み`:'公式タイムにはGO後の反応時間を含みます'}</p>
        <p className="result-note" role="status">{noRewards?(online?'オンライン対戦・賞金なし':'CPU対戦・賞金なし'):legendChallenge?'特別レースのため賞金はありません。':prize>0?`${!timeTrial&&winner?.id==='player'?'優勝賞金':'完走賞'} +${prize}円！`:'今回の賞金はありません。'} 所持金 {money.toLocaleString('ja-JP')}円</p>
        {timeTrial&&<p className="result-note" role="status">{driving.status==='finished'&&playerTime<=yuunagiTimeLimit?'規定40秒クリア！ 第4公式大会・緑川グランプリの出場権を獲得しました。街の緑川グランプリ決勝会場へ向かいましょう。':driving.status==='finished'?'規定タイムを超えました。装備を変えて再挑戦できます。':'完走できませんでした。再挑戦できます。'}{bestTime!==null?` 自己ベスト ${(Math.ceil(bestTime*100-1e-7)/100).toFixed(2)}秒。`:''}</p>}
        {legendChallenge&&<p className="result-note" role="status">風見 怜と火野 岳が圧倒的な走りを披露した。次こそ追いつこう！</p>}
        {officialQualificationNotice&&<p className="result-note" role="status">ひなた初優勝！ 若葉公式ダート杯の出場権を獲得しました。街の若葉レース場へ向かおう。</p>}
        {!exhibition&&circuitId==='forge'&&<p className="result-note" role="status">あかつきの試走 {Math.min(5,useGame.getState().akatsukiRaceCount)} / 5回。{useGame.getState().zenithQualified?'天頂決戦・ゼニス・クラウンの出場権を獲得！ 街の会場へ向かおう。':'勝敗に関係なく、結果まで5回走れば最後の出場権を獲得。'}</p>}
        {officialChallenge&&!replay&&<><CupScore cup={cup} kind={kind}/><p className="result-note" role="status">{cupComplete(cup,kind)?gameOver?`総合${cupPlayerPlace(cup)}位。${grandprix||zenith?'2位以内の完走':'3位以内'}に届かずゲームオーバーです。`:kind==='zenith'?`天頂決戦・${cupPlayerPlace(cup)}位！ ゲームクリア！ すべての難所と強豪を越えた！`:kind==='final'?`緑川グランプリ・${cupPlayerPlace(cup)}位！ あかつき模型店が開放！ 次は最上位パーツを揃え、5回の試走で天頂決戦の出場権を目指そう。`:kind==='wakaba'?`総合${cupPlayerPlace(cup)}位！ わかば模型店が開放されました。${thirdQualified?'全4大会の第3公式大会・星空テクニカル杯の出場権を獲得！':'わかば模型店で優勝すると第3公式大会の出場権を獲得できます。'}`:`星空テクニカル杯・${cupPlayerPlace(cup)===1?'優勝':'入賞'}！ 街のゆうなぎ模型店が開放されました。一本道40秒チャレンジへ進もう。`:`第1戦を記録しました。ピットで装備を変更して第2戦へ。第1戦の再走はできません。`}</p></>}
        {!exhibition&&shop.id==='wakaba'&&thirdQualified&&!officialChallenge&&<p className="result-note" role="status">第3公式大会・星空テクニカル杯の出場権を獲得！ 街の星空レース場へ進もう。</p>}
        {qualificationNotice&&<p className="result-note" role="status">初優勝！ {nextShopRace.shopName}のレース参加資格を獲得！ 店に戻り、訪ねてきた最強兄弟と特別レースを走ろう。その後、出口から街へ進めます。</p>}
        {qualificationNotice&&<p className="result-note" role="status">最強兄弟が挑戦を待っています。特別レースを終えると、博士からセイランボディを受け取れます。</p>}
        {shop.id==='aozora'&&aozoraWon&&!villainChallenge&&!villainDefeated&&<p className="result-note" role="status">あおぞらの優勝者に、黒岩 豪から挑戦状！ 模型店へ戻って話を聞こう。</p>}
        {thirdShopNotice&&<p className="result-note" role="status">黒岩 豪を撃破！ ひなた模型店が解放されました。町に出て、あおぞら模型店の右隣へ進もう。</p>}
      </section>}
    </div>
    <footer className="race-message">
      <div className="race-speaker"><StarterPortrait/><span>コース係</span></div>
      <div className="race-commentary"><p className="race-phase">{courseIntroPreview?'コース紹介':error?'表示エラー':introducing?'レース場紹介':showResults?'最終結果':showTally?'記録集計中':ready?'スタート待機':counting?'スタートまで':waitingForGo?'GO・発進操作待ち':finish.stage==='finish'?'ゴールイン':finish.stage==='approach'?'最終ストレート':'レース中'}</p><p role="status" aria-live="polite">{message}</p><small>{courseIntroPreview?introducing?'紹介を見終わると掲示板へ戻ります':'「紹介をもう一度見る」で再表示':introducing?'「紹介をスキップ」で先へ進む':canViewResults?'画面タップで結果を見る':ready?'「カウント開始」で３カウント開始':waitingForLaunch?'「発進」でスタート。GO前の発進は残り秒数を加算。':finished?noRewards?(online?'オンライン対戦・賞金なし':'CPU対戦・賞金なし'):legendChallenge?'特別レース・賞金なし':`参加費なし・${timeTrial?'完走賞':'優勝'}${prizes[0].toLocaleString('ja-JP')}円${timeTrial?'・40秒以内で大会出場権':'／2〜5位も完走賞'}${prize>0?'（受取済み）':''}`:penaltyText||'走行は自動です。'}</small></div>
      <div className="race-commands">
        {!courseIntroPreview&&cheatUsed&&!exhibition&&!finished&&!error&&<button className="race-skip-cheat" onClick={skipRace}>裏技でレースをスキップ</button>}
        {courseIntroPreview&&!introducing&&!error?<button className="race-start-button" onClick={replayIntro}>紹介をもう一度見る</button>:null}
        {!courseIntroPreview&&ready&&!introducing&&!error?<button className="race-start-button" onClick={start}>▶ カウント開始</button>:null}
        {!courseIntroPreview&&waitingForLaunch&&!canViewResults&&!error&&<button className="race-start-button" onClick={start}>{counting?'▶ 発進（早出）':'▶ GO！ 発進'}</button>}
        {canViewResults&&<button className="race-start-button" onClick={showRaceResults}>{driving.status!=='finished'?'▶ レースを終了':'▶ 結果を見る'}</button>}
        {(showResults||error)&&<button onClick={requestClose}>{gameOver?'ゲームオーバーへ':outdoor?'街へ戻る':officialChallenge||isPracticeCourse(location)?'会場へ戻る':'模型店へ戻る'}</button>}
        {!ready&&!finished&&!waitingForLaunch&&!canViewResults&&!error&&<span className="race-running">走行中<span>●</span></span>}
      </div>
    </footer>
  </section>;
}
