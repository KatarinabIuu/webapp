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


// Distance for a single footfall (or a tentacle pulling the body forward).
// Audio uses this exact phase, including when a patrol turns into a sprint.
const strideLength = {basement:.54, library:.53, restaurant:.46, exit:.7};
function stepNumber(kind, travel) {
  return travel / strideLength[kind];
}

// Rasterise only the actor. No reads from image-backed surfaces are needed,
// so this works both on a static host and with a local file:// launch.
function spriteLayer(w,h) {
  const ink=makeSurface(w,h), tile=makeSurface(4,4);
  const bayer=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
  for(let i=0;i<16;i++) {
    const value=bayer[i]-7.5;
    tile.fillStyle=value<0?'#110f09':'#fbeac4';
    tile.globalAlpha=Math.abs(value)*.006;
    tile.fillRect(i%4,i>>2,1,1);
  }
  return {ink,pattern:ink.createPattern(tile.canvas,'repeat')};
}

function developSprite(layer,shadow) {
  const {ink,pattern}=layer,{width,height}=ink.canvas;
  ink.save();
  ink.globalCompositeOperation='source-atop';
  if(shadow>0) {
    ink.fillStyle='#0d0c07';
    ink.globalAlpha=shadow;
    ink.fillRect(0,0,width,height);
  }
  ink.globalAlpha=1;
  ink.fillStyle=pattern;
  ink.fillRect(0,0,width,height);
  ink.restore();
}

// Crop and colour the individual poses once. Keep transparent edges and
// line up the face and the point of ground contact independently.
// Wrists in the final atlas cells. They pivot independently so the nearer
// hand passes the lens before the shoulders, instead of freezing mid-stride.
const grips={
  library:[
    [111,134,-1,'M0 0 H135 L122 112 Q194 153 198 214 L144 202 L101 264 H0Z'],
    [374,134,1,'M344 0 H481 V274 H410 L331 213 L292 218 Q298 173 366 115Z']
  ],
  restaurant:[
    [112,144,-1,'M0 0 H168 L158 74 L142 97 Q220 176 173 215 L138 203 L112 264 L0 277Z'],
    [386,148,1,'M315 0 H505 V268 L408 251 L360 214 L314 211 Q279 156 348 108Z']
  ],
  exit:[
    [369,182,1,'M347 0 H512 V303 L302 283 L256 296 Q183 287 232 224 L303 199 Q355 152 347 0Z']
  ]
};

// Shoulder pivots and masks for the free arm in the three running poses.
// The other arm can be bearing the creature's weight, notably in the dining hall.
const armSwings={
  library:[
    [221,98,1,'M222 0 H342 V235 H250 L231 141 L204 135 Q202 119 222 111 Q237 97 222 0Z',38],
    [94,116,-1,'M0 0 H115 L117 133 L88 164 L120 190 V296 H0Z'],
    [105,118,-1,'M0 0 H101 L115 131 Q132 139 134 163 L110 156 L94 175 L85 241 H0Z',35]
  ],
  restaurant:[
    [369,126,1,'M348 0 H448 V360 H306 V250 L344 210 L352 162 L338 141Z',62],
    [355,95,1,'M327 0 H466 V290 H321 L321 180 L327 129Z',36],
    [80,112,-1,'M0 0 H113 L106 140 L103 187 L115 230 L142 248 V350 H0Z',55]
  ],
  exit:[
    [321,144,1,'M322 42 H394 V320 H291 L281 278 Q258 258 240 242 Q251 197 294 191 Q310 131 322 42Z',74],
    [96,154,-1,'M0 64 H92 L106 181 L102 210 L108 289 L106 335 H0Z',55],
    [338,146,1,'M338 74 H418 V303 H302 L297 228 L265 244 Q268 214 285 203 Q281 168 317 164Z',70]
  ]
};

