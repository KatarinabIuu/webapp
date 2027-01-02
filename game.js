const initialState = {
  currentRoom: 'B2',
  maxStrikes: 3,
  captures: 0,
  livesLost: 0,
  inventory: [],
  isJumpscarePlaying: false,
  isGameOver: false,
  isGameClear: false,
  isModalOpen: false,
  flags: {
    b2PowerOn: false,
    b1LogRead: false,
    b1RoomPuzzleSolved: false,
    b1RightLeverFound: false,
    b1BossDoorUnlocked: false,
    libraryBossClueFound: false,
    libraryKeyFound: false,
    libraryDoorOpen: false,
    vendingMachineSolved: false,
    restaurantDoorOpen: false,
    restaurantToiletSoundPlayed: false,
    toiletKeycardFound: false,
    toiletMirrorBroken: false,
    exitBreakerPulled: false
  }
};

const roomMonsters = {
  B2:'./B_ntt.png', B1:'./B_ntt.png', library:'./library_ntt.png',
  restaurant:'./restaurant_ntt.png', EXIT:'./EXIT_ntt.png'
};
const preloadedImages = {};
for(const file of new Set([...Object.values(roomMonsters), ...Object.values(strideSheets), ...Object.values(directionSheets), ...Object.values(captureSheets)])) {
  const img=new Image();
  img.src=file;
  img.decode?.().catch(()=>{});
  preloadedImages[file]=img;
}
window.gameState=structuredClone(initialState);
warmEncounter('B2');

// A short environmental scare can overlap a pursuit. An actual capture
// takes priority and must cancel the delayed cleanup of this overlay.
let stopFlush=null;
function triggerSkibidiEvent() {
  if (window.gameState.isJumpscarePlaying || window.gameState.isGameOver) return;
  window.gameState.isJumpscarePlaying = true;

  audio.playSkibidiFlush();
  if (navigator.vibrate) navigator.vibrate(60);

  const jsImg = document.getElementById('jumpscare-img');
  const jsLayer = document.getElementById('jumpscare-layer');
  const jsTint = document.getElementById('jumpscare-tint');

  jsLayer.style.backgroundColor = 'transparent';
  if (jsTint) {
    jsTint.classList.remove('strobe-active');
    jsTint.classList.add('hidden');
  }

  jsImg.src = './skibidi_ntt.png';
  jsImg.style.objectPosition = '';
  jsImg.classList.remove('js-img-monster', 'skibidi-active');
  jsImg.classList.add('js-img-skibidi');
  void jsImg.offsetWidth; // 애니메이션 재시작
  jsImg.classList.add('skibidi-active');
  jsLayer.classList.remove('hidden');

  stopFlush=()=>{
    clearTimeout(timer);
    stopFlush=null;
    jsImg.classList.remove('skibidi-active', 'js-img-skibidi');
    jsImg.classList.add('js-img-monster');
    jsLayer.classList.add('hidden');
    jsLayer.style.backgroundColor = '#000000';
    if (jsTint) jsTint.classList.remove('hidden');
    window.gameState.isJumpscarePlaying = false;
  };
  const timer=setTimeout(stopFlush,1300);
}

const byId = id => document.getElementById(id);
const playArea = byId('play-area');
const stage = byId('scene-interactive-area');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const player={x:0,y:0,a:0,pitch:0};
const view=new CorridorView(byId('world'));
let level,enemy,roomTimer,toastTimer,walkDistance=0,clock=0;
const spawnAfter=15;
let stamina=1, winded=false, sinceEntry=0, grace=0, exposure=0;
let stepPhase=0, bobAmplitude=0, lateral=0;
let lastStep=0, nextStep=0, previousGoal='', previousHint='';
const readyLevel=buildLevel('B2');
function warmLevel(){
  if (!level && !view.level) view.load(readyLevel);
}
setTimeout(warmLevel,80);
function showToast(text) {
  const toast = byId('toast-notify');
  clearTimeout(toastTimer);
  toast.textContent = text;
  toast.classList.toggle('visible', Boolean(text));
  if (text) toastTimer = setTimeout(() => toast.classList.remove('visible'), 2700);
}

