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

// The two cues use simulation time. Air carries across the retreat and
// the gap between checks, even if the player never releases the button.
const breathCue=.20;
function stepShelter(dt) {
  const p=enemy.peek, h=enemy.hiding, pressed=holdingBreath();
  if(p && shelter.resume>0 && !pressed){
    shelter.resume-=dt;
    return false;
  }
  shelter.resume=0;
  const wasGasping=h.gasp>0, wasReady=p && p.phase==='warn' && p.remaining>breathCue;
  const pulled=enemy.updateHidden(dt,pressed);
  if(!wasGasping && h.gasp>0)audio.playBreath(true);
  if(!p && enemy.peek) {
    audio.playFootstep(shelter.spot.kind==='hideLocker'?'latch':'shuffle',-.25,enemy.peek.returning?.73:.45);
    shelter.pulse=0;
    shelter.released=false;
  } else if(p && !enemy.peek && enemy.mode==='extract') {
    shelter.alarm={...p,phase:'caught',time:clock};
    audio.playFootstep('wrench',0,.57);
  }
  if(wasReady && p.remaining<=breathCue)audio.playFootstep('shuffle',0,.57);
  if(enemy.peek && enemy.peek.phase!=='retreat') {
    if(enemy.peek.age>=shelter.pulse) {
      audio.playPulse();
      shelter.pulse+=Math.max(.39,.69-enemy.peek.age*.063-(enemy.peek.returning?.08:0));
    }
  } else if(p && p.phase==='retreat' && !shelter.released && !pressed) {
    audio.playBreath(false);
    shelter.released=true;
  }
  return pulled;
}

function showBreath(p) {
  const btn=byId('breath');
  const hide=!shelter || (enemy.mode==='extract'&&!p);
  btn.hidden=hide;
  playArea.classList.toggle('checking',!!p);
  if(hide)return;
  const {air,gasp}=enemy.hiding;
  const pressed=holdingBreath();
  const ready=p?.phase==='warn' && p.remaining>breathCue;
  const phase=p?.phase==='caught'?'caught':gasp>0||!air?'empty':
    p?.phase==='retreat'?'retreat':ready?'wait':p?'hold':'idle';
  const label=({
    caught:'들켰다',empty:'손 떼고 숨 쉬기',retreat:'숨을 내쉬세요',
    wait:pressed?'너무 일러요':'기다리세요',hold:pressed?'숨 참는 중':'지금 꾹 누르기',
    idle:pressed?'숨 참는 중':air<breathLimit?'숨 고르는 중':'숨 참기'
  })[phase];
  const text=btn.querySelector('span'), time=btn.querySelector('b');
  if(text.textContent!==label)text.textContent=label;
  const seconds=(Math.ceil(air*10)/10).toFixed(1)+' s';
  if(time.textContent!==seconds)time.textContent=seconds;
  if(btn.dataset.state!==phase)btn.dataset.state=phase;
  if(btn.getAttribute('aria-pressed')!==String(pressed))btn.setAttribute('aria-pressed',String(pressed));
  // Only the approach counts down. The duration of the stare stays unknown.
  if(ready)btn.querySelector('em').style.transform='scaleX('+((p.remaining-breathCue)/(p.warn-breathCue))+')';
  btn.lastElementChild.style.transform='scaleX('+clamp01(air/breathLimit)+')';
  btn.classList.toggle('low',air<.65);
}
