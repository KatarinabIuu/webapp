// First frame is either contact or the last ~100 ms of a leap.
// Impact keys: ms from hit, size, lateral motion, vertical motion, roll, hand reach.
const encounters = {
  './B_ntt.png': {
    kind: 'basement', rush: 100, strike: 266,
    poses: [[0,2.48,.026,.06,-12,1], [66,2.61,-.04,0,3,.85], [207,1.54,.075,.094,11,.14],
      [266,2.68,-.054,-.04,-8,1], [419,2.35,.02,.03,2,.59], [643,3.4,.012,.055,-4,1]]
  },
  './library_ntt.png': {
    kind: 'library', rush: 116, strike: 355, focus: [.438,.205], color: 'saturate(.46) contrast(1.42) brightness(.94)',
    poses: [[0,2.67,-.055,-.02,-18,1], [64,2.47,-.11,.045,-12,.87], [184,1.96,-.072,.04,-14,.19],
      [301,1.98,-.08,.035,-15,.24], [355,2.58,.06,.035,17,.99], [520,2.46,.025,.02,12,.44], [717,3.12,-.012,.05,-6,1]],
    limbs: [[342,139,1,'M352 100 L347 81 356 18 453 43 456 256 308 201 298 181 C282 186 269 185 253 194 Q257 182 267 178 Q271 168 294 165 Q307 155 323 139 Q339 134 352 100Z']]
  },
  './restaurant_ntt.png': {
    kind: 'restaurant', rush: 125, strike: 230, focus: [.497,.433], color: 'saturate(.57) sepia(.25) contrast(1.4) brightness(.94)',
    poses: [[0,2.14,.04,.055,8,1], [85,1.88,-.02,-.04,2,.76], [174,1.45,-.06,.075,-7,.21],
      [230,2.1,.036,.01,4,1], [421,1.84,-.015,.01,1,.8], [585,3.09,0,.02,0,1]],
    limbs: [
      [76,255,-1,'M0 90 L132 91 137 202 Q175 206 174 222 Q173 237 153 247 L156 234 Q128 232 112 245 L96 255 Q103 291 83 316 L0 301Z'],
      [402,255, 1,'M480 87 L338 95 337 201 Q297 202 296 217 Q292 234 318 245 L313 231 Q345 230 379 253 L383 314 480 306Z']
    ]
  },
  './EXIT_ntt.png': {
    kind: 'exit', rush: 108, strike: 315, focus: [.423,.26], color: 'saturate(.42) sepia(.28) contrast(1.47) brightness(.86)',
    poses: [[0,2.46,-.115,.018,-12,1], [107,1.96,-.16,-.01,-7,.81], [257,1.84,-.115,-.026,2,.21],
      [315,2.77,.005,.04,10,1], [485,2.35,-.036,.026,7,.53], [663,3.19,-.10,.015,-4,1]],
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

// Change the point of entry on repeat visits without changing any trap odds.
const lastAttack = new Map();
function chooseAttack(profile, origin, reduced) {
  const previous = lastAttack.get(profile.kind);
  const rush = previous ? !previous.hit : ['library','restaurant'].includes(profile.kind);
  const side = previous ? -previous.side : (origin === 'res-trash' ? -1 : 1);
  const attack = {hit: rush && !reduced ? profile.rush : 0, side};
  if (!reduced) lastAttack.set(profile.kind, attack);
  return attack;
}

function createEncounterFrame(room, attack, reduced) {
  const canvas = byId('encounter');
  const ctx = canvas.getContext('2d', {alpha: false});
  const file = roomMonsters[room];
  const profile = encounters[file];
  const sprite = preloadedImages[file], photo = preloadedImages[roomBackgrounds[room]];
  const {hit,side} = attack;
  const cut = profile.poses.at(-1)[0];
  const duration = hit + cut + 380;
  let parts, width, height, view, vignette;
  function resize() {
    const frame = canvas.getBoundingClientRect(), rect = stage.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 1360/Math.max(frame.width, frame.height));
    width = canvas.width = Math.round(frame.width*ratio);
    height = canvas.height = Math.round(frame.height*ratio);
    view = {
      x: (rect.left-frame.left)*ratio, y: (rect.top-frame.top)*ratio,
      w: rect.width*ratio, h: rect.height*ratio
    };
    const dim = Math.min(width,height);
    vignette = ctx.createRadialGradient(width/2,height*.46,dim*.09,width/2,height*.46,dim*.96);
    vignette.addColorStop(0,'#0000');
    vignette.addColorStop(.42,'#05060425');
    vignette.addColorStop(.76,'#050402bc');
    vignette.addColorStop(1,'#020200fc');
  }
  resize();
  const grainCanvas = byId('grain');
  const noise = makeSurface(360, 240);
  noise.drawImage(grainCanvas,0,0,360,240);

  function wash(color,opacity=1) {
    ctx.globalAlpha = clamp01(opacity);
    ctx.fillStyle = color;
    ctx.fillRect(0,0,width,height);
    ctx.globalAlpha = 1;
  }

  function frame(ms) {
    const elapsed = ms-hit;
    const poseTime = reduced ? 180 : elapsed;
    const span = Math.min(width*1.16,height);
    const visibility = (reduced ? ramp(ms,0,315) : 1)*(1-ramp(elapsed,cut,cut+36));
    // Two impulses: initial contact, then a lateral bite or hand across the lens.
    const shock = age => age < 0 || reduced ? 0 : Math.exp(-age/110);
    const bite = elapsed-profile.strike;
    const recoil = shock(elapsed) + .72*shock(bite);
    const kick = Math.sin(elapsed*.073)*shock(elapsed) - .85*Math.sin(bite*.061)*shock(bite);
    ctx.fillStyle = '#060604';
    ctx.fillRect(0,0,width,height);
    ctx.save();
    ctx.translate(width*.5+span*kick*.045,height*.5+span*recoil*.03);
    ctx.rotate(kick*.049);
    ctx.scale(1+.11*recoil,1+.11*recoil);
    if (photo.naturalWidth) ctx.drawImage(photo,view.x-width*.5,view.y-height*.5,view.w,view.h);
    ctx.restore();

    // No dimming, noise or sound cue before the creature appears.
    wash('#060803',(.52+.24*ramp(elapsed,-110,0))*visibility);
    if (sprite.naturalWidth && visibility > 0) {
      ctx.save();
      ctx.globalAlpha = visibility;
      ctx.translate(width*.5+span*kick*.021,height*.475+span*recoil*.018);
      ctx.scale(side,1);
      if (elapsed < 0) {
        drawPursuit(ctx,sprite,profile,ms/hit,span);
      } else {
        const [,scale,dx,dy,roll,reach] = samplePose(profile.poses,poseTime);
        const size = span*scale;
        ctx.translate(span*dx,span*dy);
        ctx.rotate((roll+kick*2)*Math.PI/180);
        if (profile.kind === 'basement') {
          ctx.scale(size,size);
          ctx.translate(0,.68);
          drawBasementCrawl(ctx,sprite,.84+poseTime*.00165,reach);
        } else {
          if (!parts) parts = prepareEntity(file);
          const [fx,fy] = profile.focus;
          ctx.translate(-size*fx,-size*fy);
          drawEntity(ctx,parts,file,size,reach,poseTime);
        }
      }
      ctx.restore();
      wash('#020503',visibility*.075);
    }
    wash(vignette,visibility*.92);
    if (!reduced && visibility > 0) {
      // Tear just a few scan lines on contact. Keep the face legible.
      const damage = Math.max(recoil,.72*ramp(elapsed,cut-75,cut));
      if (damage > .04) {
        const tick = Math.floor(ms/42);
        for (let i=0; i<7; i++) {
          const row = Math.floor(height*(.49+.46*Math.sin(tick*81+i*79)));
          const band = Math.max(1, Math.floor(height*(i===0 ? .048 : .008)));
          const offset = Math.sin(tick+i*7)*width*.062*damage;
          ctx.drawImage(canvas,0,row,width,band,offset,row,width,band);
        }
      }
      ctx.globalAlpha = .035+.13*damage;
      ctx.drawImage(noise.canvas, -ms%83,-ms%45,width+83,height+45);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#0002';
      for (let row=0; row<height; row+=3) ctx.fillRect(0,row,width,1);
    }
    wash('#030302',ramp(elapsed,cut-36,cut+30)*(1-ramp(elapsed,cut+144,cut+380)));
  }
  return {frame,resize,duration};
}

function playEncounter(room, origin, onEnd) {
  const layer = byId('jumpscare-layer');
  const profile = encounters[roomMonsters[room]];
  const reduced = reducedMotion.matches;
  const attack = chooseAttack(profile,origin,reduced);
  layer.classList.remove('hidden');
  const {frame,resize,duration} = createEncounterFrame(room,attack,reduced);
  window.addEventListener('resize',resize);

  // Paint in the click handler. Even a cold first draw cannot run down the
  // impact clock or let an audio cue play while the old room is on screen.
  frame(0);
  const start = performance.now();
  audio.duckAmbience(duration);
  audio.playEntityJumpscare(room,duration);
  audio.playFootstep(profile.kind,-.23*attack.side,.83);
  if (!reduced && !document.hidden) navigator.vibrate?.([56,42,79]);
  const strike = attack.hit+profile.strike;
  let raf, last = 0;
  const animate = now => {
    const ms = now-start;
    if (ms-last >= (reduced ? 40 : 1000/65)) {
      if (last < strike && ms >= strike && ms-strike < 90 && !document.hidden) {
        audio.playFootstep(profile.kind,.26*attack.side,.72);
      }
      frame(ms);
      audio.fadeJumpscare(duration-ms);
      last = ms;
    }
    raf = requestAnimationFrame(animate);
  };
  raf = requestAnimationFrame(animate);
  setTimeout(() => {
    cancelAnimationFrame(raf);
    window.removeEventListener('resize',resize);
    audio.stopJumpscare();
    layer.classList.add('hidden');
    onEnd();
  },duration);
}
