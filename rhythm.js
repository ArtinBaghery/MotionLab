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
 const scores={
  break:{kicks:[0,7,10],snares:[4,12],bass:[0,3,6,9,10,14],arp:[1,3,5,7,9,11,13,15],
   lead:[0,6,8,11,14],order:[0,1,2,3],transpose:0,bassWave:'triangle',arpWave:'triangle',low:84,high:172},
  fiesta:{kicks:[0,4,8,12],snares:[4,12],bass:[2,6,10,14],arp:[0,3,6,10,13],
   lead:[2,5,7,10,13,15],order:[0,3,1,3],transpose:2,bassWave:'sawtooth',arpWave:'square',low:124,high:170},
  lunar:{kicks:[0,9],snares:[8],bass:[0,6,11],arp:[0,3,7,10,14],
   lead:[0,5,12],order:[2,3,0,1],transpose:-2,bassWave:'sine',arpWave:'sine',low:66,high:110}
 };
 let track='break',queued=null;
 const picker=get('track');
 picker.onchange=()=>{
  if(enabled){queued=picker.value;get('change').textContent='Switching at the next bar';}
  else {track=picker.value;queued=null;get('change').textContent='';}
 };
 function harmony(bar){
  return chords[scores[track].order[(column+bar)%4]];
 }
 let x=.08,y=.55,tx=x,ty=y,active=false,pointer=null,audio,bus,filter,enabled=false;
 let last=0,column=0,row=4,beat=0,nextBeat=0,timer=null,noise,bpm=124,layers=0;
 function cell(pos,count,index){
  if(pos*count>=index-.085&&pos*count<index+1.085)return index;
  return Math.max(0,Math.min(count-1,Math.floor(pos*count)));
 }
 function move(px,py){
  tx=Math.max(0,Math.min(1,px));ty=Math.max(0,Math.min(1,py));
  if(!active){x=tx;y=ty;}active=true;
 }
 function rest(){
  if(!active)return;
  active=false;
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
    bus=audio.createGain();bus.gain.value=.56;filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=3400;
    filter.connect(bus);bus.connect(audio.destination);
    noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.28),audio.sampleRate);
    const samples=noise.getChannelData(0);for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
   }
   if(enabled){clearInterval(timer);await audio.suspend();enabled=false;track=picker.value;queued=null;get('change').textContent='';}
   else{await audio.resume();enabled=true;track=picker.value;queued=null;get('change').textContent='';nextBeat=audio.currentTime+.035;beat=0;schedule();timer=setInterval(schedule,25);}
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
 function drumNoise(time,hz,level,duration){
  const src=audio.createBufferSource(),hp=audio.createBiquadFilter(),env=audio.createGain();
  src.buffer=noise;hp.type='highpass';hp.frequency.value=hz;
  env.gain.setValueAtTime(level,time);env.gain.exponentialRampToValueAtTime(.0001,time+duration);
  src.connect(hp);hp.connect(env);env.connect(bus);src.start(time);src.stop(time+duration);
  src.onended=()=>{src.disconnect();hp.disconnect();env.disconnect();};
 }
 function kick(t){
  const osc=audio.createOscillator(),env=audio.createGain();
  osc.frequency.setValueAtTime(145,t);osc.frequency.exponentialRampToValueAtTime(45,t+.12);
  env.gain.setValueAtTime(.68,t);env.gain.exponentialRampToValueAtTime(.0001,t+.25);
  osc.connect(env);env.connect(bus);osc.start(t);osc.stop(t+.26);
  osc.onended=()=>{osc.disconnect();env.disconnect();};
 }
 function schedule(){
  if(!enabled||audio.state!=='running')return;
  if(nextBeat<audio.currentTime)nextBeat=audio.currentTime+.01;
  while(nextBeat<audio.currentTime+.12){
   const t=nextBeat,step=beat%16,bar=Math.floor(beat/16)%4;
   if(step===0&&queued){track=queued;queued=null;get('change').textContent='';}
   const score=scores[track],c=harmony(bar),root=c.root+score.transpose,q=15/bpm;
   if(score.kicks.includes(step)||(bar===3&&step===14))kick(t);
   if(score.snares.includes(step)){drumNoise(t,1100,.38,.16);note(43,'triangle',.17,.003,.13,t);}
   if(step%2===0||bar===3&&step>=13)drumNoise(t,6800,step%4===0?.12:.082,step===14?.105:.043);
   if(score.bass.includes(step)){
    const offset=step===6?c.fifth:step===14?12:0;
    note(root-12+offset,score.bassWave,track==='fiesta'?.30:.49,.008,q*(step===0?2.7:1.55),t);
   }
   if(track==='fiesta'&&[3,6,11,14].includes(step))note(75+(step%3)*3,'triangle',.14,.002,.078,t);
   if(layers>=1&&step%8===0)for(const d of [0,c.third,c.fifth])note(root+d,'sawtooth',.045,.10,q*7.9,t);
   if(layers>=2&&score.arp.includes(step))note(root+12+[0,c.third,c.fifth,12][Math.floor(step/2)%4],score.arpWave,track==='fiesta'?.09:.18,.007,q*2.4,t);
   if(layers>=3&&score.lead.includes(step)){
    const motif=[0,2,c.third,5,c.fifth,9,10,12],degree=(row+(step===6?2:step===11?1:0))%8;
    note(root+12+motif[degree],'sine',.22,.034,q*2.8,t);
   }
   nextBeat+=q;beat++;
  }
 }
 function render(now){
  const dt=Math.min(.09,(now-last)/1000);last=now;
  const smooth=1-Math.exp(-dt*17);x+=(tx-x)*smooth;y+=(ty-y)*smooth;
  column=cell(x,4,column);row=cell(1-y,8,row);
  layers=cell(x,4,layers);bpm=Math.round(scores[track].low+(1-y)*(scores[track].high-scores[track].low));
  const label=enabled?['Drums + bass','+ Strings','+ Strings · Harp','+ Strings · Harp · Flute'][layers]:'Ready to conduct';
  const chord=harmony(Math.floor(Math.max(0,beat-1)/16)%4);
  const metric=bpm+' BPM · '+['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'][(chord.root+scores[track].transpose)%12]+(chord.third===3?' minor':' major');
  if(get('metric').textContent!==metric)get('metric').textContent=metric;
  if(get('reading').textContent!==label)get('reading').textContent=label;
  const w=pad.clientWidth,h=pad.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
  if(pad.width!==Math.round(w*dpr)||pad.height!==Math.round(h*dpr)){pad.width=Math.round(w*dpr);pad.height=Math.round(h*dpr);}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#0a1322';ctx.fillRect(0,0,w,h);
  chords.forEach((ch,i)=>{
   const left=i*w/4;ctx.fillStyle=i===column?'#183346':'#0e1e30';ctx.fillRect(left,0,w/4-1,h);
   ctx.font='12px system-ui';ctx.textAlign='center';ctx.fillStyle=i===column?'#b9ffdf':'#8ca9bb';ctx.fillText(['Rhythm','Strings','Harp','Flute'][i],left+w/8,h-12);
  });
  const pulse=(beat+15)%16;
  for(let i=0;i<16;i++){
   const bw=(w-24)/16;
   ctx.fillStyle=enabled&&pulse===i?'#ffdc96':i%4===0?'#73a4a5':'#345363';
   ctx.fillRect(12+i*bw,12,bw-3,enabled&&pulse===i?6:3);
  }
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
 window.addEventListener('pagehide',()=>{rest();clearInterval(timer);if(audio)audio.close().catch(()=>{});});
 requestAnimationFrame(render);
})();
