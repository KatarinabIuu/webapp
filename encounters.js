// Footfall times in milliseconds drive the approach, sound and camera together.
// Impact keys: ms from hit, size, lateral motion, vertical motion, roll, hand reach.
const encounters = {
  './B_ntt.png': {
    focus: [.5,.32], scream: 1280, hit: 1630,
    kind: 'basement', steps: [210, 505, 760, 972, 1152, 1307, 1450],
    poses: [[0,2.36,0,.03,-7,.86], [110,2.03,-.032,.04,1,.37], [410,2.24,.035,-.01,7,.72], [645,2.75,0,.02,-3,1], [840,3.6,0,0,-1,1]]
  },
  './library_ntt.png': {
    focus: [.438,.205], scream: 1010, hit: 1490, color: 'saturate(.46) contrast(1.42) brightness(.94)',
    kind: 'library', steps: [345, 620, 854, 1042, 1204, 1338],
    poses: [[0,2.46,-.08,0,-17,1], [170,1.87,-.105,.018,-12,.82], [385,1.96,-.05,.04,-12,.19], [485,2.48,.06,.035,16,.15], [720,2.56,.04,.02,11,.28], [960,3.1,-.012,.05,-6,1]],
    limbs: [[342,139,1,'M352 100 L347 81 356 18 453 43 456 256 308 201 298 181 C282 186 269 185 253 194 Q257 182 267 178 Q271 168 294 165 Q307 155 323 139 Q339 134 352 100Z']]
  },
  './restaurant_ntt.png': {
    focus: [.497,.433], scream: 1145, hit: 1690, color: 'saturate(.57) sepia(.25) contrast(1.4) brightness(.94)',
    kind: 'restaurant', steps: [315, 548, 772, 955, 1108, 1244, 1360],
    poses: [[0,2.03,0,-.02,5,1], [155,1.43,-.02,.015,-3,.53], [410,1.65,.015,.025,-5,.79], [540,2.23,.015,.01,1,1], [780,3.11,0,.02,0,1]],
    limbs: [
      [76,255,-1,'M0 90 L132 91 137 202 Q175 206 174 222 Q173 237 153 247 L156 234 Q128 232 112 245 L96 255 Q103 291 83 316 L0 301Z'],
      [402,255, 1,'M480 87 L338 95 337 201 Q297 202 296 217 Q292 234 318 245 L313 231 Q345 230 379 253 L383 314 480 306Z']
    ]
  },
  './EXIT_ntt.png': {
    focus: [.423,.26], scream: 1460, hit: 1840, color: 'saturate(.42) sepia(.28) contrast(1.47) brightness(.86)',
    kind: 'exit', steps: [170, 535, 853, 1118, 1339, 1513, 1660],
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

function createEncounterFrame(room, origin, reduced) {
  const canvas = byId('encounter');
  const ctx = canvas.getContext('2d', {alpha: false});
  const file = roomMonsters[room];
  const profile = encounters[file];
  const sprite = preloadedImages[file], photo = preloadedImages[roomBackgrounds[room]];
  const route = entrances[origin] || entrances[room];
  const [sx,sy,initial] = route;
  const [fx,fy] = profile.focus;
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
    const t = reduced ? profile.hit+180 : ms;
    const elapsed = t-profile.hit;
    const span = Math.min(width,height);
    const visible = ramp(ms,80,reduced ? 770 : 220)*(1-ramp(ms,2310,2500));
    const recoil = reduced || elapsed < 0 ? 0 : Math.exp(-elapsed/168);
    const kick = Math.sin(elapsed*.057)*recoil;
    const near = ramp(elapsed,-310,0);
    const progress = ramp(t,0,profile.hit);
    const drop = 1-ramp(ms,2440,3000);
    const x = view.x + sx*view.w;
    const y = view.y + (sy-initial*(1-fy))*view.h;
    const step = stepAt(profile,t);
    const jolt = reduced ? 0 : step.thump * progress * (profile.kind === 'exit' ? .018 : .009);
    const push = reduced ? 1 : 1+.05*progress+.07*recoil;
    const drift = reduced ? 0 : Math.sin(ms*.0053)*.003;
    ctx.fillStyle = '#060604';
    ctx.fillRect(0,0,width,height);
    ctx.save();
    ctx.translate(x+width*(drift+kick*.021), y+height*(recoil*.024+jolt));
    ctx.rotate((kick*.034+drift+jolt*.32)*1.3);
    ctx.scale(push,push);
    ctx.translate(-x,-y);
    if (photo.naturalWidth) ctx.drawImage(photo,view.x,view.y,view.w,view.h);
    ctx.restore();

    // The room is visible throughout the pursuit. Only darken during the last leap.
    const lamp = reduced ? 0 : .44*ramp(ms,0,100)*(1-ramp(ms,100,255));
    wash('#060803',lamp+(.04+.73*near)*drop);
    if (sprite.naturalWidth && visible > 0) {
      ctx.save();
      ctx.globalAlpha = visible;
      if (elapsed < 0) {
        const lock = 1-near;
        ctx.translate(x+width*drift*lock, y+height*jolt*lock);
        ctx.rotate((drift+jolt*.32)*1.3*lock);
        const zoom = 1+(push-1)*lock;
        ctx.scale(zoom,zoom);
        ctx.translate(-x,-y);
        drawPursuit(ctx,view,route,room,origin,sprite,profile,t,step,span);
      } else {
        const [,scale,dx,dy,roll,reach] = samplePose(profile.poses,elapsed);
        const size = span*scale;
        ctx.translate(width*.5+span*(dx+kick*.014),height*.475+span*(dy+recoil*.018));
        ctx.rotate((roll+kick*2)*Math.PI/180);
        if (profile.kind === 'basement') {
          ctx.scale(size,size);
          ctx.translate(0,.68);
          drawBasementCrawl(ctx,sprite,step.phase,reach);
        } else {
          if (!parts) parts = prepareEntity(file);
          ctx.translate(-size*fx,-size*fy);
          drawEntity(ctx,parts,file,size,reach,t);
        }
      }
      ctx.restore();
      wash('#020503',visible*(.1+.22*(1-progress)));
    }
    if (ms < 2550) {
      wash(vignette, .67+.33*near);
      wash('#858749',.05*visible);
    }
    if (!reduced) {
      // A short horizontal loss of tracking, sampled from this frame on impact.
      const damage = Math.max(recoil, .52*ramp(elapsed,-88,0)*(1-ramp(elapsed,0,60)), ramp(ms,2240,2410)*(1-ramp(ms,2410,2690)));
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
    wash('#030302',ramp(ms,2220,2460)*(1-ramp(ms,2580,3000)));
  }
  return {frame, resize};
}

function playEncounter(room, origin, onEnd) {
  const layer = byId('jumpscare-layer');
  const profile = encounters[roomMonsters[room]];
  const reduced = reducedMotion.matches;
  layer.classList.remove('hidden');
  audio.duckAmbience();
  const {frame,resize} = createEncounterFrame(room,origin,reduced);
  window.addEventListener('resize',resize);
  const start = performance.now();
  let raf, last = -Infinity;
  const contacts = stepSounds(profile).map(([at,kind,pan,level]) => setTimeout(() => {
    if (!document.hidden && performance.now()-start-at < 140) audio.playFootstep(kind,pan,level);
  },at));
  const scream = setTimeout(() => audio.playEntityJumpscare(room),profile.scream);
  const impact = setTimeout(() => {
    if (!reduced && !document.hidden) navigator.vibrate?.([75,46,140]);
  },profile.hit);
  const animate = now => {
    const ms = Math.max(0,now-start);
    if (ms-last >= (reduced ? 40 : 1000/65)) {
      frame(ms);
      last = ms;
    }
    raf = requestAnimationFrame(animate);
  };
  animate(start);
  setTimeout(() => {
    contacts.forEach(clearTimeout);
    clearTimeout(scream);
    clearTimeout(impact);
    cancelAnimationFrame(raf);
    window.removeEventListener('resize',resize);
    audio.stopJumpscare();
    layer.classList.add('hidden');
    onEnd();
  },3000);
}
