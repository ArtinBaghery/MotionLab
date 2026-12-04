'use strict';
(() => {
 const get=id=>document.getElementById(id);
 const pad=get('surface'),ctx=pad.getContext('2d'),power=get('power');
 const chords=[
  {label:'D minor',root:50,third:3,fifth:7},
  {label:'B♭ major',root:46,third:4,fifth:7},
  {label:'F major',root:53,third:4,fifth:7},
  {label:'C major',root:48,third:4,fifth:7}
 ];
 const names=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
 let x=.5,y=.5,tx=x,ty=y,active=false,pointer=null,audio,bus,filter,enabled=false;
 let last=0,column=2,row=4,played='',beat=0,nextBeat=0;
 function cell(pos,count,index){
  if(pos*count>=index-.085&&pos*count<index+1.085)return index;
  return Math.max(0,Math.min(count-1,Math.floor(pos*count)));
 }
 function move(px,py){
  tx=Math.max(0,Math.min(1,px));ty=Math.max(0,Math.min(1,py));
  if(!active){x=tx;y=ty;nextBeat=0;beat=0;played='';}active=true;
 }
 function rest(){
  if(!active)return;
  active=false;played='';if(bus)bus.gain.setTargetAtTime(0,audio.currentTime,.045);
 }
 MotionTracking.connect({onFrame({hand}){
  if(pointer!==null||document.hidden)return;
  if(hand)move((.91-hand.center.x)/.82,(hand.center.y-.1)/.8);else rest();
 }});
 function touch(e){const r=pad.getBoundingClientRect();move((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);}
 pad.onpointerdown=e=>{if(pointer!==null)return;pointer=e.pointerId;pad.setPointerCapture(pointer);touch(e);};
 pad.onpointermove=e=>{if(e.pointerId===pointer)touch(e);};
 pad.onlostpointercapture=()=>{pointer=null;rest();};
 power.onclick=async()=>{
  power.disabled=true;
  try{
   if(!audio){
    audio=new (window.AudioContext||window.webkitAudioContext)();
    bus=audio.createGain();bus.gain.value=0;filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=2400;
    filter.connect(bus);bus.connect(audio.destination);
   }
   if(enabled){await audio.suspend();enabled=false;}
   else{await audio.resume();enabled=true;nextBeat=0;played='';}
   power.textContent=enabled?'Mute ensemble':'Start symphony';power.setAttribute('aria-pressed',String(enabled));
  }catch{power.textContent='Audio unavailable · Retry';}finally{power.disabled=false;}
 };
 function note(midi,wave,gain,attack,length,time){
  const voice=audio.createOscillator(),envelope=audio.createGain();
  voice.type=wave;voice.frequency.value=440*2**((midi-69)/12);
  envelope.gain.setValueAtTime(.0001,time);envelope.gain.exponentialRampToValueAtTime(gain,time+attack);
  envelope.gain.exponentialRampToValueAtTime(.0001,time+length);
  voice.connect(envelope);envelope.connect(filter);voice.start(time);voice.stop(time+length+.02);
  voice.onended=()=>{voice.disconnect();envelope.disconnect();};
 }
 function render(now){
  const dt=Math.min(.09,(now-last)/1000);last=now;
  const smooth=1-Math.exp(-dt*17);x+=(tx-x)*smooth;y+=(ty-y)*smooth;
  column=cell(x,4,column);row=cell(1-y,8,row);
  const c=chords[column],tones=[0,2,c.third,5,c.fifth,9,10,12],lead=c.root+12+tones[row];
  if(active&&enabled&&audio.state==='running'){
   const t=audio.currentTime,signature=column+'/'+row;
   bus.gain.setTargetAtTime(.52,t,.03);
   if(signature!==played){note(lead,'sine',.26,.032,.87,t);note(lead+12,'sine',.047,.048,.55,t);played=signature;}
   if(nextBeat<t-.08)nextBeat=t;
   if(nextBeat<=t+.04){
    const onset=Math.max(t,nextBeat);
    if(beat%4===0){
     note(c.root-12,'triangle',.29,.09,1.48,onset);
     for(const degree of [0,c.third,c.fifth])note(c.root+degree,'sawtooth',.044,.18,1.48,onset);
    }
    note(c.root+12+[0,c.third,c.fifth,c.third][beat%4],'triangle',.13,.009,.53,onset);
    if(beat%2===0&&played===signature)note(lead,'sine',.08,.04,.48,onset);
    nextBeat=onset+.34;beat++;
   }
  }
  const label=active?c.label+' · '+names[lead%12]+(Math.floor(lead/12)-1):'Ensemble at rest';
  if(get('reading').textContent!==label)get('reading').textContent=label;
  const w=pad.clientWidth,h=pad.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
  if(pad.width!==Math.round(w*dpr)||pad.height!==Math.round(h*dpr)){pad.width=Math.round(w*dpr);pad.height=Math.round(h*dpr);}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#0a1322';ctx.fillRect(0,0,w,h);
  chords.forEach((ch,i)=>{
   const left=i*w/4;ctx.fillStyle=i===column?'#183346':'#0e1e30';ctx.fillRect(left,0,w/4-1,h);
   ctx.font='12px system-ui';ctx.textAlign='center';ctx.fillStyle=i===column?'#b9ffdf':'#8ca9bb';ctx.fillText(ch.label,left+w/8,h-12);
  });
  const px=x*w,py=y*h;
  for(let i=0;i<8;i++){
   const height=(7.5-i)*h/8;ctx.beginPath();
   for(let j=0;j<=w+4;j+=4){
    const v=height+Math.sin(j*.025-now*.003+i)*Math.exp(-Math.abs(j-px)/95)*(active&&row===i?15:2.5);
    if(j===0)ctx.moveTo(j,v);else ctx.lineTo(j,v);
   }
   ctx.strokeStyle=i===row&&active?'#98f8d7':'#41576a';ctx.stroke();
  }
  ctx.beginPath();ctx.arc(px,py,active?9:5,0,Math.PI*2);ctx.fillStyle='#ffdf9a';ctx.fill();
  requestAnimationFrame(render);
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)rest();});
 window.addEventListener('pagehide',()=>{rest();if(audio)audio.close().catch(()=>{});});
 requestAnimationFrame(render);
})();