function addItem(name, label) {
  if (gameState.inventory.length >= 4) return;
  gameState.inventory.push({ name, label });
  renderInventory();
}
function renderInventory() {
  const slots = byId('inventory-slots');
  slots.replaceChildren();
  for (let i = 0; i < 4; i++) {
    const item = gameState.inventory[i];
    const slot = document.createElement('div');
    slot.className = 'slot';
    if (item) {
      slot.setAttribute('aria-label', item.name);
      slot.innerHTML = `<svg class="icon"><use href="#item-${item.label}"/></svg><span>${item.label}</span>`;
    }
    slots.append(slot);
  }
}
function updateLivesDisplay() {
  const lives = byId('lives-container');
  const remaining = gameState.maxStrikes - gameState.livesLost;
  lives.setAttribute('aria-label', remaining + '개');
  lives.innerHTML = '<i></i>'.repeat(remaining) + '<i class="lost"></i>'.repeat(gameState.livesLost);
}


// Dialogs can own the pointer without stopping the room clock or its AI.
function worldRuns() {
  return level && !playArea.classList.contains('hidden') && !roomTimer &&
    !gameState.isGameClear && !gameState.isGameOver && (!gameState.isJumpscarePlaying || !!stopFlush) &&
    !byId('help').open && !byId('settings').open && !document.hidden;
}
function usingObject() {
  return gameState.isModalOpen || byId('atlas').open || !!stopFlush;
}
function canExplore() {
  return worldRuns() && !usingObject();
}
function scheduleRoom(room,delay=200) {
  if(roomTimer || !levels[room]) return;
  releaseControls(false,true);
  playArea.classList.add('moving');
  roomTimer=setTimeout(()=>changeRoom(room),delay);
}

function placePlayer(from) {
  const order=Object.keys(levels);
  const back=order.indexOf(from)>order.indexOf(level.id);
  if (back) {
    const door=level.objects.at(-1);
    const clear=clearLine(level.grid,door.cx,door.cy,door.cx+door.dx*1.6,door.cy+door.dy*1.6);
    const offset=clear?1.35:.5;
    player.x=door.cx+door.dx*offset;
    player.y=door.cy+door.dy*offset;
    player.a=Math.atan2(door.dy,door.dx);
    if(!clear)player.a+=level.grid[player.y+1|0][player.x|0]==='.'?(door.dx>0?1:-1)*Math.PI/2:Math.PI;
  } else [player.x,player.y,player.a]=level.start;
  player.pitch=0;
  walkDistance=nextStep=lastStep=exposure=stepPhase=bobAmplitude=lateral=0;
  stamina=1;winded=false;previousHint=null;
  byId('prompt').hidden=true;
  byId('danger').style.opacity=0;
  byId('stamina').style.opacity=0;
  releaseControls(false,!!from);
}

function changeRoom(id) {
  audio.creature?.reset();
  if(shelter)leaveShelter(true);
  const from=level?.id;
  clearTimeout(roomTimer); roomTimer=null;
  gameState.currentRoom=id;
  warmEncounter(id);
  level=id==='B2'?readyLevel:buildLevel(id);
  if(view.level!==level)view.load(level);
  enemy=new Stalker(level.grid,level.speed,Math.random,encounters[roomMonsters[id]].kind);
  sinceEntry=grace=0;
  placePlayer(from);
  audio.stopSad();
  byId('room-code').textContent=level.code;
  byId('current-location-text').textContent=level.name;
  showToast('');
  view.draw(player,null,clock);
  updateHud();
  playArea.classList.remove('moving');
  lastFrame=performance.now();
  stage.focus({preventScroll:true});
  if(from)resumeLook();
}

// Slide along solid walls. Substeps keep the player out of corners even on
// a slow device, after a dropped frame or during a diagonal sprint.
function movePlayer(forward,strafe,seconds,running) {
  const cos=Math.cos(player.a),sin=Math.sin(player.a), r=.185;
  const step=(running?playerPace.run:playerPace.walk)*seconds/Math.max(1,Math.hypot(forward,strafe));
  const count=Math.max(1,Math.ceil(step/.085));
  const dx=(forward*cos-strafe*sin)*step/count;
  const dy=(forward*sin+strafe*cos)*step/count;
  const open=(x,y)=>level.grid[y-r|0]?.[x-r|0]==='.' && level.grid[y-r|0]?.[x+r|0]==='.' &&
    level.grid[y+r|0]?.[x-r|0]==='.' && level.grid[y+r|0]?.[x+r|0]==='.' &&
    (!level.grid.furniture||level.grid.furniture.open(x,y,r));
  const x=player.x,y=player.y;
  for(let i=0;i<count;i++) {
    if(open(player.x+dx,player.y))player.x+=dx;
    if(open(player.x,player.y+dy))player.y+=dy;
  }
  return Math.hypot(player.x-x,player.y-y);
}

