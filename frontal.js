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
    torso.fillStyle='#11140766';
    torso.fill(new Path2D('M86 123L139 117L102 144L147 129L107 169L139 154L102 177Z M168 116L161 191L171 204Z'));
    return {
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
  function suspended(c,t,roll,scale,lag,kick,grip=false,ground=0) {
    c.save();c.rotate(roll);c.scale(scale,scale);
    const wave=Math.sin(t*.021),flail=Math.sin(t*.016+1.3);
    function arm(side) {
      c.save();c.translate(side*16,10);
      const spread=(.37+.31*kick)*side;
      // Loose arms drag in the direction of gravity, then overshoot.
      const swing=(grip?-.5:-.36)*roll+spread+.66*wave*kick+lag*1.4+(grip?.68:1.21);
      const rest=2.79+side*.12+.09*wave*kick;
      c.rotate(swing+(rest-swing)*ground);
      c.drawImage(runner.arm,-69,-17);
      c.restore();
    }
    c.save();
    c.translate(-8,-185);c.rotate((1-ground)*((grip?.17:.38)+.37*flail*kick+.58*lag));
    c.drawImage(runner.thigh,-31,-8);
    c.translate(6,68);c.rotate(-.21-(1-ground)*(.23*wave*kick+.77*lag));
    c.drawImage(runner.shin,-57,-20);c.restore();
    c.drawImage(runner.thigh,-35,-194);
    c.save();c.translate(4,-116);c.rotate(-.17);
    c.drawImage(runner.shin,-57,-20);c.restore();
    c.translate(0,-185);c.rotate(lag);
    c.translate(0,-93);
    arm(-1);
    c.save();c.rotate(.13*wave*kick+lag*.68);
    c.drawImage(runner.head,-43,-56);c.restore();
    c.drawImage(runner.coat,-44,-13);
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
  function tendril(c,image,ax,ay,x,y,side,bend) {
    if(!skin) {
      const ink=makeSurface(64,160);
      ink.filter='saturate(.71) brightness(.83)';
      for(let i=0;i<160;i++) {
        const f=i/160;
        ink.drawImage(image,414-194*f,556+i*2.42,87+53*Math.sin(Math.PI*f),3,0,i,64,1);
      }
      skin=ink.canvas;
    }
    // Bend the entire strip around one smooth arc. Its silhouette
    // conceals any overlap between the small texture samples.
    const path=[],rail=[];
    for(let j=0;j<=40;j++) {
      const f=j/40,s=1-f;
      const xx=ax*s*s*s+3*s*s*f*(ax+169*side-bend*.53)+3*s*f*f*(x+83*side-bend)+f*f*f*x;
      const yy=ay*s*s*s+3*s*s*f*(ay-104)+3*s*f*f*(y-100+Math.abs(bend)*.4)+f*f*f*y;
      path.push([xx,yy,17+14*Math.sin(f*Math.PI)-10*f]);
    }
    c.save();c.beginPath();
    path.forEach(([px,py,w],i)=>{
      const [u,v]=path[Math.max(i-1,0)],[p,q]=path[Math.min(i+1,40)];
      const a=Math.atan2(q-v,p-u),hx=w*Math.sin(a),hy=-w*Math.cos(a);
      c.lineTo(px+hx,py+hy);
      rail.push([px-hx,py-hy]);
    });
    for(const [u,v] of rail.reverse())c.lineTo(u,v);
    c.clip();
    for(let j=1;j<=40;j++) {
      const [px,py,w]=path[j-1],[xx,yy]=path[j],dx=xx-px,dy=yy-py;
      c.save();c.translate(px,py);c.rotate(Math.atan2(dy,dx)-Math.PI/2);
      c.globalAlpha*=ramp(j,0,9);
      c.drawImage(skin,0,(j-1)*4,64,4,-w-2,-5,w*2+4,Math.hypot(dx,dy)+11);
      c.restore();
    }
    c.restore();
  }


  // At the anchor the tendril goes behind the ankle and then over it.
  function loop(c,x,y,roll,fade) {
    c.save();c.translate(x,y);c.rotate(roll);c.globalAlpha*=fade;
    for(const [w,tint] of [[13,'#38270d'],[10,'#a28646'],[3,'#d0b675']]) {
      c.lineWidth=w;c.lineCap='round';c.strokeStyle=tint;
      c.beginPath();c.moveTo(-17,-21);c.quadraticCurveTo(0,-10,26,-13);
      c.moveTo(-15,-7);c.quadraticCurveTo(5,2,27,0);c.stroke();
    }
    c.restore();
  }
  return {warm,suspended,buckle,dust,shreds,tendril,loop};
})();
