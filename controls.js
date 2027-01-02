const held=new Set();
let pausedBreath=false;
let padId,look,analogX=0,analogY=0,toggleRun=false;
const pad=byId('pad'),atlas=byId('atlas'), help=byId('help');
const movementKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight']);
function releaseControls(pausing=false,keepMovement=false){
  pausedBreath=pausing && held.has('Space');
  // Carry movement across a doorway. Dialogs, hiding, loss of focus and
  // actual captures always clear the whole controller.
  if(keepMovement){
    for(const key of held)if(!movementKeys.has(key))held.delete(key);
  }else{
    held.clear();
    lateral=0;
  }
  breathPointer=null;
  look=null;padId=null;analogX=analogY=0;toggleRun=false;
  pad.firstElementChild.style.transform='';
  byId('run').setAttribute('aria-pressed','false');
}

function readControls(){
  const key=(a,b)=>held.has(a)||held.has(b)?1:0;
  return {forward:key('KeyW','ArrowUp')-key('KeyS','ArrowDown')-analogY,
    strafe:key('KeyD')-key('KeyA')+analogX,turn:key('ArrowRight')-key('ArrowLeft'),
    run:toggleRun||key('ShiftLeft','ShiftRight')};
}

// Pointer lock supplies relative deltas without running into a screen
// edge. A native dialog and a locked pointer must never compete for clicks.
let mousePlay=false, lockPending=false, freeLook=false, fallbackLook=false;
let releasing=false;
function freeMouse() {
  if(document.pointerLockElement===stage) {
    releasing=true;
    document.exitPointerLock();
  }
}
function startLook(event) {
  // A tap may be followed by a compatibility mouse event on a phone.
  // Acquire the pointer only when the primary pointing device is precise.
  mousePlay=event?.pointerType!=='touch' && matchMedia('(pointer: fine)').matches;
  freeLook=fallbackLook=false;
  stage.classList.remove('relock');
  resumeLook();
}
function lockUnavailable(){
  lockPending=false;
  if(!mousePlay||!canExplore()||freeLook||document.pointerLockElement===stage)return;
  fallbackLook=!stage.requestPointerLock || navigator.userActivation?.isActive===true;
  stage.classList.toggle('relock',!fallbackLook);
  if(fallbackLook)showToast('마우스를 움직이거나 방향키로 둘러보세요.');
}
function resumeLook(){
  if(!mousePlay||freeLook||lockPending||!canExplore()||document.pointerLockElement===stage)return;
  if(!stage.requestPointerLock){lockUnavailable();return;}
  if(!document.hasFocus()){stage.classList.add('relock');return;}
  lockPending=true;
  try{stage.requestPointerLock()?.catch(lockUnavailable);}catch{lockUnavailable();}
}
function toggleLook(){
  if(document.pointerLockElement===stage||fallbackLook&&!freeLook) {
    freeLook=true;
    freeMouse();
    showToast('화면을 클릭하거나 L을 눌러 마우스 시점으로 돌아갑니다.');
  }else{
    mousePlay=true;freeLook=false;
    resumeLook();
  }
}
document.addEventListener('pointerlockerror',lockUnavailable);
document.addEventListener('pointerlockchange',()=>{
  lockPending=false;look=null;
  if(document.pointerLockElement===stage) {
    releasing=false;
    stage.classList.remove('relock');
    if(!canExplore()||!document.hasFocus()||freeLook){freeMouse();return;}
    fallbackLook=false;
  }else if(releasing){
    releasing=false;
    if(canExplore())resumeLook();
  }else if(canExplore()&&mousePlay&&!freeLook){
    // Esc can release the mouse without a keydown reaching the page.
    pausePlay();
  }
});
document.addEventListener('mousemove',e=>{
  if(!canExplore()||!document.hasFocus())return;
  if(document.pointerLockElement!==stage &&
      !(mousePlay && fallbackLook && !freeLook && stage.contains(e.target)))return;
  const gain=preferences.sensitivity/100;
  player.a+=e.movementX*.0029*gain;
  if(!shelter)player.pitch=Math.max(-.33,Math.min(.33,(player.pitch||0)-e.movementY*.0017*gain));
});