function separateHands(part,w,h,joints) {
  const hands=[];
  part.filter='none';
  for(const [x,y,side,path,overlap=18] of joints) {
    const hand=makeSurface(part.canvas.width,part.canvas.height);
    const edge=new Path2D(path);
    hand.save();
    hand.scale(hand.canvas.width/w,hand.canvas.height/h);
    hand.clip(edge);
    hand.drawImage(part.canvas,0,0,w,h);
    if(overlap>18) {
      // Leave a fixed core of the shoulder under the swinging arm.
      const joint=hand.createRadialGradient(x,y,overlap*.5,x,y,overlap);
      joint.addColorStop(0,'transparent');joint.addColorStop(1,'#000');
      hand.globalCompositeOperation='destination-in';
      hand.fillStyle=joint;
      hand.fillRect(0,0,w,h);
    }
    hand.restore();
    part.save();
    part.scale(part.canvas.width/w,part.canvas.height/h);
    part.globalCompositeOperation='destination-out';
    const fade=part.createRadialGradient(x,y,overlap,x,y,overlap+42);
    fade.addColorStop(0,'transparent');fade.addColorStop(1,'#000');
    part.fillStyle=fade;
    part.fill(edge);
    part.restore();
    hands.push({x:x/h,y:y/h,side,image:hand.canvas});
  }
  return hands;
}
function drawReach(ctx,cell,reach) {
  for(const hand of cell.hands) {
    const delay=hand.side<0?0:.14;
    const push=ramp(reach,delay,.76+delay);
    const size=1+push*.33;
    ctx.save();
    ctx.translate(hand.x-hand.side*.025*push,hand.y+.015*push);
    ctx.rotate(hand.side*push*(.11+.08*Math.sin(reach*5)));
    ctx.scale(size,size);
    ctx.drawImage(hand.image,-hand.x,-hand.y,cell.ratio,1);
    ctx.restore();
  }
}
const gradedFrames = new Map();
function walkingPose(kind,pose) {
  const key=kind+pose;
  if(gradedFrames.has(key)) return gradedFrames.get(key);
  const sheet=preloadedImages[strideSheets[kind]];
  if(!sheet.naturalWidth) return null;
  const [x,y,w,h,ax,ay]=strideFrames[kind][pose];
  const part=makeSurface(w,h);
  part.filter='saturate(.73) contrast(1.16) brightness(.93)';
  part.drawImage(sheet,x,y,w,h,0,0,part.canvas.width,part.canvas.height);
  part.save();
  part.translate(ax-x,ay-y);
  restoreFace(part,kind,faceMarks[kind].walk[pose]);
  part.restore();
  const cell={image:part.canvas,offset:(x-ax)/h,ratio:w/h,chin:(ay-y)/h};
  if(pose===5) cell.hands=separateHands(part,w,h,grips[kind]);
  if(portraits[kind].image)gradedFrames.set(key,cell);
  return cell;
}

// Keep the uncut walking frame for patrols. On the run the elbow draws
// behind the body on push-off and swings past the lens before touchdown.
function drawRunningArm(ctx,cell,kind,pose,beat,run) {
  if(!cell.swing) {
    const [,,w,h]=strideFrames[kind][pose];
    const torso=makeSurface(cell.image.width,cell.image.height);
    torso.drawImage(cell.image,0,0);
    const [arm]=separateHands(torso,w,h,[armSwings[kind][pose-1]]);
    cell.swing={body:torso.canvas,arm};
  }
  const {body,arm}=cell.swing;
  const crawler=kind==='restaurant', heavy=kind==='exit';
  const drive=crawler ? ramp(beat,.23,.96) : 1-Math.sin(Math.PI*beat);
  const pull=run*(drive-.42);
  const size=1+Math.max(0,pull)*(heavy?.26:.43);
  ctx.drawImage(body,0,0,cell.ratio,1);
  ctx.save();
  ctx.translate(arm.x,arm.y);
  ctx.rotate(arm.side*pull*(crawler?.34:heavy?.38:.44));
  ctx.scale(size,size);
  ctx.drawImage(arm.image,-arm.x,-arm.y,cell.ratio,1);
  ctx.restore();
}

