const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const code=readFileSync(join(__dirname,'..','stalker.js'),'utf8');
const {Stalker,playerPace}=runInNewContext(code+'\n({Stalker,playerPace})');
const hall=['#'.repeat(50),...Array(5).fill('#'+'.'.repeat(48)+'#'),'#'.repeat(50)];
const corner=['##################','#.........#......#','#.........#......#','#.........#......#',
  '#.........#......#','#.........#......#','#.........#......#','#................#','##################'];
function actor(kind,grid=hall,x=4.5,y=3.5,angle=0){
  const s=new Stalker(grid,1.7,()=>.5,kind);
  Object.assign(s,{active:true,x,y,mode:'patrol',a:angle,headFacing:angle,facing:angle});
  s.target(x+1,y);
  return s;
}

test('a nearby sound passes through one wall but pathfinding still uses the long way around',()=>{
  const p={x:11.5,y:1.5};
  for(const kind of ['basement','library','restaurant','exit']){
    const s=actor(kind,corner,9.5,1.5);
    assert.ok(s.hearStep(p,false)>0);
    assert.equal(s.mode,'search');
    assert.ok(s.path.length>=14);
    assert.equal(s.canWalk(p.x,p.y),false);
    assert.equal(actor(kind,corner,8.5,1.5).hearStep(p,false),0);
    assert.ok(actor(kind,corner,7.5,1.5).hearStep(p,true)>0);
    assert.equal(actor(kind,corner,6.5,1.5).hearStep(p,true),0);
    assert.equal(actor(kind,corner,3.5,1.5).hearStep(p,true),0);
    if(kind!=='restaurant') {
      assert.ok(s.hearVoice(p,.7)>0);
      assert.equal(actor(kind,corner,5.5,1.5).hearVoice(p,1),0);
    }
  }
});

test('the six-legged hunter has a narrow forward cone even during an attempted hide',()=>{
  const p={x:7.5,y:5.5};
  for(const kind of ['restaurant','library']) {
    const s=actor(kind);
    s.update(.01,p);
    assert.equal(s.mode,kind==='restaurant'?'patrol':'chase');
    const h=actor(kind);
    assert.equal(h.beginHide(p,{cx:7.6,cy:5.5,dx:-1,dy:0}),kind!=='restaurant');
  }
  const front=actor('restaurant');
  front.update(.03,{x:8.5,y:3.5});
  assert.equal(front.mode,'chase');
  const far=actor('restaurant');
  far.update(.03,{x:10,y:3.5});
  assert.equal(far.mode,'patrol');
  const rear=actor('restaurant');
  rear.update(.03,{x:2.5,y:3.5},'run');
  assert.equal(rear.mode,'search');
  assert.equal(rear.notices,0);
});

test('only the six-legged hunter follows a distant mic pulse all the way to its recorded origin',()=>{
  const p={x:15.5,y:1.5};
  for(const kind of ['basement','library','exit','restaurant']){
    const s=actor(kind,corner,1.5,1.5);
    assert.equal(s.hearStep(p,true),0);
    assert.equal(s.hearVoice(p,0),0);
    if(kind!=='restaurant'){assert.equal(s.hearVoice(p,1),0);continue;}
    assert.ok(s.hearVoice(p,.11));
    assert.equal(s.notices,0);
    p.x=2.5; p.y=6.5;
    assert.equal(s.hearStep(p,true),0);
    assert.deepEqual([s.gx,s.gy],[15.5,1.5]);
    let passed=false;
    for(let t=0;t<2100;t++) {
      // A player no longer at the sound must not be tracked through walls.
      s.update(.025,p);
      assert.equal(s.grid[s.y|0][s.x|0],'.');
      if(s.y>=7)passed=true;
      if(Math.hypot(15.5-s.x,1.5-s.y)<.1)break;
    }
    assert.ok(passed);
    assert.ok(Math.hypot(15.5-s.x,1.5-s.y)<.1);
  }
});

