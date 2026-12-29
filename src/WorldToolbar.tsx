import {MissionGuide} from './MissionGuide';
import {useGame} from './game/store';
import {tutorialActive} from './game/tutorial';
import {useAudioSettings} from './game/audioSettings';
import {PitIcon} from './PitIcon';
import './world-toolbar.css';

export function WorldToolbar(){
  const {location,nearby,tutorialStage,openSettings,openLibrary,openSetting}=useGame();
  const {enabled,toggle}=useAudioSettings();
  return <nav className="world-toolbar pit-toolbar" aria-label="ゲームメニュー">
    {location==='library'
      ? <button className="pit-library" onClick={()=>openLibrary()}><PitIcon name="book"/>全蔵書<span>{nearby||'緑川町立図書館'}</span></button>
      : !tutorialActive(tutorialStage)&&<MissionGuide/>}
    <div className="pit-actions">
      <button aria-label="マシンのセッティング" onClick={openSetting}><PitIcon name="tool"/>マシン</button>
      <button aria-label="サウンド" role="switch" aria-checked={enabled} onClick={toggle}><PitIcon name={enabled?'sound':'mute'}/>{enabled?'音 ON':'音 OFF'}</button>
      <button aria-label="ゲーム設定" onClick={openSettings}><PitIcon name="options"/>設定</button>
    </div>
  </nav>;
}