function interact(ratio=.5,row=null) {
  if(!canExplore())return;
  if(shelter) {
    if(clock-shelter.entered>.38)leaveShelter();
    return;
  }
  const picked=view.pick(ratio,row);
  if(!picked) return;
  const {item,distance}=picked;
  if(distance>useRange) {showToast(item.label+'에 더 가까이 다가가세요.');return;}
  // A pickup, switch or hint keeps the current stride. The action itself
  // takes ownership of input only if it opens a dialog or enters cover.
  item.action();
  if(!roomTimer && !gameState.isGameClear) updateHud();
}

function updateHud() {
  if(shelter)return;
  const goal=level.goal(gameState.flags);
  if(goal!==previousGoal) {
    previousGoal=goal;
    byId('objective').textContent=goal;
  }
  const hit=view.pick(), near=hit && hit.distance<=useRange;
  const text=hit && hit.distance<4.6 ? hit.item.label + (!near?' · 접근':'') : '';
  if(text!==previousHint) {
    previousHint=text;
    byId('prompt').hidden=!text;
    byId('prompt').classList.toggle('far',!near);
    byId('prompt').querySelector('span').textContent=text;
    byId('aim').classList.toggle('near',!!near);
    byId('use').classList.toggle('near',!!near);
    byId('use').textContent=near&&hit.item.hide?'숨기':'조사';
  }
}

function caught() {
  if(!worldRuns())return;
  stopFlush?.();
  gameState.isJumpscarePlaying=true;
  if(gameState.isModalOpen)closePuzzleModal();
  if(byId('atlas').open)byId('atlas').close();
  audio.creature?.reset();
  const pulled=shelter?.spot.kind;
  if(pulled)leaveShelter(true);
  gameState.captures++;
  stepPhase=bobAmplitude=lateral=0;
  freeMouse();
  releaseControls(); showToast('');
  audio.stopSad();
  playArea.inert=true;
  // Face the actual attacker, keeping this passage as the attack backdrop.
  player.a=Math.atan2(enemy.y-player.y,enemy.x-player.x);
  player.pitch=0;
  view.draw(player,null,clock);
  playEncounter(level.id,escaped=> {
    if(!escaped) gameState.livesLost++;
    updateLivesDisplay();
    if(gameState.livesLost>=gameState.maxStrikes) {
      gameState.isGameOver=true;
      playLastFeed(level.id,()=>{
        gameState.isJumpscarePlaying=false;
        playArea.inert=false;
        audio.playGameOver();
        showEndScreen('gameover-layer');
      });
      return;
    }
    gameState.isJumpscarePlaying=false;
    playArea.inert=false;
    enemy.reset();
    // After a capture the existing escape / recovery grace is guaranteed.
    sinceEntry=spawnAfter;
    exposure=0;
    grace=escaped?7:12;
    byId('danger').style.opacity=0;
    if(escaped) {
      stamina=1;
      winded=false;
    } else placePlayer();
    stage.focus({preventScroll:true});
    view.draw(player,null,clock);
    updateHud();
    showToast(escaped?'놈이 물러났다. 지금 도망쳐야 한다.':'입구에서 정신을 차렸다. 소지품은 그대로다.');
    resumeLook();
  },pulled);
}

function trySpawn() {
  if(enemy.active||grace>1e-8||sinceEntry+1e-8<spawnAfter)return;
  if(enemy.spawn(player))lastStep=-2;
  else grace=1;
}

// Only new progress in this visit wakes a patrol early, including reading a clue.
function markProgress(flag) {
  if(gameState.flags[flag])return;
  gameState.flags[flag]=true;
  sinceEntry=Math.max(spawnAfter,sinceEntry);
  trySpawn();
}

