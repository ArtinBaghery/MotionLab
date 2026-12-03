'use strict';
const byId=id=>document.getElementById(id);
const signs=[
 ['Fist','◆','#ffb278'],['Peace','✌','#cfafff'],['Palm','✋','#81f4d0'],
 ['Pinch','◌','#ff9cd8'],['Point','☝','#8acaff'],['Horns','🤘','#f7dc80']
];
const lessons=['Close your fingers','Index and middle fingers up','Open all four fingers','Touch thumb to index','Only index finger up','Index and pinky up'];
let round=0,score=0,pattern=[],step=0,phase='idle',timer,held=null,since=0,latched=false;
function cue(glyph,label,detail,color='#8dffe1'){
 byId('glyph').textContent=glyph;byId('cue').textContent=label;byId('meter').textContent=detail;
 byId('signal').style.setProperty('--accent',color);
}
function controls(){
 byId('points').textContent='Score '+score;
 byId('chapter').textContent=round?'Orbit '+round+' / 6':'Gesture Memory';
 byId('skip').disabled=!round||phase==='complete';
 for(const button of byId('pads').children)button.disabled=phase!=='input';
}
function present(){
 clearTimeout(timer);phase='watch';step=0;latched=true;held=null;controls();
 byId('start').textContent='Replay sequence';byId('feedback').textContent='Watch the sequence.';
 cue('✧','Watch closely',pattern.length+' signs');
 function show(i){
  if(i===pattern.length){
   phase='input';latched=held;cue('◎','Your turn','Sign 1 of '+pattern.length);byId('feedback').textContent='Repeat the signs in order.';controls();return;
  }
  const [name,glyph,color]=signs[pattern[i]];
  cue(glyph,name,(i+1)+' / '+pattern.length,color);
  timer=setTimeout(()=>{cue('·','Watch','');timer=setTimeout(()=>show(i+1),240);},780);
 }
 timer=setTimeout(()=>show(0),650);
}
function advance(){
 clearTimeout(timer);
 if(round===6){
  phase='complete';cue('✦','Sequence training complete','Final score '+score);
  byId('start').textContent='Play again';controls();return;
 }
 round++;
 const pool=Math.min(6,round+3);
 if(round===2||round===3)pattern.push(pool-1);
 while(pattern.length<round+2)pattern.push(Math.floor(Math.random()*pool));
 present();
}
function submitSign(index){
 if(phase!=='input')return;
 if(index!==pattern[step]){
  phase='retry';cue('↻','Try this orbit again','Expected '+signs[pattern[step]][0]);
  byId('feedback').textContent='Replay the sequence or skip this round.';controls();return;
 }
 step++;
 if(step===pattern.length){
  score+=pattern.length*100;phase='next';cue('✦','Orbit decoded','+'+pattern.length*100);
  byId('feedback').textContent='Sequence complete.';controls();timer=setTimeout(advance,1000);
 }else cue(signs[index][1],'Correct','Sign '+(step+1)+' of '+pattern.length,signs[index][2]);
}
byId('start').onclick=()=>{
 if(!round||phase==='complete'){round=0;score=0;pattern=[];advance();}
 else if(phase==='next')advance();else present();
};
byId('skip').onclick=advance;
signs.forEach(([name,glyph,color],i)=>{
 const btn=document.createElement('button');btn.style.setProperty('--tone',color);
 const icon=document.createElement('b');icon.textContent=glyph;const help=document.createElement('small');help.textContent=lessons[i];btn.append(icon,(i+1)+' · '+name,help);
 btn.title=lessons[i];btn.setAttribute('aria-label',name+' — '+lessons[i]);btn.onclick=()=>submitSign(i);
 byId('pads').append(btn);
});
document.addEventListener('keydown',e=>{if(!e.repeat&&/^[1-6]$/.test(e.key))submitSign(Number(e.key)-1);});
function classify(h,d){
 if(!h)return null;
 const scale=d(h[0],h[9]);if(scale<.025)return null;
 const [i,m,r,p]=[8,12,16,20].map(t=>d(h[t],h[0])>d(h[t-2],h[0])*1.15);
 if(d(h[4],h[8])<scale*.27&&(m||r||p))return 3;
 if(i&&m&&r&&p)return 2;
 if(i&&m&&!r&&!p)return 1;
 if(i&&!m&&!r&&p)return 5;
 if(i&&!m&&!r&&!p)return 4;
 if(!i&&!m&&!r&&!p)return 0;
 return null;
}
window.arcadeInput=(result,d)=>{
 const sign=classify(result?.rightHandLandmarks||result?.leftHandLandmarks,d),now=performance.now();
 if(held!==sign){held=sign;since=now;return;}
 if(now-since<180)return;
 if(sign===null||phase!=='input'){latched=false;return;}
 if(latched===sign)return;
 latched=sign;submitSign(sign);
};
controls();
