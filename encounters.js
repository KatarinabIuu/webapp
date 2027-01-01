// Impact keys: ms from hit, size, lateral motion, vertical motion, roll, hand reach.
const encounters = {
  './B_ntt.png': {
    focus: [.5,.32],
    kind: 'basement',
    poses: [[0,2.36,0,.03,-7,.86], [110,2.03,-.032,.04,1,.37], [410,2.24,.035,-.01,7,.72], [645,2.75,0,.02,-3,1], [840,3.6,0,0,-1,1]]
  },
  './library_ntt.png': {
    focus: [.438,.205],  color: 'saturate(.46) contrast(1.42) brightness(.94)',
    kind: 'library',
    poses: [[0,2.46,-.08,0,-17,1], [170,1.87,-.105,.018,-12,.82], [385,1.96,-.05,.04,-12,.19], [485,2.48,.06,.035,16,.15], [720,2.56,.04,.02,11,.28], [960,3.1,-.012,.05,-6,1]],
    limbs: [[342,139,1,'M352 100 L347 81 356 18 453 43 456 256 308 201 298 181 C282 186 269 185 253 194 Q257 182 267 178 Q271 168 294 165 Q307 155 323 139 Q339 134 352 100Z']]
  },
  './restaurant_ntt.png': {
    focus: [.497,.433],  color: 'saturate(.57) sepia(.25) contrast(1.4) brightness(.94)',
    kind: 'restaurant',
    poses: [[0,2.03,0,-.02,5,1], [155,1.43,-.02,.015,-3,.53], [410,1.65,.015,.025,-5,.79], [540,2.23,.015,.01,1,1], [780,3.11,0,.02,0,1]],
    limbs: [
      [76,255,-1,'M0 90 L132 91 137 202 Q175 206 174 222 Q173 237 153 247 L156 234 Q128 232 112 245 L96 255 Q103 291 83 316 L0 301Z'],
      [402,255, 1,'M480 87 L338 95 337 201 Q297 202 296 217 Q292 234 318 245 L313 231 Q345 230 379 253 L383 314 480 306Z']
    ]
  },
  './EXIT_ntt.png': {
    focus: [.423,.26],  color: 'saturate(.42) sepia(.28) contrast(1.47) brightness(.86)',
    kind: 'exit',
    poses: [[0,2.18,-.135,.03,-10,1], [135,1.78,-.12,-.015,-6,.67], [320,2.05,-.055,-.02,2,.21], [466,2.59,0,.04,9,.17], [660,3.15,-.10,.015,-4,1]],
    limbs: [[337,195,1,'M302 93 L285 5 480 0 480 300 302 266 254 263 C232 281 218 298 192 283 Q162 249 224 226 Q284 212 294 162Z']]
  }
};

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

// Split foreground claws from the original sprite, retaining an overlap at the shoulder.
// Grade once per encounter. No per-frame pixel reads or large CSS blur filters.
let preparedFile, preparedEntity;
function prepareEntity(file) {
  if (preparedFile === file) return preparedEntity;
  const image = preloadedImages[file], profile = encounters[file];
  const size = image.naturalWidth;
  const base = makeSurface(size, size);
  base.filter = profile.color;
  base.drawImage(image,0,0);
  base.filter = 'none';
  if (profile === encounters['./restaurant_ntt.png']) {
    // The source ends at the knees. Let the lower silhouette disappear behind the counter.
    base.globalCompositeOperation = 'destination-in';
    const hem = base.createLinearGradient(0,size*.78,0,size);
    hem.addColorStop(0,'black');
    hem.addColorStop(1,'transparent');
    base.fillStyle = hem;
    base.fillRect(0,0,size,size);
    base.globalCompositeOperation = 'source-over';
  }
  const limbs = profile.limbs.map(([x,y,side,path]) => {
    const arm = makeSurface(size, size);
    arm.scale(size/480,size/480);
    const matte = new Path2D(path);
    arm.drawImage(base.canvas,0,0,480,480);
    arm.globalCompositeOperation = 'destination-in';
    arm.filter = 'blur(6px)';
    arm.fill(matte);
    return {x,y,side,matte,image:arm.canvas};
  });
  base.scale(size/480,size/480);
  base.globalCompositeOperation = 'destination-out';
  for (const limb of limbs) {
    base.save();
    base.filter = 'blur(9px)';
    const edge = base.createRadialGradient(limb.x,limb.y,68,limb.x,limb.y,94);
    edge.addColorStop(0,'transparent');
    edge.addColorStop(1,'black');
    base.fillStyle = edge;
    base.fill(limb.matte);
    base.restore();
  }
  preparedFile = file;
  preparedEntity = {body:base.canvas,limbs};
  return preparedEntity;
}

