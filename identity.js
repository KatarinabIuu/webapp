// Restore identity from the first-generation, full-resolution room portraits.
// All measurements are in 512-square drawing units. Each pose is pinned to
// the eyes (shell hinge for B2) instead of the bounding box of the body.
const portraits={
  basement:{file:'./B_ntt.png',anchor:[265,110,.06],crop:[212,45,105,133],
    grade:'saturate(.7) brightness(.82)',
    path:'M266 60 C222 61 218 123 262 158 C310 121 322 57 266 60Z'},
  library:{file:'./library_ntt.png',anchor:[223,83,-.236],crop:[152,0,138,232],
    grade:'saturate(.42) brightness(.96) hue-rotate(20deg)',
    path:'M177 92 C147 -4 255 -22 269 61 C279 112 261 145 265 180 Q266 225 242 214 C217 201 206 151 193 134Z'},
  restaurant:{file:'./restaurant_ntt.png',anchor:[256,197,-.025],crop:[140,75,224,296],
    grade:'saturate(.77) contrast(1.03) brightness(.9)',
    path:'M165 212 C171 82 331 78 345 209 Q317 203 312 224 L316 252 294 299 Q258 400 217 318 L192 258 193 220Z'},
  exit:{file:'./EXIT_ntt.png',anchor:[206,85,-.255],crop:[99,27,238,222],
    grade:'saturate(.48) contrast(.96) brightness(.87) hue-rotate(-6deg)',
    path:'M129 159 C85 59 289 1 309 91 Q319 135 293 182 Q230 234 188 227 Q154 220 129 159Z'}
};
// x, y, roll and x/y scale. The last bearing is the look over the shoulder.
const faceMarks={
  library:{
    walk:[[-1,-13,-0.46,0.73,0.775],[-2,-14,-0.15,0.81,0.79],[2,-10,-0.09,0.8,0.765],
      [1,-7,-0.23,0.82,0.78],[0,-9,-0.1,0.91,0.87],[-4,-23,-0.1,1,1]],
    glance:[89,46,-.37,.47,.53],
    grip:[[176,151,-.58,.98,1.02],[314,137,-.55,.99,1.02],[272,131,-.066,1.47,1.69]]
  },
  restaurant:{
    walk:[[0,-7,0,0.86,0.82],[-1,-12,0,0.89,0.82],[0,-16,0,0.91,0.81],
      [0,-15,0,0.9,0.82],[1,-21,0,0.81,0.78],[1,-12,0,0.91,0.89]],
    glance:[156,68,-.15,.72,.57],
    grip:[[193,166,-.55,.87,.8],[337,147,.57,.86,.84],[269,166,-.065,1.28,1.44]]
  },
  exit:{
    walk:[[0,-55,0,1.02,1.1],[2,-52,0,1.05,1.11],[0,-53,0,1.04,1.14],
      [1,-52,0,1.04,1.1],[13,-47,0.135,1,1.06],[-3,-57,-0.13,1.1,1.22]],
    glance:[77,23,0,.715,.79],
    grip:[[128,114,-.53,1.02,1.06],[371,94,.44,1,1.06],[258,79,0,1.39,1.95]]
  },
  basement:{grip:[[222,133,-.34,1.81,1.74,8],[331,140,.51,1.95,2,9],[269,177,0,2.13,3.29,18]]}
};

function sourceFace(kind) {
  const mark=portraits[kind], source=preloadedImages[mark.file];
  if(!source.naturalWidth)return null;
  if(mark.image)return mark.image;
  const [x,y,w,h]=mark.crop, scale=source.naturalWidth/512;
  const width=Math.ceil(w*scale), height=Math.ceil(h*scale);
  const ink=makeSurface(width,height), edge=makeSurface(width,height);
  edge.scale(scale,scale);
  edge.translate(-x,-y);
  edge.filter='blur('+(kind==='basement'?5:kind==='exit'?17:13)+'px)';
  edge.fill(new Path2D(mark.path));
  ink.filter=mark.grade;
  ink.drawImage(source,-x*scale,-y*scale);
  ink.filter='none';
  ink.globalCompositeOperation='destination-in';
  ink.drawImage(edge.canvas,0,0);
  mark.image=ink.canvas;
  return mark.image;
}

function restoreFace(ctx,kind,[x,y,roll,sx,sy,split=0]) {
  const image=sourceFace(kind);
  if(!image)return;
  const [ax,ay,angle]=portraits[kind].anchor;
  ctx.save();
  ctx.filter='none';
  ctx.globalCompositeOperation='source-atop';
  ctx.translate(x,y);
  ctx.rotate(roll);
  ctx.scale(sx,sy);
  if(split){
    ctx.fillStyle='#0b0604';
    ctx.beginPath();
    ctx.ellipse(0,-1,split+3,46,0,0,2*Math.PI);
    ctx.fill();
  }
  const [cx,cy,w,h]=portraits[kind].crop;
  for(const side of split?[-1,1]:[0]){
    ctx.save();
    if(side){
      ctx.translate(side*split,0);
      ctx.beginPath();
      ctx.rect(side<0?-48:0,-58,48,116);
      ctx.clip();
    }
    ctx.rotate(-angle);
    ctx.drawImage(image,cx-ax,cy-ay,w,h);
    ctx.restore();
  }
  ctx.restore();
}
