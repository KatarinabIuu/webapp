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
  const sway=reduced?0:.003*Math.sin(age*3.3);
  view.draw(player,enemy,clock,sway,desk?.5-.325*depth:.5);
  drawHideInterior(view.ctx,spot.kind,depth,clock,reduced);
  if(depth<1) {
    view.ctx.fillStyle='rgba(4,3,2,'+(1-depth)+')';
    view.ctx.fillRect(0,0,view.canvas.width,view.canvas.height);
  }
}
