'use strict';
const byId=id=>document.getElementById(id);
const beats=[600,530,465],names=['First light','Afterglow','Supernova'];
const positions=[[.24,.55],[.73,.46],[.36,.27],[.62,.65],[.23,.37],[.76,.62]];
const field=byId('field'),target=byId('target'),cursors=[...field.querySelectorAll('.cursor')];
let audio=null,sound=true,playing=false,chart=[],index=0,origin=0,raf=0,score=0,combo=0,best=0,hits=0;
let pulse=0,clicks=[],previousInside=[false,false],lastPose='',cueIndex=-1;
function tone(at,freq,volume,duration=.10,wave='sine'){
 if(!sound||audio?.state!=='running')return;
 const osc=audio.createOscillator(),gain=audio.createGain();
 osc.type=wave;osc.frequency.value=freq;gain.gain.setValueAtTime(.001,at);gain.gain.exponentialRampToValueAtTime(volume,at+.008);gain.gain.exponentialRampToValueAtTime(.001,at+duration);
 osc.connect(gain);gain.connect(audio.destination);osc.start(at);osc.stop(at+duration+.01);
}
function begin(){
 cancelAnimationFrame(raf);
 if(!audio&&window.AudioContext)audio=new AudioContext();
 audio?.resume().catch(()=>{});
 playing=true;origin=performance.now()+800;index=score=combo=best=hits=pulse=0;
 chart=[];clicks=[];let due=0;
 beats.forEach((period,level)=>{
  for(let n=0;n<8;n++){
   const type=n===3?'up':n===7?'tee':'tap';
   const [x,y]=type==='tap'?positions[(n+level*2)%positions.length]:[.5,.43];
   for(let b=0;b<2;b++){clicks.push({due,accent:b===1,bass:[130.81,103.83,155.56,116.54][Math.floor(n/2)],step:n,period});due+=period;}
   chart.push({due:due-period,type,x,y,level,period});
  }
 });
 cueIndex=-1;byId('start').textContent='Restart track';byId('feedback').textContent='Follow the shrinking ring.';
 byId('points').textContent='Score 0';frame();
}
function finish(){
 playing=false;target.hidden=true;byId('callout').textContent='Track complete';
 byId('chapter').textContent='Final mix';byId('start').textContent='Play again';
 byId('feedback').textContent=hits+' / '+chart.length+' hits · Best combo ×'+best;
}
function judge(hit,offset=0){
 if(!playing||!chart[index])return;
 if(hit){
  hits++;combo++;best=Math.max(best,combo);const perfect=Math.abs(offset)<=85;
  score+=(perfect?150:90)+Math.min(combo-1,12)*5;
  byId('feedback').textContent=(perfect?'Perfect':'Good')+' · Combo ×'+combo;
 }else{combo=0;byId('feedback').textContent='Miss · Catch the next beat';}
 byId('points').textContent='Score '+score;target.hidden=true;index++;
 if(index===chart.length)finish();
}
function strike(){
 if(!playing||cueIndex!==index||target.hidden)return;
 const offset=performance.now()-origin-chart[index].due;
 if(Math.abs(offset)<=200)judge(true,offset);
}
function frame(){
 if(!playing)return;
 const t=performance.now()-origin;
 while(pulse<clicks.length&&clicks[pulse].due<=t+75){
  const beat=clicks[pulse++];
  if(audio&&beat.due>=t-100){
   const at=audio.currentTime+Math.max(0,beat.due-t)/1000;
   tone(at,beat.accent?780:75,beat.accent?.05:.13,.11);
   tone(at,beat.bass*(beat.accent?2:1),.065,.24,'triangle');
   tone(at+beat.period/2000,beat.bass*[3,4,5,4][beat.step%4],.027,.16);
  }
 }
 while(playing&&t>chart[index].due+200)judge(false);
 if(!playing)return;
 const note=chart[index],left=note.due-t;
 if(left<=note.period*1.35){
  if(cueIndex!==index){
   cueIndex=index;target.hidden=false;previousInside=[false,false];
   target.style.left=note.x*100+'%';target.style.top=note.y*100+'%';
   byId('chapter').textContent=names[note.level]+' · '+Math.round(60000/note.period)+' BPM';
   byId('glyph').textContent={tap:'✦',up:'↑↑',tee:'T'}[note.type];
   byId('callout').textContent={tap:'Strike the star',up:'Both hands up',tee:'Stretch into a T'}[note.type];
  }
  byId('ring').style.transform='scale('+Math.max(.82,1+left/note.period*.85)+')';
 }else{target.hidden=true;byId('callout').textContent=index?'Next beat…':'Listen for the beat';}
 raf=requestAnimationFrame(frame);
}
target.addEventListener('pointerdown',strike);
document.addEventListener('keydown',e=>{
 if(e.code==='Space'&&playing&&!(e.target.tagName==='BUTTON'&&e.target!==byId('start'))){e.preventDefault();if(!e.repeat)strike();}
});
byId('start').onclick=begin;
byId('sound').onclick=()=>{sound=!sound;byId('sound').textContent=sound?'Sound on':'Sound off';byId('sound').setAttribute('aria-pressed',String(sound));};
function bodyPose(p){
 if(!p||![11,12,13,14,15,16].every(i=>(p[i]?.visibility??0)>.55))return '';
 const width=Math.abs(p[11].x-p[12].x);if(width<.055)return '';
 if([11,12].every(s=>p[s+4].y<p[s].y-width*.52))return 'up';
 const level=[11,12].every(s=>[s+2,s+4].every(i=>Math.abs(p[i].y-p[s].y)<width*.44)
 &&(p[s+4].x-p[s].x)*(p[s].x-p[23-s].x)>width*width*.75);
 return level?'tee':'';
}
window.arcadeInput=r=>{
 const pose=bodyPose(r?.poseLandmarks), note=chart[index];
 if(pose&&pose!==lastPose&&playing&&pose===note?.type)strike();
 lastPose=pose;
 const rect=field.getBoundingClientRect();
 [r?.leftHandLandmarks,r?.rightHandLandmarks].forEach((hand,i)=>{
  const wrist=r?.poseLandmarks?.[15+i],pt=hand?.[8]||(wrist?.visibility>.6?wrist:null);
  cursors[i].hidden=!pt;if(!pt){previousInside[i]=false;return;}
  const x=1-pt.x,y=pt.y;
  cursors[i].style.left=x*100+'%';cursors[i].style.top=y*100+'%';
  const inside=playing&&cueIndex===index&&note===chart[index]&&note.type==='tap'&&Math.hypot((x-note.x)*rect.width,(y-note.y)*rect.height)<46;
  if(inside&&!previousInside[i])strike();
  previousInside[i]=inside;
 });
};
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&playing){playing=false;cancelAnimationFrame(raf);target.hidden=true;byId('callout').textContent='Track stopped';byId('start').textContent='Restart track';}
});