function pausePlay(){
  if(!worldRuns() || stopFlush)return;
  releaseControls(true);
  freeMouse();showHelp(true);
}
for(const dialog of [help,atlas,puzzleDialog]) {
  dialog.addEventListener('close',()=>{
    const resumeKey=pausedBreath;
    releaseControls();
    if(!canExplore())return;
    if(shelter && dialog===help){
      if(resumeKey)held.add('Space');
      else if(enemy.peek)shelter.resume=.65;
    }
    stage.focus({preventScroll:true});
    resumeLook();
  });
}
byId('pause-btn').onclick=pausePlay;
window.addEventListener('blur',()=>{
  if(worldRuns() && !stopFlush)pausePlay();
  else {freeMouse();releaseControls();}
});
document.addEventListener('visibilitychange',()=>{
  lastFrame=performance.now();
  if(document.hidden){freeMouse();audio.creature?.pause();releaseControls();}
  else if(shelter && enemy.peek)shelter.resume=.65;
});
document.addEventListener('keyup',e=>{
  held.delete(e.code);
  if(e.code==='Space')pausedBreath=false;
});
document.addEventListener('keydown',e=>{
  if(byId('settings').open)return;
  if(e.code==='Space' && pausedBreath && e.repeat){e.preventDefault();return;}
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.code==='KeyP'&&help.open&&!e.repeat){help.close();return;}
  if(help.open)return;
  if(e.code==='KeyP'&&!e.repeat && worldRuns()){e.preventDefault();pausePlay();return;}
  if(e.code==='KeyM'&&atlas.open&&!e.repeat) {atlas.close();return;}
  if(roomTimer && !document.hidden && !usingObject() && movementKeys.has(e.code)){
    held.add(e.code);
    return;
  }
  if(!canExplore())return;
  if(e.code==='Escape'){e.preventDefault();pausePlay();return;}
  if(movementKeys.has(e.code)||['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.code)){
    e.preventDefault();held.add(e.code);
  }
  if(e.code==='Space'&&shelter){
    e.preventDefault();
    if(!e.repeat)held.add('Space');
    return;
  }
  if(e.repeat)return;
  if(e.code==='KeyM')openPlan();
  if(e.code==='KeyL')toggleLook();
  if(e.code==='KeyV'){e.preventDefault();roomMic.toggle();}
  if(e.code==='KeyE'||e.code==='Space'&&document.activeElement.tagName!=='BUTTON') {
    e.preventDefault();interact();
  }
});

const breathButton=byId('breath');
let breathPointer=null;
function holdingBreath() {
  return held.has('Space')||breathPointer!==null;
}
breathButton.oncontextmenu=e=>e.preventDefault();
breathButton.onpointerdown=e=>{
  if(!canExplore()||!shelter||breathPointer!==null||e.button!==0)return;
  e.preventDefault();
  breathPointer=e.pointerId;
  breathButton.setPointerCapture(e.pointerId);
};
breathButton.onpointerup=breathButton.onpointercancel=breathButton.onlostpointercapture=e=>{
  if(e.pointerId===breathPointer)breathPointer=null;
};

