'use strict';
// This document owns capture. Replacing a scene disposes its game and detector only.
(() => {
 const frame=document.querySelector('iframe');
 const root=new URL('.',location.href);
 let stream=null,pending=null,generation=0,automatic=true;
 try{automatic=sessionStorage.getItem('motion-camera')!=='off';}catch{}
 function preference(on){automatic=on;try{sessionStorage.setItem('motion-camera',on?'on':'off');}catch{}}
 function release(){
  generation++;pending=null;
  stream?.getTracks().forEach(track=>track.stop());stream=null;
 }
 function acquire(){
  if(stream?.getVideoTracks().some(track=>track.readyState==='live'))return Promise.resolve(stream);
  if(pending)return pending;
  if(!navigator.mediaDevices?.getUserMedia)return Promise.reject(Error('unsupported'));
  const epoch=generation;
  pending=navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'user'},width:{ideal:640},height:{ideal:480},frameRate:{ideal:24}},audio:false})
   .then(media=>{
    if(epoch!==generation){media.getTracks().forEach(t=>t.stop());throw Error('Cancelled');}
    stream=media;return stream;
   }).catch(error=>{if(epoch===generation)preference(false);throw error;})
   .finally(()=>{if(epoch===generation)pending=null;});
  return pending;
 }
 const currentPage=()=>location.pathname.split('/').pop()||'index.html';
 function show(){frame.contentWindow.location.replace(new URL('scenes/'+currentPage()+location.search+location.hash,root).href);}
 window.MotionSession={
  acquire,get automatic(){return automatic;},
  enable(){preference(true);},stop(){preference(false);release();},
  navigate(url){const next=new URL(url,root);
   if(next.origin!==root.origin||new URL('.',next).href!==root.href||!next.pathname.endsWith('.html'))return false;
   if(next.href!==location.href){history.pushState(null,'',next.href);show();}return true;
  }
 };
 frame.addEventListener('load',()=>{
  const doc=frame.contentDocument;if(!doc?.title)return;
  document.title=doc.title;frame.title=doc.title;
  doc.addEventListener('click',event=>{
   const a=event.target.closest('a[href]');if(!a||event.defaultPrevented||event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||a.target||a.hasAttribute('download'))return;
   if(window.MotionSession.navigate(a.href))event.preventDefault();
  });
 });
 window.addEventListener('popstate',show);
 window.addEventListener('pagehide',release);
 window.addEventListener('pageshow',e=>{if(e.persisted)show();});
 show();
})();
