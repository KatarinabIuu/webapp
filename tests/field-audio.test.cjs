const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const source=['stalker','effects/field','field-audio']
  .map(file=>readFileSync(join(__dirname,'..',file+'.js'),'utf8')).join('\n');
const {Stalker,creatureSpace,CreatureAudio,fieldClips,fieldSamples}=runInNewContext(
  source+'\n({Stalker,creatureSpace,CreatureAudio,fieldClips,fieldSamples})'
);
const hall=['############','#..........#','#..........#','#..........#','############'];
const player={x:3.5,y:2.5,a:0};
function actor() {
  const a=new Stalker(hall,1.6,()=>.45);
  Object.assign(a,{active:true,mode:'patrol',x:7.5,y:2.5,a:0,visible:true});
  a.target(10.5,2.5);
  return a;
}

function listen(kind='library') {
  const events=[];
  // Replace the audio hardware. The timing, scheduling, spatial maths,
  // AI and cancellation decisions are the same as the game.
  const scene=Object.create(CreatureAudio.prototype);
  Object.assign(scene,{random:()=>.49,active:new Set(),buffer:true,next:0,
    position:creatureSpace,
    play(slot,gain,rate){
      events.push({slot,gain,rate});
      return fieldClips[this.kind][slot][1]/rate;
    }
  });
  scene.reset();
  const update=(a,dt=.025,step=false,muted=false)=>scene.update(kind,a,player,dt,step,muted);
  return {scene,events,update,alerts:()=>events.filter(e=>e.slot==='alert').length};
}

test('left and right follow yaw, range and intervening walls in the map coordinate system',()=>{
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,listener={...player,a};
    const at=(angle,d,visible=true)=>creatureSpace(listener,{
      x:player.x+Math.cos(a+angle)*d,y:player.y+Math.sin(a+angle)*d,visible
    });
    const right=at(Math.PI/2,2),left=at(-Math.PI/2,2),front=at(0,2);
    assert.ok(right.pan>.85&&left.pan<-.85&&Math.abs(front.pan)<1e-7);
    assert.ok(right.delay>0&&left.delay<0&&Math.abs(right.gain-left.gain)<1e-7);
    assert.ok(at(0,1).gain>front.gain&&front.gain>at(0,9).gain);
    assert.ok(front.cutoff>at(Math.PI,2).cutoff&&front.bounce<at(Math.PI,2).bounce);
    assert.ok(at(0,2,false).gain<front.gain*.5&&at(0,2,false).cutoff<front.cutoff*.3);
    assert.equal(at(0,17).gain,0);
  }
  for(const value of Object.values(creatureSpace(player,player)))assert.ok(Number.isFinite(value));
});

test('every creature has independent patrol, alert and footfall clips in the offline bank',()=>{
  assert.ok(Buffer.from(fieldSamples,'base64').length>100000);
  let end=0;
  for(const kind of ['basement','library','restaurant','exit']) {
    for(const slot of ['low','rough','alert','step']) {
      const [offset,span]=fieldClips[kind][slot];
      assert.ok(offset>=end && span>(slot==='step'?.1:1));
      end=offset+span;
    }
  }
});

test('growls alternate quietly, then one alert begins on the first head turn',()=>{
  const a=actor(),{events,update,alerts}=listen('exit');
  for(let i=0;i<200;i++)update(a);
  assert.deepEqual(events.map(e=>e.slot),['rough','low']);
  a.update(.025,player,true);update(a,.025,true);
  assert.equal(a.mode,'chase');
  assert.notEqual(a.headFacing,a.facing);
  assert.ok(a.reaction>.2);
  assert.equal(alerts(),1);
  assert.deepEqual(events.slice(2).map(e=>e.slot),['step','alert']);
  assert.ok(events.at(-1).gain>events[0].gain*2);
  for(let i=0;i<27;i++){a.update(.025,player);update(a)}
  assert.equal(alerts(),1);
  assert.ok(a.rush>0);
  a.visible=false;update(a);a.visible=true;update(a);
  assert.equal(alerts(),1);
  a.mode='search';a.update(.025,player);update(a);
  assert.equal(alerts(),2);
});

test('inspecting or feigning departure is quiet, seeing entry and detecting breath each count',()=>{
  const a=actor(),{events,update,alerts}=listen();
  const spot={cx:3.5,cy:2.5,dx:1,dy:0};
  assert.equal(a.beginHide(player,spot),false);
  a.hiding.fakeout=true;
  for(let i=0;i<50;i++)update(a);
  assert.equal(events.length,0);
  a.hiding.fakeout=false;
  assert.ok(a.startInspection(true));
  update(a);
  assert.ok(a.reaction>0);
  assert.equal(events.length,0);
  a.peek={age:.4,warn:.3,hold:1.85,returning:true};
  a.hiding.gap=.14;
  a.inspectBreath(.025,false);update(a);
  assert.equal(a.mode,'extract');
  assert.equal(alerts(),1);
  a.endHide();update(a);assert.equal(alerts(),1);
  const b=actor();b.headFacing=Math.PI;
  assert.equal(b.beginHide(player,spot),true);
  update(b);assert.equal(alerts(),2);
});

test('pause, mute, a missed decode and capture do not retrigger a sighting',()=>{
  const a=actor(),{scene,update,alerts}=listen();
  scene.buffer=null;
  a.update(.025,player,true);
  assert.equal(update(a),false);
  scene.buffer=true;update(a);assert.equal(alerts(),1);
  scene.pause();update(a);assert.equal(alerts(),1);
  a.notices++;update(a,.025,true,true);update(a);
  assert.equal(alerts(),1);
  scene.buffer=null;a.notices++;
  for(let i=0;i<20;i++)update(a);
  scene.buffer=true;update(a);assert.equal(alerts(),1);
  a.caught=true;update(a);assert.equal(scene.actor,null);
  assert.equal(scene.lastNotice,0);
});

test('library locomotion is silent while ambient calls and the spotting cry remain spatialized',()=>{
  const a=actor(),{events,update}=listen('library');
  for(let i=0;i<200;i++)update(a,.025,true);
  a.update(.025,player,true);
  for(let i=0;i<10;i++)update(a,.025,true);
  assert.deepEqual(events.map(e=>e.slot),['rough','low','alert']);
  assert.equal(a.mode,'chase');
  assert.equal(a.call.slot,'alert');
});