function movePad(e) {
  const r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
  const d=Math.max(r.width*.33,Math.hypot(x,y));
  analogX=x/d;analogY=y/d;
  pad.firstElementChild.style.transform='translate('+analogX*65+'%,'+analogY*65+'%)';
}
pad.onpointerdown=e=>{
  if(!canExplore()||padId!=null)return;
  pad.setPointerCapture(e.pointerId);padId=e.pointerId;movePad(e);
};
pad.onpointermove=e=>{if(e.pointerId===padId)movePad(e);};
pad.onlostpointercapture=e=>{
  if(e.pointerId===padId){analogX=analogY=0;padId=null;pad.firstElementChild.style.transform='';}
};
stage.onpointerdown=e=>{
  if(!canExplore()||look||e.button!==0)return;
  if(e.pointerType==='mouse' && (mousePlay||matchMedia('(pointer: fine)').matches)) {
    if(document.pointerLockElement===stage||fallbackLook&&!freeLook)interact();
    else {mousePlay=true;freeLook=false;resumeLook();}
    return;
  }
  stage.setPointerCapture(e.pointerId);
  look={id:e.pointerId,x:e.clientX,y:e.clientY,distance:0};
};
stage.onpointermove=e=>{
  if(!look||look.id!==e.pointerId||!canExplore())return;
  const delta=e.clientX-look.x;
  look.distance+=Math.abs(delta)+Math.abs(e.clientY-look.y);
  look.x=e.clientX;look.y=e.clientY;
  if(look.distance>4)player.a+=delta*3.8/Math.min(1040,innerWidth);
};
stage.onpointerup=e=>{
  if(look?.id!==e.pointerId)return;
  if(look.distance<7)interact(e.clientX/innerWidth,e.clientY/innerHeight);
  look=null;
};
stage.onlostpointercapture=e=>{if(look?.id===e.pointerId)look=null;};
byId('use').onclick=()=>interact();
byId('run').onclick=()=>{
  if(!canExplore())return;
  toggleRun=!toggleRun;
  byId('run').setAttribute('aria-pressed',String(toggleRun));
};

function openPlan(){
  if(!canExplore() || shelter && enemy.peek)return;
  releaseControls();
  byId('map-name').textContent=level.code+'  '+level.name;
  byId('map-goal').textContent=level.goal(gameState.flags);
  const canvas=byId('plan'),ctx=canvas.getContext('2d'),unit=38;
  const side=canvas.width=canvas.height=(Math.max(level.w,level.h)+1)*unit;
  ctx.translate((side-level.w*unit)/2,(side-level.h*unit)/2);
  for(let y=0;y<level.h;y++) for(let x=0;x<level.w;x++) {
    const wall=level.grid[y][x]==='#';
    ctx.fillStyle=wall?'#565c50':'#1b241f';
    ctx.fillRect(x*unit,y*unit,unit-(wall?0:1),unit-(wall?0:1));
  }
  const list=byId('places');list.replaceChildren();
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 29px monospace';
  for(const ob of level.objects) {
    const li=document.createElement('li'),num=document.createElement('b');
    const active=ob.active(),label=ob.i+1;
    li.classList.toggle('done',active);
    num.textContent=label;
    li.append(num,ob.label);list.append(li);
    ctx.fillStyle=active?'#9ebd97':'#e6d6a6';
    const {tx,ty}=ob.body;
    ctx.fillRect((tx-.45)*unit,(ty-.45)*unit,.9*unit,.9*unit);
    ctx.fillStyle='#161a11';ctx.fillText(label,tx*unit,(ty+.04)*unit);
  }
  for(const spot of level.shelters) {
    ctx.save();
    ctx.translate(spot.body.tx*unit,spot.body.ty*unit);
    ctx.transform(1,0,-.27,1,0,0);
    ctx.fillStyle='#191a14';ctx.fillRect(-10,-9,20,18);
    ctx.fillStyle='#f5c153';
    ctx.fillRect(-7,-7,5,14);ctx.fillRect(2,-7,5,14);
    ctx.restore();
  }
  ctx.translate(player.x*unit,player.y*unit);ctx.rotate(player.a);
  ctx.fillStyle='#ff654b55';ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,unit*1.7,-.58,.58);ctx.fill();
  ctx.fillStyle='#ff694b';ctx.strokeStyle='#ffddcb';ctx.lineWidth=3;
  ctx.beginPath();ctx.arc(0,0,unit*.29,0,Math.PI*2);ctx.fill();ctx.stroke();
  freeMouse();atlas.showModal();
}
byId('map-btn').onclick=openPlan;
byId('map-close').onclick=()=>atlas.close();

// A second finger doesn't produce a click in most browsers. Accept a touch
// release on movement/HUD controls even while the other thumb holds the stick.
for(const id of ['map-btn','pause-btn','run','use','map-close','sound-btn','fullscreen-btn','mic-hud']){
  const button=byId(id);
  button.addEventListener('touchend',event=>{
    if(!event.cancelable)return;
    event.preventDefault();
    const touch=event.changedTouches[0];
    if(button.contains(document.elementFromPoint(touch.clientX,touch.clientY)))button.click();
  },{passive:false});
}