// Warm only the current room's creature, including the first one on the title screen.
function warmEncounter(room) {
  const file = roomMonsters[room];
  if (!encounters[file] || preparedFile === file) return;
  const image = preloadedImages[file];
  const warm = () => {
    if (roomMonsters[gameState.currentRoom] !== file || !image.naturalWidth) return;
    if (encounters[file].kind === 'basement') {
      drawBasementCrawl(makeSurface(1,1),image,0,0);
    } else prepareEntity(file);
  };
  if (image.complete) {
    if (window.requestIdleCallback) requestIdleCallback(warm, {timeout: 400});
    else setTimeout(warm, 30);
  } else image.addEventListener('load',warm,{once:true});
}

function drawEntity(ctx, parts, file, size, reach, t) {
  ctx.save();
  ctx.scale(size/480,size/480);
  ctx.drawImage(parts.body,0,0,480,480);
  for (const {x,y,side,image} of parts.limbs) {
    ctx.save();
    ctx.translate(x,y);
    const swing = Math.sin(t*.011+side*1.3);
    if (file === './restaurant_ntt.png') {
      ctx.rotate(-side*(.025*swing+.24*reach));
      ctx.scale(1+.16*reach,1+.2*reach);
    } else {
      // Stagger the hand and shoulder so the palm crosses the lens first.
      ctx.translate(-reach*(file === './EXIT_ntt.png' ? 24 : 29),reach*6);
      ctx.rotate(.095*reach+.02*swing);
      ctx.scale(1+.45*reach,1+.45*reach);
    }
    ctx.drawImage(image,-x,-y,480,480);
    ctx.restore();
  }
  ctx.restore();
}

