import {create} from 'zustand';

// Device preferences stay independent of progression, checkpoints and replays.
export function preferences<T extends Record<string,boolean|number>>(key:string,defaults:T):T {
  const values={...defaults};
  try {
    const saved=JSON.parse(localStorage.getItem(key)??'null');
    for(const name of Object.keys(defaults) as (keyof T)[]){
      const value=saved?.[name];
      if(typeof value===typeof defaults[name] &&
        (typeof value==='boolean'||(Number.isFinite(value)&&value>=0&&value<=1)))values[name]=value;
    }
  } catch { /* Private browsing can deny storage. */ }
  return values;
}

export function remember(key:string,values:Record<string,boolean|number>){
  try {localStorage.setItem(key,JSON.stringify(values));} catch { /* Use this session only. */ }
}

const key='seiran.display.v1';
export const useDisplay=create(()=>preferences(key,{
  largeText:false,reduceMotion:false,skipIntro:false,showSpeed:true
}));
useDisplay.subscribe(values=>remember(key,values));
export const motionLimited=()=>useDisplay.getState().reduceMotion||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
