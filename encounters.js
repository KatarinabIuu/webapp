const encounters = {
  './B_ntt.png':{kind:'basement'},
  './library_ntt.png':{kind:'library'},
  './restaurant_ntt.png':{kind:'restaurant'},
  './EXIT_ntt.png':{kind:'exit'}
};

// Time from initial impact, lateral wrench, lift, strength of hold.
const holdMotion=[
  [0,-.87,.32,.86],[206,-.58,.92,.34],[358,.14,.28,.45],[457,.92,-.52,.83],
  [731,.51,-.16,.23],[881,.09,.24,.5],[1030,-.17,.06,1],[1245,-.21,.3,.76],
  [1460,.66,.8,.21],[1760,.93,-.61,.77],[2010,-.59,-.32,.22],[2130,-.8,.45,1],
  [2390,-.19,.19,.32],[2560,.75,-.73,.54],[2810,.65,.12,.13],[3050,-.12,.09,1],
  [3320,.09,.62,.57],[3650,-.11,.14,.76],[3880,0,.12,1]
];

const clamp01 = x => Math.max(0, Math.min(1, x));
function ramp(t, a, b) {
  const f = clamp01((t-a)/(b-a));
  return f*f*(3-2*f);
}
function samplePose(keys, t) {
  const next = keys.findIndex(key => key[0] > t);
  if (next < 0) return keys.at(-1);
  if (next === 0) return keys[0];
  const a = keys[next-1], b = keys[next];
  const p = ramp(t,a[0],b[0]);
  return a.map((v,i) => v + (b[i]-v)*p);
}

function makeSurface(width, height) {
  const surface = document.createElement('canvas');
  surface.width = width;
  surface.height = height;
  return surface.getContext('2d');
}

