// Run with node --test tests/stalker.test.cjs. The game remains a static site.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');

const code=readFileSync(join(__dirname,'..','stalker.js'),'utf8');
const {Stalker,breathLimit}=runInNewContext(code+'\n({Stalker,breathLimit})');
const spot={cx:1.01,cy:4.5,dx:1,dy:0}, player={x:1.7,y:4.5};
function stalker(roll=0,heading=0) {
  const grid=Array.from({length:10},(_,i)=>i===0||i===9?'#'.repeat(24):'#'+'.'.repeat(22)+'#');
  const s=new Stalker(grid,1.7,()=>roll);
  Object.assign(s,{x:3.5,y:4.5,a:heading,facing:heading,headFacing:heading,mode:'chase',active:true});
  s.target(s.x,s.y);
  return s;
}

function inspecting(...rolls) {
  const s=stalker();
  assert.equal(s.beginHide(player,spot),false);
  // Warning, hold, feint, second warning, second hold.
  s.random=()=>rolls.shift()??.8;
  for(let i=0;i<200&&!s.peek;i++)assert.equal(s.updateHidden(.05),false);
  assert.equal(s.peek?.phase,'warn');
  return s;
}

function close(actual,expected) {
  assert.ok(Math.abs(actual-expected)<1e-8,actual+' ≠ '+expected);
}

function passCheck(s) {
  s.updateHidden(s.peek.remaining-.2);
  s.updateHidden(.2+s.peek.hold,true);
  assert.equal(s.peek?.phase,'retreat');
  assert.ok(s.hiding.air>.049);
  s.updateHidden(s.peek.remaining);
  assert.equal(s.mode,'depart');
  assert.equal(s.peek,null);
}

test('witnessed entry bypasses breath holding',()=>{
  const s=stalker(0,Math.PI);
  assert.equal(s.beginHide(player,spot),true);
  assert.equal(s.mode,'extract');
  assert.equal(s.updateHidden(4,true),true);
  assert.equal(s.peek,null);
});

test('a missed chase can end without inspecting',()=>{
  const s=stalker(.98);
  s.beginHide(player,spot);
  for(let i=0;i<600&&s.mode!=='depart';i++){
    assert.equal(s.updateHidden(.05),false);
    assert.equal(s.peek,null);
  }
  assert.equal(s.mode,'depart');
});

test('a passing patrol checks only a visible opening and respects its cooldown',()=>{
  const s=stalker(.18);
  s.mode='patrol';
  s.target(7.5,4.5);
  assert.equal(s.beginHide(player,spot),false);
  s.updateHidden(.01);
  assert.equal(s.mode,'patrol');
  assert.equal(s.inspectCooldown,5);
  s.random=()=>0;
  s.updateHidden(.01);
  assert.equal(s.mode,'patrol');
  s.inspectCooldown=0;
  s.grid[4]='#.#' + '.'.repeat(20) + '#';
  s.beginHide(player,spot);
  s.updateHidden(.01);
  assert.equal(s.mode,'patrol');
  assert.equal(s.inspectCooldown,0);
  s.grid[4]='#'+'.'.repeat(22)+'#';
  s.updateHidden(.01);
  s.updateHidden(.01);
  assert.equal(s.mode,'inspect');
});

test('holding early uses limited air even before an enemy has spawned',()=>{
  const s=stalker();
  s.reset();
  s.beginHide(player,spot);
  assert.equal(s.hiding.air,2.8);
  s.updateHidden(.9,true);
  close(s.hiding.air,1.9);
  s.updateHidden(.4);
  close(s.hiding.air,1.9+.4*1.55);
  s.updateHidden(3,true);
  assert.equal(s.hiding.air,0);
  assert.ok(s.hiding.gasp>0);
  s.updateHidden(2,true);
  assert.equal(s.hiding.air,0);
  s.updateHidden(2);
  assert.equal(s.hiding.air,breathLimit);
  assert.equal(s.mode,'idle');
});

test('short and long checks can both be survived starting at the cue',()=>{
  for(const r of [0,.999999]){
    const s=inspecting(r,r,.35);
    close(s.peek.duration,1.1+.55*r);
    close(s.peek.hold,1.55+r);
    assert.equal(s.peek.returning,false);
    passCheck(s);
    assert.equal(s.hiding.fakeout,false);
    assert.equal(s.caught,false);
  }
});

