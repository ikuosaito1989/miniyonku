import {legendPortraits} from './data/legendPortraits';
import {legends} from './data/legends';
import {officialRounds} from './data/officialRace';
import {activeRound,useGame,type DialogueStage} from './game/store';
import villain from './assets/portraits/kuroiwa-pop.webp';
import doctor from './assets/portraits/doctor-pop.webp';
import machine from './assets/title/seiran-machine.webp';
import rei from './assets/scenery/legend-rei.webp';
import gaku from './assets/scenery/legend-gaku.webp';
import towa from './assets/scenery/legend-towa.webp';
import koya from './assets/scenery/legend-koya.webp';
import './events.css';

const machines:Record<string,string>={'legend-rei':rei,'legend-gaku':gaku,'legend-towa':towa,'legend-koya':koya};
type Scene=Exclude<DialogueStage,'none'|'doctor-reveal'>|'koya'|'towa';

function spotlight(stage:Scene,round:keyof typeof officialRounds){
  if(stage==='official-invite'){
    const [sub,...name]=officialRounds[round].name.split('・');
    if(round==='zenith')return {caption:'OFFICIAL RACE',title:'ゼニス・クラウン',sub:sub+'・天頂決戦',face:'',car:'',tone:'cup'};
    return {caption:'OFFICIAL RACE',title:name.join('・'),sub,face:'',car:'',tone:'cup'};
  }
  if(stage==='doctor-gift')return {caption:'NEW BODY',title:'セイラン',sub:'Vortex GT',face:doctor,car:machine,tone:'gift'};
  if(stage==='villain-intro'||stage==='villain-win'||stage==='villain-loss')return {
    caption:stage==='villain-intro'?'CHALLENGER':stage==='villain-win'?'VICTORY':'REMATCH',
    title:'黒岩 豪',sub:stage==='villain-intro'?'あおぞらの挑戦者':stage==='villain-win'?'ひなた模型店への紹介状':'再戦の約束',
    face:villain,car:'',tone:'duel'
  };
  const id=stage==='koya'||stage==='towa'?'legend-'+stage:stage==='legend-invite'?'legend-gaku':'legend-rei';
  const driver=legends.find(item=>item.id===id)!;
  return {
    caption:stage==='legend-debrief'?'AFTER THE RACE':'LEGEND RACER',
    title:driver.name,sub:stage==='legend-debrief'?'レースを終えて':driver.machine,
    face:legendPortraits[id],car:machines[id],tone:id
  };
}

// Occupies only free space above the dialogue. Never gates progress or takes input.
export function EventSpotlight({stage}:{stage:DialogueStage|'koya'|'towa'}){
  const round=useGame(s=>s.zenithCleared?s.officialRound:activeRound(s));
  if(stage==='none'||stage==='doctor-reveal')return null;
  const {caption,title,sub,face,car,tone}=spotlight(stage,round);
  return <div className="spotlight-space" aria-hidden="true">
    <div className={'event-spotlight tone-'+tone} key={stage}>
      <div className="event-stripes"/>
      {face?<img className="event-face" src={face} alt=""/>:
        <svg className="event-cup" viewBox="0 0 100 100">
          <path d="M28 18H9Q9 52 35 50M72 18H91Q91 52 65 50" stroke="#f2b941" strokeWidth="7" fill="none"/>
          <path fill="#ffdb70" d="M23 9H77Q77 52 55 59V72L69 78V85H31V78L45 72V59Q23 52 23 9Z"/>
          <path fill="#db872a" d="M50 13H73Q73 49 50 56Z"/><path fill="#fff7d8" d="M50 17L54 28L66 29L57 36L59 48L50 41L41 48L43 36L34 29L46 28Z"/>
          <path fill="#b07622" d="M25 84H75V93H25Z"/>
        </svg>}
      <div className="event-name"><small>{caption}</small><strong>{title}</strong><span>{sub}</span></div>
      {car&&<img className="event-machine" src={car} alt=""/>}
    </div>
  </div>;
}

export function ArrivalCue(){
  const event=useGame(s=>s.arrivalEvent);
  if(!event)return null;
  return <aside className={'arrival-cue cue-'+event} aria-hidden="true">
    <strong>{event==='legend'?'最強兄弟、来店':event==='villain'?'届いた挑戦状':'青葉博士の訪問'}</strong>
  </aside>;
}
