'use strict';
const video=byId('video'),camera=byId('camera'),overlay=byId('overlay'),ink=overlay.getContext('2d');
const holisticPackage = '@mediapipe/holistic@0.5.1675471629/';
const engineBase = 'https://cdn.jsdelivr.net/npm/' + holisticPackage;
let session=null,scriptReady=null,grip=false,anchor=null,lastSide='';
const faceReader = (window.arcadeInput||window.flightInput||window.penInput) ? null : new FaceReadout();
const calibrate = byId('calibrate');
if (calibrate) calibrate.onclick = () => faceReader.reset();
const statusText=t=>{byId('status').textContent=t;};
function loadModelScript(){
 if(window.Holistic)return Promise.resolve();
 if(!scriptReady)scriptReady=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src=engineBase+'holistic.js';
  script.onload=resolve;
  script.onerror=()=>{scriptReady=null;script.remove();reject(Error('model'));};
  document.head.appendChild(script);
 });
 return scriptReady;
}
function stop(message){
 const old=session;session=null;video.classList.remove('active');
 if(old){clearTimeout(old.timer);cancelAnimationFrame(old.frame||0);old.stream?.getTracks().forEach(t=>t.stop());if(!old.busy)closeModel(old);}
 video.srcObject=null;ink.clearRect(0,0,overlay.width,overlay.height);byId('idle').hidden=false;
 camera.textContent='Enable camera';statusText(message);if(window.arcadeInput){window.arcadeInput(null);}else if(window.flightInput){window.flightTrackingReady=false;window.flightInput(null);}else if(window.penInput){window.penInput(null);}else if(window.puzzleInput){window.puzzleInput(null);}else{byId('action').textContent='Drag to rotate';}
 if(!window.arcadeInput&&!window.flightInput&&!window.penInput&&!window.puzzleInput){byId('bodyState').textContent=byId('face').textContent='—';view.power=0;}grip=false;anchor=null;lastSide='';faceReader?.reset();if(calibrate)calibrate.hidden=true;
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
 if(window.arcadeInput){window.arcadeInput(r,dist);return;}
 if(window.penInput){window.penInput(r.rightHandLandmarks||r.leftHandLandmarks,dist);return;}
 if(window.flightInput){
  const side=lastSide&&r[lastSide]?lastSide:r.rightHandLandmarks?'rightHandLandmarks':'leftHandLandmarks';
  const hand=r[side];
  if(side!==lastSide)window.flightInput(null);
  lastSide=hand?side:'';
  window.flightInput(hand,dist);return;
 }
 const raised=(w,s)=>pose&&pose[w].visibility>.55&&pose[s].visibility>.55&&pose[w].y<pose[s].y-.055;
 const arms=Number(!!raised(15,11))+Number(!!raised(16,12));
 if(window.puzzleInput){
  const motions=new Set(),now=performance.now();
  const face=faceReader.read(f,dist,now);
  face.split(' · ').forEach(label=>motions.add(label));
  if(arms===1)motions.add('One arm');
  if(arms===2)motions.add('Both arms');
  for(const hand of [r.leftHandLandmarks,r.rightHandLandmarks]){
   if(!hand)continue;
   const ratios=[8,12,16,20].map(i=>dist(hand[i],hand[0])/Math.max(.001,dist(hand[i-2],hand[0])));
   if(ratios.filter(v=>v>1.17).length>=3)motions.add('Open palm');
   if(ratios.filter(v=>v<1.04).length>=3)motions.add('Fist');
   if(dist(hand[4],hand[8])<.33*dist(hand[5],hand[17]))motions.add('Pinch');
  }
  calibrate.hidden=false;
  window.puzzleInput(motions,now,faceReader.baseline!==null);
  return;
 }
 view.power=arms===2?1:0;byId('bodyState').textContent=pose?['In frame','One hand raised','Both hands raised'][arms]:'Out of frame';
 if(session?.body){
  byId('face').textContent=faceReader.read(f,dist,performance.now());
  calibrate.hidden=false;
  if(f) skeleton(f,[[33,159,133,145,33],[362,386,263,374,362],[61,13,291,14,61],[70,105,107],[336,334,300]],'#ffba8f');
 }
 const side=lastSide&&r[lastSide]?lastSide:r.rightHandLandmarks?'rightHandLandmarks':'leftHandLandmarks',hand=r[side];
 if(!hand){anchor=null;grip=false;lastSide='';byId('action').textContent='Show your palm';return;}
 if(side!==lastSide){anchor=null;grip=false;}lastSide=side;
 const span=Math.max(.015,dist(hand[5],hand[17])),gap=dist(hand[4],hand[8])/span;
 grip=gap<(grip?.44:.30);const x=1-hand[8].x,y=hand[8].y;
 if(grip){if(anchor){const dx=clamp(x-anchor.x,-.12,.12),dy=clamp(y-anchor.y,-.12,.12);
 aim.yaw+=dx*7;aim.pitch+=dy*6;aim.roll+=((anchor.x-anchor.cx)*dy-(anchor.y-anchor.cy)*dx)*14;anchor.x=x;anchor.y=y;}
 else anchor={x,y,cx:1-hand[0].x,cy:hand[0].y};view.manual=true;byId('action').textContent='Rotating';}
 else {anchor=null;const open=[8,12,16,20].filter(i=>dist(hand[i],hand[0])>dist(hand[i-2],hand[0])*1.15).length>=3;
 if(open){view.tx=clamp((.5-hand[9].x)*3,-1,1);view.ty=clamp((hand[9].y-.5)*3,-1,1);}
 byId('action').textContent=open?'Moving diamond':'Holding position';}
}
const trackingMode=byId('trackingMode');
const handPackage='@mediapipe/tasks-vision@0.10.22-rc.20250304';
const modelUrl='https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
async function handModel(run){
 const sources=[['https://cdn.jsdelivr.net/npm/'+handPackage+'/',modelUrl],['https://unpkg.com/'+handPackage+'/',modelUrl]];
 for(const [base,externalModel] of sources){
  if(session!==run)return;
  try{
   const {FilesetResolver,HandLandmarker}=await import(base+'vision_bundle.mjs');
   const files=await FilesetResolver.forVisionTasks(base+'wasm');
   const tracker=await HandLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:externalModel,delegate:'CPU'},runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.45,minHandPresenceConfidence:.45,minTrackingConfidence:.5});
   if(session!==run){tracker.close();return;}
   return tracker;
  }catch(error){run.loadError=error;}
 }
 throw Error('model');
}
function cameraError(e){
 if(e.name==='NotAllowedError'||e.name==='SecurityError')return 'Camera access is blocked. Open this page in Chrome or Safari and allow Camera in site settings.';
 if(e.name==='NotFoundError')return 'No camera found. Connect a webcam or use touch and keyboard.';
 if(e.name==='NotReadableError')return 'Camera is busy. Close other camera apps and try again.';
 if(e.message==='unsupported')return 'Open this page directly in a browser using HTTPS or localhost.';
 if(e.message==='model')return 'Could not load tracking files. Check your connection and enable the camera again.';
 return 'Camera tracking could not start. Try Hands mode in a current browser.';
}
async function start(){
 const run={ready:false,body:!!window.arcadeInput||!!window.puzzleInput||trackingMode?.value==='body'};session=run;
 camera.textContent='Stop camera';statusText('Waiting for camera permission…');
 try{
  if(!navigator.mediaDevices?.getUserMedia)throw Error('unsupported');
  const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'user'},width:{ideal:640},height:{ideal:480},frameRate:{ideal:24}},audio:false});
  if(session!==run){stream.getTracks().forEach(t=>t.stop());return;}
  run.stream=stream;video.muted=true;video.srcObject=stream;await video.play();
  if(session!==run)return;
  video.classList.add('active');byId('idle').hidden=true;
  stream.getVideoTracks()[0].onended=()=>{if(session===run)stop('Camera disconnected.');};
  statusText('Camera connected. Loading tracking files…');
  run.timer=setTimeout(()=>{if(session===run)stop('Tracking timed out. Check your connection and try again.');},90000);
  if(run.body){
   await loadModelScript();if(session!==run)return;
   run.model=new Holistic({locateFile:file=>engineBase+file});
   run.model.setOptions({modelComplexity:0,smoothLandmarks:true,enableSegmentation:false,minDetectionConfidence:.45,minTrackingConfidence:.5});
   run.model.onResults(r=>{if(session===run){if(!run.ready){clearTimeout(run.timer);run.ready=true;statusText(window.arcadeInput?'Tracking active.': 'Tracking active. Face the camera and relax your face for calibration.');}results(r);}});
  }else{
   run.model=await handModel(run);if(session!==run)return;
  }
  let previousTime=-1,lastFrame=-Infinity;
  async function frame(now){
   if(session!==run)return;
   if(video.readyState>=2&&video.currentTime!==previousTime&&now-lastFrame>=48){
    previousTime=video.currentTime;lastFrame=now;run.busy=true;
    try{
     if(run.body)await run.model.send({image:video});
     else{
      const data=run.model.detectForVideo(video,now),hand=data.landmarks[0];
      clearTimeout(run.timer);if(window.flightInput)window.flightTrackingReady=true;results({rightHandLandmarks:hand});
      if(!window.flightInput&&!window.penInput){byId('face').textContent=byId('bodyState').textContent='Full body mode';}
      const hint=hand?'Hand tracked':'Show one hand, palm facing the camera';
      if(run.hint!==hint){statusText(hint);run.hint=hint;}
     }
    }catch{if(session===run)stop(run.body?'Full body tracking failed. Select Hands mode and try again.':'Tracking stopped. Enable the camera to retry.');}
    finally{run.busy=false;if(session!==run)closeModel(run);}
   }
   if(session===run)run.frame=requestAnimationFrame(frame);
  }
  run.frame=requestAnimationFrame(frame);
 }catch(e){if(session===run)stop(cameraError(e));}
}
camera.onclick=()=>session?stop('Camera off.'):start();
trackingMode?.addEventListener('change',()=>{if(session){stop('Switching tracking mode…');start();}});
window.addEventListener('pagehide',()=>{if(session)stop('Camera off.');});
