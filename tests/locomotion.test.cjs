const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');

const code=['encounters','locomotion','pursuit','figure','stalker','tentacle','swallow',
  'last-feed','feed-camera','tile-break'].map(name=>readFileSync(join(__dirname,'..',name+'.js'),'utf8')).join('\n');
const {locomotion:gait,strideLength,floorProjection,splitTiles,feedLens,feedCues,swingPose,
  slamContact,creatureRig,feedFrameTime}=runInNewContext(code+
  '\n({locomotion,strideLength,floorProjection,splitTiles,feedLens,feedCues,swingPose,slamContact,creatureRig,feedFrameTime})');
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-5,x+' != '+y);

test('walk transfers weight across two supports, sprint has a flight phase and a folded forearm',()=>{
  for(const kind of ['library','exit']){
    const still=gait.human(kind,1.2,0,0,0);
    near(still.foot(-1).point[1],45);near(still.foot(1).point[1],45);
    for(const run of [0,1]){
      let double=0,flight=0;
      for(let i=0;i<600;i++){
        const a=gait.human(kind,i/300,run,run,1);
        const feet=[a.foot(-1),a.foot(1)];
        const planted=feet.filter(p=>p.planted).length;
        if(planted===2)double++;
        if(!planted)flight++;
        for(const {point,angle} of feet){
          const [y,z,r]=kind==='library'?[-38,96,6.1]:[-29,57,15];
          assert.ok(point[1]+y*Math.cos(angle)+z*Math.sin(angle)>=r);
        }
      }
      if(run){assert.ok(flight>100);assert.equal(double,0);}
      else {assert.ok(double>60);assert.equal(flight,0);}
      const a=gait.human(kind,0,run,run,1);
      assert.ok(a.foot(-1).point[2]>a.foot(1).point[2]);
      assert.ok(a.arm(1,101,110).wrist[2]>a.arm(-1,101,110).wrist[2]);
      assert.equal(a.arm(1,101,110).flex>1,!!run);
      assert.ok(a.hips*a.twist<0);
    }
  }
});

test('a planted foot tracks floor displacement, including the longer sprint stride',()=>{
  for(const run of [0,1]){
    const pace=run?1.48:1;
    for(const kind of ['library','exit']){
      // Measure world space at the pivot. The ankle itself moves when
      // the sole rolls from the back of the heel to the ball of the foot.
      const z=t=>{
        const {point,angle}=gait.human(kind,t,run,run,1).foot(-1);
        const [py,pz]=kind==='exit'?[-28,-14]:[-21,-4];
        return point[2]+pz*(Math.cos(angle)-1)-py*Math.sin(angle);
      };
      near(z(.25)-z(.35),.1*strideLength[kind]*500*pace);
    }
    const z=t=>gait.insect(t,run,run,1).foot(0,-1).point[2];
    near(z(.25)-z(.35),.1*strideLength.restaurant*500*pace);
    const tip=t=>gait.spider(t*.5,run,run,1)[0].tip[2];
    near(tip(.25)-tip(.35),.1*strideLength.basement*1140*pace/.689);
  }
});

test('eight tentacles alternate with staggered lift times and at least four planted tips',()=>{
  for(const run of [0,.64,1]){
    const lift=new Set();
    for(let i=0;i<500;i++){
      const a=gait.spider(i/500,run,run,1),b=gait.spider((i+1)/500,run,run,1);
      assert.equal(a.length,8);
      assert.equal(a.filter(p=>p.side<0).length,4);
      assert.ok(a.filter(p=>p.planted).length>=4);
      a.forEach(({tip,knee,ankle,planted},j)=>{
        assert.ok([...tip,...knee,...ankle].every(Number.isFinite));
        if(planted)near(tip[1],0);
        if(planted&&!b[j].planted)lift.add(i);
      });
    }
    assert.equal(lift.size,8);
  }
});

test('six legs transfer between alternating tripods with an outboard middle pair',()=>{
  for(const run of [0,.64,1])for(let i=0;i<500;i++){
    const f=gait.insect(i/250,run,run,1).foot;
    const triad=side=>[f(0,side),f(1,-side),f(2,side)].every(p=>p.planted);
    assert.ok(triad(-1)||triad(1));
    for(const side of [-1,1]){
      const outer=f(1,side);
      assert.ok(Math.abs(outer.point[0])>Math.abs(f(0,side).point[0]));
      if(outer.planted)near(outer.point[1],21);
    }
  }
});

test('floor projection returns each of the four impacts to the exact shoulder position',()=>{
  const {hits}=feedCues.basement;
  for(const [angle,eye,pitch] of [['front',.49,.047],['side',.34,-.07],['floor',.042,-.31],['cctv',.982,.57]]){
    const floor=creatureRig.stage(null,...feedLens[angle]).project([0,0,132]);
    for(const unit of [1.9,2.43,3.91]){
      const plane=floorProjection(4.1,7.5,-1.127,eye,pitch,unit);
      hits.forEach((at,i)=>{
        const p=slamContact(swingPose(at,hits),angle,floor);
        assert.equal(Math.sign(p.impactX),i%2?1:-1);
        const [x,y]=plane.screen(...plane.ground(p.impactX,p.floorY));
        near(x,p.impactX);near(y,p.floorY);
      });
    }
  }
  assert.ok(feedFrameTime(feedCues.basement,1000,true)<hits[0]);
  assert.ok(feedFrameTime(feedCues.basement,4700,true)>hits[3]);
});

test('a fracture crosses grout but no lifted piece straddles two tiles',()=>{
  let seed=7;
  const pieces=splitTiles(3.997,6.51,.27,()=>((seed=Math.imul(seed,16807)>>>0)/4294967296));
  assert.ok(pieces.length>26);
  for(const {face} of pieces){
    assert.ok(face.length>=3);
    for(const axis of [0,1]){
      const coordinates=face.map(pt=>pt[axis]*2);
      assert.equal(Math.floor(Math.min(...coordinates)+1e-7),Math.floor(Math.max(...coordinates)-1e-7));
    }
  }
});

test('the opposite floor contacts both remain visible in a narrow corner on a portrait display',()=>{
  const grid=Array.from({length:15},(_,y)=>!y||y===14?'#'.repeat(19):'#'+'.'.repeat(17)+'#');
  grid[2]='#.#'+'.'.repeat(15)+'#';
  const player={x:1.19,y:1.19,a:1.59};
  const {cameraPosition,swingCamera,clearLine}=runInNewContext(code+
    '\n({cameraPosition,swingCamera,clearLine})',{player,level:{grid}});
  const f=3.8958,base=cameraPosition('front',.83*f);
  const cam=swingCamera('front',base,floorProjection(0,0,0,.49,.047,f));
  const plane=floorProjection(cam.x,cam.y,cam.a,.49,.047,f);
  const floor=creatureRig.stage(null,...feedLens.front).project([0,0,132]);
  const {hits}=feedCues.basement;
  for(const time of hits){
    const p=slamContact(swingPose(time,hits),'front',floor);
    const [x,y]=plane.ground(p.impactX,p.floorY);
    assert.ok(clearLine(grid,cam.x,cam.y,x,y));
  }
});