function createEncounterFrame(room,reduced,pulled) {
  const file=roomMonsters[room],profile=encounters[file],kind=profile.kind;
  const canvas=byId('encounter'),ctx=canvas.getContext('2d',{alpha:false});
  const photo=makeSurface(view.canvas.width,view.canvas.height);
  photo.drawImage(view.canvas,0,0);
  const noise=byId('grain');
  let w,h,span,vignette,portrait;
  function resize(){
    const scale=Math.min(devicePixelRatio||1,1360/Math.max(innerWidth,innerHeight));
    w=canvas.width=Math.round(innerWidth*scale);
    h=canvas.height=Math.round(innerHeight*scale);
    span=Math.min(w*1.28,h);
    // Keep nearby eyes and fingers readable, with the same hard pixel edges
    // as the exploring sprite. The camera, backdrop and grain keep full size.
    const grid=Math.min(1,342/span);
    portrait=spriteLayer(Math.round(w*grid),Math.round(h*grid));
    vignette=ctx.createRadialGradient(w/2,h*.46,span*.16,w/2,h*.46,span*.84);
    vignette.addColorStop(0,'#02000000');vignette.addColorStop(.67,'#0f050275');vignette.addColorStop(1,'#050101fa');
  }
  resize();
  function wash(color,alpha) {
    ctx.globalAlpha=clamp01(alpha);
    ctx.fillStyle=color;ctx.fillRect(0,0,w,h);ctx.globalAlpha=1;
  }
  function showPortrait(paint){
    const ink=portrait.ink, pw=ink.canvas.width, ph=ink.canvas.height;
    ink.clearRect(0,0,pw,ph);
    ink.save();
    ink.scale(pw/w,ph/h);
    paint(ink);
    ink.restore();
    developSprite(portrait,.075);
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(ink.canvas,0,0,w,h);
    ctx.restore();
  }
  function frame({ms,pulse,count,escape,bite}) {
    const hit=pulled?-190:214, t=reduced?230:ms-hit;
    const pulling=ms<0, out=pulling?ramp(ms,-570,-46):1;
    const jab=age=>age<0||reduced?0:Math.exp(-age/157);
    const jolt=Math.max(jab(t),.87*jab(t-1030),.76*jab(t-2130),jab(t-3050),
      .49*pulse,pulling?jab(ms+490):0);
    const shake=jolt*Math.sin(.053*ms);
    // A shoulder wrench, recoil, then a bite. The camera and the arm have
    // different pivots. The corridor moves against the direction of the grip.
    const [,lean,lift,force]=samplePose(holdMotion,t);
    const shove=(count%2?1:-1)*pulse;
    const swing=reduced?0:lean*(1-escape)+shove*.4;
    const attack=reduced?1:ramp(ms,pulled?-422:0,hit);
    const drag=!reduced&&pulling?Math.sin(out*Math.PI):0;
    const zoom=1+(.32*attack+jolt*.12+.21*drag)*(1-escape);
    ctx.save();
    ctx.translate(w/2+span*(shake*.03-swing*.073),h/2+span*(lift*.048+jolt*.02+drag*.066));
    ctx.rotate(-swing*.112+shake*.055-drag*.138);ctx.scale(zoom,zoom);
    ctx.drawImage(photo.canvas,-w/2,-h/2,w,h);
    ctx.restore();
    wash('#080500',(reduced?.65:.10+.49*attack)*(1-escape));
    ctx.save();
    if(t<0) {
      const d=pulling?.86-.23*attack:.738-.424*attack;
      const size=w/Math.min(1.94,Math.max(1.09,1.61*Math.sqrt(w/h/1.68)))/d;
      const head=kind==='basement'?.55:kind==='restaurant'?.58:.83;
      const eye=pulled==='hideDesk'?.175+.325*out:.5;
      ctx.translate(w*.5+shake*span*.02,h*.5+size*(eye+(head-eye)*attack));
      ctx.rotate(drag*.11);
      ctx.scale(size,size);
      drawWalker(ctx,profile,enemy,clock+ms/1000,d,.88,0,pulling?.16+.5*out:attack);
    } else {
      const id=reduced?2:bite>.02?2:t<392?0:t<842?1:t<1370?2:t<1920?1:
        t<2420?0:t<2870?1:2;
      const free=reduced?0:escape, swallow=reduced?0:bite;
      const size=span*(id===2?1.41:1.67)*(1+.33*force+swallow*1.65-.16*pulse)*(1-free*.65);
      const reach=clamp01(force+swallow-pulse*.45-free);
      const tremor=reduced?0:.014*Math.sin(ms*.032);
      if(reduced)ctx.globalAlpha=ramp(ms,0,260)*(1-escape);
      else ctx.globalAlpha=1-ramp(escape,.36,1);
      showPortrait(ink=>{
        ink.save();
        ink.translate(w*.5+span*(swing*.10+shake*.021+free*.33),
          h*.427+span*(-lift*.07+jolt*.023+tremor+free*.51));
        ink.rotate(.135*swing+shake*.061+tremor+free*.47);
        gripActor(ink,kind,id,size,t,reach,shove,swallow);
        ink.restore();
        drawPlayerHands(ink,{ms:ms+(pulled?405:0),kind,reach,pulse,count,escape,bite,reduced});
      });
    }
    ctx.restore();
    if(pulling)drawHideInterior(ctx,pulled,1-out,clock+ms/1000,reduced);
    wash(vignette,(pulling?.36:.87)*(1-escape));
    if(!reduced) {
      if(jolt>.55)for(let i=0;i<4;i++){
        const row=Math.floor(h*(.47+.41*Math.sin(i*61+Math.floor(ms/42))));
        const band=Math.ceil(h*(i===0?.027:.009));
        ctx.drawImage(canvas,0,row,w,band,Math.sin(ms*.02+i*4)*jolt*w*.039,row,w,band);
      }
      ctx.globalAlpha=.055+.064*jolt;
      ctx.drawImage(noise,-Math.abs(ms)%60,-Math.abs(ms)%40,w+60,h+40);ctx.globalAlpha=1;
    }
  }
  return {frame,resize};
}