function createEncounterFrame(room,reduced) {
  const file=roomMonsters[room],profile=encounters[file],sprite=preloadedImages[file];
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
    const grid=Math.min(1,232/span);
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
    const hit=260, elapsed=ms-hit, t=reduced?220:elapsed;
    const jab=age=>age<0||reduced?0:Math.exp(-age/140);
    const jolt=Math.max(jab(elapsed),.79*jab(elapsed-1340),.85*jab(elapsed-2570),.5*pulse);
    const shake=reduced?0:jolt*Math.sin(.055*ms);
    const attack=reduced?1:ramp(ms,0,hit);
    const zoom=1+(attack*.15+jolt*.06)*(1-escape);
    ctx.save();
    ctx.translate(w/2+shake*span*.025,h/2+jolt*span*.022);
    ctx.rotate(shake*.045);ctx.scale(zoom,zoom);
    ctx.drawImage(photo.canvas,-w/2,-h/2,w,h);
    ctx.restore();
    wash('#080500',(reduced?.65:.12+.62*attack)*(1-escape));
    ctx.save();
    if(reduced)ctx.globalAlpha=ramp(ms,0,360)*(1-escape);
    if(t<0) {
      const d=.738-.424*attack;
      const size=w/Math.min(1.94,Math.max(1.09,1.61*Math.sqrt(w/h)))/d;
      const head=profile.kind==='basement'?.55:profile.kind==='restaurant'?.58:.83;
      ctx.translate(w*.5,h*.5+size*(.5+(head-.5)*attack));
      ctx.scale(size,size);
      drawWalker(ctx,profile,enemy,clock+ms/1000,d,.88,0,attack);
    } else if(sprite.naturalWidth) {
      // Pull in, wrench the camera sideways, pull back for a second strike.
      // Resisting knocks the creature off centre and loosens its hold.
      const end=profile.poses.at(-1)[0];
      const tug=samplePose([[0,0],[870,.93],[1150,.33],[1340,.98],
        [1870,.42],[2290,.55],[2570,.91],[3100,.48],[3800,.8]],t)[1];
      const [,scale,dx,dy,roll,reach]=samplePose(profile.poses,reduced?t:end*tug);
      const shove=(count%2?1:-1)*pulse, free=reduced?0:escape, swallow=reduced?0:bite;
      const twist=reduced?0:Math.sin(t*.009)*.043+shove*.052+free*.23;
      const size=span*scale*(1+.16*ramp(t,1500,3600)+swallow*1.75-.135*pulse)*(1-free*.76);
      const grip=clamp01(reach+swallow-pulse*.39-free);
      const mouth=profile.kind==='library'?.17:profile.kind==='exit'?.1:0;
      if(!reduced)ctx.globalAlpha=1-ramp(escape,.42,1);
      showPortrait(ink=>{
        ink.translate(w*.5+span*(dx+twist+shake*.024),h*.455+span*(dy+jolt*.018+free*.38));
        ink.rotate(roll*Math.PI/180+twist*1.45+shake*.05+shove*.065);
        if(profile.kind==='basement'){
          ink.scale(size*1.34,size*1.34);ink.translate(0,.79);
          drawBasementCrawl(ink,sprite,stepNumber(profile.kind,enemy.travel)/2+.32+t*.00118,grip);
        }else{
          ink.translate(-size*profile.focus[0],-size*(profile.focus[1]+mouth*swallow));
          drawEntity(ink,prepareEntity(file),file,size,grip,t);
        }
      });
    }
    ctx.restore();
    wash(vignette,.91*(1-escape));
    if(!reduced) {
      if(jolt>.47)for(let i=0;i<4;i++){
        const row=Math.floor(h*(.47+.41*Math.sin(i*61+Math.floor(ms/42))));
        const band=Math.ceil(h*(i===0?.027:.009));
        ctx.drawImage(canvas,0,row,w,band,Math.sin(ms*.02+i*4)*jolt*w*.039,row,w,band);
      }
      ctx.globalAlpha=.065+.075*jolt;
      ctx.drawImage(noise,-ms%60,-ms%40,w+60,h+40);ctx.globalAlpha=1;
    }
  }
  return {frame,resize};
}

function playEncounter(room,onEnd) {
  const layer=byId('jumpscare-layer'),button=byId('resist'),reduced=reducedMotion.matches;
  const profile=encounters[roomMonsters[room]];
  const needed=[7,11,15,19][gameState.captures-1]??Infinity;
  const openAt=500, duration=Number.isFinite(needed)?3500:1840, deadline=openAt+duration;
  const camera=createEncounterFrame(room,reduced), struggle=createStruggle();
  layer.classList.remove('hidden');
  const listeners=new AbortController(), signal=listeners.signal;
  window.addEventListener('resize',()=>{camera.resize();struggle.resize();},{signal});
  audio.duckAmbience();
  audio.playFootstep(profile.kind,0,1);
  audio.playEntityJumpscare(room);
  if(!reduced && !document.hidden)navigator.vibrate?.([75,46,140]);

  let start=performance.now(), paused, last=-50, count=0, tapAt=-1000, winAt=Infinity;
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
      const won=winAt!==Infinity, ending=ms-(won?winAt:deadline);
      const status=won?'escaped':ending>=0?'lost':ms<openAt?'grab':'resist';
      const remaining=clamp01((deadline-ms)/duration);
      const escape=won?ramp(ending,0,620):0;
      const bite=won?0:ramp(ending,0,510);
      const pulse=reduced?0:1-ramp(ms-tapAt,0,175);
      const blood=(.15*ramp(ms,130,openAt)+.65*(1-remaining**1.4)+.20*bite)*(1-escape);
      if(last<1600&&ms>=1600&&!won)audio.playFootstep(profile.kind,.12,.74);
      if(last<2860&&ms>=2860&&!won&&ms<deadline)audio.playFootstep(profile.kind,-.17,.88);
      if(last<Math.min(winAt,deadline)&&ending>=0)audio.playFootstep(profile.kind,0,won?.7:1);
      camera.frame({ms,pulse,count,escape,bite});
      struggle.draw({ms,blood,count,needed,remaining,status,pulse,reduced});
      if(status==='lost')layer.style.setProperty('--blackout',ramp(ending,510,915));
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
