// Angles are relative to the observer in the world, never the camera yaw.
// Zero faces the player. Positive angles point toward screen right.
const directionSheets={
  basement:'./motion/angles-basement.webp',
  library:'./motion/angles-library.webp',
  restaurant:'./motion/angles-restaurant.webp',
  exit:'./motion/angles-exit.webp'
};

// Side and rear texture sources in the original sprite sheets.
const bearings={
  basement:[[86,86,552,795],[664,84,1100,795],[1215,80,1669,796]],
  library:{0:[69,35,474,444],4:[601,517,922,995]},
  restaurant:{0:[32,123,497,422],4:[573,604,967,953]},
  exit:{0:[77,28,465,482],4:[569,541,956,1007]}
};

function directionPose(kind,index) {
  const key=kind+'-angle-'+index;
  if(gradedFrames.has(key))return gradedFrames.get(key);
  const sheet=preloadedImages[directionSheets[kind]];
  if(!sheet?.naturalWidth)return null;
  const [x,y,right,bottom]=bearings[kind][index];
  const w=right-x,h=bottom-y;
  const part=makeSurface(w,h);
  part.filter='saturate(.77) contrast(1.16) brightness(.92)';
  part.drawImage(sheet,x,y,w,h,0,0,part.canvas.width,part.canvas.height);
  const cell={image:part.canvas};
  gradedFrames.set(key,cell);
  return cell;
}

function drawSquidAngle(ctx,angle,gape=0,throat=null) {
  const yaw=Math.abs(angle);
  const profile=ramp(yaw,.86,1.38),rear=ramp(yaw,1.86,2.36);
  const first=profile<1?0:1;
  const mix=first===0?profile:rear;
  const from=directionPose('basement',first),to=directionPose('basement',first+1);
  if(!from||!to)return false;
  ctx.save();
  ctx.scale(angle>0?-1:1,1);
  const width=190-12*Math.abs(Math.sin(angle));
  const open=gape*(1-ramp(yaw,1.06,1.77));
  if(mix<1 && open>.04 && throat) {
    // The near valve obscures the second one as the face turns away.
    const x=first?-width*.46:-width*.135;
    const half=15+152*open;
    ctx.drawImage(throat,x-half,-108,half*2,225);
    for(const side of [-1,1]) {
      ctx.save();
      ctx.translate(x,117);ctx.rotate(side*open*(side<0?.91:.65));ctx.translate(-x,-117);
      ctx.beginPath();
      ctx.rect(side<0?x-200:x,-132,201,266);ctx.clip();
      ctx.drawImage(from.image,-width/2,-126,width,254);
      ctx.restore();
    }
  }else if(mix<1)ctx.drawImage(from.image,-width/2,-126,width,254);
  if(mix>0){
    ctx.globalAlpha*=mix;
    ctx.drawImage(to.image,-width/2,-126,width,254);
  }
  ctx.restore();
  return true;
}
