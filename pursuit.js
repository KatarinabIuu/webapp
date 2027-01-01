// All positions are measured against the uncropped room. Each route starts at an
// object and bends through the free floor between the furniture on its way to us.
// [start X, floor Y, apparent height, passing X, passing floor Y]
const entrances = {
  B2: [.543,.625,.17,.612,.79], B2_open: [.553,.57,.12,.53,.76],
  B1: [.552,.585,.15,.53,.79], B1_room: [.66,.703,.18,.673,.86],
  B1_right: [.5,.692,.25,.467,.83],
  library_boss: [.575,.69,.32,.695,.815], library: [.424,.586,.274,.362,.78],
  restaurant: [.55,.516,.15,.53,.739], 'res-trash': [.454,.597,.14,.49,.76],
  restaurant_toilet: [.51,.77,.193,.54,.84], toilet: [.61,.772,.26,.57,.85],
  EXIT: [.481,.446,.143,.467,.713]
};
const strideSheets = {
  library: './motion/library.webp', restaurant: './motion/restaurant.webp', exit: './motion/exit.webp'
};

// Tight, separately measured cells. Anchor each pose on the creature's face so the
// shoulders and knees can change sides without making the head jump across the aisle.
// [crop x, y, width, height, face x, face y] in the original 1536x1024 sheet.
const strideFrames = {
  library: [
    [144,6,278,484,258,82], [600,6,342,485,750,90], [1074,5,352,490,1257,88],
    [94,506,344,505,258,585], [505,540,488,479,755,633], [1012,504,481,460,1257,609]
  ],
  restaurant: [
    [21,108,490,342,272,223], [545,69,448,429,782,184], [1044,59,466,442,1263,178],
    [28,536,475,455,258,661], [525,511,456,467,761,618], [1014,533,505,428,1263,650]
  ],
  exit: [
    [71,10,385,496,268,101], [566,11,394,494,759,103], [1054,10,444,487,1269,106],
    [55,520,418,488,270,612], [511,547,486,460,757,643], [1006,535,512,415,1221,634]
  ]
};

function stepSounds({kind,steps}) {
  return steps.map((ms,i) => {
    const proximity = i/(steps.length-1);
    return [ms,kind,(i%2 ? 1 : -1)*(.16+.21*proximity), .29+.69*proximity];
  });
}

// Adjacent contacts are half a gait cycle apart. Shorter intervals accelerate the
// motion and footfall sounds without depending on the monitor's refresh rate.
function stepAt({steps,hit}, t) {
  let i = steps.length - 1;
  while (i >= 0 && steps[i] > t) i--;
  if (i < 0) return {index:i, phase:.91, side:1, beat:0, thump:0};
  const age = t-steps[i];
  const beat = clamp01(age/((steps[i+1] ?? hit)-steps[i]));
  const phase = .91 + (i+beat)*.5 + Math.max(0,t-hit)*.00058;
  return {index:i, phase, side:i%2 ? -1 : 1, beat, thump:Math.sin(age*.048)*Math.exp(-age/49)};
}

// Each sequence is performed twice per cycle with alternating planted limbs.
// A plant, a weight transfer and an airborne stride use different full-body poses.
function selectStride(kind, step, t, remaining) {
  const {index,beat,side} = step;
  if (kind === 'restaurant') {
    if (remaining < 187) return [5,1];
    if (remaining < 330) return [4,1];
    if (index < 0 || (index === 0 && beat < .72)) return [0,1];
    if (beat < .34) return side === 1 ? [1,1] : [3,1];
    if (beat < .7) return [2,side];
    return [0,1];
  }
  if (kind === 'library') {
    if (remaining < 125) return [5,1];
    if (t < 320) return [0,1];
    if (t < 525) return [4,1];
    if (beat < .34) return [1,side];
    if (beat < .69) return [2,side];
    return [3,side];
  }
  if (remaining < 134) return [5,1];
  if (remaining < 268) return [4,1];
  if (index < 0) return [0,-1];
  if (index < 2) return beat < .63 ? [0,side] : [2,-side];
  if (beat < .33) return [1,side];
  if (beat < .69) return [2,-side];
  return [3,-side];
}

function groundShadow(ctx,x,y,rx,ry,strength) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(rx,ry);
  const shade = ctx.createRadialGradient(0,0,0,0,0,1);
  shade.addColorStop(0,'#010000');
  shade.addColorStop(.45,'#050301b0');
  shade.addColorStop(1,'#01000000');
  ctx.globalAlpha *= strength;
  ctx.fillStyle = shade;
  ctx.fillRect(-1,-1,2,2);
  ctx.restore();
}

