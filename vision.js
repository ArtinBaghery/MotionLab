'use strict';
const video=byId('video'),camera=byId('camera'),overlay=byId('overlay'),ink=overlay.getContext('2d');
window.motionModelBase='https://cdn.jsdelivr.net/npm/@mediapipe/holistic@0.5.1675471629/';
const engineBase=new URL(window.motionModelBase || 'engine/',document.baseURI).href;
let session=null,scriptReady=null,grip=false,anchor=null,lastSide='',neutralWidth=null;
const statusText=t=>{byId('status').textContent=t;};
function loadModelScript(){
 if(window.Holistic)return Promise.resolve();
 if(!scriptReady)scriptReady=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=window.motionModelBase ? engineBase+'holistic.js' : 'holistic.js';s.onload=resolve;s.onerror=()=>{scriptReady=null;s.remove();reject(Error('script'));};document.head.appendChild(s);});return scriptReady;
}
function stop(message){
 const old=session;session=null;
 if(old){clearTimeout(old.timer);old.stream?.getTracks().forEach(t=>t.stop());if(!old.busy)closeModel(old);}
 video.srcObject=null;ink.clearRect(0,0,overlay.width,overlay.height);byId('idle').hidden=false;
 camera.textContent='Enable camera';statusText(message);if(window.flightInput){window.flightInput(null);}else{byId('action').textContent='Drag to rotate';}
 if(!window.flightInput){byId('bodyState').textContent=byId('face').textContent='—';view.power=0;}grip=false;anchor=null;lastSide='';neutralWidth=null;
}
function closeModel(run){if(run.model&&!run.closed){run.closed=true;Promise.resolve(run.model.close()).catch(()=>{});}}
const edges=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[0,17]];
function skeleton(points,paths,color){
 if(!points)return;ink.strokeStyle=color;ink.lineWidth=2;for(const path of paths){ink.beginPath();let active=false;for(const idx of path){const p=points[idx];if(!p||(p.visibility??1)<.5){active=false;continue;}const x=p.x*overlay.width,y=p.y*overlay.height;active?ink.lineTo(x,y):ink.moveTo(x,y);active=true;}ink.stroke();}
}
function results(r){
 const W=video.videoWidth||640,H=video.videoHeight||480;
 if(overlay.width!==W||overlay.height!==H){overlay.width=W;overlay.height=H;}
 ink.clearRect(0,0,W,H);const pose=r.poseLandmarks,f=r.faceLandmarks;
 skeleton(pose,[[15,13,11,12,14,16],[11,23,24,12]],'#ffc875');skeleton(r.leftHandLandmarks,edges,'#65ffe1');skeleton(r.rightHandLandmarks,edges,'#65ffe1');
 const dist=(a,b)=>Math.hypot((a.x-b.x)*W/H,a.y-b.y);
 if(window.flightInput){
  const side=lastSide&&r[lastSide]?lastSide:r.rightHandLandmarks?'rightHandLandmarks':'leftHandLandmarks';
  const hand=r[side];
  if(side!==lastSide)window.flightInput(null);
  lastSide=hand?side:'';
  window.flightInput(hand,dist);return;
 }
 const raised=(w,s)=>pose&&pose[w].visibility>.55&&pose[s].visibility>.55&&pose[w].y<pose[s].y-.055;
 const arms=Number(!!raised(15,11))+Number(!!raised(16,12));
 view.power=arms===2?1:0;byId('bodyState').textContent=pose?['In frame','One hand raised','Both hands raised'][arms]:'Out of frame';
 let expression='Out of frame';if(f){const width=dist(f[61],f[291])/Math.max(.001,dist(f[234],f[454]));neutralWidth??=width;
 const lift=(f[13].y+f[14].y-f[61].y-f[291].y)/Math.max(.001,dist(f[61],f[291]));
 expression=dist(f[13],f[14])/Math.max(.001,dist(f[61],f[291]))>.21?'Mouth open':(width>neutralWidth*1.07||width>.38)&&lift>.06?'Possible smile':'Neutral';}
 else neutralWidth=null;byId('face').textContent=expression;
 const side=lastSide&&r[lastSide]?lastSide:r.rightHandLandmarks?'rightHandLandmarks':'leftHandLandmarks',hand=r[side];
 if(!hand){anchor=null;grip=false;lastSide='';byId('action').textContent='Show your palm';return;}
 if(side!==lastSide){anchor=null;grip=false;}lastSide=side;
 const span=Math.max(.015,dist(hand[5],hand[17])),gap=dist(hand[4],hand[8])/span;
 grip=gap<(grip?.44:.30);const x=1-hand[8].x,y=hand[8].y;
 if(grip){if(anchor){const dx=clamp(x-anchor.x,-.12,.12),dy=clamp(y-anchor.y,-.12,.12);
 view.yaw+=dx*7;view.pitch+=dy*6;view.roll+=((anchor.x-anchor.cx)*dy-(anchor.y-anchor.cy)*dx)*14;anchor.x=x;anchor.y=y;}
 else anchor={x,y,cx:1-hand[0].x,cy:hand[0].y};view.manual=true;byId('action').textContent='Rotating';}
 else {anchor=null;const open=[8,12,16,20].filter(i=>dist(hand[i],hand[0])>dist(hand[i-2],hand[0])*1.15).length>=3;
 if(open){view.tx=clamp((.5-hand[9].x)*3,-1,1);view.ty=clamp((hand[9].y-.5)*3,-1,1);}
 byId('action').textContent=open?'Moving diamond':'Holding position';}
}
async function start(){
 const run={};session=run;camera.textContent='Stop camera';statusText('Waiting for camera permission…');
 try{
 if(!navigator.mediaDevices?.getUserMedia)throw Error('unsupported');
 const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false});
 if(session!==run){stream.getTracks().forEach(t=>t.stop());return;}run.stream=stream;video.srcObject=stream;await video.play();if(session!==run)return;
 stream.getVideoTracks()[0].onended=()=>{if(session===run)stop('Camera disconnected.');};
 byId('idle').hidden=true;statusText('Loading motion tracking…');run.timer=setTimeout(()=>{if(session===run)stop('Loading timed out. Check your connection and try again.');},120000);
 await loadModelScript();if(session!==run)return;
 run.model=new Holistic({locateFile:file=>engineBase+file});run.model.setOptions({modelComplexity:0,smoothLandmarks:true,enableSegmentation:false,minDetectionConfidence:.55,minTrackingConfidence:.55});
 run.model.onResults(r=>{if(session===run){if(!run.ready){clearTimeout(run.timer);run.ready=true;statusText('Tracking active. Keep your shoulders and hands in view.');}results(r);}});
 let previous=-1;
 async function frame(){if(session!==run)return;if(video.readyState>=2&&previous!==video.currentTime){previous=video.currentTime;run.busy=true;
 try{await run.model.send({image:video});}catch{if(session===run)stop('Tracking failed. Check your connection and WebGL support.');}finally{run.busy=false;if(session!==run)closeModel(run);}}
 if(session===run)requestAnimationFrame(frame);}frame();
 }catch(e){if(session===run)stop(e.name==='NotAllowedError'?'Camera permission denied. Allow access in your browser settings.':e.name==='NotFoundError'?'No camera found. Touch and keyboard controls are available.':e.name==='NotReadableError'?'Camera is busy. Close other camera apps and try again.':'Camera could not start. Check camera access and use HTTPS or localhost.');}
}
camera.onclick=()=>session?stop('Camera off.'):start();
window.addEventListener('pagehide',()=>{if(session)stop('Camera off.');});
