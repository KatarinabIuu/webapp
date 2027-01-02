// The player shares a single costume and a single set of joints in all
// four shots. Draw in the camera plane after projecting the grip point.
const performer=(()=>{
  let runner;
  // All four sequences use the same adult from the library plate.
  // Save the upper and lower extremities as separate pieces around their
  // anatomical joints so the body can roll freely without the creature's hand.
  function makeRunner(sheet) {
    function part(x,y,w,h,outline) {
      const c=makeSurface(w,h);
      c.translate(-x,-y);
      c.clip(new Path2D(outline));
      c.filter='saturate(.83) brightness(1.29)';
      c.drawImage(sheet,0,-500);
      c.filter='none';
      c.globalCompositeOperation='source-atop';
      c.fillStyle='#b9c2b21a';c.fillRect(x,y,w,h);
      return c;
    }
    const torso=part(86,88,92,126,
      'M99 105Q109 87 134 89Q158 87 164 107Q175 121 167 145L171 159L165 170L170 182Q164 198 146 195L122 191Q102 195 101 176L103 154L96 150Q89 119 99 105Z');
    // Re-cover the concealed portion of the coat with its own shoulder cloth.
    torso.globalCompositeOperation='source-over';
    torso.drawImage(sheet,123,594,26,23,89,106,90,92);
    // Keep the coat grain across the covered elbow and the belt.
    torso.globalAlpha=.49;
    for(let y=111;y<187;y+=3) {
      const shift=Math.cos(y*.127)*3;
      const sample=124+(y-111)*.65;
      torso.drawImage(sheet,88-.51*(sample-124)+shift,500+sample,19,3,93,y,72,3);
    }
    torso.globalAlpha=1;
    torso.strokeStyle='#15150f88';torso.lineWidth=2.8;
    torso.stroke(new Path2D('M144 107Q157 142 148 192 M97 142Q107 165 134 155 M101 177Q128 178 142 168'));
    const belt=makeSurface(77,59);
    belt.beginPath();belt.ellipse(38,30,36,28,0,0,Math.PI*2);belt.clip();
    belt.drawImage(sheet,115,694,51,39,0,0,77,59);
    belt.fillStyle='#11110b7a';belt.fillRect(0,0,77,59);
    return {
      belt:belt.canvas,
      head:part(86,45,78,65,'M86 44H161V98L123 104L86 91Z').canvas,
      coat:torso.canvas,
      arm:part(34,107,88,129,'M33 180L91 123L115 115L100 167L74 200L93 233H34Z').canvas,
      thigh:part(102,182,67,102,'M104 188Q143 176 161 206L166 260L148 281L118 273Z').canvas,
      shin:part(111,243,85,169,'M164 244L195 266L162 351L181 412H112L113 339L142 310Z').canvas
    };
  }
  function warm() {
    if(runner)return true;
    const sheet=preloadedImages[captureSheets.library];
    if(!sheet?.naturalWidth)return false;
    runner=makeRunner(sheet);
    return true;
  }
  // The held boot is locked to the creature's wrist. Transfer angular
  // momentum to the hips first, then the shoulders, head and free limbs.
  function suspended(c,t,roll,scale,lag,kick,grip=false,ground=0,lash=null) {
    c.save();c.rotate(roll);c.scale(scale,scale);
    const wave=Math.sin(t*.021),flail=Math.sin(t*.016+1.3);
    const limp=lash?lash.knee*.6+lag*.67:0;
    function looseArm(side) {
      // Swing the upper sleeve about the shoulder and let the lower
      // sleeve trail about the elbow. As the body lands, the far hand
      // folds in, the near one keeps moving past the head and settles.
      const dir=Math.sign(roll)||lash.side;
      const drift=roll+lash.knee+lag;
      const drag=-drift*.65+1.44*lag+.25*wave*kick+side*.98;
      const rest=dir*(side<0?2.66:.44);
      const down=ramp(ground,.03,.99);
      const rebound=lash.rebound*.88;
      const reach=drag+signedAngle(rest-drag)*down+dir*rebound;
      const bend=(.43*flail*kick+side*.86+.66*limp)*(1-down)+
        dir*((side<0?.54:-.47)*down-.86*rebound);
      c.save();c.translate(side*15,11);
      c.rotate(reach-.52);
      c.drawImage(runner.arm,0,0,88,69,-69,-17,88,69);
      c.translate(-24,39);c.rotate(bend);
      c.drawImage(runner.arm,0,42,88,87,-45,-14,88,87);
      c.restore();
    }
    function arm(side) {
      if(lash)return looseArm(side);
      c.save();c.translate(side*16,10);
      const spread=(.37+.31*kick)*side;
      // Loose arms drag in the direction of gravity, then overshoot.
      const swing=(grip?-.5:-.36)*roll+spread+.66*wave*kick+lag*1.4+(grip?.68:1.21);
      const rest=2.79+side*.12+.09*wave*kick;
      c.rotate(swing+(rest-swing)*ground);
      c.drawImage(runner.arm,-69,-17);
      c.restore();
    }
    if(lash) {
      // One ankle is fixed to the coil. Hinge the knee above it before
      // rotating the free leg and the spine about the moving hips.
      c.translate(0,-113);
      c.save();c.rotate(-.17);c.drawImage(runner.shin,-69,-20);c.restore();
      c.rotate(lash.knee);
      c.drawImage(runner.thigh,-35,-80);
      c.translate(0,113);
    }
    c.save();
    c.translate(-8,-185);
    if(lash)c.rotate((1-ground)*(.29+flail*.42*kick+.66*lag)-Math.sign(roll)*(.16*ground+.24*lash.rebound));
    else c.rotate((1-ground)*((grip?.17:.38)+.37*flail*kick+.58*lag));
    c.drawImage(runner.thigh,-31,-8);
    c.translate(6,68);
    c.rotate(-.21-(1-ground)*(.23*wave*kick+.77*lag)+(lash?Math.sign(roll)*.22*ground-.33*limp:0));
    c.drawImage(runner.shin,-57,-20);c.restore();
    if(!lash) {
      c.drawImage(runner.thigh,-35,-194);
      c.save();c.translate(4,-116);c.rotate(-.17);
      c.drawImage(runner.shin,-57,-20);c.restore();
    }
    c.translate(0,-185);
    c.drawImage(runner.belt,-35,-22,68,46);
    c.rotate(lag);
    c.translate(0,-93);
    arm(-1);
    c.save();c.rotate(.13*wave*kick+lag*.68+limp*.52);
    c.drawImage(runner.head,-43,-56);c.restore();
    c.drawImage(runner.coat,-44,-13,92,141);
    arm(1);
    c.restore();
  }
  // Library. Keep both knees and boots near the floor as the upper body
  // recoils. After the last blow the pelvis and shoulders fall separately.
  function buckle(c,x,y,tilt,collapse,beat,t,size) {
    c.save();c.translate(x,y);c.scale(size,size);
    const lag=Math.sin(t*.019)*(1-collapse);
    const bend=Math.acos(Math.max(0,Math.min(1,(-y/size-3)/202)));
    for(const side of [-1,1]) {
      const knee=(bend+side*.23)*(1-collapse)+(-1.43+side*.11)*collapse;
      c.save();c.translate(side*9,1);c.rotate(knee);
      c.drawImage(runner.thigh,-31,-8);
      c.translate(8,70);c.rotate(-.28-1.95*bend*(1-collapse));
      c.drawImage(runner.shin,-57,-20);c.restore();
    }
    c.rotate(tilt);c.translate(0,-95);
    for(const side of [-1,1]) {
      if(side===1) {
        c.save();c.rotate(.27*beat-.25*collapse);
        c.drawImage(runner.head,-43,-56);c.restore();
        c.drawImage(runner.coat,-44,-13);
      }
      c.save();c.translate(side*13,10);
      const thrown=-.44+side*(.51+lag*.38)+1.63*beat;
      c.rotate(thrown*(1-collapse)+collapse*(2.85+side*.095));
      c.drawImage(runner.arm,-69,-17);c.restore();
    }
    c.restore();
  }

  function dust(c,x,y,elapsed,width) {
    if(elapsed<0||elapsed>410)return;
    const f=elapsed/410;
    c.save();c.globalAlpha*=.61*(1-f);
    for(let i=0;i<23;i++){
      c.fillStyle=i%3?'#aca086':'#625640';
      c.fillRect(x+width*(.53+i*.025)*Math.cos(i*1.7)*f,y-(12+i*1.65)*Math.sin(f*Math.PI),3+i%7,2+i%5);
    }
    c.restore();
  }

  // A spray of loose fabric. The strips rotate independently and fall at
  // different rates as the power returns.
  function shreds(c,x,y,size,t) {
    const elapsed=t-2740;
    if(elapsed<0||elapsed>1300)return;
    c.save();c.translate(x,y);c.scale(size,size);
    c.globalAlpha*=1-ramp(elapsed,720,1260);
    for(let i=0;i<17;i++) {
      const f=Math.min(1,elapsed/(650+i*28));
      c.save();
      c.translate((i%2?-1:1)*(105+Math.sin(i*1.9)*65+i*18)*f,
        282*f*f-(78+Math.sin(i*3.68)*41)*Math.sin(f*Math.PI));
      c.rotate(i+f*(8+i*.72));
      c.scale(1+.43*Math.sin(i),.55+.3*Math.cos(i+f*22));
      c.fillStyle=i%3?'#12150f':'#464835';
      c.beginPath();c.moveTo(-17,-3);c.lineTo(11,-5);c.lineTo(7,1);
      c.lineTo(19,4);c.lineTo(-14,5);c.closePath();c.fill();c.restore();
    }
    c.restore();
  }


  // Follow the ribbing of the original foreleg. The near end is drawn
  // as a loop over the boot, with the rest of the strand behind it.
  let skin;
  function tendril(c,image,path,t) {
    if(!skin) {
      const ink=makeSurface(64,160);
      ink.filter='saturate(.71) brightness(.83)';
      for(let i=0;i<160;i++) {
        const f=i/160;
        ink.drawImage(image,414-194*f,556+i*2.42,87+53*Math.sin(Math.PI*f),3,0,i,64,1);
      }
      skin=ink.canvas;
    }
    const count=path.length-1;
    // Smooth the joins and sample the undulating strip in its local
    // tangent frame. A dark edge keeps the narrow tip legible on the floor.
    c.save();c.lineCap=c.lineJoin='round';
    for(let i=0;i<count;i++){
      const [x,y,w]=path[i],p=path[i+1];
      c.strokeStyle='#312914';c.lineWidth=2*w+2;
      c.beginPath();c.moveTo(x,y);c.lineTo(p[0],p[1]);c.stroke();
    }
    for(let i=0;i<count;i++) {
      const [px,py,w]=path[i],[xx,yy]=path[i+1],dx=xx-px,dy=yy-py;
      const gap=Math.hypot(dx,dy);
      c.save();c.translate(px,py);c.rotate(Math.atan2(dy,dx)-Math.PI/2);
      c.globalAlpha*=.62+.38*ramp(i,0,5);
      c.drawImage(skin,0,i*157/count,64,4,-w,-4,w*2,gap+8);
      const twist=Math.cos(.006*t-i*.17);
      c.fillStyle='#20180166';c.fillRect(-w,-3,w*.30,6+gap);
      c.fillStyle='#faebc336';c.fillRect(w*.66,-3,w*.16,6+gap);
      if(i%2===1 && i>3){
        c.translate(.55*w*twist,0);
        c.scale(.86+.15*Math.abs(twist),.68);
        for(const [r,tint] of [[.35,'#30220c'],[.29,'#b99f6b'],[.15,'#241d0d']]){
          c.fillStyle=tint;c.beginPath();c.arc(0,0,w*r,0,Math.PI*2);c.fill();
        }
      }
      c.restore();
    }
    c.restore();
  }

  // Two overlapping coils with a mobile tapered tip, in boot coordinates.
  function loop(c,x,y,roll,fade,t,size) {
    if(!fade)return;
    c.save();c.translate(x,y);c.rotate(roll);c.scale(size,size);
    c.globalAlpha*=fade;c.lineCap='round';
    const wave=Math.sin(t*.014);
    for(const [border,ink] of [[6,'#35270e'],[2,'#99824d'],[-5,'#d3b979']]){
      c.lineWidth=12+border;
      c.strokeStyle=ink;c.beginPath();
      c.moveTo(-23,-22);c.bezierCurveTo(-5,-25,13,-7,24,-14);
      c.moveTo(23,-7);c.bezierCurveTo(11,1,-16,-15,-24,0);
      c.stroke();
      c.lineWidth=7+border;
      c.beginPath();c.moveTo(-24,0);
      c.bezierCurveTo(-32,24,17,9,24,20);
      c.quadraticCurveTo(34+wave*8,37,16+wave*9,39);c.stroke();
    }
    c.restore();
  }
  return {warm,suspended,buckle,dust,shreds,tendril,loop};
})();