test('a newer microphone event changes the trail and a hidden speaker triggers a real inspection',()=>{
  const s=actor('restaurant');
  s.hearVoice({x:44.5,y:2.5},.5);
  s.hearVoice({x:38.5,y:3.5},.6);
  assert.deepEqual([s.gx,s.gy],[38.5,3.5]);
  const p={x:38.5,y:3.5},spot={cx:38.8,cy:3.5,dx:-1,dy:0};
  assert.equal(s.beginHide(p,spot),false);
  assert.ok(s.hearVoice(p,.38));
  assert.equal(s.mode,'inspect');
  for(let i=0;i<1750&&!s.peek;i++){
    if(i%10===0)s.hearVoice(p,.43);
    s.updateHidden(.025);
  }
  assert.ok(s.peek);
  assert.equal(s.caught,false);
  assert.equal(s.peek.phase,'warn');
  s.hearVoice(p,.9);s.updateHidden(.02);
  assert.ok(s.peek.age>0);
});

test('the giant always walks on screen and takes three full seconds out of sight to reach top speed',()=>{
  for(const fps of [20,30,60,120]){
    const s=actor('exit'),p={x:10.5,y:3.5,a:Math.PI};
    const lens={halfWidth:.8};
    s.watch(p,2,lens);
    assert.equal(s.watched,true);
    assert.equal(s.giantSpeed,playerPace.walk);
    p.a=0;
    for(let i=1;i<=fps*3;i++){
      s.watch(p,1/fps,lens);
      const speed=playerPace.walk+(7.75-playerPace.walk)*i/(3*fps);
      assert.ok(Math.abs(speed-s.giantSpeed)<1e-9);
      if(i<fps*3)assert.ok(s.giantSpeed<7.75);
    }
    assert.equal(s.giantSpeed,7.75);
    s.watch(p,5,lens);
    assert.equal(s.giantSpeed,7.75);
    p.a=Math.PI;
    s.watch(p,.001,lens);
    assert.equal(s.giantSpeed,playerPace.walk);
    assert.equal(s.unseen,0);
    assert.equal(s.rush,0);
  }
});

test('obstructions and FOV matter to the giant and actual movement obeys the speed limit',()=>{
  const s=actor('exit'),p={x:10.5,y:3.5,a:Math.PI-.62};
  s.watch(p,.5,{halfWidth:.54});
  assert.equal(s.watched,false);
  s.watch(p,.05,{halfWidth:.85});
  assert.equal(s.watched,true);
  s.watch(p,.25,{covered:true});assert.equal(s.watched,false);
  const behind=actor('exit',corner,9.5,1.5);
  behind.watch({x:11.5,y:1.5,a:Math.PI},2);
  assert.equal(behind.watched,false);
  assert.equal(behind.mode,'patrol');
  s.mode='chase';
  for(let i=0;i<65;i++){
    p.x=s.x+6;p.a=0;
    const before=s.x;s.update(.05,p,i%7===0?'run':null);
    assert.ok(Math.abs(s.x-before-.05*s.giantSpeed)<1e-7);
  }
  assert.equal(s.giantSpeed,7.75);
  p.x=s.x+6;p.a=Math.PI;
  const before=s.x;
  s.update(.05,p);
  assert.ok(Math.abs(s.x-before-.05*1.85)<1e-7);
});

test('a glance clears the charge before movement and a second look away starts from zero',()=>{
  const s=actor('exit'),p={x:13.5,y:3.5,a:0};
  s.mode='chase';
  s.update(.05,p,'run',{elapsed:2.95});
  assert.ok(s.giantSpeed<7.75);
  s.update(.05,p,'run');
  assert.equal(s.giantSpeed,7.75);
  assert.equal(s.rush,1);
  p.a=Math.PI;
  const before=s.travel;
  s.update(.05,p,'run');
  assert.equal(s.giantSpeed,playerPace.walk);
  assert.ok(Math.abs(s.travel-before-.05*playerPace.walk)<1e-9);
  assert.equal(s.unseen,0);
  assert.equal(s.rush,0);
  p.a=0;
  s.update(.05,p,'run',{elapsed:1.5});
  assert.equal(s.rush,.5);
  assert.ok(Math.abs(s.giantSpeed-4.8)<1e-9);
});

test('following a voice is faster than roaming, without claiming a visual discovery',()=>{
  const s=actor('restaurant'),p={x:39.5,y:3.5};
  s.target(p.x,p.y);
  s.move(.05);const walk=s.travel;
  assert.ok(s.hearVoice(p,.4));
  for(let i=0;i<10;i++)s.update(.05,p);
  assert.ok(s.travel>walk*12);
  assert.equal(s.voiceTrail,true);
  assert.equal(s.mode,'search');
  assert.equal(s.notices,0);
});
