// One action per creature. The security camera, fallen recorder and both
// clean shots see the same contacts, in the same room, from different angles.
const drawSwallow=(()=>{
  const {stage,figure,prepare,add,mix}=creatureRig;
  const {cos,sin,PI}=Math;
  const from=(ms,a,b)=>clamp01((ms-a)/(b-a));
  const lerp=(a,b,f)=>a+(b-a)*f;
  const snap=(d,ms)=>1-(1-clamp01(d/ms))**3;
  const wind=(d,ms)=>clamp01(d/ms)**2.6;
  const relax=(d,ms)=>d<0?0:Math.exp(-d/ms);
  function shock(d,life=150) {
    return d<0?0:snap(d,39)*relax(d,life);
  }
  // A weighted floor hit: a short dead stop followed by a decaying bounce.
  function bounce(d,h) {
    return d<0?0:h*relax(d,108)*Math.abs(sin(d*.026));
  }
  function dirt(s,p,t,at,strength=106) {
    const a=s.project(p);
    if(t>=at && t<at+410)s.layer(a.z+280,c=>performer.dust(c,a.x,a.y,t-at,strength*a.k));
  }

  // The leading arm takes a wide arc, but only its last third snaps down.
  // The boot pauses against the floor before the head and arms catch up.
  function swing(t) {
    const hits=feedCues.basement.hits;
    let x=-206,y=45,roll=-PI/2,flight=0,drive=0,side=-1,impact=0;
    if(t<hits[0]) {
      const load=ramp(t,170,336);
      const lift=snap(t-324,481);
      const swing=wind(t-754,386);
      const raised=lift-swing;
      x+=52*load+91*lift-178*swing;
      y+=354*raised;
      roll-=1.36*raised;
      flight=raised;drive=-swing;
    }else{
      for(const [i,hit] of hits.entries()){
        if(t<hit)break;
        side=i%2?1:-1;
        const d=t-hit,span=hits[i+1]-hit;
        const f=i===3?0:from(d,91,span);
        // Slow winding, full speed at the last contact. Don't ease the
        // downward stroke to a near stop just before impact.
        const arc=f<.58?.476*ramp(f,0,.773):.402+.598*from(f,.58,1)**1.93;
        const fraction=clamp01(arc);
        const swoop=sin(PI*fraction);
        impact=shock(d,135);
        x=side*(242*cos(PI*fraction)+17*impact);
        y=45+199*swoop+bounce(d,55);
        roll=side*(PI*.5-PI*fraction)-.07*swoop;
        drive=side*(1-ramp(f,.08,.76)*2);
        flight=swoop;
      }
    }
    return {x,y,roll,flight,drive,impact};
  }

  function thump(s,t,angle) {
    const image=preloadedImages[portraits.basement.file],c=s.ctx;
    const now=swing(t),prev=swing(Math.max(0,t-64));
    const gain=ramp(t,103,286),release=ramp(t,3750,4170);
    const rest=ramp(t,3960,4690);
    const ground=1-ramp(now.y,45,126);
    const lag=Math.max(-.76,Math.min(.76,(prev.roll-now.roll)*.83))*(1-ground);
    const depth=angle==='cctv'?.87:angle==='floor'?.93:1;
    const hand=s.project([0,0,147]);
    const x=now.x*depth+.36*hand.x,y=-now.y*depth+hand.y;
    const tip=lerp(x,32,release),top=lerp(y,-234,release);
    const force=now.flight;
    const target=now.x*.27*(1-rest);
    const h=-53*force+87*now.impact+32*rest;
    const swingYaw=.29*sin(t*.004)+.59*now.drive;
    const base=s.project([0,0,-36]);
    const spin=angle==='front'?0:angle==='side'?-.83:angle==='floor'?-.62:-.96;
    c.save();
    c.translate(base.x,base.y);
    c.scale(427,427);
    // The shell lunges ahead while the rear legs brace against the floor.
    drawBasementCrawl(c,image,.06+t*.000162,.16+.17*force,
      spin+.19*swingYaw,spin+.42*swingYaw,0,0,{x:target*2.42,y:h*2.5,
        turn:now.drive*.19,open:.21*now.impact+.093*force});
    c.restore();
    const fade=gain*(1-release);
    if(fade>0) {
      c.save();c.globalAlpha*=fade;
      performer.tendril(c,image,base.x+target-23,-246+h,lerp(-62,tip,gain),lerp(-210,top,gain),
        -.62+.53*now.drive,(x-prev.x*depth-.36*hand.x)*.52);
      c.restore();
    }
    const scale=depth*(.903+.032*now.flight);
    shadowAt(c,x*1.56,hand.y,194,22,.86-.68*force);
    c.save();c.translate(x,y);
    performer.suspended(c,Math.min(t,3750),now.roll,scale,lag,1-release,false,ground);
    c.restore();
    if(fade>0)performer.loop(c,tip,top,now.roll,fade);
    feedCues.basement.hits.forEach((at,i)=>performer.dust(c,(i%2?425:-425)*depth+.36*hand.x,hand.y,t-at,145));
  }

  // Four different sweeps. Each hand accelerates from the high guard,
  // cuts through the target, then travels past it before recovering.
  function rend(s,t) {
    const r=prepare('library');
    const fall=ramp(t,2793,3240),rest=ramp(t,3310,4330);
    const drop=wind(t-2810,430),hits=feedCues.library.hits.slice(0,4);
    let shift=0,twist=0,lean=0,flinch=0,shockY=0,guard=0;
    const hands=[[-136,185,169],[134,179,146]],claw=[-.21,.16],close=[0,0];
    const loss=19*ramp(t,810,1026)+28*ramp(t,1520,1830)+26*ramp(t,2280,2530);
    for(const [i,at] of hits.entries()) {
      const j=i%2,side=j?1:-1,dt=t-at;
      const windup=ramp(dt,i===3?-319:-494,-124);
      const release=ramp(dt,100,i===3?589:434);
      const attack=windup-release;
      if(attack<=0)continue;
      const time=[121,92,143,86][i];
      const reach=dt<0?wind(dt+time,time):1;
      // Brief resistance at contact keeps the hand on the victim even
      // if the display skips a frame. The victim reacts immediately.
      const sweep=dt<0?reach*.61:.61+.39*snap(dt*ramp(dt,19,97),128);
      const recover=shock(dt,168);
      const bank=attack*(1-2*sweep);
      const punch=attack*reach;
      const across=i===1?.9:i===3?.76:1;
      const high=446-(i===1?97:0)-loss*.54;
      const low=116-(i===3?55:0);
      const tip=lerp(high,low,sweep)-loss*.39;
      const path=[side*(191-336*sweep*across)-35,tip+41*sin(PI*sweep),
        57+238*sin(PI*sweep)+89*sweep];
      hands[j]=mix(hands[j],path,attack);
      claw[j]+=side*attack*(.94-1.43*sweep);
      close[j]=punch;
      twist+=side*(.59*bank-.14*recover);
      lean+=71*punch+17*recover;
      guard+=attack*(1-reach);
      shift+=side*(32*bank-28*recover);
      flinch+=side*recover;
      shockY+=recover;
    }
    const sink=drop*87-34*rest+19*shockY;
    const sway=sin(t*.013);
    const base=[shift*.45,243-21*guard-sink*.47,-22];
    const chest=[shift+6*sway,342+19*guard-sink-18*lean/81,55+lean+44*fall];
    const head=add(chest,[shift*.31,37+8*sway-37*fall,57+18*guard]);
    const advance=ramp(t,1870,2280),follow=ramp(t,2530,2800);
    const feet=[[-74,49,12+89*advance],[92,48,-83+92*follow]];
    for(let i=0;i<2;i++){
      feet[i][1]+=43*sin(PI*(i===0?advance:follow));
      hands[i][1]-=69*drop;
      hands[i][2]+=48*fall;
    }
    const pelvis=[-41-flinch*44-22*fall,
      lerp(186-loss-6*shockY,35,drop)+bounce(t-3240,27),226+37*shockY+44*fall];
    const at=s.project(pelvis);
    const kick=-.13+(.49*flinch+.09*sway)*(1-fall)-1.43*fall;
    s.ground(pelvis,71+91*fall,19,.72);
    s.layer(at.z,c=>{
      c.save();c.translate(at.x,at.y);c.scale(at.k*.91,at.k*.91);
      // Keep the shins planted during the recoil. Lift translation back
      // into character space so the knee solver sees the floor height.
      const floor=s.project([pelvis[0],0,pelvis[2]]);
      const dy=(at.y-floor.y)/(at.k*.91);
      c.translate(0,-dy);
      performer.buckle(c,0,dy,kick,fall,flinch,Math.min(t,3240),1);
      c.restore();
    });
    figure(s,r,{pelvis:base,chest,head,feet,hands,claw,grip:close,hips:twist*.24,twist,
      gaze:twist*.31,bank:twist*.47,tilt:.13*sway-.26*flinch-.29*fall,
      poles:[[-.89,.8,-.83],[.89,.8,-.83]],clawBias:close.map(k=>k*109),squat:drop});
    dirt(s,[-132,0,272],t,3240);
  }

  // Elbows plant alternately. Each short pull makes the ankle jump, then
  // the weight settles before the next tug. The mouth follows the last lift.
  function rake(s,t) {
    const r=prepare('restaurant');
    const drag=.61*snap(t-508,294)+.39*snap(t-1192,244);
    const load=(ramp(t,282,524)-snap(t-524,190))+(ramp(t,931,1210)-snap(t-1210,249));
    const catchFoot=shock(t-530,124)+shock(t-1210,147);
    const pin=wind(t-1410,220)-ramp(t,1701,1980);
    const lift=ramp(t,1790,2220),open=ramp(t,3301,4020),rest=ramp(t,3940,4780);
    let gulp=0,bite=0;
    for(const [i,at] of [2220,2840,3230,3660].entries()) {
      const d=t-at;
      gulp+=shock(d,141);
      bite+=[.2,.25,.18,.37][i]*snap(d+29,206);
    }
    const side=sin(t*.0093),gulpRoll=sin(t*.035)*gulp;
    const scoot=44*drag+34*catchFoot;
    const pelvis=[12*side,133+19*load+36*lift-27*rest,-147+scoot];
    const chest=[-8+19*side,161-49*pin+140*lift-51*gulp-135*rest,
      18+scoot+37*load-62*lift+72*rest];
    const head=add(chest,[-12+11*gulpRoll,16-7*load+25*lift+27*gulp,79+24*pin+23*load-41*gulp]);
    const grip=mix([-98+77*drag,61+43*catchFoot-18*pin,291-99*drag],add(head,[0,-23,51]),lift);
    const grab=add(grip,[-27-67*lift,14+52*lift,13]);
    const hands=[mix(grab,[-154,73,184],open),mix([158,76,156+74*load-36*catchFoot],
      [96,227-51*gulp,151],lift-rest)];
    const feet=[[-68,28,-195+47*drag],[69,28,-224+42*drag]];
    const at=s.project(grip);
    const roll=-1.57-.139*catchFoot-.52*lift+.17*gulpRoll;
    const headroom=clamp01((t-1910)/393);
    const scale=.88*at.k*(1-.13*headroom);
    s.ground([-162,0,grip[2]],202,23,.85*(1-lift));
    if(bite<.999) s.layer(at.z+130,c=>{
      c.save();c.translate(at.x,at.y);c.rotate(roll);
      if(lift>.89) {
        c.beginPath();c.rect(-430,-500,860,511);c.clip();
      }
      c.translate(0,344*scale*bite);
      performer.suspended(c,t,0,scale,.17*catchFoot+.21*gulp,.7-.33*pin,false,1-.66*lift);
      c.restore();
    });
    figure(s,r,{chest,pelvis,head,feet,hands,bank:.13*side-.25*load,twist:.17*side,
      tilt:.16*side-.33*load+.28*gulpRoll,effort:gulp,gaze:-.13*load,
      claw:[-.27-.41*lift+.29*rest,.18+.3*lift],clawBias:[193,0],
      grip:[1-open,0],poles:[[-1,1,-.61],[1,.96,-.62]]});
    for(const at of [530,1210,1630])dirt(s,[-276,0,grip[2]],t,at,83);
  }

  // Only discarded clothing is visible when the feed returns. Draw the
  // folded garments as flat shapes, never cut or reveal the player's model.
  const jacket='M-48 -28L-30 -43L-12 -38L6 -51L31 -43L43 -21L42 32L27 36L19 8L17 39L-33 42L-29 9L-59 38L-74 29L-55 7Z';
  const boots='M-46 -20L-16 -44L35 -28L59 -39L72 -24L42 -6L12 -13L49 16L61 7L75 22L51 39L-19 17L-44 11Z';
  function castOff(s,t,top) {
    const at=top?3330:3520;
    const f=from(t,2730,at);
    const direction=top?-1:1;
    const along=direction*((110+285*f)+31*snap(t-at,199));
    const across=s.angle*.6;
    const x=along*cos(across),z=185+along*sin(across);
    const y=303*(1-f*f)+84*sin(PI*f)+29+bounce(t-at,48);
    const p=s.project([x,y,z]);
    s.ground([x,0,z],101,19,.6*f);
    s.layer(p.z,c=>{
      c.save();
      c.translate(p.x,p.y);c.scale(p.k,p.k);
      c.rotate(direction*(PI*(3.5*f-1.5*f*f)+.19*snap(t-at,161)));
      c.fillStyle='#0a0b08';c.fill(new Path2D(top?jacket:boots));c.restore();
    });
    dirt(s,[x,0,z],t,at);
  }
  // Plant the back foot, lift, struggle against the weight three times,
  // then throw the arms wide. The blackout completely covers the release.
  function tear(s,t) {
    const r=prepare('exit');
    let strain=0,coil=0,kick=0;
    for(const [i,at] of [1030,1720,2320].entries()) {
      const dt=t-at,drive=[200,152,119][i];
      coil+=ramp(dt,-drive-195,-drive)-snap(dt+drive,drive);
      strain+=wind(dt+drive,drive)-ramp(dt,51,305);
      kick+=shock(dt,181);
    }
    const crouch=ramp(t,6,218)-snap(t-228,476);
    const lift=snap(t-269,487);
    const load=ramp(t,2385,2610)-wind(t-2610,130);
    const apart=snap(t-2666,186),rest=ramp(t,3140,4140);
    const spread=apart-rest*.68;
    const jolt=bounce(t-2780,35);
    const tension=(kick+.49*load)*sin(t*.084);
    const side=sin(t*.007);
    const height=213-52*crouch-25*coil+17*strain-37*load-21*rest;
    const pelvis=[26*side, height,-41-42*apart];
    const chest=[18*side-18*kick,height+109-23*crouch+24*lift-22*coil+13*strain+22*apart,
      43+84*crouch-42*strain-90*apart+54*rest];
    const head=add(chest,[7*side+6*tension,22+9*apart+8*kick,63+34*coil]);
    const plant=ramp(t,1330,1710);
    const feet=[[-86,49,62],[86+47*plant,49+57*sin(PI*plant),-64-66*plant]];
    // Swing the captive across the optical axis. Project both fists
    // separately so the boot and collar stay planted even in the low shot.
    const axis=s.angle*.63;
    const arc=125+11*strain-16*coil-13*load+7*kick+3*tension;
    const centre=add([9*side,99+187*lift+31*strain-32*coil-52*load+8*tension,239],[-13*kick,0,-36*strain]);
    const wobble=(1-apart)*(47*side+18*crouch+11*tension);
    const hands=[-1,1].map(dir=>add(centre,[
      dir*((arc+153*spread)*cos(axis)),
      -dir*(wobble+53*spread)+76*apart-214*rest+jolt,
      dir*(arc+58*spread)*sin(axis)-184*spread
    ]));
    const [shoulder,boot]=hands.map(s.project);
    if(t<2740){
      const dx=shoulder.x-boot.x,dy=shoulder.y-boot.y;
      const length=Math.hypot(dx,dy),roll=Math.atan2(dx,-dy);
      const size=Math.min(1.11,Math.max(.74,length/271));
      s.layer((shoulder.z+boot.z)*.5+60,c=>{
        c.save();c.translate(boot.x,boot.y);
        performer.suspended(c,t,roll,size,.08*tension+.13*coil-.09*strain,.59+.41*kick,true);
        c.restore();
      });
    }else{
      castOff(s,t,true);castOff(s,t,false);
      s.layer(400,c=>performer.shreds(c,0,-248,.93,t));
    }
    figure(s,r,{pelvis,chest,head,hands,feet,twist:side*.21-.26*strain,tilt:.12*side+.08*tension,
      gaze:.09*side,bank:wobble*.002,grip:[1-apart,1-apart],effort:kick,
      poles:[[-1,-.82,-1],[1,-.81,-1]],claw:[-.43+.51*apart,.43-.51*apart],
      clawBias:[182*(1-apart),177*(1-apart)],squat:crouch+load*.4});
  }

  const actions={basement:thump,library:rend,restaurant:rake,exit:tear};
  function warm(kind) {
    const ready=kind==='basement'?preloadedImages[portraits.basement.file]?.naturalWidth:prepare(kind);
    return ready && performer.warm();
  }
  function draw(ctx,kind,ms,reduced,angle='side') {
    if(!warm(kind))return;
    const cues=feedCues[kind];
    const t=reduced?cues.stills[cues.cuts.reduce((n,at)=>n+Number(ms>=at),0)]:ms;
    const yaw={cctv:-.97,side:-1.32,front:0,floor:-.73}[angle];
    const eye={cctv:1190,side:186,front:263,floor:28}[angle];
    const space=stage(ctx,yaw,eye,angle==='cctv'?2200:angle==='floor'?1820:2290);
    ctx.save();ctx.scale(1/500,1/500);
    actions[kind](space,t,angle);
    space.finish();
    if(kind==='exit'&&t>=2340) {
      ctx.globalAlpha=ramp(t,2340,2480);
      ctx.globalCompositeOperation='source-atop';
      ctx.fillStyle='#0a0b08';ctx.fillRect(-1800,-1500,3600,3000);
    }
    ctx.restore();
  }
  draw.warm=warm;
  return draw;
})();
