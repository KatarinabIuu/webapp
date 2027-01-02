const strideSheets = {
  library: './motion/library.webp', restaurant: './motion/restaurant.webp', exit: './motion/exit.webp'
};

// Front crops in the original 1536 × 1024 atlas and the face anchor.
const strideFrames = {
  library:[144,6,278,484,258,82],
  restaurant:[21,108,490,342,272,223],
  exit:[71,10,385,496,268,101]
};

// Distance for a single footfall (or a tentacle pulling the body forward).
// Audio uses this exact phase, including when a patrol turns into a sprint.
const strideLength = {basement:.405, library:.53, restaurant:.346, exit:.546};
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
    tile.globalAlpha=Math.abs(value)*.009;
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

const gradedFrames = new Map();
function walkingPose(kind) {
  const key=kind+'-front';
  if(gradedFrames.has(key)) return gradedFrames.get(key);
  const sheet=preloadedImages[strideSheets[kind]];
  if(!sheet.naturalWidth) return null;
  const [x,y,w,h,ax,ay]=strideFrames[kind];
  const part=makeSurface(w,h);
  part.filter='saturate(.73) contrast(1.16) brightness(.93)';
  part.drawImage(sheet,x,y,w,h,0,0,part.canvas.width,part.canvas.height);
  part.save();
  part.translate(ax-x,ay-y);
  restoreFace(part,kind,faceMarks[kind].walk);
  part.restore();
  const cell={image:part.canvas};
  if(portraits[kind].image)gradedFrames.set(key,cell);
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

// 270 ms discovery. The head leads, the torso recovers more slowly.
function noticePulse(remaining=0) {
  return ramp(.27-remaining,0,.089)*ramp(remaining,0,.181);
}

let walkerLayer;
function drawWalker(ctx,profile,stalker,time,distance,light=.85,body=0,attack=0,headAngle=body) {
  const turn=Math.sin(body);
  const {kind}=profile, chasing=stalker.mode==='chase'||stalker.mode==='extract';
  const expression=vocalPose(kind,time,stalker.call);
  const reaction=chasing&&!attack?stalker.reaction:0;
  const crawler=kind==='restaurant', basement=kind==='basement';
  const step=stepNumber(kind,stalker.strideTravel ?? stalker.travel)+attack*.64;
  const closing=chasing&&!reaction?ramp(1.4-distance,0,.56):0;
  const grab=chasing&&!reaction?ramp(.86-distance,0,.46):0;
  const rush=clamp01(stalker.rush||0);
  const weight=attack?1:stalker.strideWeight??1;
  // Transfer weight onto the leading foot before the first sprint pose.
  const gait=kind==='exit'&&!attack&&Number.isFinite(stalker.giantSpeed)
    ? ramp(stalker.giantSpeed,playerPace.walk,playerPace.run)
    : chasing ? .64+.36*rush : crawler&&stalker.voiceTrail ? .49 : 0;
  const run=reaction?0:gait*ramp(weight,0,.85);
  if(!attack)shadowAt(ctx,0,0,basement?.5:crawler?.41:.33,.072,.83);
  // One map tile corresponds to 116 texels at close range. In the distance
  // sample down smoothly to avoid a shimmer on the silhouette while turning.
  const units=116;
  walkerLayer ??= spriteLayer(units*3,256);
  const ink=walkerLayer.ink;
  ink.clearRect(0,0,ink.canvas.width,ink.canvas.height);
  ink.save();
  ink.translate(units*1.5,177);ink.scale(units,units);
  const sprite=preloadedImages[roomMonsters[level.id]];
  if(basement) {
    const size=.689+.047*closing+.044*grab;
    ink.translate(0,.009*closing);
    ink.rotate(.037*turn);
    ink.scale(size,size);
    drawBasementCrawl(ink,sprite,step/2,.26*closing+.48*grab,body,headAngle,run,rush,null,weight,noticePulse(reaction),expression);
  } else if(!creatureRig.walk(ink,kind,step,run,rush,closing,grab,time,reaction,body,headAngle,distance,weight,expression)) {
    // A late atlas must not make the enemy invisible.
    if(sprite.naturalWidth)ink.drawImage(sprite,-.47,-.94,.94,.94);
  }
  ink.restore();
  const shade=clamp01(.075+.48*(1-light)+.042*Math.max(0,distance-2));
  developSprite(walkerLayer,Math.min(.67,shade));
  ctx.save();
  ctx.imageSmoothingEnabled=ctx.getTransform().a<units;
  ctx.drawImage(ink.canvas,-1.5,-177/units,3,256/units);
  ctx.restore();
}
