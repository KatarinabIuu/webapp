// Run with node --test tests/stalker.test.cjs. The game remains a static site.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');

const code=readFileSync(join(__dirname,'..','stalker.js'),'utf8');
const spot={cx:1.01,cy:4.5,dx:1,dy:0}, player={x:1.7,y:4.5};
function stalker(roll=0,heading=0) {
  // Keep each test's random choices separate from the host and other tests.
  const random=Object.assign(Object.create(Math),{random:()=>roll});
  const Stalker=runInNewContext(code+'\nStalker',{Math:random});
  const grid=Array.from({length:10},(_,i)=>i===0||i===9?'#'.repeat(24):'#'+'.'.repeat(22)+'#');
  const s=new Stalker(grid,1.7);
  Object.assign(s,{x:3.5,y:4.5,a:heading,facing:heading,headFacing:heading,mode:'chase',active:true});
  s.target(s.x,s.y);
  return s;
}

function inspecting() {
  const s=stalker();
  assert.equal(s.beginHide(player,spot),false);
  for(let i=0;i<200&&!s.peek;i++)assert.equal(s.updateHidden(.05),false);
  assert.equal(s.peek?.phase,'warn');
  return s;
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

test('hold until the head withdraws, then release safely',()=>{
  const s=inspecting();
  s.updateHidden(1.15);
  assert.equal(s.peek.phase,'hold');
  s.updateHidden(.18);
  s.updateHidden(1.82,true);
  assert.equal(s.peek.phase,'retreat');
  s.updateHidden(.85);
  assert.equal(s.mode,'depart');
  assert.equal(s.peek,null);
  assert.equal(s.caught,false);
});

test('interruptions accumulate across taps',()=>{
  const s=inspecting();
  s.updateHidden(1.15);
  for(let i=0;i<3;i++){s.updateHidden(.065);s.updateHidden(.08,true)}
  assert.equal(s.mode,'extract');
  assert.equal(s.updateHidden(2,true),true);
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
