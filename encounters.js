// [horizontal position, contact with floor / counter, apparent height] in the room photo.
const entrances = {
  B2: [.49, .62, .26], B2_open: [.556, .56, .135],
  B1: [.56, .59, .18], B1_room: [.655, .68, .34], B1_right: [.50, .695, .32],
  library_boss: [.58, .61, .29], library: [.485, .53, .18],
  restaurant: [.55, .505, .17], 'res-trash': [.45, .59, .22],
  restaurant_toilet: [.56, .71, .32], toilet: [.675, .79, .45], EXIT: [.48, .46, .15]
};

// Pose keys: ms, projected size, lateral travel, vertical travel, roll (degrees), arm reach.
// Each creature has its own lens contact point and a different rhythm before impact.
const encounters = {
  './B_ntt.png': {
    focus: [.52,.215], scream: 530, hit: 810, color: 'saturate(.48) sepia(.24) contrast(1.36) brightness(.88)',
    poses: [
      [0,0,0,.05,8,0], [275,.06,-.01,0,6,.15], [475,.35,-.02,.02,-5,.45],
      [580,.36,-.02,.02,-5,.4], [710,1.1,.04,.05,4,1], [810,3.85,0,-.02,-6,.63],
      [995,2.65,-.05,.05,2,.15], [1420,2.92,.04,.015,10,.62],
      [1640,3.72,.02,-.01,-3,1], [2150,3.48,-.04,.03,-9,.3], [2390,5.6,0,0,2,.8]
    ],
    // Joint axes and limb mattes are drawn on a 480 × 480 reference square.
    limbs: [
      [232,166,-1,'M210 150 C136 183 94 316 65 394 L12 466 70 471 Q168 342 190 234 Q202 182 234 173 Q232 149 210 150Z'],
      [263,164, 1,'M277 151 Q256 138 251 161 L275 294 C287 371 369 429 444 469 L457 448 Q423 440 391 337 Q379 294 315 225Z']
    ]
  },
  './library_ntt.png': {
    focus: [.438,.205], scream: 385, hit: 690, color: 'saturate(.46) contrast(1.42) brightness(.94)',
    poses: [
      [0,0,0,0,24,0], [255,.03,.025,0,19,0], [375,.14,.055,-.04,16,.15],
      [408,.50,.105,-.06,13,.2], [550,.52,.11,-.035,10,.12],
      [625,1.01,-.06,.02,-15,.72], [690,2.15,-.12,-.015,-20,1],
      [895,1.6,-.09,0,-13,.68], [1240,1.72,-.06,-.02,-11,.35],
      [1360,2.2,.045,.04,11,.03], [1760,2.22,.04,.05,12,.07],
      [1900,2.95,-.02,.03,-6,.82], [2360,3.25,0,0,-9,.92]
    ],
    limbs: [[342,139,1,'M352 100 L347 81 356 18 453 43 456 256 308 201 298 181 C282 186 269 185 253 194 Q257 182 267 178 Q271 168 294 165 Q307 155 323 139 Q339 134 352 100Z']]
  },
  './restaurant_ntt.png': {
    focus: [.497,.433], scream: 500, hit: 935, color: 'saturate(.57) sepia(.25) contrast(1.4) brightness(.94)',
    poses: [
      [0,0,0,.13,0,0], [330,.1,0,.045,-3,.1], [480,.22,0,0,-4,.25],
      [680,.40,0,.01,-4,.36], [815,.84,0,.035,1,.77], [935,1.98,0,-.01,3,1],
      [1140,1.45,-.02,.015,-1,.52], [1570,1.55,.02,.025,-2,.64],
      [1795,2.08,.025,.01,1,.94], [2050,1.98,-.015,-.01,2,.93], [2390,3.14,0,.02,0,1]
    ],
    limbs: [
      [76,255,-1,'M0 90 L132 91 137 202 Q175 206 174 222 Q173 237 153 247 L156 234 Q128 232 112 245 L96 255 Q103 291 83 316 L0 301Z'],
      [402,255, 1,'M480 87 L338 95 337 201 Q297 202 296 217 Q292 234 318 245 L313 231 Q345 230 379 253 L383 314 480 306Z']
    ]
  },
  './EXIT_ntt.png': {
    focus: [.423,.26], scream: 730, hit: 1080, color: 'saturate(.42) sepia(.28) contrast(1.47) brightness(.86)',
    poses: [
      [0,0,0,0,0,0], [300,.035,0,0,2,.06], [435,.105,-.04,.012,-5,.18],
      [525,.23,.035,-.03,6,.12], [675,.25,.04,-.025,6,.10],
      [760,.36,-.045,.02,-6,.3], [845,.57,.02,-.04,4,.22],
      [940,.94,-.055,.02,-6,.39], [1080,2.05,-.11,.04,-12,1],
      [1250,1.63,-.135,-.025,-8,.73], [1560,1.89,-.08,0,1,.47],
      [1735,2.51,0,.015,5,.28], [2110,2.6,-.01,.02,6,.33], [2400,3.45,-.22,0,-4,1]
    ],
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
    if (roomMonsters[gameState.currentRoom] === file && image.naturalWidth) prepareEntity(file);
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
    if (file === './B_ntt.png') {
      // Tendrils unfurl from the base, then whip inward.
      ctx.rotate(side*(.18*reach-.09)+.055*swing);
      ctx.scale(1+.08*reach, .95+.34*reach);
    } else if (file === './restaurant_ntt.png') {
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
  const [sx,sy,initial] = entrances[origin] || entrances[room];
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
    // In reduced motion mode keep the subject still and crossfade into the close-up.
    const t = reduced ? profile.hit+180 : ms;
    const [,scale,dx,dy,roll,reach] = samplePose(profile.poses,t);
    const approach = ramp(scale,.08,1.06);
    const visible = ramp(ms,125,reduced ? 770 : 290) * (1-ramp(ms,2250,2480));
    const elapsed = ms-profile.hit;
    const recoil = reduced || elapsed < 0 ? 0 : Math.exp(-elapsed/200);
    const span = Math.min(width,height);
    const size = view.h * initial * (1-approach) + span*scale;
    const kick = Math.sin(elapsed*.057)*recoil;
    const x = view.x + sx*view.w;
    const y = view.y + (sy-initial*(1-fy))*view.h;
    const push = reduced ? 1 : 1+.08*ramp(ms,0,profile.hit)+.065*recoil;
    const drift = reduced ? 0 : Math.sin(ms*.0053)*.003;
    const falloff = 1-ramp(ms,2420,3000);

    // Keep the point of emergence fixed in the photograph as the camera pitches back.
    ctx.fillStyle = '#060604';
    ctx.fillRect(0,0,width,height);
    ctx.save();
    ctx.translate(x+width*(drift+kick*.021), y+height*recoil*.024);
    ctx.rotate((kick*.034+drift)*1.3);
    ctx.scale(push,push);
    if (photo.naturalWidth) ctx.drawImage(photo,-sx*view.w,-(sy-initial*(1-fy))*view.h,view.w,view.h);
    ctx.restore();
    const lamp = reduced ? 0 : ramp(ms,0,110)*(1-ramp(ms,110,300));
    wash('#0a0b04',.50*lamp + (.13+.64*approach)*falloff);
    if (sprite.naturalWidth && visible > 0) {
      if (!parts) parts = prepareEntity(file);
      const headX = x+(width*.5-x)*approach + (dx+kick*.014)*Math.min(width,height);
      const headY = y+(height*.475-y)*approach + (dy+recoil*.018)*span;
      if (approach < 1) {
        ctx.save();
        ctx.translate(headX, view.y+sy*view.h+(1-approach)*span*scale*.77);
        ctx.scale(size*.5,size*.085);
        const shadow = ctx.createRadialGradient(0,0,0,0,0,1);
        shadow.addColorStop(0,'#000d');
        shadow.addColorStop(1,'#0000');
        ctx.fillStyle = shadow;
        ctx.fillRect(-1,-1,2,2);
        ctx.restore();
      }
      ctx.save();
      // Occlude the lower body behind the cafeteria counter before the vault.
      if ((room === 'restaurant' || room === 'library_boss') && scale < .84) {
        ctx.beginPath();
        ctx.rect(0,0,width,view.y+sy*view.h+ramp(scale,.25,.84)*height);
        ctx.clip();
      }
      ctx.globalAlpha = visible;
      ctx.translate(headX,headY);
      ctx.rotate((roll+kick*2)*Math.PI/180);
      ctx.translate(-size*fx,-size*fy);
      drawEntity(ctx,parts,file,size,reach,t);
      ctx.restore();
      // The creature leaves the unlit part of the room as it reaches the camera.
      wash('#020503',visible*(.53*(1-ramp(scale,.06,1.25))+.12));
    }

    if (ms < 2550) {
      wash(vignette, .7+.3*approach);
      wash('#858749',.05*visible);
    }
    if (!reduced) {
      // A short horizontal loss of tracking, sampled from this frame on impact.
      const damage = Math.max(recoil, ramp(ms,2200,2390)*(1-ramp(ms,2390,2690)));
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
    clearTimeout(scream);
    clearTimeout(impact);
    cancelAnimationFrame(raf);
    window.removeEventListener('resize',resize);
    audio.stopJumpscare();
    layer.classList.add('hidden');
    onEnd();
  },3000);
}