function playEncounter(room,onEnd,pulled) {
  const layer=byId('jumpscare-layer'),button=byId('resist'),reduced=reducedMotion.matches;
  const profile=encounters[roomMonsters[room]];
  const needed=[7,11,15,19][gameState.captures-1]??Infinity;
  const openAt=500, duration=Number.isFinite(needed)?3500:1840, deadline=openAt+duration;
  const camera=createEncounterFrame(room,reduced,pulled), struggle=createStruggle();
  layer.classList.remove('hidden');
  const listeners=new AbortController(), signal=listeners.signal;
  window.addEventListener('resize',()=>{camera.resize();struggle.resize();},{signal});
  audio.duckAmbience();
  const extraction=pulled?640:0;
  if(pulled)audio.playFootstep(pulled==='hideDesk'?'shuffle':'wrench',0,1);

  let start=performance.now()+extraction, paused, last=-extraction-50, count=0, tapAt=-1000, winAt=Infinity;
  // Background tabs do not run the resistance clock.
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) paused=performance.now();
    else if(paused!=null) {start+=performance.now()-paused;paused=null;}
  },{signal});
  function tap() {
    const ms=performance.now()-start;
    if(document.hidden||ms<openAt||ms>=deadline||winAt!==Infinity||needed===Infinity)return;
    tapAt=ms;
    if(++count===needed)winAt=ms;
  }
  window.addEventListener('keydown',e=>{
    if(e.target===button && e.key==='Enter' && e.repeat)e.preventDefault();
    if(e.code!=='Space')return;
    e.preventDefault();
    if(!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey)tap();
  },{signal});
  button.addEventListener('click',tap,{signal});

  function animate(){
    const ms=performance.now()-start;
    if(!document.hidden && ms-last>=(reduced?40:1000/65)) {
      if(last<0&&ms>=0){
        audio.playFootstep(profile.kind,0,1);
        audio.playEntityJumpscare(room);
        if(!reduced)navigator.vibrate?.([75,46,140]);
      }
      const won=winAt!==Infinity, ending=ms-(won?winAt:deadline);
      const status=won?'escaped':ending>=0?'lost':ms<openAt?'grab':'resist';
      const remaining=clamp01((deadline-ms)/duration);
      const escape=won?ramp(ending,0,620):0;
      const bite=won?0:ramp(ending,0,510);
      const pulse=reduced?0:1-ramp(ms-tapAt,0,175);
      const darkness=(.15*ramp(ms,130,openAt)+.65*(1-remaining**1.4)+.20*bite)*(1-escape);
      if(last<1600&&ms>=1600&&!won)audio.playFootstep(profile.kind,.12,.74);
      if(last<2860&&ms>=2860&&!won&&ms<deadline)audio.playFootstep(profile.kind,-.17,.88);
      if(last<Math.min(winAt,deadline)&&ending>=0)audio.playFootstep(profile.kind,0,won?.7:1);
      if(count && last<tapAt && tapAt>-1 && count%3===1)audio.playFootstep('shuffle',count%2?.2:-.2,.48);
      camera.frame({ms,pulse,count,escape,bite});
      struggle.draw({ms,darkness,count,needed,remaining,status,pulse,reduced});
      if(status==='lost'){
        if(last<deadline && gameState.livesLost+1>=gameState.maxStrikes)drawSwallow.warm(profile.kind);
        layer.style.setProperty('--blackout',ramp(ending,510,915));
      }
      last=ms;
      if(ending>=(won?665:1110)) {
        listeners.abort();
        struggle.dispose();
        audio.stopJumpscare();
        audio.duckAmbience(false);
        layer.classList.add('hidden');
        layer.style.removeProperty('--blackout');
        onEnd(won);
        return;
      }
    }
    requestAnimationFrame(animate);
  }
  animate();
}
