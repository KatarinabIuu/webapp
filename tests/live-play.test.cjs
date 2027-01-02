// Exercise the shipped classic scripts without a window, sound device
// or network. The mock holds only the controls read by these scenarios.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {createContext,runInContext}=require('node:vm');
const read=name=>readFileSync(join(__dirname,'..',name),'utf8');
const html=read('index.html');
const scripts=['furniture','stalker','puzzles','microphone','game','settings','controls'].map(s=>read(s+'.js')).join('\n');
function page({storage=new Map(),reduce=false}={}) {
  const elements=new Map(),timers=new Map();
  let id=0;
  function element(name){
    const input=html.match(new RegExp('<input id="'+name+'"[^>]*>'))?.[0]||'';
    const attributes=Object.fromEntries([...input.matchAll(/([a-z]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]));
    const classes=new Set();
    return Object.assign(new EventTarget(),attributes,{
      defaultValue:attributes.value,style:{setProperty(){}},firstElementChild:{style:{}},open:false,
      showModal(){this.open=true;},close(){this.open=false;},
      setAttribute(k,v){this[k]=v;},focus(){},querySelector(){return {style:{},dataset:{length:4},classList:{add(){}}};},
      classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k),toggle(){}},
      getContext:()=>({canvas:{},createImageData:()=>({data:new Uint8ClampedArray(4)}),putImageData(){}})
    });
  }
  function get(name) {
    if(!elements.has(name))elements.set(name,element(name));
    return elements.get(name);
  }
  const document=Object.assign(new EventTarget(),{getElementById:get,hasFocus:()=>true,
    activeElement:{tagName:'DIV'},hidden:false});
  const localStorage=storage&&{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
  const box=createContext({document,localStorage,performance,structuredClone,Image:class{},
    addEventListener(){},matchMedia:s=>({matches:s.includes('reduced-motion')?reduce:true}),
    requestAnimationFrame(){},setInterval(){},clearTimeout:n=>timers.delete(n),
    setTimeout:fn=>{timers.set(++id,fn);return id;},CorridorView:class{pick(){return null}draw(){}},
    strideSheets:{},directionSheets:{},captureSheets:{},buildLevel(){},warmEncounter(){},
    audio:{playClick(){},stopSad(){},playFootstep(){},playPlayerStep(){}},playEncounter(){},
    encounters:{'./B_ntt.png':{kind:'basement'},'./library_ntt.png':{kind:'library'}},clamp01:x=>Math.min(1,Math.max(x,0)),stepNumber:()=>0,
    shelter:null
  });
  const js=s=>runInContext(s,box);
  js('window=globalThis;\n'+scripts);
  function live() {
    js(`
      level={id:'B1',goal:()=>'',grid:['##########','#........#','#........#','#........#','##########']};
      enemy=new Stalker(level.grid,1.6,()=>.7);
      Object.assign(player,{x:7.5,y:2.5,a:0});
      Object.assign(enemy,{active:true,x:1.6,y:2.5,a:0,facing:0,headFacing:0,mode:'chase',reaction:0});
      enemy.target(player.x,player.y);
    `);
  }
  return {js,get,live,document,timers};
}
function change(input,value){input.value=String(value);input.oninput();}

test('sensitivity applies to both relative axes, persists across loads and resets to the original speed',()=>{
  const storage=new Map();
  const p=page({storage});p.live();
  change(p.get('mouse-sensitivity'),150);change(p.get('view-bob'),30);
  const q=page({storage});q.live();
  assert.equal(q.get('sensitivity-value').textContent,'150%');
  assert.equal(q.get('bob-value').textContent,'30%');
  q.js('document.pointerLockElement=stage');
  q.document.dispatchEvent(Object.assign(new Event('mousemove'),{movementX:100,movementY:-30}));
  assert.ok(Math.abs(q.js('player.a')-.435)<1e-7);
  assert.ok(Math.abs(q.js('player.pitch')-.0765)<1e-7);
  q.get('reset-settings').onclick();
  assert.equal(q.js('preferences.sensitivity'),100);
  assert.equal(page({storage}).js('preferences.bob'),70);
});

test('settings work without storage and the system motion preference wins',()=>{
  const p=page({storage:null});p.live();
  change(p.get('mouse-sensitivity'),1000);assert.equal(p.js('preferences.sensitivity'),200);
  change(p.get('mouse-sensitivity'),-20);assert.equal(p.js('preferences.sensitivity'),20);
  const max=p.js('Math.max(...Array.from({length:240},()=>Math.abs(viewMotion(.051,true,.02))))');
  assert.ok(max>.0083&&max<=.0084);
  change(p.get('view-bob'),0);
  assert.equal(p.js('exposure=1;viewMotion(.05,true,.02)'),0);
  const q=page({reduce:true});
  assert.equal(q.get('view-bob').disabled,true);
  assert.equal(q.js('viewMotion(.08,true,.05)'),0);
});

test('a chase advances behind a journal or map while movement and looking are locked',()=>{
  for(const menu of ['openB1ClueModal()','atlas.showModal()','openB1RoomPuzzle()','handleB1RightLocker()',
    'openVendingPuzzle()','openRestaurantKeypad()']){
    const {js,live}=page();live();
    js(menu+'; held.add("KeyW");held.add("ArrowLeft");loop(50)');
    assert.equal(js('canExplore()'),false);
    assert.equal(js('worldRuns()'),true);
    assert.ok(js('enemy.x>1.6&&enemy.strideTravel>0'));
    assert.equal(js('player.x===7.5&&player.a===0'),true);
    js('pausePlay();loop(22000)');
    assert.equal(js('clock'),.05);
    js('help.close();loop(22050)');
    assert.equal(js('clock'),.1);
    js('enemy.x=7.15;loop(22100)');
    assert.equal(js('gameState.captures'),1);
    assert.ok(js('!puzzleDialog.open&&!gameState.isModalOpen&&!atlas.open&&gameState.isJumpscarePlaying'));
  }
});

