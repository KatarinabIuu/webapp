// Close the distance to the real vent, or crouch to table height. Pivot the
// head and each bracing limb independently, behind the furniture's cutouts.
const inspectionPoses={
  library:   {locker:3.12, desk:1.34, roll:-.83, eyes:[[-44,0],[44,-4]]},
  restaurant:{locker:2.05, desk:1.15, roll:.49, eyes:[[-74,4],[74,-4]]},
  exit:      {locker:2.58, desk:1.1, roll:-.31, eyes:[[-21,8],[0,-20],[21,8]]},
  basement:  {locker:2.42, desk:1.22, roll:.63, eyes:[]}
};
// Feather the neck into shadow where a bent head separates from its shoulders.
function leaningHead(cell,kind,x) {
  if(cell.head)return cell.head;
  const ink=makeSurface(512,512);
  ink.drawImage(cell.body,0,0);
  ink.globalCompositeOperation='destination-in';
  const radius=kind==='library'?105:kind==='exit'?147:134;
  const rim=ink.createLinearGradient(x-radius-36,0,x+radius+36,0);
  rim.addColorStop(0,'transparent');rim.addColorStop(.185,'black');
  rim.addColorStop(.815,'black');rim.addColorStop(1,'transparent');
  ink.fillStyle=rim;
  ink.fillRect(0,0,512,512);
  return cell.head=ink.canvas;
}

function drawInspection(ctx,kind,desk,p,yaw,now,reduced) {
  const cell=gripCell(kind,2);
  if(!cell)return;
  const pose=inspectionPoses[kind];
  const {width:w,height:h}=ctx.canvas, span=Math.min(h,w*1.29);
  const [ax,ay]=faceMarks[kind].grip[2];
  const lean=p.lean, inView=ramp(lean,.11,.6);
  // Match the scan to the actual watch window. On the second pass it
  // leans in from the opposite side before the first footstep fades.
  const t=p.age<p.warn?1.1*p.age/p.warn:p.age<p.warn+p.hold?
    1.1+2.05*(p.age-p.warn)/p.hold:3.15+p.age-p.warn-p.hold;
  const grab=!reduced && p.phase==='caught'?ramp(now-p.time,0,.23):0;
  const move=reduced?0:lean;
  const shift=(kind==='restaurant'?-1:1)*(p.returning?-1:1);
  const scan=samplePose([[0,-.29],[1.1,-.093],[1.54,-.108],[1.8,.08],[2.47,.105],
    [2.64,-.014],[3.25,0],[4,.31]],t)[1]*shift;
  const roll=desk?pose.roll*(p.returning?-.85:1)*(1-ramp(t,1.45,2.15)*.58)+.09*Math.sin(4*t):scan*.58;
  const fit=kind==='basement'?Math.min(span,w*.85):span;
  const height=desk?pose.desk*span:pose.locker*fit;
  const size=height*(reduced?1:.49+.51*lean+.28*grab)/512;
  const drift=reduced?0:w*(scan*(1-grab)-yaw*.15);
  const x=w*.5+drift;
  // Aim the eye line into the middle slot, also on portrait screens.
  const y=h*(desk?.514:.494)-(kind==='exit'?span*(desk?.075:.016):0)+span*(reduced?0:
    (desk?-.59:-.31)*(1-lean)+(desk?.022:.011)*Math.sin(t*5)+grab*.074);
  ctx.save();
  ctx.fillStyle='#060503';
  ctx.globalAlpha=ramp(lean,0,.34)*(.91-.44*inView);
  ctx.fillRect(0,0,w,h);
  ctx.globalAlpha=inView;
  ctx.translate(x,y);
  ctx.scale(size,size);
  ctx.save();
  if(!reduced)ctx.rotate(roll+.2*grab);
  ctx.drawImage(leaningHead(cell,kind,ax),-ax,-ay,512,512);
  // Catch the strip of light from the slat for just a moment during the scan.
  const glint=(reduced?.23:.16+.42*ramp(t,1.43,1.9)*(1-ramp(t,2.5,2.84)));
  for(const [ex,ey] of pose.eyes) {
    const sx=ex-2+(reduced?0:scan*12), sy=ey-3;
    const light=ctx.createRadialGradient(sx,sy,0,sx,sy,2.3);
    light.addColorStop(0,'rgba(244,227,186,'+glint+')');
    light.addColorStop(1,'rgba(244,227,186,0)');
    ctx.fillStyle=light;
    ctx.fillRect(sx-3,sy-3,6,6);
  }
  ctx.restore();
  for(const {x:px,y:py,side,image} of cell.hands) {
    ctx.save();
    const curl=move*Math.sin(5.6*t+side)*.042;
    const brace=(desk?.87:1.02)-grab*.21;
    ctx.translate((px-ax)*brace-drift*.47/size,py-ay+(desk?21:-68)-grab*42);
    ctx.rotate(side*(curl+.15+grab*.21));
    ctx.scale(1+grab*.43,1+grab*.43);
    ctx.drawImage(image,-px,-py,512,512);
    ctx.restore();
  }
  ctx.restore();

  ctx.save();
  const shade=ctx.createRadialGradient(x,y,span*.055,x,y,span*.62);
  shade.addColorStop(0,'rgba(10,6,3,.1)');
  shade.addColorStop(.62,'rgba(7,6,4,.35)');
  shade.addColorStop(1,'rgba(3,2,1,.89)');
  ctx.globalAlpha=inView;
  ctx.fillStyle=shade;
  ctx.fillRect(0,0,w,h);
  ctx.restore();
}
