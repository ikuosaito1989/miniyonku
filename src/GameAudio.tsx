import { useEffect, useRef } from 'react';
import { selectMusicScene } from './game/musicScene';
import { musicTracks } from './data/music';
import { useGame } from './game/store';
import { MusicPlayer } from './game/MusicPlayer';
import { useAudioSettings } from './game/audioSettings';
import { PurchaseAudio } from './game/PurchaseAudio';
import {useDismissDetails} from './useDismissDetails';

export function GameAudio(){
  useEffect(()=>{
    const purchaseAudio=new PurchaseAudio();
    const unsubscribe=useGame.subscribe((state,previous)=>{
      if(state.purchaseCount===previous.purchaseCount)return;
      const {enabled,volume}=useAudioSettings.getState();
      if(enabled)purchaseAudio.play(volume);
    });
    return()=>{unsubscribe();purchaseAudio.dispose();};
  },[]);
  const player=useRef<MusicPlayer|null>(null);
  const scene=useGame(selectMusicScene);
  useEffect(()=>{
    const music=new MusicPlayer(musicTracks,status=>useAudioSettings.setState({status}));player.current=music;
    const applySettings=()=>{const {enabled,musicVolume}=useAudioSettings.getState();music.setSettings(enabled,musicVolume);};
    applySettings();
    // Apply the toggle during the user gesture; a later React effect may no
    // longer be allowed to resume audio on browsers with autoplay restrictions.
    const unsubscribe=useAudioSettings.subscribe((state,previous)=>{if(state.enabled!==previous.enabled||state.musicVolume!==previous.musicVolume)applySettings();});
    const unlock=()=>music.unlock();
    const key=(event:KeyboardEvent)=>{if(!event.repeat)unlock();};
    const visibility=()=>music.setVisible(!document.hidden);
    window.addEventListener('pointerdown',unlock,true);window.addEventListener('pointerup',unlock,true);window.addEventListener('touchend',unlock,true);window.addEventListener('keydown',key,true);
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('focus',visibility);window.addEventListener('pageshow',visibility);visibility();
    return()=>{unsubscribe();window.removeEventListener('pointerdown',unlock,true);window.removeEventListener('pointerup',unlock,true);window.removeEventListener('touchend',unlock,true);window.removeEventListener('keydown',key,true);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('focus',visibility);window.removeEventListener('pageshow',visibility);music.dispose();player.current=null;};
  },[]);
  useEffect(()=>{
    const fallback:Record<typeof scene,typeof scene>={setting:'setting',shop:'shop','model-shop':'model-shop',race:'race',event:musicTracks.event.ready?'event':'shop',official:musicTracks.official.ready?'official':'race',podium:musicTracks.podium.ready?'podium':musicTracks.event.ready?'event':'shop'};
    player.current?.setScene(fallback[scene]);
  },[scene]);
  return null;
}

export function SoundMixer(){
  const {enabled,volume,musicVolume,status,toggle,setVolume,setMusicVolume}=useAudioSettings();
  return <div className="sound-mixer" data-audio-controls>
    <button className="preference-switch" role="switch" aria-label="サウンド" aria-checked={enabled} onClick={toggle}>サウンド <b>{enabled?'ON':'OFF'}</b></button>
    {([['BGM',musicVolume,setMusicVolume],['効果音・モーター',volume,setVolume]] as const).map(([label,value,change])=>
      <label key={label}>{label}<output>{Math.round(value*100)}%</output>
        <input aria-label={label+'の音量'} type="range" min="0" max="100" value={Math.round(value*100)} onChange={event=>change(Number(event.target.value)/100)}/>
      </label>
    )}
    <small role="status">{!enabled?'すべて消音中':status==='error'?'BGMを再生できません。通信を確認してください。':musicVolume===0||status==='muted'?'BGM 消音中':status==='waiting'?'画面のタップで再生します':status==='loading'?'BGM読み込み中…':status==='paused'?'BGM休止中':'BGM再生中'}</small>
    <details className="music-credits"><summary>楽曲情報 ／ OpenTracks</summary>
      {Object.values(musicTracks).filter(track=>track.ready).map(track=><a key={track.url} href={track.source} target="_blank" rel="noreferrer">{track.title} ／ {track.author}</a>)}
    </details>
  </div>;
}

export function AudioControls(){
  const enabled=useAudioSettings(s=>s.enabled);
  const details=useDismissDetails();
  return <details ref={details} className="audio-controls" data-audio-controls>
    <summary aria-label="BGM・効果音の設定">音 {enabled?'ON':'OFF'}</summary>
    <div className="audio-panel"><SoundMixer/></div>
  </details>;
}
