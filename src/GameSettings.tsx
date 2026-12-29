import {setOnlineDisplayName} from './game/onlineLeaderboard';
import {tutorialActive} from './game/tutorial';
import { useRef, useState } from 'react';
import { SaveControls } from './SaveControls';
import {SoundMixer} from './GameAudio';
import {PitIcon} from './PitIcon';
import {useDisplay} from './game/preferences';
import {PlayerPortrait} from './PlayerPortrait';
import { resetSave, useSaveStatus } from './game/persistence';
import { useGame } from './game/store';
import './game-settings.css';
import {formatPlayTime} from './game/playTime';
import { currentMission, missionNextAction } from './game/mission';
const yen=(value:number)=>value.toLocaleString('ja-JP');

const sections=[
  ['sound','音・表示'],['player','プレイヤー'],['book','遊び方'],['save','セーブ']
] as const;
const options=[
  ['largeText','会話の文字を大きく'],
  ['reduceMotion','演出の動きを抑える'],
  ['skipIntro','レース前のコース紹介を省略'],
  ['showSpeed','走行中の速度を表示'],
] as const;

export function GameSettings(){
  const [tab,setTab]=useState<typeof sections[number][0]>('sound');
  const display=useDisplay();
  const close=useGame(s=>s.close),money=useGame(s=>s.money),points=useGame(s=>s.proficiencyPoints);
  const openCheat=useGame(s=>s.openCheat);
  const state=useGame(),mission=currentMission(state);
  const nextGoal=missionNextAction(state,mission);
  const secretTaps=useRef<{count:number;at:number}>({count:0,at:0});
  const tapSystemMark=()=>{
    const now=performance.now();
    secretTaps.current=now-secretTaps.current.at<2200?{count:secretTaps.current.count+1,at:now}:{count:1,at:now};
    if(secretTaps.current.count>=7){secretTaps.current={count:0,at:0};openCheat(true);}
  };
  const [name,setName]=useState(state.playerName||'朝倉 湊');
  const {phase}=useSaveStatus();const [confirm,setConfirm]=useState(false),[working,setWorking]=useState(false),[message,setMessage]=useState('');
  const initialize=async()=>{
    setWorking(true);setMessage('');
    try{await resetSave();setConfirm(false);setMessage('初期状態でセーブしました。');}
    catch(error){setMessage(error instanceof Error?error.message:'初期化できませんでした。');}
    finally{setWorking(false);}
  };
  return <div className="scrim game-settings-scrim"><section className="game-settings" role="dialog" aria-modal="true" aria-labelledby="game-settings-title" onKeyDown={e=>{
    if(e.key==='Escape'&&(confirm||working)){
      e.preventDefault();e.stopPropagation();
      if(!working)setConfirm(false);
      return;
    }
    if(e.key!=='Tab')return;
    const controls=Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),summary,input:not(:disabled),a[href]')).filter(control=>control.getClientRects().length>0);
    if(e.shiftKey&&document.activeElement===controls[0]){e.preventDefault();controls.at(-1)?.focus();}
    else if(!e.shiftKey&&document.activeElement===controls.at(-1)){e.preventDefault();controls[0]?.focus();}
  }}>
    <header>
      <div><small onClick={tapSystemMark}>SEIRAN　/　SYSTEM</small><h2 id="game-settings-title">ゲーム設定</h2></div>
      <button autoFocus className="settings-close" aria-label="設定を閉じる" disabled={working} onClick={close}><PitIcon name="close"/>閉じる</button>
    </header>
    <nav aria-label="設定の分類">
      {sections.map(([id,label])=><button key={id} aria-pressed={tab===id} disabled={working} onClick={()=>{
        if(id!==tab){setTab(id);setMessage('');setConfirm(false);}
      }}><PitIcon name={id}/>{label}</button>)}
    </nav>
    <div className="preferences-page" key={tab}>
      {tab==='sound'&&<>
        <section aria-label="音量・サウンド設定"><SoundMixer/></section>
        <section><h3>表示と演出</h3>
          {options.map(([field,label])=><button key={field} className="preference-switch" role="switch" aria-label={label} aria-checked={display[field]}
            onClick={()=>useDisplay.setState({[field]:!display[field]})}>{label}<b>{display[field]?'ON':'OFF'}</b></button>)}
          <p>音と表示の設定は、このブラウザに記憶されます。</p>
        </section>
      </>}
      {tab==='player'&&<>
        <section>
          <div className="settings-profile"><PlayerPortrait/><div><h3>{state.playerName||'朝倉 湊'}</h3><strong>¥ {yen(money)}</strong>　熟練度 {points} pt<p>プレイ時間　{formatPlayTime(state.playSeconds)}</p></div></div>
          <form onSubmit={event=>{
            event.preventDefault();
            const value=name.trim();
            if(!value)return;
            setName(value);state.setPlayerName(value);setMessage('名前を保存しました。');
            void setOnlineDisplayName(value).catch(()=>{});
          }}>
            <label>プレイヤー名<input maxLength={24} value={name} onChange={event=>{setName(event.target.value);setMessage('');}}/></label>
            <button disabled={!name.trim()}>名前を保存</button>
          </form>
          {message&&<p role="status">{message}</p>}
        </section>
        <section><h3>次の目標</h3><strong>{mission.title}</strong><p>{nextGoal}</p><p>{mission.hint}</p></section>
      </>}
      {tab==='book'&&<>
        <section><h3>操作チュートリアル</h3>
          {tutorialActive(state.tutorialStage)?<>
            <button onClick={state.resumeTutorial}>チュートリアルを続ける</button>
            <button onClick={state.finishTutorial}>チュートリアルを終了</button>
          </>:<>
            <p>本編のデータを変えずに購入・装着・レースを練習できます。</p>
            <div className="settings-practice">
              <button onClick={()=>state.startTutorial(true)}>操作を練習する</button>
              <button onClick={()=>state.startOpening(true)}>導入を見直す</button>
            </div>
          </>}
        </section>
        <section><h3>基本操作</h3><dl>
          <dt>移動</dt><dd>画面を押したまま指を滑らせます。PCでは矢印キーか WASD。街の地図からは目的地まで自動で歩けます。</dd>
          <dt>話す・調べる</dt><dd>人物や入口、棚、設備をタップ。近くでは Z キーか Enter でも調べられます。</dd>
          <dt>パーツを交換</dt><dd>画面上の「マシン」か、床のダブルタップでセッティングへ。部位を選んで所持パーツを装着します。ローラーは1セットを前・中・後で共用できます。</dd>
          <dt>レース</dt><dd>コースを調べ、画面タップでカウント開始。GO! でもう一度タップして発進。先頭に1周差をつけられるとリタイアです。ゴール後は画面タップで結果を確認できます。</dd>
          <dt>公式戦</dt><dd>各公式会場内のコースから出場します。公式大会は一度限り。出場前にマシンの状態を確認しましょう。</dd>
        </dl></section>
      </>}
      {tab==='save'&&<><section className="game-settings-save"><h3>セーブデータ</h3><p>ゲームの進行状況はこのブラウザに自動保存されます。</p><SaveControls/>
      {!confirm?<button className="game-settings-reset" disabled={phase==='loading'||phase==='saving'||working} onClick={()=>{setMessage('');setConfirm(true);}}>セーブデータを初期化</button>:<div className="game-settings-confirm" role="alert"><strong>所持金・パーツ・装備・熟練度をすべて初期状態に戻します。</strong><p>この操作は取り消せません。初期状態を新しいセーブとして保存します。</p><div><button disabled={working} onClick={()=>void initialize()}>{working?'初期化中…':'初期化する'}</button><button autoFocus disabled={working} onClick={()=>setConfirm(false)}>キャンセル</button></div></div>}
      {message&&<p role="status" className="game-settings-status">{message}</p>}
    </section>
        <p>別の端末・ブラウザとは共有されません。</p>
      </>}
    </div>
  </section></div>;
}
