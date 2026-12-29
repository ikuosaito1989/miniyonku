import {create} from 'zustand';
import {preferences,remember} from './preferences';
export type MusicStatus='waiting'|'loading'|'playing'|'paused'|'muted'|'error';
const key='seiran.sound.v1';
const level=(value:number)=>Number.isFinite(value)?Math.max(0,Math.min(1,value)):.35;
export const useAudioSettings=create<{
  enabled:boolean;volume:number;musicVolume:number;status:MusicStatus;
  toggle:()=>void;setVolume:(volume:number)=>void;setMusicVolume:(volume:number)=>void;
}>(set=>({
  ...preferences(key,{enabled:true,volume:.35,musicVolume:.35}),status:'waiting',
  toggle:()=>set(s=>({enabled:!s.enabled})),
  setVolume:volume=>set({volume:level(volume)}),
  setMusicVolume:volume=>set({musicVolume:level(volume)}),
}));
useAudioSettings.subscribe(({enabled,volume,musicVolume},prev)=>{
  if(enabled!==prev.enabled||volume!==prev.volume||musicVolume!==prev.musicVolume)
    remember(key,{enabled,volume,musicVolume});
});
