'use strict';
const MotionTracking=(() => {
 const byId=id=>document.getElementById(id);
 function describeHand(points,side,dist){
  if(!points)return null;
  const fingers=[8,12,16,20].map(i=>dist(points[i],points[0])/Math.max(.001,dist(points[i-2],points[0])));
  const center={x:0,y:0};
  for(const i of [0,5,9,13,17]){center.x+=points[i].x/5;center.y+=points[i].y/5;}
  const width=dist(points[5],points[17]),pinchGap=dist(points[4],points[8]);
  return {points,side,center,fingers,width,pinchGap,pinchRatio:pinchGap/Math.max(.015,width),
   length:dist(points[0],points[9]),fingerSpan:dist(points[8],points[20]),
   tip:{x:1-points[8].x,y:points[8].y},extended:fingers.filter(r=>r>1.15).length};
 }
 function connect({mode='hands',expressions=false,onFrame}){
 let owner;try{owner=window.parent.MotionSession;}catch{}
 const mount=document.querySelector('[data-motion-camera]');
 if(mount){
  mount.innerHTML='<div class="preview"><video id="video" playsinline muted></video><canvas id="overlay"></canvas><span id="idle">◎</span></div><button id="camera">Enable camera</button><p id="status" role="status"></p>';
  byId('status').textContent=mount.dataset.motionCamera||'Show one hand to the camera. Video stays on your device.';
 }
 const video=byId('video'),camera=byId('camera'),overlay=byId('overlay'),ink=overlay.getContext('2d');
 const engineBase='https://cdn.jsdelivr.net/npm/@mediapipe/holistic@0.5.1675471629/';
 let session=null,scriptReady=null,lastSide='';
 const faceReader=expressions?new FaceReadout():null;
 const calibrate=byId('calibrate');
 if(calibrate&&faceReader)calibrate.onclick=()=>faceReader.reset();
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
  if(old){clearTimeout(old.timer);cancelAnimationFrame(old.frame||0);if(!owner)old.stream?.getTracks().forEach(t=>t.stop());old.stream?.getVideoTracks()[0]?.removeEventListener('ended',old.ended);if(!old.busy)closeModel(old);}
  video.srcObject=null;ink.clearRect(0,0,overlay.width,overlay.height);byId('idle').hidden=false;
  camera.textContent='Enable camera';statusText(message);lastSide='';faceReader?.reset();
  if(calibrate)calibrate.hidden=true;
  onFrame({active:false,body:false,hand:null,handChanged:true,hands:[],pose:null,arms:0,expression:null,calibrated:false,signals:null,now:performance.now()});
 }
 function closeModel(run){if(run.model&&!run.closed){run.closed=true;Promise.resolve(run.model.close()).catch(()=>{});}}
 const edges=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[0,17]];
 function skeleton(points,paths,color){
  if(!points)return;ink.strokeStyle=color;ink.lineWidth=2;for(const path of paths){ink.beginPath();let active=false;for(const idx of path){const p=points[idx];if(!p||(p.visibility??1)<.5){active=false;continue;}const x=p.x*overlay.width,y=p.y*overlay.height;active?ink.lineTo(x,y):ink.moveTo(x,y);active=true;}ink.stroke();}
 }
 function results(r){
  const W=video.videoWidth||640,H=video.videoHeight||480,now=performance.now();
  if(overlay.width!==W||overlay.height!==H){overlay.width=W;overlay.height=H;}
  ink.clearRect(0,0,W,H);
  const pose=r.poseLandmarks||null,face=r.faceLandmarks;
  skeleton(pose,[[15,13,11,12,14,16],[11,23,24,12]],'#ffc875');
  const dist=(a,b)=>Math.hypot((a.x-b.x)*W/H,a.y-b.y);
  const hands=[];
  for(const side of ['right','left']){
   const points=r[side+'HandLandmarks'];if(!points)continue;
   skeleton(points,edges,'#65ffe1');hands.push(describeHand(points,side,dist));
  }
  const hand=hands.find(h=>h.side===lastSide)||hands[0]||null;
  const side=hand?.side||'',handChanged=side!==lastSide;lastSide=side;
  const raised=(w,s)=>pose&&pose[w].visibility>.55&&pose[s].visibility>.55&&pose[w].y<pose[s].y-.055;
  const arms=Number(!!raised(15,11))+Number(!!raised(16,12));
  const body=session.body,expression=body&&faceReader?faceReader.read(face,dist,now):null;
  if(expression&&calibrate)calibrate.hidden=false;
  if(face&&faceReader)skeleton(face,[[33,159,133,145,33],[362,386,263,374,362],[61,13,291,14,61],[70,105,107],[336,334,300]],'#ffba8f');
  const signals=new Set(expression?expression.split(' · '):[]);
  if(arms)signals.add(arms===1?'One arm':'Both arms');
  for(const h of hands){
   if(h.fingers.filter(v=>v>1.17).length>=3)signals.add('Open palm');
   if(h.fingers.filter(v=>v<1.04).length>=3)signals.add('Fist');
   if(h.pinchGap<.33*h.width)signals.add('Pinch');
  }
  onFrame({active:true,body,hand,handChanged,hands,pose,arms,expression,calibrated:!!faceReader?.baseline,signals,now});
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
  const run={ready:false,body:(trackingMode?.value||mode)==='body'};session=run;
  camera.textContent='Stop camera';statusText('Waiting for camera permission…');
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('unsupported');
   const stream=owner?await owner.acquire():await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'user'},width:{ideal:640},height:{ideal:480},frameRate:{ideal:24}},audio:false});
   if(session!==run){if(!owner)stream.getTracks().forEach(t=>t.stop());return;}
   run.stream=stream;video.muted=true;video.srcObject=stream;await video.play();
   if(session!==run)return;
   video.classList.add('active');byId('idle').hidden=true;
   run.ended=()=>{if(session===run){owner?.stop();stop('Camera disconnected.');}};
   stream.getVideoTracks()[0].addEventListener('ended',run.ended);
   statusText('Camera connected. Loading tracking files…');
   run.timer=setTimeout(()=>{if(session===run){owner?.stop();stop('Tracking timed out. Check your connection and try again.');}},90000);
   if(run.body){
    await loadModelScript();if(session!==run)return;
    run.model=new Holistic({locateFile:file=>engineBase+file});
    run.model.setOptions({modelComplexity:0,smoothLandmarks:true,enableSegmentation:false,minDetectionConfidence:.45,minTrackingConfidence:.5});
    run.model.onResults(r=>{if(session===run){if(!run.ready){clearTimeout(run.timer);run.ready=true;statusText(faceReader?'Tracking active. Face the camera and relax your face for calibration.':'Tracking active.');}results(r);}});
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
       const side=data.handedness?.[0]?.[0]?.categoryName==='Left'?'left':'right';
       clearTimeout(run.timer);results({[side+'HandLandmarks']:hand});
       const hint=hand?'Hand tracked':'Show one hand, palm facing the camera';
       if(run.hint!==hint){statusText(hint);run.hint=hint;}
      }
     }catch{if(session===run){owner?.stop();stop(run.body?'Full body tracking failed. Select Hands mode and try again.':'Tracking stopped. Enable the camera to retry.');}}
     finally{run.busy=false;if(session!==run)closeModel(run);}
    }
    if(session===run)run.frame=requestAnimationFrame(frame);
   }
   run.frame=requestAnimationFrame(frame);
  }catch(e){if(session===run){owner?.stop();stop(cameraError(e));}}
 }
 camera.onclick=()=>{if(session){owner?.stop();stop('Camera off.');}else{owner?.enable();start();}};
 if(owner?.automatic)start();
 trackingMode?.addEventListener('change',()=>{if(session){stop('Switching tracking mode…');start();}});
 window.addEventListener('pagehide',()=>{if(session)stop('Camera off.');});
 }
 return {connect};
})();