const mixPosition = (a,b,k) => a+(b-a)*k;
function drawPursuit(ctx,view,route,room,origin,sprite,profile,t,step,span) {
  const [sx,sy,initial,mx,my] = route;
  const {kind,hit} = profile;
  const basement = kind === 'basement', crawler = kind === 'restaurant';
  const remaining = hit-t;
  const start = kind === 'library' ? 420 : (crawler ? 290 : 110);
  const takeoff = crawler ? 187 : 150;
  const travel = clamp01((t-start)/(hit-start-takeoff));
  const air = clamp01(1-remaining/takeoff);
  // Apparent scale is reciprocal to distance. Each path has an early bend, then
  // a mostly straight sprint, and ends with a ballistic leap to the camera.
  const depth = travel/(2.1-1.1*travel);
  const bend = ramp(travel,0,.66);
  const last = ramp(travel,.52,1);
  const distance = span*(basement ? .61 : crawler ? .56 : .834);
  const body = mixPosition(view.h*initial,distance,depth);
  const center = mixPosition(mixPosition(sx,mx,bend),.5,last);
  const floor = mixPosition(mixPosition(sy,my,bend),.988,last);
  // Weight stays over the planted foot until toe-off. Only the sprint has a
  // flight phase. The crawler keeps at least one claw in contact throughout.
  const planted = crawler || (kind === 'exit' && step.index < 2);
  const lift = planted ? 0 : Math.sin(Math.PI*clamp01((step.beat-.48)/.52));
  const sway = Math.cos(step.beat*Math.PI)*step.side;
  const x = view.x + view.w*center + body*sway*(basement ? .073 : crawler ? .067 : .04);
  const ground = view.y+floor*view.h;
  const angle = (basement ? .095 : crawler ? .06 : .048)*sway;
  const launch = air*air;
  const size = mixPosition(body,span*(basement ? 2.36 : crawler ? 1.5 : 1.82),launch);
  const cx = mixPosition(x,ctx.canvas.width*(kind === 'exit' ? .403 : kind === 'library' ? .449 : .5),air);
  if (basement) {
    const lunge = ramp(t,hit-277,hit-32);
    const face = mixPosition(ground-body*.68,ctx.canvas.height*.505,air);
    groundShadow(ctx,x,ground,body*.96,body*.15,.95*(1-air));
    ctx.save();
    ctx.translate(cx,face);
    ctx.rotate(mixPosition(angle,-.122,air));
    ctx.scale(size,size);
    ctx.translate(0,.68);
    drawBasementCrawl(ctx,sprite,step.phase,lunge*.86);
    ctx.restore();
    return;
  }

  const sheet = preloadedImages[strideSheets[kind]];
  const [pose,side] = selectStride(kind,step,t,remaining);
  const [left,top,w,h,ax,ay] = strideFrames[kind][pose];
  const crouch = pose === 4;
  const arc = lift*.043*body;
  const faceHeight = crawler ? .695 : .81;
  const jump = (room === 'restaurant' && origin !== 'res-trash') || room === 'library_boss';
  const hop = jump ? Math.sin(Math.PI*clamp01((t-270)/278)) : 0;
  const duck = crouch ? (kind === 'library' ? .235 : crawler ? -.09 : .17) : 0;
  const rise = Math.max(0, Math.sin(air*Math.PI))*.075*span;
  let face = ground-body*(faceHeight-duck)-arc-hop*view.h*.105;
  if (crawler && t<315) face += view.h*.092*(1-ramp(t,100,314));
  face = mixPosition(face,ctx.canvas.height*.47,air)-rise;
  const footOffset = h-(ay-top)-5;
  const poseScale = mixPosition(body*(faceHeight-duck)/footOffset,size/h,air);
  const tilt = angle+(kind === 'library' && t < 320 ? -.15*ramp(t,135,285) : 0);
  ctx.save();
  if (jump && t < 555) {
    ctx.beginPath();
    ctx.rect(0,0,ctx.canvas.width,view.y+view.h*(sy+.42*ramp(t,340,555)));
    ctx.clip();
  }
  const weight = (1-air)*(1-hop*.7);
  if (kind === 'exit' && sheet.naturalWidth && ground > view.y+.7*view.h) {
    // A short inverted reflection where the carpet gives way to polished tile.
    ctx.save();
    ctx.globalAlpha *= .1*weight*ramp(ground/view.h,.7,.78);
    ctx.translate(cx,ground);
    ctx.scale(side*poseScale,-poseScale*.44);
    ctx.drawImage(sheet,left,top,w,h,left-ax,-h,w,h);
    ctx.restore();
  }
  groundShadow(ctx,x,ground,body*(crawler ? .72 : .46),body*.067,weight*.88);
  if (!crouch && step.index >= 0) {
    groundShadow(ctx,x-body*(crawler ? .31 : .074)*step.side,ground,body*.133,body*.029,weight*(1-lift*.85));
  }
  ctx.translate(cx,face);
  ctx.rotate(tilt);
  ctx.scale(side*poseScale,poseScale);
  if (sheet.naturalWidth) {
    ctx.drawImage(sheet,left,top,w,h,left-ax,top-ay,w,h);
  } else {
    // An uncached or missing motion sheet must never block the escape route.
    ctx.drawImage(sprite,-profile.focus[0]*h,-profile.focus[1]*h,h,h);
  }
  ctx.restore();
}