// Ease into a strafe and through reversals. Stop on key release so the
// player never drifts past an item or out from behind cover.
function sideStep(target,dt) {
  if(!target || lateral*target<0)lateral=0;
  lateral+=Math.max(-dt*15,Math.min(dt*15,target-lateral));
  return lateral;
}

function viewMotion(moved,fast,dt) {
  if(reducedMotion.matches || !preferences.bob) {bobAmplitude=0;return 0;}
  stepPhase=(stepPhase+moved/(fast?.79:.71))%1;
  const amplitude=moved>0?(fast?.012:.005):0;
  bobAmplitude+=(amplitude-bobAmplitude)*(1-Math.exp(-dt*15));
  return (Math.sin(stepPhase*Math.PI*2)*bobAmplitude+exposure*.0025*Math.sin(clock*14))*preferences.bob/100;
}

function stepWorld(dt,elapsed=dt,voice=0) {
  const input=usingObject()?{turn:0,forward:0,strafe:0,run:false}:readControls();
  player.a+=input.turn*dt*2.27;
  const running=!shelter&&input.run&&!winded&&stamina>0;
  const moved=shelter?0:movePlayer(input.forward,sideStep(input.strafe,dt),dt,running);
  const fast=running && moved>.001;
  let footfall=null;
  if(moved>0) {
    walkDistance+=moved;
    if(walkDistance>nextStep) {
      footfall=fast?'run':'walk';
      audio.playPlayerStep(fast);
      nextStep=walkDistance+(fast?.79:.71);
    }
  }
  stamina=Math.min(1,Math.max(0,stamina+dt*(fast?-.23:.145)));
  if(!stamina) winded=true;
  if(stamina>.32) winded=false;
  byId('stamina').style.opacity=stamina<1?1:0;
  byId('stamina').firstElementChild.style.transform='scaleX('+stamina+')';
  const flags=gameState.flags;
  if(level.id==='restaurant' && player.x>12 && player.y>8 && !flags.restaurantToiletSoundPlayed) {
    flags.restaurantToiletSoundPlayed=true;
    audio.playGirlSad();
  }
  // Keep the 15 s clock in real play time on slow displays. Physics
  // still caps steps to avoid crossing walls after a dropped frame.
  sinceEntry+=elapsed;
  grace=Math.max(0,grace-dt);
  trySpawn();
  let pressure=0;
  const before=enemy.strideTravel;
  if(voice>0&&enemy.active)enemy.hearVoice(player,voice);
  const camera=enemy.kind==='exit'?{
    halfWidth:view.canvas.width/(2*view.focal),
    running:fast,covered:usingObject(),elapsed
  }:undefined;
  if(shelter&&enemy.active&&camera)enemy.watch(player,elapsed,camera);
  if(shelter?stepShelter(dt):enemy.active&&enemy.update(dt,player,footfall,camera)) {
    caught();
    return;
  }
  if(shelter && enemy.peek && byId('atlas').open)byId('atlas').close();
  if(enemy.active) {
    // Set both feet down over a few frames on a turn or a search stop.
    // Don't reset the stride phase or fire a new footfall on resuming.
    const moving=enemy.strideTravel!==before;
    enemy.strideWeight=clamp01((enemy.strideWeight??0)+(moving?10:-6)*dt);
    const dx=enemy.x-player.x,dy=enemy.y-player.y,d=Math.hypot(dx,dy);
    const hunting=enemy.mode==='chase'||enemy.mode==='extract';
    const kind=encounters[roomMonsters[level.id]].kind;
    const step=Math.floor(stepNumber(kind,enemy.strideTravel ?? enemy.travel));
    const stepped=kind!=='library' && step!==lastStep;
    lastStep=step;
    const heard=audio.creature?.update(kind,enemy,player,dt,stepped,audio.muted);
    if(stepped && !heard) {
      const pan=(dy*Math.cos(player.a)-dx*Math.sin(player.a))/Math.max(.01,d);
      const intensity=(enemy.visible?1:.58)*Math.min(1,1.95/(.6+d));
      audio.playFootstep(kind,pan,intensity);
    }
    pressure=hunting?Math.max(.08,1-d/6):0;
  }
  exposure+=(pressure-exposure)*Math.min(1,dt*8);
  byId('danger').style.opacity=reducedMotion.matches?0:exposure;
  if(shelter){bobAmplitude=0;drawShelter();return;}
  view.draw(player,enemy,clock,viewMotion(moved,fast,dt));
  updateHud();
}