test('running out of air during the warning or hold triggers extraction',()=>{
  for(const early of [true,false]){
    const s=inspecting(.99,.99);
    if(early) s.hiding.air=.2;
    s.updateHidden(s.hiding.air,true);
    assert.equal(s.mode,'extract');
    assert.equal(s.hiding.air,0);
    close(s.hiding.gasp,.8);
    assert.equal(s.updateHidden(2,true),true);
  }
});

test('interruptions accumulate across taps',()=>{
  const s=inspecting();
  s.updateHidden(s.peek.remaining);
  assert.equal(s.peek.phase,'hold');
  for(let i=0;i<3;i++){s.updateHidden(.05);s.updateHidden(.08,true)}
  assert.equal(s.mode,'inspect');
  s.updateHidden(.001);
  assert.equal(s.mode,'extract');
  assert.equal(s.updateHidden(2,true),true);
});

test('one tick across the release cue cannot erase a successful hold',()=>{
  const s=inspecting(0,.95);
  s.updateHidden(s.peek.remaining-.29);
  s.updateHidden(2.82,true);
  assert.equal(s.peek.phase,'retreat');
  assert.equal(s.hiding.air,0);
  assert.ok(s.hiding.gasp>0);
  s.updateHidden(.9);
  assert.equal(s.mode,'depart');
});

test('a feint walks away, turns back once and allows a full refill',()=>{
  for(const r of [0,.999999]){
    const s=inspecting(.99,.999999,.349,r,.999999);
    const firstX=s.x;
    passCheck(s);
    assert.ok(s.hiding.fakeout);
    let far=firstX;
    for(let i=0;i<500&&!s.peek;i++){
      assert.equal(s.updateHidden(.02),false);
      far=Math.max(far,s.x);
    }
    assert.ok(far-firstX>1);
    assert.ok(Math.abs(s.x-firstX)<.11);
    assert.ok(s.peek?.returning);
    close(s.peek.duration,.68+.27*r);
    assert.equal(s.hiding.air,breathLimit);
    s.random=()=>0;
    passCheck(s);
    assert.equal(s.hiding.fakeout,false);
    assert.equal(s.hiding.returning,false);
    for(let i=0;i<600&&s.mode==='depart';i++)s.updateHidden(.05);
    assert.equal(s.mode,'patrol');
  }
});

test('holding through a retreat and an empty corridor cannot defeat a second look',()=>{
  const s=inspecting(0,0,0);
  s.updateHidden(s.peek.duration+s.peek.hold,true);
  assert.equal(s.peek.phase,'retreat');
  s.updateHidden(.85,true);
  assert.equal(s.mode,'depart');
  for(let i=0;i<500&&!s.peek;i++){
    s.updateHidden(.02,true);
    assert.equal(s.hiding.air,0);
  }
  assert.ok(s.peek?.returning);
  s.updateHidden(.02,true);
  assert.equal(s.mode,'extract');
  assert.equal(s.hiding.returning,false);
});

test('paused time consumes neither air nor inspection time',()=>{
  const s=inspecting();
  s.updateHidden(.3,true);
  const state=JSON.stringify([s.peek,s.hiding]);
  for(const dt of [0,-1,NaN,Infinity])s.updateHidden(dt,true);
  assert.equal(JSON.stringify([s.peek,s.hiding]),state);
});

test('leaving during a feint cancels the planned return',()=>{
  const s=inspecting(0,0,0);
  passCheck(s);
  s.endHide();
  assert.equal(s.mode,'patrol');
  assert.equal(s.hiding,null);
  assert.equal(s.updateHidden(10,true),false);
  assert.equal(s.peek,null);
});

test('leaving early clears the inspection and restores normal perception',()=>{
  const s=inspecting();
  s.endHide();
  assert.equal(s.peek,null);
  assert.equal(s.hiding,null);
  s.update(.016,player);
  assert.equal(s.mode,'chase');
});

test('the charge overtakes the player, then loses speed on a turn or behind a wall',()=>{
  for(const corner of [true,false]){
    const s=stalker();
    for(let i=0;i<40;i++)s.update(.05,{x:s.x+4,y:s.y});
    const x=s.x;
    s.update(.05,{x:x+4,y:s.y});
    assert.ok((s.x-x)/.05>3.1);
    assert.equal(s.rush,1);
    if(corner)s.update(.02,{x:s.x,y:s.y+3});
    else {
      s.grid[4]='#..........#...........#';
      s.update(.4,{x:14,y:4.5});
      assert.equal(s.visible,false);
    }
    assert.ok(s.rush<.02);
  }
});
