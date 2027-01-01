// Angles are relative to the observer in the world, never the camera yaw.
// Zero faces the player. Positive angles point toward screen right.
const directionSheets={
  rear:'./motion/angles-rear.webp',
  basement:'./motion/angles-basement.webp',
  library:'./motion/angles-library.webp',
  restaurant:'./motion/angles-restaurant.webp',
  exit:'./motion/angles-exit.webp'
};

// Bounding box in the atlas followed by the centre of mass on the ground.
// Three stride frames, a receding diagonal, a back view, a sudden glance,
// then the passing foot and the two alternate rear diagonal steps.
const bearings={
  basement:[[86,86,552,795,319],[664,84,1100,795,882],[1215,80,1669,796,1442]],
  library:[
    [69,35,474,444,275],[594,35,937,443,788],[1055,40,1490,443,1284],
    [50,521,440,1003,273],[601,517,922,995,764],[1063,525,1485,995,1295],
    [97,19,353,438,229],[475,19,754,437,632],[833,18,1190,445,1020]
  ],
  restaurant:[
    [32,123,497,422,245],[589,124,951,418,742],[1052,124,1503,417,1260],
    [40,598,451,951,244],[573,604,967,953,765],[1038,604,1511,968,1288],
    [70,472,371,761,223],[441,472,760,766,608],[808,473,1216,758,1014]
  ],
  exit:[
    [77,28,465,482,274],[581,25,899,483,760],[1100,28,1490,483,1287],
    [53,541,460,1010,265],[569,541,956,1007,765],[1109,540,1483,1011,1305],
    [58,784,393,1236,229],[438,783,751,1235,605],[812,783,1208,1240,1017]
  ]
};

function directionPose(kind,index) {
  const key=kind+'-angle-'+index;
  if(gradedFrames.has(key))return gradedFrames.get(key);
  const sheet=preloadedImages[directionSheets[index>=6?'rear':kind]];
  if(!sheet?.naturalWidth)return null;
  const [x,y,right,bottom,axis]=bearings[kind][index];
  const w=right-x,h=bottom-y;
  const part=makeSurface(w,h);
  part.filter='saturate(.77) contrast(1.16) brightness(.92)';
  part.drawImage(sheet,x,y,w,h,0,0,part.canvas.width,part.canvas.height);
  if(index===5)restoreFace(part,kind,faceMarks[kind].glance);
  const cell={image:part.canvas,offset:(x-axis)/h,ratio:w/h};
  if(index!==5||portraits[kind].image)gradedFrames.set(key,cell);
  return cell;
}

function drawSquidAngle(ctx,angle) {
  const yaw=Math.abs(angle);
  const cell=directionPose('basement',yaw<1.1?0:yaw<2.08?1:2);
  if(!cell)return false;
  ctx.save();
  ctx.scale(angle>0?-1:1,1);
  const width=190-12*Math.abs(Math.sin(angle));
  ctx.drawImage(cell.image,-width/2,-126,width,254);
  ctx.restore();
  return true;
}

// The glance is a distinct drawing. Its skull faces the player while both
// feet and shoulders still point down the original corridor.
function drawPatrol(ctx,kind,step,body,head,reaction,breath) {
  // The neck starts turning while the hind foot is still planted.
  const angle=Math.abs(body);
  const glance=reaction>0 && Math.abs(head)<.48 && angle>.37;
  if(!glance && angle<.75) return false;
  const beat=step%1, side=Math.floor(step)%2;
  const pass=beat>.27 && beat<.73;
  const forward=side ^ +(beat>=.73);
  let mirror=body>0?-1:1;
  let index;
  if(glance)index=5;
  else if(angle>2.73) {
    index=pass?6:4;
    mirror=forward?1:-1;
  } else if(angle>2.01)index=pass?7:forward?8:3;
  else index=pass?1:forward?2:0;
  const cell=directionPose(kind,index);
  if(!cell)return false;
  const wave=Math.sin(Math.PI*step);
  const height=kind==='restaurant'?.55:kind==='library'?.865:.93;
  const size=height+breath+Math.abs(wave)*.028;
  ctx.save();
  const rear=index===4 || index===6;
  ctx.translate((rear?.024:.009)*wave,0);
  ctx.rotate((rear?.05:.019)*wave);
  ctx.scale(size*mirror*(index<3?.91:1),size);
  ctx.drawImage(cell.image,cell.offset,-1,cell.ratio,1);
  ctx.restore();
  return true;
}
