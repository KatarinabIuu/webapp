// Run the real shelter controller and AI against a small walkable corridor.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const scripts=['encounters','stalker','inspection','shelter']
  .map(name=>readFileSync(join(__dirname,'..',name+'.js'),'utf8')).join('\n');

function tab() {
  const values=new Map();
  return {getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
}

function setup(sessionStorage,id='library') {
  const player={x:1.7,y:4.5},spot={kind:'hideLocker',cx:1.01,cy:4.5,dx:1,dy:0};
  const grid=Array.from({length:10},(_,i)=>!i||i===9?'#'.repeat(14):'#'+'.'.repeat(12)+'#');
  const calls=[],nodes={span:{},b:{},em:{style:{}}};
  const button={
    dataset:{},lastElementChild:{style:{}},querySelector:name=>nodes[name],
    classList:{toggle:(_,low)=>{button.low=low}},
    setAttribute:(k,v)=>{button[k]=v},getAttribute:k=>button[k]
  };
  let down=false;
  const mock={
    sessionStorage,spot,level:{id},clock:0,byId:()=>button,
    holdingBreath:()=>down,audio:{playFootstep:(...args)=>calls.push(args),playPulse(){},playBreath(){}}
  };
  const api=runInNewContext(scripts+'\nlet enemy;\n'+`
    ({Stalker,inspectionLean,update:stepShelter,show:showBreath,
      enter(s){shelter={spot};enemy=s;}})`,mock);
  function enter(heading=0,active=true) {
    const s=new api.Stalker(grid,1.68,()=>0);
    Object.assign(s,{x:3.5,y:4.5,mode:'chase',active,a:heading,facing:heading,headFacing:heading});
    s.target(s.x,s.y);
    s.beginHide(player,spot);
    api.enter(s);
    return s;
  }
  function tick(press=false,dt=.02) {
    down=press;
    mock.clock+=dt;
    return api.update(dt);
  }
  function until(condition,press=false) {
    for(let i=0;i<500;i++) {
      if(condition())return;
      assert.equal(tick(press),false);
    }
    assert.fail('expected inspection phase was never reached');
  }
  function read(p,press=false) {
    down=press;
    api.show(p);
    return {
      label:nodes.span.textContent,state:button.dataset.state,tip:nodes.em.style.transform,
      bar:button.lastElementChild.style.transform,air:nodes.b.textContent,low:button.low
    };
  }
  return {enter,tick,until,read,calls,lean:api.inspectionLean};
}

test('only a real first inspection uses the tutorial, across returns, retries and reloads',()=>{
  const storage=tab(),ctx=setup(storage);
  ctx.enter(0,false);
  for(let i=0;i<100;i++)ctx.tick();
  const seen=ctx.enter(Math.PI);
  assert.equal(seen.mode,'extract');
  for(let i=0;i<200&&!seen.caught;i++)ctx.tick();
  assert.equal(seen.caught,true);
  const s=ctx.enter();
  ctx.until(()=>s.peek);
  assert.equal(s.peek.guide,true);
  assert.equal(ctx.read(s.peek).state,'wait');
  assert.match(ctx.read(s.peek).tip,/^scaleX/);
  ctx.until(()=>s.peek.remaining<=.193);
  assert.equal(ctx.read(s.peek).label,'지금 꾹 누르기');
  ctx.until(()=>s.peek.phase==='retreat',true);
  assert.equal(ctx.read(s.peek).label,'숨을 내쉬세요');
  ctx.until(()=>s.peek?.returning);
  assert.equal(s.peek.guide,false);
  assert.equal(ctx.read(s.peek).state,'idle');
  const retry=ctx.enter();
  ctx.until(()=>retry.peek);
  assert.equal(retry.peek.guide,false);
  const reload=setup(storage),again=reload.enter();
  reload.until(()=>again.peek);
  assert.equal(again.peek.guide,false);
  const newTab=setup(tab()),other=newTab.enter();
  newTab.until(()=>other.peek);
  assert.equal(other.peek.guide,true);
});

test('without permission for storage the same document still guides once',()=>{
  function fail(){throw Error('blocked')}
  for(const storage of [undefined,{getItem:fail,setItem:fail}]) {
    const ctx=setup(storage);
    for(const guide of [true,false]) {
      const s=ctx.enter();
      ctx.until(()=>s.peek);
      assert.equal(s.peek.guide,guide);
    }
  }
});

test('without the guide only input and remaining air can change the breathing display',()=>{
  const ctx=setup(tab()),s=ctx.enter();
  ctx.until(()=>s.peek);
  const p={...s.peek,guide:false};
  for(const press of [false,true]) {
    const baseline=ctx.read(null,press);
    assert.equal(baseline.air,'2.8 s');
    assert.equal(baseline.tip,'');
    assert.equal(baseline.label,press?'숨 참는 중':'숨 참기');
    for(const phase of ['warn','hold','retreat'])for(const remaining of [.1,.75]) {
      assert.deepEqual(ctx.read({...p,phase,remaining},press),baseline);
    }
  }
  s.hiding.air=.56;
  const low=ctx.read(p,true);
  assert.equal(low.low,true);
  assert.equal(low.air,'0.6 s');
  assert.ok(Math.abs(parseFloat(low.bar.slice(7))-.2)<1e-8);
  s.hiding.air=0;
  assert.equal(ctx.read(p,true).label,'숨 고갈');
});

test('the final foot plant and withdrawal occur once per look and swap sides on a return',()=>{
  const ctx=setup(tab(),'B2'),s=ctx.enter();
  for(const returning of [false,true]) {
    ctx.until(()=>s.peek?.returning===returning);
    const p=s.peek;
    ctx.until(()=>p.remaining<=.2);
    assert.ok(ctx.lean(p)>.53&&ctx.lean(p)<.7);
    ctx.until(()=>p.phase==='hold',true);
    assert.equal(ctx.lean(p),1);
    ctx.until(()=>p.phase==='retreat',true);
    ctx.until(()=>p.remaining<=.62);
    assert.ok(ctx.lean(p)<.64);
  }
  const sounds=ctx.calls.filter(([k])=>['brace','unbrace'].includes(k));
  assert.deepEqual(sounds.map(([k,pan])=>[k,Math.sign(pan)]),
    [['brace',-1],['unbrace',1],['brace',1],['unbrace',-1]]);
});

test('a library inspection has no approach, plant or withdrawal steps, including a fake exit',()=>{
  const ctx=setup(tab(),'library'),s=ctx.enter();
  for(const returning of [false,true]){
    ctx.until(()=>s.peek?.returning===returning);
    ctx.until(()=>s.peek.phase==='hold',true);
    ctx.until(()=>s.peek.phase==='retreat',true);
    ctx.until(()=>!s.peek);
  }
  assert.deepEqual(ctx.calls,[]);
});