function shadowAt(ctx,x,y,rx,ry,opacity) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(rx,ry);
  ctx.globalAlpha=opacity;
  const shade=ctx.createRadialGradient(0,0,0,0,0,1);
  shade.addColorStop(0,'#030201');
  shade.addColorStop(.4,'#040301ad');
  shade.addColorStop(1,'#04030100');
  ctx.fillStyle=shade;
  ctx.fillRect(-1,-1,2,2);
  ctx.restore();
}

function gait(kind,step,run,closing,grab) {
  const beat=step%1, side=Math.floor(step)%2 ? -1 : 1;
  const wave=Math.cos(Math.PI*step);
  const flight=Math.sin(Math.PI*ramp(beat,kind==='exit'?.61:.44,1));
  const load=Math.sin(Math.PI*clamp01(beat/.48));
  let pose,mirror=side, height, bob,roll;
  if(kind==='restaurant') {
    // Low, two-handed shuffling becomes a bound from one claw to the other.
    pose=beat<.39?(side===1?1:3):run ? 2 : 0;
    mirror=pose===2?side:1;
    height=run ? .638-run*(.023+.075*load) : pose===0?.495:.59;
    bob=.098*flight*run;
    roll=(.028+.079*run)*wave;
    if(closing>.48){ pose=4;mirror=1;height=.71; }
  } else if(kind==='library') {
    // The hands hang on patrol. During a sprint the raised knee and the
    // opposite claw both lead a long airborne step.
    pose=run?(beat<.32?1:beat<.61?2:3):(beat<.62?0:2);
    height=.91-run*(.051+.054*load-.03*flight);
    bob=(.008+.086*run)*flight;
    roll=(.029+.064*run)*wave;
    if(closing>.57) {pose=4;mirror=1;height=.72;bob=0;}
  } else {
    // On this sheet the support foot in poses 2 & 3 is on the opposite side.
    // The contact lasts longer and the shoulders settle under the weight.
    pose=run?(beat<.4?1:beat<.72?2:3):(beat<.59?0:2);
    if(pose>=2)mirror=-side;
    height=.94-(run?run*(.052+.087*load):.04*Math.sin(Math.PI*beat));
    bob=(.014+.031*run)*flight;
    roll=(.048+.061*run)*wave;
    if(closing>.53){pose=4;mirror=1;height=.82;}
  }
  if(grab>0) {
    pose=5;mirror=1;
    const size=kind==='restaurant'?.68:.93;
    height=size*(1+.16*grab);
    bob=.084*Math.sin(Math.PI*grab);
    roll=kind==='library'?-.13*grab:kind==='exit'?.095*grab:-.042*grab;
  }
  return {pose,mirror,height,bob,roll,side,wave,beat,flight,load};
}

// Sole or planted claw in each running pose, relative to crop x.
const plants={library:[140,160,149],restaurant:[94,100,370],exit:[140,232,218]};

function drawSprint(ctx,cell,kind,run,turn,stride,reach) {
  const {beat,side,pose,mirror,bob,roll,flight}=stride;
  const crawler=kind==='restaurant', heavy=kind==='exit';
  const planted=crawler?.211:heavy?.086:.058;
  const sole=plants[kind][pose-1]/strideFrames[kind][pose][3];
  const width=(crawler?.655:heavy?.936:.91)*(1+.083*run-.12*Math.abs(turn));
  // Roll around the weight-bearing limb. Let the foot tuck under the
  // body only after it has left the floor, then change the support side.
  const tuck=crawler ? .034*flight : .063*ramp(beat,heavy?.61:.44,1);
  ctx.translate(side*(tuck-planted),.009-bob);
  ctx.rotate(roll+turn*.14);
  ctx.scale(mirror*width,reach);
  ctx.translate(-sole,-1);
  drawRunningArm(ctx,cell,kind,pose,beat,run);
}

// Stretch the step and tip the shoulders into the turn as a running
// monster passes a doorway. The contact point stays at floor height.
function drawPassing(ink,kind,step,body,headAngle,reaction,breath,run,stride) {
  if(!run || Math.abs(body)<.75) return drawPatrol(ink,kind,step,body,headAngle,reaction,breath);
  ink.save();
  ink.translate(0,-stride.bob);
  ink.transform(1+.13*run,0,-Math.sin(body)*run*.21,1-run*(.078+.076*stride.load),0,0);
  const drawn=drawPatrol(ink,kind,step,body,headAngle,reaction,breath);
  ink.restore();
  return drawn;
}

