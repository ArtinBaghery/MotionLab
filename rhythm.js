'use strict';
const byId=id=>document.getElementById(id);
(() => {
 const pad=byId('surface'),ctx=pad.getContext('2d'),power=byId('power'),mode=byId('instrument');
 const scale=[48,50,52,55,57,60,62,64,67,69,72,74,76,79,81];
 const names=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
 const clamp=v=>Math.max(0,Math.min(1,v));
 let audio,master,voice,sustain,enabled=false,pointer=null,active=false,lastNote=-1,lastFrame=0;
 let pitch=.5,volume=.4,targetPitch=pitch,targetVolume=volume;
 function silence(){
  active=false;lastNote=-1;
  if(audio){master.gain.setTargetAtTime(0,audio.currentTime,.018);sustain.gain.setTargetAtTime(0,audio.currentTime,.018);}
 }
 function setup(){
  audio=new (window.AudioContext||window.webkitAudioContext)();master=audio.createGain();master.gain.value=0;master.connect(audio.destination);
  sustain=audio.createGain();sustain.gain.value=0;sustain.connect(master);
  voice=audio.createOscillator();voice.type='sine';voice.connect(sustain);voice.start();
 }
 power.onclick=async()=>{
  power.disabled=true;
  try{
   if(!audio)setup();
   if(enabled){silence();enabled=false;await audio.suspend();}
   else{await audio.resume();enabled=true;lastNote=-1;}
   power.textContent=enabled?'Mute sound':'Enable sound';power.setAttribute('aria-pressed',String(enabled));
  }catch{power.textContent='Audio unavailable · Retry';}finally{power.disabled=false;}
 };
 function pluck(hz){
  for(const [ratio,amp,decay] of [[1,.66,1.05],[2,.19,.53],[3,.08,.28]]){
   const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;
   o.frequency.value=hz*ratio;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(amp,t+.009);
   g.gain.exponentialRampToValueAtTime(.0001,t+decay);o.connect(g);g.connect(master);o.start(t);o.stop(t+decay+.02);
   o.onended=()=>{o.disconnect();g.disconnect();};
  }
 }
 mode.onchange=()=>{lastNote=-1;if(audio)sustain.gain.setTargetAtTime(0,audio.currentTime,.02);};
 function input(height,level){
  targetPitch=clamp(height);targetVolume=clamp(level);
  if(!active){pitch=targetPitch;volume=targetVolume;}active=true;
 }
 MotionTracking.connect({onFrame({hand:h}){
  if(pointer!==null||document.hidden)return;
  if(!h){silence();return;}
  const palm=(h.points[5].y+h.points[17].y+h.points[0].y)/3;
  input((.89-palm)/.78,(h.width-.048)/.21);
 }});
 function point(e){const r=pad.getBoundingClientRect();input(1-(e.clientY-r.top)/r.height,(e.clientX-r.left)/r.width);}
 pad.onpointerdown=e=>{if(pointer!==null)return;pointer=e.pointerId;pad.setPointerCapture(pointer);point(e);};
 pad.onpointermove=e=>{if(e.pointerId===pointer)point(e);};
 pad.onlostpointercapture=()=>{pointer=null;silence();};
 document.addEventListener('visibilitychange',()=>{if(document.hidden)silence();});
 window.addEventListener('pagehide',silence);
 function render(now){
  const k=1-Math.exp(-Math.min(100,now-lastFrame)/45);lastFrame=now;
  pitch+=(targetPitch-pitch)*k;volume+=(targetVolume-volume)*k;
  const pos=pitch*(scale.length-1),step=lastNote>=0&&Math.abs(pos-lastNote)<.60?lastNote:Math.round(pos);
  const piano=mode.value==='piano',midi=piano?scale[step]:48+pitch*33,hz=440*2**((midi-69)/12);
  if(enabled&&active){
   master.gain.setTargetAtTime(volume*.30,audio.currentTime,.024);
   if(piano&&step!==lastNote){pluck(hz);lastNote=step;}
   if(!piano){voice.frequency.setTargetAtTime(hz,audio.currentTime,.018);sustain.gain.setTargetAtTime(.73,audio.currentTime,.025);}
  }
  const note=Math.round(midi),label=active?names[note%12]+(Math.floor(note/12)-1)+' · '+Math.round(hz)+' Hz':'Silent';
  if(byId('reading').textContent!==label)byId('reading').textContent=label;
  const level='Volume '+Math.round(enabled&&active?volume*100:0)+'%';if(byId('metric').textContent!==level)byId('metric').textContent=level;
  const w=pad.clientWidth,h=pad.clientHeight,ratio=Math.min(devicePixelRatio||1,2);
  if(pad.width!==Math.round(w*ratio)||pad.height!==Math.round(h*ratio)){pad.width=Math.round(w*ratio);pad.height=Math.round(h*ratio);}
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.fillStyle='#0a1525';ctx.fillRect(0,0,w,h);
  for(let i=0;i<scale.length;i++){
   const y=h-(i+.5)*h/scale.length;
   ctx.fillStyle=piano&&active&&i===step?'#244958':i%2?'#112235':'#101d2e';ctx.fillRect(0,y-h/scale.length/2,w,h/scale.length-1);
   ctx.fillStyle='#8aa5b7';ctx.font='11px monospace';ctx.fillText(names[scale[i]%12]+(Math.floor(scale[i]/12)-1),9,y+4);
  }
  const y=piano?h-(step+.5)*h/scale.length:h*(1-pitch),x=volume*w;
  ctx.beginPath();for(let j=0;j<=w;j+=3){const v=y+Math.sin(j*.033-now*.004)*(active?5+volume*15:2)*Math.exp(-Math.abs(j-x)/150);if(!j)ctx.moveTo(j,v);else ctx.lineTo(j,v);}
  ctx.strokeStyle=active?'#8ff5d9':'#547483';ctx.lineWidth=2;ctx.stroke();
  if(active){ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.fillStyle='#e2fff9';ctx.fill();}
  requestAnimationFrame(render);
 }
 requestAnimationFrame(render);
})();
