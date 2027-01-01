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


function drawWalker(ctx,profile,stalker,time,distance) {
  const {kind}=profile;
  const chase=stalker.mode==='chase';
  const phase=stalker.travel/1.35;
  const beat=phase*2%1,sign=phase%1<.5?1:-1;
  const crawler=kind==='restaurant',basement=kind==='basement';
  const lunge=chase && distance<1.68;
  const size=basement?.58:crawler?.67:.93;
  // Contact shadow and strides track distance actually travelled, not the clock.
  ctx.save();
  ctx.scale(crawler||basement?.61:.39,.082);
  const shade=ctx.createRadialGradient(0,0,0,0,0,1);
  shade.addColorStop(0,'#000e'); shade.addColorStop(1,'#0000');
  ctx.fillStyle=shade;ctx.fillRect(-1,-1,2,2);ctx.restore();
  const source=preloadedImages[roomMonsters[level.id]];
  ctx.save();
  ctx.translate(.022*Math.cos(phase*2*Math.PI),-.009*Math.sin(time*4));
  ctx.scale(size,size);
  if(basement) {
    drawBasementCrawl(ctx,source,phase,lunge?.52:.06);
  } else {
    const frames=strideFrames[kind],sheet=preloadedImages[strideSheets[kind]];
    if(!sheet.naturalWidth) {
      if(source.naturalWidth)ctx.drawImage(source,-.5,-1,1,1);
    } else {
      let pose;
      if(lunge)pose=5;
      else if(crawler)pose=beat<.35?(sign>0?1:3):beat<.67?2:0;
      else if(!chase)pose=beat<.53?0:2;
      else pose=beat<.35?1:beat<.69?2:3;
      const [x,y,w,h,face]=frames[pose];
      const mirror=lunge||crawler?1:sign;
      const rise=(chase&&!crawler?.053:.014)*Math.sin(Math.PI*beat);
      ctx.scale(mirror,1);
      ctx.rotate(.028*Math.sin(phase*Math.PI*2));
      ctx.drawImage(sheet,x,y,w,h,(x-face)/h,-1-rise,w/h,1);
    }
  }
  ctx.restore();
}
