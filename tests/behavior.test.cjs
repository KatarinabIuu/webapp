const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');

const code=['stalker','effects/field','effects/voice','field-audio','voice-motion',
  'encounters','last-feed','tentacle'].map(f=>readFileSync(join(__dirname,'..',f+'.js'),'utf8')).join('\n');
const {Stalker,fieldClips,callLevels,CreatureAudio,vocalPose,vocalLevel,feedCues,swingPose,tentaclePath}=
  runInNewContext(code+'\n({Stalker,fieldClips,callLevels,CreatureAudio,vocalPose,vocalLevel,feedCues,swingPose,tentaclePath})',{atob});

const hall=['############','#..........#','#..........#','#..........#','############'];
function listener(grid=hall) {
  const a=new Stalker(grid,1.6,()=>.65);
  Object.assign(a,{active:true,mode:'patrol',x:2.5,y:2.5,a:Math.PI,facing:Math.PI,headFacing:Math.PI});
  a.target(1.5,2.5);
  return a;
}

test('a nearby step is stronger than a distant one and a sprint carries farther',()=>{
  const ear=(x,run=false)=>listener().hearStep({x,y:2.5},run);
  assert.ok(ear(3.5)>ear(6));
  assert.equal(ear(6.5),0);
  assert.ok(ear(6.5,true)>0);
  assert.equal(ear(10.75,true),0);
  const a=listener();
  const player={x:5.9,y:2.5};
  a.update(.02,player);
  assert.equal(a.mode,'patrol');
  a.update(.02,player,'walk');
  assert.equal(a.mode,'search');
  assert.ok(a.attend>0);
  assert.equal(a.notices,0);
});

test('a corner muffles the footfall, and silence leaves a fixed search target',()=>{
  const corner=['############','#..........#','#..#.......#','#..#.......#','############'];
  const p={x:4.5,y:2.5},a=listener(corner);
  const walk=a.hearStep(p,false);
  assert.ok(walk>0 && walk<listener().hearStep(p,false));
  const soft=a.hearStep(p,true);
  assert.ok(soft>walk);
  assert.ok(soft>0&&soft<listener().hearStep(p,true));
  const target=[a.gx,a.gy];
  p.x=8.5;
  for(let i=0;i<9;i++)a.update(.03,p);
  assert.equal(a.mode,'search');
  assert.equal(a.notices,0);
  assert.deepEqual([a.gx,a.gy],target);
  p.x=4.5;
  for(let i=0;i<32;i++)a.update(.03,p,i%7===0?'run':null);
  assert.ok(a.travel>0,'repeated steps must not freeze the listener');
  const sealed=listener(corner.map(r=>r.slice(0,3)+'#'+r.slice(4)));
  assert.equal(sealed.hearStep(p,true),0);
});

test('spawning beside an already occupied locker keeps air and cannot witness the entry',()=>{
  const a=new Stalker(hall,1.6,()=>.5);
  const player={x:3.5,y:2.5,a:0};
  assert.equal(a.beginHide(player,{cx:3.5,cy:2.5,dx:1,dy:0}),false);
  a.updateHidden(.8,true);
  const before=a.hiding;
  assert.ok(before.air<2.1);
  assert.equal(a.spawn(player),true);
  assert.equal(a.hiding,before);
  assert.equal(a.mode,'patrol');
  assert.equal(a.notices,0);
  assert.equal(a.hearStep(player,true),0);
});

test('the same playback rate drives the sound and the mouth, even when muted',()=>{
  const engine=Object.create(CreatureAudio.prototype);
  const actor=listener();
  Object.assign(engine,{actor,kind:'basement',ctx:{currentTime:4,state:'running'},buffer:true,
    play:()=>1,active:new Set()});
  engine.call('alert',.82,1.03,false);
  engine.ctx.currentTime+=.4;
  engine.advanceCall(.015);
  assert.ok(Math.abs(actor.call.age-.412)<1e-8);
  const audible=vocalPose('basement',0,actor.call);
  engine.play=()=>assert.fail('muted call scheduled a sound');
  engine.call('alert',.82,1.03,true);
  engine.advanceCall(.4);
  assert.ok(Math.abs(vocalPose('basement',0,actor.call).gape-audible.gape)<1e-6);
  engine.advanceCall(2);
  assert.equal(actor.call,null);
});

test('voice curves match each clip length and the four idle breath cycles differ',()=>{
  const cycles=new Set();
  for(const [kind,takes] of Object.entries(fieldClips)) {
    const peaks={};
    for(const slot of ['low','rough','alert','grip','final']){
      const curve=callLevels[kind][slot];
      const span=takes[slot]?.[1]??(slot==='final'?feedCues[kind].duration/1000:null);
      if(span)assert.ok(Math.abs((curve.length-1)/50-span)<.021);
      const frames=Array.from(curve,(c,i)=>vocalPose(kind,i/50,{slot,age:i/50}));
      peaks[slot]=Math.max(...frames.map(f=>f.gape));
      assert.ok(frames.every(f=>f.gape<=1&&f.gape>=0&&Number.isFinite(f.push)));
      assert.equal(vocalLevel(kind,slot,99),0);
      assert.equal(vocalLevel(kind,slot,-.005),0);
    }
    assert.ok(peaks.alert>.90&&peaks.low<.50&&peaks.rough<.61);
    assert.ok(peaks.grip>.85&&peaks.final>.68);
    cycles.add(vocalPose(kind,1.3).breath);
  }
  assert.equal(cycles.size,4);
});

test('one continuous arm connects the mantle to the held ankle through all four impacts',()=>{
  const {hits,duration}=feedCues.basement;
  assert.equal(hits.length,4);
  let previous;
  for(let t=0;t<duration;t+=5) {
    const pose=swingPose(t,hits);
    if(previous)assert.ok(Math.hypot(pose.x-previous.x,pose.y-previous.y)<23,'boot jumped at '+t);
    const path=tentaclePath(-21,-239,pose.x,-pose.y,t,pose,1);
    const tip=path.at(-1);
    assert.ok(Math.hypot(path[0][0]+21,path[0][1]+239)<.001);
    assert.ok(Math.hypot(tip[0]-pose.x,tip[1]+pose.y)<.001);
    assert.ok(tip[2]<path[0][2]*.4);
    const length=path.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-path[i][0],p[1]-path[i][1]),0);
    assert.ok(length>399&&length<617,'arm length '+length);
    previous=pose;
  }
  for(const [i,hit] of hits.entries()){
    const p=swingPose(hit,hits);
    assert.equal(Math.sign(p.x),i%2?1:-1);
    assert.equal(p.y,39);
    assert.equal(p.floor,1);
    assert.ok(swingPose(hit-60,hits).y>100);
    assert.ok(swingPose(hit+90,hits).y>39);
  }
});
