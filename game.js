const initialState = {
  currentRoom: 'B2',
  maxStrikes: 5,
  livesLost: 0,
  inventory: [],
  isJumpscarePlaying: false,
  isGameOver: false,
  isGameClear: false,
  isModalOpen: false,
  idleSeconds: 0,
  idleThresholdSeconds: 35,
  flags: {
    b2PowerOn: false,
    b2DoorUnlocked: false,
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

const roomBackgrounds = {
  'B2': './B2.jpg',
  'B2_open': './B2_open.jpg',
  'B1': './B1.jpg',
  'B1_room': './B1_room.jpg',
  'B1_right': './B1_right.jpg',
  'library_boss': './library_boss.jpg',
  'library': './library.jpg',
  'restaurant': './restaurant.jpg',
  'restaurant_toilet': './restaurant_toilet.jpg',
  'toilet': './toilet.jpg',
  'skibiditoilet': './skibiditoilet.jpg',
  'EXIT': './EXIT.jpg'
};

const roomMonsters = {
  'B2': './B_ntt.png',
  'B2_open': './B_ntt.png',
  'B1': './B_ntt.png',
  'B1_room': './B_ntt.png',
  'B1_right': './B_ntt.png',
  'library_boss': './library_ntt.png',
  'library': './library_ntt.png',
  'restaurant': './restaurant_ntt.png',
  'restaurant_toilet': './restaurant_ntt.png',
  'toilet': './restaurant_ntt.png',
  'skibiditoilet': './skibidi_ntt.png',
  'EXIT': './EXIT_ntt.png'
};

const roomDifficultySettings = {
  'B2': { idleThreshold: 45 },
  'B2_open': { idleThreshold: 40 },
  'B1': { idleThreshold: 35 },
  'B1_room': { idleThreshold: 35 },
  'B1_right': { idleThreshold: 35 },
  'library_boss': { idleThreshold: 32 },
  'library': { idleThreshold: 30 },
  'restaurant': { idleThreshold: 28 },
  'restaurant_toilet': { idleThreshold: 28 },
  'toilet': { idleThreshold: 28 },
  'skibiditoilet': { idleThreshold: 35 },
  'EXIT': { idleThreshold: 24 }
};

// Instant image cache preload engine to avoid visual lag on mobile
const preloadedImages = {};
function preloadAllImages() {
  const allPaths = Object.values(roomBackgrounds).concat(Object.values(roomMonsters)).concat(['./start.jpg', './gameover.jpg']);
  new Set(allPaths).forEach(path => {
    const img = new Image();
    img.src = path;
    if (img.decode) {
      img.decode().catch(() => {});
    }
    preloadedImages[path] = img;
  });
}
preloadAllImages();

window.gameState = structuredClone(initialState);
warmEncounter('B2');

const roomHotspots = {
  'B2': [
    { id: 'b2-breaker', type: 'obj', action: handleB2Breaker },
    { id: 'b2-boiler', type: 'obj', action: () => audio.playClick() },
    { id: 'b2-exit-door', type: 'nav', action: handleB2Door },
    { id: 'b2-dark-trap', type: 'obj', action: id => triggerMonsterTrap('B2', id) }
  ],

  'B2_open': [
    { id: 'b2o-stairs', type: 'nav', action: walkTo('B1') },
    { id: 'b2o-deep-hall', type: 'nav', action: walkTo('B2') },
    { id: 'b2o-boiler', type: 'obj', action: () => audio.playClick() }
  ],

  'B1': [
    { id: 'b1-stairs-door', type: 'nav', action: handleB1BossDoor },
    { id: 'b1-room-door', type: 'nav', action: walkTo('B1_room') },
    { id: 'b1-deep-corridor', type: 'nav', action: walkTo('B1_right') },
    { id: 'b1-back-stairs', type: 'nav', action: walkTo('B2_open') }
  ],

  'B1_room': [
    { id: 'b1r-panels', type: 'obj', action: openB1RoomPuzzle },
    { id: 'b1r-table', type: 'obj', action: openB1ClueModal },
    { id: 'b1r-tank', type: 'obj', action: id => triggerMonsterTrap('B1_room', id) },
    { id: 'b1r-door', type: 'nav', action: walkTo('B1') }
  ],

  'B1_right': [
    { id: 'b1rt-lockers', type: 'obj', action: handleB1RightLocker },
    { id: 'b1rt-shelves', type: 'obj', action: () => audio.playClick() },
    { id: 'b1rt-dark-corner', type: 'obj', action: id => triggerMonsterTrap('B1_right', id) },
    { id: 'b1rt-door', type: 'nav', action: walkTo('B1') }
  ],

  'library_boss': [
    { id: 'lb-left-window', type: 'nav', action: walkTo('library') },
    { id: 'lb-back-bookshelf', type: 'obj', action: () => audio.playClick() },
    { id: 'lb-desk-book', type: 'obj', action: handleLibraryBossBook },
    { id: 'lb-back-door', type: 'nav', action: walkTo('B1') }
  ],

  'library': [
    { id: 'lib-right-window', type: 'nav', action: walkTo('library_boss') },
    { id: 'lib-left-shelf', type: 'obj', action: handleLibrarySecretShelf },
    { id: 'lib-middle-shelf', type: 'obj', action: id => triggerMonsterTrap('library', id) },
    { id: 'lib-exit-door', type: 'nav', action: handleLibraryDoor }
  ],

  'restaurant': [
    { id: 'res-vending', type: 'obj', action: openVendingPuzzle },
    { id: 'res-keypad-door', type: 'nav', action: openRestaurantKeypad },
    { id: 'res-kitchen', type: 'obj', action: id => triggerMonsterTrap('restaurant', id) },
    { id: 'res-trash', type: 'obj', action: id => triggerMonsterTrap('restaurant', id) },
    { id: 'res-right-space', type: 'nav', action: handleGoToRestaurantToilet },
    { id: 'res-back-library', type: 'nav', action: walkTo('library') }
  ],

  'restaurant_toilet': [
    { id: 'rt-forward-door', type: 'nav', action: walkTo('toilet') },
    { id: 'rt-back-res', type: 'nav', action: walkTo('restaurant') }
  ],

  'toilet': [
    { id: 'toi-tile', type: 'obj', action: handleToiletFloorTile },
    { id: 'toi-stall-right', type: 'nav', action: walkTo('skibiditoilet') },
    { id: 'toi-mirror', type: 'obj', action: handleToiletMirror },
    { id: 'toi-back-hall', type: 'nav', action: walkTo('restaurant_toilet') }
  ],

  'skibiditoilet': [
    { id: 'st-toilet-bowl', type: 'obj', action: triggerSkibidiEvent },
    { id: 'st-back-toilet', type: 'nav', action: walkTo('toilet') }
  ],

  'EXIT': [
    { id: 'ex-fire-cab', type: 'obj', action: handleExitFireCabinet },
    { id: 'ex-dark-corridor', type: 'obj', action: id => triggerMonsterTrap('EXIT', id) },
    { id: 'ex-final-door', type: 'nav', action: handleFinalExitDoor },
    { id: 'ex-back-res', type: 'nav', action: walkTo('restaurant') }
  ]
};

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

  setTimeout(() => {
    jsImg.classList.remove('skibidi-active', 'js-img-skibidi');
    jsImg.classList.add('js-img-monster');
    jsLayer.classList.add('hidden');
    jsLayer.style.backgroundColor = '#000000';
    if (jsTint) jsTint.classList.remove('hidden');
    window.gameState.isJumpscarePlaying = false;
  }, 1300);
}

const byId = id => document.getElementById(id);
const playArea = byId('play-area');
const stage = byId('scene-interactive-area');
const hotspots = byId('hotspots-container');
const caption = byId('spot-caption');
const rangeButton = byId('range-btn');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const locations = {
  B2: ['B2','기계실'], B2_open: ['B2','비상계단'],
  B1: ['B1','지하 복도'], B1_room: ['B1','전기실'], B1_right: ['B1','창고'],
  library_boss: ['01','사무실'], library: ['01','서재'],
  restaurant: ['02','식당'], restaurant_toilet: ['02','식당 복도'],
  toilet: ['02','화장실'], skibiditoilet: ['02','화장실 안쪽'], EXIT: ['EXIT','출구 복도']
};

let roomTimer, exitWalkTimer, toastTimer, activeSpot;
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

function canExplore() {
  return !playArea.classList.contains('hidden') && !roomTimer && !gameState.isGameClear &&
    !gameState.isGameOver && !gameState.isJumpscarePlaying && !gameState.isModalOpen;
}
function resetIdleTimer() { gameState.idleSeconds = 0; }
setInterval(() => {
  if (canExplore() && !document.hidden) gameState.idleSeconds++;
}, 1000);

function walkTo(room) {
  return () => {
    audio.playWalking();
    scheduleRoom(room, 150);
  };
}
function scheduleRoom(room, delay) {
  if (!canExplore()) return;
  playArea.classList.add('moving');
  roomTimer = setTimeout(() => changeRoom(room), delay);
}
function changeRoom(room) {
  if (!roomBackgrounds[room]) return;
  clearTimeout(exitWalkTimer);
  clearTimeout(roomTimer);
  roomTimer = null;
  playArea.classList.remove('moving');
  gameState.currentRoom = room;
  warmEncounter(room);
  gameState.idleThresholdSeconds = roomDifficultySettings[room].idleThreshold;
  if (room === 'EXIT') {
    exitWalkTimer = setTimeout(() => {
      if (canExplore() && gameState.currentRoom === 'EXIT') audio.playNttWalking();
    }, 2000);
  }
  const [code,name] = locations[room];
  byId('room-code').textContent = code;
  byId('current-location-text').textContent = name;
  byId('scene-bg').src = byId('surround').src = roomBackgrounds[room];
  byId('scene-bg').alt = name;
  showToast('');
  updateRoomView();
  resetIdleTimer();
  stage.focus({preventScroll:true});
}

// Arrow direction is deliberately independent of whether a door is unlocked.
const directions = {
  'b1-back-stairs': 180, 'b1r-door': 180, 'b1rt-door': 180,
  'lb-left-window': -90, 'lib-right-window': 90, 'res-right-space': 90,
  'res-back-library': 180, 'rt-back-res': 180, 'toi-back-hall': 180,
  'toi-stall-right': 90, 'st-back-toilet': 180, 'ex-back-res': 180
};

function highlight(spot) {
  if (activeSpot) activeSpot.classList.remove('active');
  activeSpot = spot;
  caption.hidden = !spot;
  if (!spot) return;
  spot.classList.add('active');
  const {label, anchor} = roomTargets[spot.dataset.spot];
  caption.textContent = label;
  const margin = caption.offsetWidth / 2 + 6;
  caption.style.left = `clamp(${margin}px, ${anchor[0]}%, 100% - ${margin}px)`;
  caption.style.top = `calc(${anchor[1]}% - 23px)`;
}

function interact(spot) {
  if (!canExplore()) return;
  const idle = gameState.idleSeconds >= gameState.idleThresholdSeconds;
  resetIdleTimer();
  if (idle && gameState.currentRoom !== 'skibiditoilet') triggerMonsterTrap(gameState.currentRoom);
  else if (spot) spot.action(spot.id);
  else audio.playClick();
}
function updateRoomView() {
  highlight(null);
  hotspots.replaceChildren();
  for (const spot of roomHotspots[gameState.currentRoom]) {
    const {label,points,anchor} = roomTargets[spot.id];
    const nav = spot.type === 'nav';
    const el = document.createElement('button');
    el.className = 'spot ' + spot.type;
    el.dataset.spot = spot.id;
    el.setAttribute('aria-label', label + (nav ? ' 이동' : ' 조사'));
    const arrow = nav ? '<svg class="icon"><use href="#forward"/></svg>' : '';
    el.innerHTML = `
      <svg class="outline" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polygon points="${points.join(' ')}"/>
      </svg>
      <span class="pin" style="left:${anchor[0]}%;top:${anchor[1]}%;--turn:${directions[spot.id] || 0}deg">
        <span class="pin-mark">${arrow}</span>
      </span>`;
    el.onpointerenter = e => { if (e.pointerType !== 'touch' && canExplore()) highlight(el); };
    el.onpointerdown = () => { if (canExplore()) highlight(el); };
    el.onpointerleave = () => { if (activeSpot === el) highlight(null); };
    el.onfocus = () => { if (el.matches(':focus-visible')) highlight(el); };
    el.onblur = () => { if (activeSpot === el) highlight(null); };
    el.onclick = e => {
      e.stopPropagation();
      interact(spot);
    };
    hotspots.append(el);
  }
}
stage.onclick = () => interact(null);
rangeButton.onclick = () => {
  if (!canExplore()) return;
  const shown = hotspots.classList.toggle('show-ranges');
  rangeButton.setAttribute('aria-pressed', shown);
};
document.addEventListener('keydown', e => {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || !canExplore()) return;
  if (e.code === 'KeyH') rangeButton.click();
});

