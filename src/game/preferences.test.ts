import assert from 'node:assert/strict';
import test from 'node:test';
import {preferences,remember} from './preferences';

test('端末ごとの音量と表示設定を別々に保存し、既定値や追加された設定を壊さない',t=>{
  const saved=new Map<string,string>();
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'localStorage',original);
    else Reflect.deleteProperty(globalThis,'localStorage');
  });
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(key:string)=>saved.get(key)??null,
    setItem:(key:string,value:string)=>saved.set(key,value)
  }});
  const audio={enabled:true,volume:.35,musicVolume:.35};
  remember('audio',{enabled:false,volume:0});
  remember('display',{largeText:true});
  assert.deepEqual(preferences('audio',audio),{enabled:false,volume:0,musicVolume:.35});
  assert.deepEqual(preferences('display',{largeText:false}),{largeText:true});
  saved.set('audio','{"volume":1.01,"musicVolume":1,"enabled":"false","other":1}');
  assert.deepEqual(preferences('audio',audio),{...audio,musicVolume:1});
  saved.set('audio','{');
  assert.deepEqual(preferences('audio',audio),{enabled:true,volume:.35,musicVolume:.35});
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw new Error('unavailable');}});
  assert.doesNotThrow(()=>remember('audio',audio));
  assert.deepEqual(preferences('audio',audio),audio);
});
