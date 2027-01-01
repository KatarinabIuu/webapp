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

// Cut in on the last step, already in reach. One weight transfer and one leap
// fit between the opening silhouette and the close-up, even at 30 fps.
function drawPursuit(ctx, sprite, profile, u, span) {
  const {kind, poses} = profile;
  const basement = kind === 'basement', crawler = kind === 'restaurant';
  const [,impactSize,dx,dy,roll] = poses[0];
  const launch = u*u;
  const lift = Math.sin(Math.PI*u);
  const x = dx - (kind === 'exit' ? -.19 : .14)*(1-u);
  const y = dy + (basement || crawler ? .22 : -.03)*(1-u) - .12*lift;
  ctx.translate(x*span,y*span);
  ctx.rotate((roll*launch + (basement ? 8 : -8)*(1-launch))*Math.PI/180);
  if (basement) {
    const size = span*(.96 + (impactSize-.96)*launch);
    ctx.scale(size,size);
    ctx.translate(0,.68);
    drawBasementCrawl(ctx,sprite,.32+.52*u,.16+.76*u);
    return;
  }

  const sheet = preloadedImages[strideSheets[kind]];
  const stride = kind === 'library' ? [1,3,5] : crawler ? [3,4,5] : [2,4,5];
  const pose = stride[u < .28 ? 0 : u < .56 ? 1 : 2];
  const [left,top,w,h,ax,ay] = strideFrames[kind][pose];
  const size = span*((crawler ? .99 : 1.13) + (crawler ? .78 : 1.04)*launch);
  ctx.scale(size/h,size/h);
  if (sheet.naturalWidth) {
    ctx.drawImage(sheet,left,top,w,h,left-ax,top-ay,w,h);
  } else {
    ctx.drawImage(sprite,-profile.focus[0]*h,-profile.focus[1]*h,h,h);
  }
}