function triggerMonsterTrap(room, origin) {
  if (!canExplore() || room === 'skibiditoilet') return;
  gameState.isJumpscarePlaying = true;
  gameState.livesLost++;
  updateLivesDisplay();
  highlight(null);
  showToast('');
  playArea.inert = true;
  playEncounter(room, origin, () => {
    playArea.inert = false;
    gameState.isJumpscarePlaying = false;
    resetIdleTimer();
    if (gameState.livesLost >= gameState.maxStrikes) {
      gameState.isGameOver = true;
      audio.playGameOver();
      showEndScreen('gameover-layer');
    }
  });
}

function showEndScreen(id) {
  clearTimeout(exitWalkTimer);
  audio.stopBGM();
  audio.stopSad();
  playArea.classList.add('hidden');
  byId(id).classList.remove('hidden');
  byId(id).querySelector('button').focus({preventScroll:true});
}
function resetGame() {
  window.gameState = structuredClone(initialState);
  document.querySelectorAll('.screen').forEach(el => el.classList.add('hidden'));
  playArea.classList.remove('hidden');
  closePuzzleModal();
  updateLivesDisplay();
  renderInventory();
  changeRoom('B2');
  audio.resetEffects();
  audio.startBGM();
}
for (const id of ['start-btn', 'retry-btn', 'clear-retry-btn']) byId(id).onclick = resetGame;
byId('menu-btn').onclick = () => {
  byId('gameover-layer').classList.add('hidden');
  byId('title-screen').classList.remove('hidden');
  audio.resetEffects();
};
byId('help-btn').onclick = () => byId('help').showModal();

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