test('catching the player cancels keypad error cleanup and preserves prior clues',()=>{
  const {js,live,timers}=page();live();
  js('markProgress("b1LogRead");openB1RoomPuzzle();for(const d of "1111")pressB1Switch(d)');
  const id=js('puzzleResetTimer');
  assert.ok(timers.has(id));
  js('enemy.x=7.3;loop(35)');
  assert.ok(!timers.has(id));
  assert.ok(js('gameState.flags.b1LogRead && !gameState.flags.b1RoomPuzzleSolved'));
  assert.ok(js('gameState.captures===1 && puzzleEntry===""&&!puzzleDialog.open'));
});

test('a brief clue keeps WASD and sprint until keyup, while opening a puzzle releases input',()=>{
  const {js,live,document}=page();live();
  const press=(code,up=false)=>document.dispatchEvent(Object.assign(new Event(up?'keyup':'keydown'),{code}));
  js(`
    audio.playPageFlip=()=>{};
    const item={body:{island:false},label:'책',action:handleLibraryBossBook};
    view.pick=()=>({distance:.8,item});
    player.x=5;
  `);
  const keys=['KeyW','KeyD','ShiftLeft'];
  keys.forEach(code=>press(code));
  js('stepWorld(.025)');
  const stride=js('walkDistance'),drift=js('lateral');
  press('KeyE');press('KeyE',true);
  assert.ok(js('gameState.flags.libraryBossClueFound && canExplore()'));
  assert.equal(js('lateral'),drift);
  js('stepWorld(.025)');
  assert.ok(js('walkDistance')-stride>.076);
  keys.forEach(code=>press(code,true));
  const stopped=js('walkDistance');
  js('stepWorld(.025)');
  assert.equal(js('walkDistance'),stopped);
  keys.forEach(code=>press(code));
  js('item.action=handleB1RightLocker;interact()');
  assert.ok(js('puzzleDialog.open && held.size===0'));
  press('KeyA');press('ArrowRight');
  js('stepWorld(.025);closePuzzleModal();stepWorld(.025)');
  assert.equal(js('walkDistance'),stopped);
  assert.equal(js('player.a'),0);
});

test('library footfalls stay off during decoder fallback while the player still makes noise',()=>{
  const {js,live}=page();live();
  js(`
    const sounds=[];
    audio.playFootstep=kind=>sounds.push(kind);
    audio.playPlayerStep=()=>sounds.push('player');
    level.id='library';
    held.add('KeyW');lastStep=-2;
    stepWorld(.04);
  `);
  assert.deepEqual(Array.from(js('sounds')),['player']);
  js("level.id='B1';lastStep=-2;stepWorld(.04)");
  assert.deepEqual(Array.from(js('sounds')),['player','basement']);
});

test('only the noise threshold persists and restoring defaults never opens a microphone',()=>{
  const storage=new Map();
  const p=page({storage});
  change(p.get('mic-gate'),74);
  const q=page({storage});
  assert.equal(q.js('roomMic.threshold'),.75);
  assert.equal(q.get('gate-value').textContent,'75%');
  assert.equal(q.js('roomMic.state'),'off');
  q.get('reset-settings').onclick();
  assert.equal(q.js('roomMic.threshold'),.35);
  assert.equal(q.js('roomMic.state'),'off');
  assert.equal(page({storage}).js('preferences.micGate'),35);
});

test('game audio mute does not silence player footsteps or a mic pulse during map reading',()=>{
  const {js,live}=page();live();
  js(`
    audio.muted=true;
    level.grid=['##########','#...#....#','#...#....#','#........#','##########'];
    enemy=new Stalker(level.grid,1.75,()=>.8,'restaurant');
    Object.assign(enemy,{active:true,x:3.5,y:1.5,a:0,facing:0,headFacing:0,mode:'patrol'});
    enemy.target(2.5,1.5);
    Object.assign(player,{x:5.5,y:1.5,a:0});
    held.add('KeyW');
    loop(50);
  `);
  assert.ok(js('enemy.mode==="search" && !enemy.visible && !enemy.voiceTrail'));
  assert.ok(js('enemy.gx===player.x && walkDistance>0'));
  js(`
    player.x=8.5;
    atlas.open=true;
    roomMic.sample=(now,playing)=>playing?.72:0;
    loop(100);
  `);
  assert.ok(js('player.x===8.5 && enemy.voiceTrail && enemy.gx===8.5'));
  js('help.open=true;player.x=7.5;loop(500)');
  assert.equal(js('enemy.gx'),8.5);
});

test('backpedalling at a sprint gains ground immediately when looking back at a charging giant',()=>{
  const {js,live}=page();live();
  js(`
    level.id='EXIT';
    encounters[roomMonsters.EXIT]={kind:'exit'};
    view.canvas={width:960};
    view.focal=600;
    enemy.kind='exit';
    stepWorld(.05,3);
  `);
  assert.equal(js('enemy.giantSpeed'),7.75);
  const start=js('player.x-enemy.x');
  js(`
    player.a=Math.PI;
    held.add('KeyS');
    held.add('ShiftLeft');
    for(let i=0;i<6;i++) stepWorld(.05);
  `);
  assert.equal(js('enemy.watched && enemy.unseen===0 && enemy.rush===0'),true);
  assert.equal(js('enemy.giantSpeed'),js('playerPace.walk'));
  const gained=js('player.x-enemy.x')-start;
  assert.ok(Math.abs(gained-(3.1-1.85)*.3)<1e-9);
});