let lastFrame=0,slowFrames=0;
function loop(now) {
  requestAnimationFrame(loop);
  if(!worldRuns()) {
    roomMic.sample(now,false,byId('settings').open);
    audio.creature?.pause();
    lastFrame=now;
    return;
  }
  const delta=now-lastFrame;
  if(delta<1000/62) return;
  lastFrame=now;
  const dt=Math.min(.065,delta/1000);
  clock+=dt;
  const started=performance.now();
  stepWorld(dt,delta/1000,roomMic.sample(now,true,false));
  const cost=performance.now()-started;
  slowFrames=cost>25?slowFrames+1:Math.max(0,slowFrames-1);
  if(slowFrames>10 && view.quality>.5) {
    view.quality*=.7;view.resize();slowFrames=0;
  }
}
requestAnimationFrame(loop);
window.addEventListener('resize',()=>{view.resize();if(shelter)drawShelter();else if(level)view.draw(player,enemy,clock);});

function showEndScreen(id) {
  roomMic.stop();
  freeMouse();releaseControls();
  audio.stopBGM();
  audio.stopSad();
  playArea.classList.add('hidden');
  byId(id).classList.remove('hidden');
  byId(id).querySelector('button').focus({preventScroll:true});
}
function resetGame(event) {
  stopFlush?.();
  window.gameState = structuredClone(initialState);
  document.querySelectorAll('.screen').forEach(el => el.classList.add('hidden'));
  playArea.classList.remove('hidden');
  closePuzzleModal();
  updateLivesDisplay();
  renderInventory();
  level=null;
  changeRoom('B2');
  audio.resetEffects();
  audio.startBGM();
  startLook(event);
}
for (const id of ['start-btn', 'retry-btn', 'clear-retry-btn']) byId(id).onclick = resetGame;
byId('menu-btn').onclick = () => {
  byId('gameover-layer').classList.add('hidden');
  byId('title-screen').classList.remove('hidden');
  audio.resetEffects();
};
function showHelp(paused) {
  const dialog=byId('help');
  byId('help-title').textContent=paused?'일시정지':'플레이 방법';
  byId('help-close').textContent=paused?'계속하기':'닫기';
  dialog.showModal();
  dialog.scrollTop=0;
}
byId('help-btn').onclick=()=>showHelp(false);

function setIcon(button, name, title) {
  button.querySelector('use').setAttribute('href', '#' + name);
  button.title = title;
  button.setAttribute('aria-label', title);
}
byId('sound-btn').onclick = function () {
  audio.setMuted(!audio.muted);
  setIcon(this, audio.muted ? 'audio-off' : 'audio-on', audio.muted ? '소리 켜기' : '소리 끄기');
};
const fullscreen = byId('fullscreen-btn');
fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { fullscreen.hidden = true; }
};
document.onfullscreenchange = () => {
  const full = document.fullscreenElement;
  setIcon(fullscreen, full ? 'shrink' : 'expand', full ? '전체 화면 종료' : '전체 화면');
};

// Small monochrome noise tile, independent of the high-resolution scene.
const grain = byId('grain').getContext('2d');
const pixels = grain.createImageData(grain.canvas.width, grain.canvas.height);
function drawGrain() {
  const data = new Uint32Array(pixels.data.buffer);
  for (let i = 0; i < data.length; i++) {
    data[i] = 0xff000000 | ((Math.random()*256 | 0) * 0x010101);
  }
  grain.putImageData(pixels,0,0);
}
drawGrain();
setInterval(() => {
  if (!document.hidden && !reducedMotion.matches && !gameState.isJumpscarePlaying) drawGrain();
}, 140);
setInterval(() => {
  if (byId('title-screen').classList.contains('hidden')) return;
  const seconds = Math.floor(performance.now() / 1000);
  byId('counter').textContent = [Math.floor(seconds/3600), Math.floor(seconds/60)%60, seconds%60]
    .map(n => String(n).padStart(2,'0')).join(':');
}, 1000);