let walkerLayer;
function drawWalker(ctx,profile,stalker,time,distance,light=.85,body=0,attack=0,headAngle=body) {
  const turn=Math.sin(body);
  const reaction=attack?0:stalker.reaction;
  const {kind}=profile, chasing=stalker.mode==='chase'||stalker.mode==='extract';
  const crawler=kind==='restaurant', basement=kind==='basement';
  const step=stepNumber(kind,stalker.strideTravel ?? stalker.travel)+attack*.64;
  const closing=chasing&&!reaction?ramp(1.4-distance,0,.56):0;
  const grab=chasing&&!reaction?ramp(.86-distance,0,.46):0;
  const rush=clamp01(stalker.rush||0);
  const run=chasing&&!reaction ? .64+.36*rush : 0;
  const stride=gait(kind,step,run,closing,grab);
  const {pose,mirror,height,bob,roll,side,wave}=stride;
  const breath=Math.sin(time*3.7)*.007;
  if(!attack) {
    shadowAt(ctx,0,0,basement?.5:crawler?.41:.33,.072,.83);
    if(grab===0 && !basement) {
      const contact=(crawler?-.215:-.068)*side;
      const weight=ramp(step%1,run?.74:.46,1);
      const ground=1-run*stride.flight;
      shadowAt(ctx,contact,.005,.084,.026,.83*(1-weight)*ground);
      shadowAt(ctx,-contact,0,.08,.022,.79*weight*ground);
    }
  }
  // One map tile corresponds to 178 texels at close range. In the distance
  // sample down smoothly to avoid a shimmer on the silhouette while turning.
  const units=178;
  walkerLayer ??= spriteLayer(units*2,248);
  const ink=walkerLayer.ink;
  ink.clearRect(0,0,ink.canvas.width,ink.canvas.height);
  ink.save();
  ink.translate(units,217);ink.scale(units,units);
  const sprite=preloadedImages[roomMonsters[level.id]];
  if(basement) {
    const size=.689+.047*closing+.044*grab;
    ink.translate(0,.009*closing);
    ink.rotate(.037*turn);
    ink.scale(size,size);
    drawBasementCrawl(ink,sprite,step/2,.26*closing+.48*grab,body,headAngle,run,rush);
  } else if(!drawPassing(ink,kind,step,body,headAngle,reaction,breath,run,stride)) {
    const cell=walkingPose(kind,reaction?0:pose);
    const bulk=kind==='exit',lean=(bulk?.036:crawler?.052:.024)*wave;
    // Keep the feet on the floor and lean into a corner from the shoulder.
    const reach=height+breath-(reaction?.055*Math.sin(Math.PI*reaction/.27):0);
    const head=cell?(1-cell.chin)*reach:.72;
    if(run && pose<4 && cell) {
      drawSprint(ink,cell,kind,run,turn,stride,reach);
    } else {
      ink.translate(-lean*(1-grab)+turn*.04,-head-bob);
      ink.rotate(roll+turn*.083+(reaction?.16*Math.sin(Math.PI*reaction/.27):0));
      ink.scale(mirror*(1-.12*Math.abs(turn)),1);
      if(cell) {
        ink.scale(reach,reach);
        ink.translate(cell.offset,-cell.chin);
        ink.drawImage(cell.image,0,0,cell.ratio,1);
        if(cell.hands)drawReach(ink,cell,grab);
      } else if(sprite.naturalWidth) {
        ink.drawImage(sprite,-.5*reach,head-reach,reach,reach);
      }
    }
  }
  ink.restore();
  const shade=clamp01(.075+.48*(1-light)+.042*Math.max(0,distance-2));
  developSprite(walkerLayer,Math.min(.67,shade));
  ctx.save();
  ctx.imageSmoothingEnabled=ctx.getTransform().a<units;
  ctx.drawImage(ink.canvas,-1,-217/units,2,248/units);
  ctx.restore();
}
