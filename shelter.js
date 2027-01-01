// An occupied shelter is still in the simulation. Only the player controller
// changes. The pursuer can be heard and seen through the opening in real time.
let shelter=null;

function enterShelter(spot) {
  if(shelter || !canExplore())return;
  if(!clearLine(level.grid,player.x,player.y,spot.cx,spot.cy)) {
    showToast('입구 바로 앞에서 숨을 수 있다.');
    return;
  }
  // Observe before repositioning the camera, never after the turn.
  enemy.beginHide(player,spot);
  shelter={spot,entered:clock,yaw:Math.atan2(spot.dy,spot.dx)};
  player.x=spot.cx+spot.dx*.19;
  player.y=spot.cy+spot.dy*.19;
  player.a=shelter.yaw;
  audio.playFootstep(spot.kind==='hideLocker'?'latch':'shuffle',0,.55);
  playArea.classList.add('concealed');
  byId('objective').textContent=spot.kind==='hideLocker'?'사물함 안':'책상 아래';
  byId('use').textContent='나오기';
  byId('prompt').hidden=false;
  byId('prompt').classList.remove('far');
  byId('prompt').querySelector('span').textContent='나오기';
  showToast('');
  drawShelter();
}

function leaveShelter(pulled=false) {
  if(!shelter)return;
  const {spot}=shelter;
  enemy.endHide();
  shelter=null;
  showBreath(null);
  playArea.classList.remove('concealed');
  byId('use').textContent='조사';
  previousGoal=previousHint=null;
  releaseControls();
  if(!pulled) {
    player.x=spot.cx+spot.dx*.46;
    player.y=spot.cy+spot.dy*.46;
    audio.playFootstep('shuffle',0,.44);
    view.draw(player,enemy,clock);
    updateHud();
  }
}

function drawShelter() {
  const {spot,entered,yaw}=shelter;
  const desk=spot.kind==='hideDesk';
  const limit=desk?1.05:.57;
  player.a=yaw+Math.max(-limit,Math.min(limit,signedAngle(player.a-yaw)));
  const age=clock-entered, reduced=reducedMotion.matches;
  const depth=reduced?1:ramp(age,0,.34);
  const p=enemy.peek || shelter.alarm;
  const sway=reduced||holdingBreath()?0:.003*Math.sin(age*3.3);
  const kind=encounters[roomMonsters[level.id]].kind;
  const close=p && p.lean>.32 && gripCell(kind,2);
  view.draw(player,close?null:enemy,clock,sway,desk?.5-.325*depth:.5);
  if(p)drawInspection(view.ctx,kind,desk,p,player.a-yaw,clock,reduced);
  drawHideInterior(view.ctx,spot.kind,depth,clock,reduced);
  showBreath(p);
  if(depth<1) {
    view.ctx.fillStyle='rgba(4,3,2,'+(1-depth)+')';
    view.ctx.fillRect(0,0,view.canvas.width,view.canvas.height);
  }
}

// Keep the prompt and the inspection on simulation time, including the
// re-entry window for picking up the key after closing a map or a dialog.
function stepShelter(dt) {
  const p=enemy.peek, pressed=holdingBreath();
  if(p && shelter.resume>0 && !pressed){
    shelter.resume-=dt;
    return false;
  }
  shelter.resume=0;
  const pulled=enemy.updateHidden(dt,pressed);
  if(!p && enemy.peek) {
    audio.playFootstep(shelter.spot.kind==='hideLocker'?'latch':'shuffle',-.25,.45);
    shelter.pulse=0;
    shelter.released=false;
  } else if(p && !enemy.peek) {
    if(enemy.mode==='extract') {
      shelter.alarm={...p,phase:'caught',time:clock};
      audio.playFootstep('wrench',0,.57);
    }
    held.delete('Space');
    breathPointer=null;
  }
  if(enemy.peek && enemy.peek.phase!=='retreat') {
    if(enemy.peek.age>=shelter.pulse) {
      audio.playPulse();
      shelter.pulse+=.71-enemy.peek.age*.062;
    }
  } else if(p && p.phase==='retreat'&&!shelter.released) {
    audio.playFootstep('shuffle',.33,.32);
    shelter.released=true;
  }
  return pulled;
}

function showBreath(p) {
  const btn=byId('breath');
  if(!p && btn.hidden)return;
  playArea.classList.toggle('checking',!!p);
  btn.hidden=!p;
  if(!p)return;
  const {phase,remaining,duration}=p;
  const done=phase==='retreat', caught=phase==='caught';
  const pressed=holdingBreath()&&!done&&!caught;
  const label=done?'숨을 내쉬세요':caught?'들켰다':pressed?'숨 참는 중':'꾹 눌러 숨 참기';
  const text=btn.querySelector('span');
  if(text.textContent!==label)text.textContent=label;
  if(btn.dataset.state!==phase)btn.dataset.state=phase;
  if(btn.getAttribute('aria-pressed')!==String(pressed))btn.setAttribute('aria-pressed',String(pressed));
  const progress=remaining/duration;
  btn.lastElementChild.style.transform='scaleX('+(phase==='warn'?1-progress:progress)+')';
}
