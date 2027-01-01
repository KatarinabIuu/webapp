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

function separateHands(kind,part,w,h) {
  const hands=[];
  part.filter='none';
  for(const [x,y,side,path] of grips[kind]) {
    const hand=makeSurface(part.canvas.width,part.canvas.height);
    const edge=new Path2D(path);
    hand.save();
    hand.scale(hand.canvas.width/w,hand.canvas.height/h);
    hand.clip(edge);
    hand.drawImage(part.canvas,0,0,w,h);
    hand.restore();
    part.save();
    part.scale(part.canvas.width/w,part.canvas.height/h);
    part.globalCompositeOperation='destination-out';
    const fade=part.createRadialGradient(x,y,18,x,y,60);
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
  const part=makeSurface(Math.round(w*.59),Math.round(h*.59));
  part.filter='saturate(.73) contrast(1.16) brightness(.93)';
  part.drawImage(sheet,x,y,w,h,0,0,part.canvas.width,part.canvas.height);
  const cell={image:part.canvas,offset:(x-ax)/h,ratio:w/h,chin:(ay-y)/h};
  if(pose===5) cell.hands=separateHands(kind,part,w,h);
  gradedFrames.set(key,cell);
  return cell;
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

function gait(kind,step,chasing,closing,grab) {
  const beat=step%1, side=Math.floor(step)%2 ? -1 : 1;
  const wave=Math.cos(Math.PI*step);
  const flight=Math.sin(Math.PI*ramp(beat,.47,1));
  let pose,mirror=side, height, bob,roll;
  if(kind==='restaurant') {
    // The two extended hands are different drawings. The recovery must
    // switch sides too or the same hand appears to drag along the ground.
    pose=beat<.32?(side===1?1:3):beat<.72?2:0;
    mirror=pose===2?side:1;
    height=pose===0?.495:.655;
    bob=.013*wave;roll=.042*wave;
    if(closing>.48){ pose=4;mirror=1;height=.71; }
  } else if(kind==='library') {
    pose=chasing?(beat<.28?1:beat<.67?2:3):(beat<.44?0:beat<.74?1:2);
    height=.91;bob=(chasing?.049:.008)*flight;roll=.029*wave;
    if(closing>.57) {pose=4;mirror=1;height=.72;bob=0;}
  } else {
    // On this sheet the support foot in poses 2 & 3 is on the opposite side.
    // The contact lasts longer and the shoulders settle under the weight.
    pose=chasing?(beat<.4?1:beat<.72?2:3):(beat<.59?0:2);
    if(pose>=2)mirror=-side;
    height=.94-.056*Math.sin(Math.PI*beat);
    bob=.014*flight;roll=.048*wave;
    if(closing>.53){pose=4;mirror=1;height=.82;}
  }
  if(grab>0) {
    pose=5;mirror=1;
    const size=kind==='restaurant'?.68:.93;
    height=size*(1+.16*grab);
    bob=.084*Math.sin(Math.PI*grab);
    roll=kind==='library'?-.13*grab:kind==='exit'?.095*grab:-.042*grab;
  }
  return {pose,mirror,height,bob,roll,side,wave};
}

let walkerLayer;
function drawWalker(ctx,profile,stalker,time,distance,light=.85,body=0,attack=0,headAngle=body) {
  const turn=Math.sin(body);
  const reaction=attack?0:stalker.reaction;
  const {kind}=profile, chasing=stalker.mode==='chase'||stalker.mode==='extract';
  const crawler=kind==='restaurant', basement=kind==='basement';
  const step=stepNumber(kind,stalker.travel)+attack*.64;
  const closing=chasing&&!reaction?ramp(1.4-distance,0,.56):0;
  const grab=chasing&&!reaction?ramp(.86-distance,0,.46):0;
  const {pose,mirror,height,bob,roll,side,wave}=gait(kind,step,chasing,closing,grab);
  const breath=Math.sin(time*3.7)*.007;
  if(!attack) {
    shadowAt(ctx,0,0,basement?.5:crawler?.41:.33,.072,.83);
    if(grab===0 && !basement) {
      const contact=(crawler?-.215:-.068)*side;
      const weight=ramp(step%1,.46,.95);
      shadowAt(ctx,contact,.005,.084,.026,.83*(1-weight));
      shadowAt(ctx,-contact,0,.08,.022,.79*weight);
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
    drawBasementCrawl(ink,sprite,step/2,.26*closing+.48*grab,body,headAngle);
  } else if(!drawPatrol(ink,kind,step,body,headAngle,reaction,breath)) {
    const cell=walkingPose(kind,reaction?0:pose);
    const bulk=kind==='exit',lean=(bulk?.036:crawler?.052:.024)*wave;
    // Keep the feet on the floor and lean into a corner from the shoulder.
    const reach=height+breath-(reaction?.055*Math.sin(Math.PI*reaction/.27):0);
    const head=cell?(1-cell.chin)*reach:.72;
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
  ink.restore();
  const shade=clamp01(.075+.48*(1-light)+.042*Math.max(0,distance-2));
  developSprite(walkerLayer,Math.min(.67,shade));
  ctx.save();
  ctx.imageSmoothingEnabled=ctx.getTransform().a<units;
  ctx.drawImage(ink.canvas,-1,-217/units,2,248/units);
  ctx.restore();
}
