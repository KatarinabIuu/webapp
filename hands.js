// First-person hands are small, lit sprites. Bend the fingers in depth and
// cache each pose. Only the wrist and elbow transforms run every frame.
const drawPlayerHands=(()=>{
  const poses=[], unit=n=>Math.max(0,Math.min(1,n));
  let sleeve;
  function surface(w,h) {
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    return c.getContext('2d');
  }

  // Build a height field from the backs of the bones and pads. Join them
  // smoothly at the knuckles, leaving real gaps between outstretched fingers.
  function hand(curl,side) {
    const w=98,h=128,c=surface(w,h),stamp=c.createImageData(w,h);
    const z=new Float32Array(w*h).fill(-48);
    const nails=[];
    function bone([x,y,d,r],[u,v,e,s],blend=2,depth=1) {
      const a=u-x,b=v-y,rr=Math.max(r,s);
      for(let j=Math.floor(Math.min(y,v)-rr);j<=Math.max(y,v)+rr;j++) {
        for(let i=Math.floor(Math.min(x,u)-rr);i<=Math.max(x,u)+rr;i++) {
          const t=unit(((i-x)*a+(j-y)*b)/(a*a+b*b||1));
          const q=(r+(s-r)*t)**2-(i-x-a*t)**2-(j-y-b*t)**2;
          if(q<0)continue;
          const k=(j+98)*w+i+46;
          const f=d+(e-d)*t+Math.sqrt(q)*depth;
          z[k]=Math.max(f,z[k])+Math.max(0,blend-Math.abs(z[k]-f))**2/(4*blend);
        }
      }
    }
    bone([0,12,-2,15],[0,-28,-2,20],3,.52);
    bone([-10,-22,-1,9],[-15,-35,-1,6],3,.76);
    bone([11,-16,-1,9],[15,-41,-1,6],4,.84);
    bone([1,-35,-2,11],[3,-43,-1,6],3,.82);
    // Roots, metacarpal widths, relative bone lengths, spread and flex lag.
    for(const [x,y,r,len,angle,lag] of [
      [-16,-36,4.1,29,-.38,1.18],[-6,-42,4.8,37,-.17,1.08],
      [4.5,-45,5,41,.025,.95],[15,-43,4.9,37,.26,.78]
    ]) {
      const flex=unit(curl*lag);
      const root=[x,y,3.9,r+1];
      bone([x*.55,-7,3.4,3.9],root,4.5);
      bone([x*.42,-9,5.2,1.7],[x,-39,6.4,2],1.7,.86);
      let p=root;
      for(const [length,width,bend] of [[.46,.91,.65],[.30,.79,1.35],[.24,.75,1.92]]) {
        const pitch=flex*bend, yaw=angle*(1-.58*flex)-bend*.042;
        const reach=len*length*Math.cos(pitch);
        const next=[p[0]+reach*Math.sin(yaw),p[1]-reach*Math.cos(yaw),
          p[2]-len*length*Math.sin(pitch)*.45,r*width];
        bone(p,next);
        p=next;
      }
      nails.push([p,angle-.08,flex]);
    }
    const thumb=[28-5*curl,-21-4*curl,0,6];
    const joint=[37-9*curl,-29-4*curl,-1,5];
    const tip=[41-14*curl,-40-2*curl,-3-7*curl,4.5];
    bone([7,-8,1,9],thumb,3);
    bone(thumb,joint);bone(joint,tip);
    nails.push([tip,.53,curl]);

    // Light from above and across the fingers. Seed the dirt in hand space
    // so that stains don't sparkle when a different pose is selected.
    let seed=41269+side;
    for(let k=w;k<z.length-w;k++) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      if(z[k]===-48)continue;
      const dx=z[k-1]-z[k+1],dy=z[k-w]-z[k+w];
      const light=unit((dx*.38-dy*.62+1.32)/Math.sqrt(dx*dx+dy*dy+4));
      const relief=unit((z[k]+5)/12);
      const dust=seed/4294967296;
      const tone=(.31+.67*light)*(.47+.53*relief)+.13*(dust-.6)-(dust<.028 ? .23 : 0);
      const f=4*k;
      stamp.data[f]=19+188*tone;
      stamp.data[f+1]=8+156*tone;
      stamp.data[f+2]=6+125*tone;
      stamp.data[f+3]=255;
    }
    c.putImageData(stamp,0,0);
    c.translate(46,98);
    c.globalCompositeOperation='source-atop';
    for(const [[x,y,,r],rotation,flex] of nails) {
      if(flex>.52)continue;
      c.save();
      c.translate(x,y);c.rotate(rotation);
      c.scale(r,r*(1-flex*1.6));
      c.fillStyle='#2c150d88';c.fillRect(-.73,-.73,1.46,1.95);
      c.fillStyle='#d6bda895';c.fillRect(-.53,-.53,1.08,1.52);
      c.restore();
    }
    c.fillStyle='#490f09b0';
    c.fill(new Path2D(side>0?
      'M-15 -27L3 -18L-8 -21Z M-6 -25L12 -17L6 -21Z M4 -46l6 4-5 2Z':
      'M-9 -45l4-2 3 5-4 2Z M8 -29L-7 -20L-3 -24Z M10 -24L-4 -16L6 -23Z'));
    return c.canvas;
  }

  function jacket(){
    const c=surface(144,390);
    c.translate(72,0);
    function fabric(path,width,stops){
      const paint=c.createLinearGradient(-width,0,width,0);
      stops.forEach((color,i)=>paint.addColorStop(i/(stops.length-1),color));
      c.fillStyle=paint;
      c.fill(new Path2D(path));
    }
    fabric('M-22 18L-35 34L-33 42L-46 59L-43 70L-62 116L-70 207V390H70V207L54 83L42 62L46 56L30 32L19 18Z',51,
      ['#0d0e09','#24231b','#4d5042','#636150','#2a2c20','#0d0d09']);
    c.fillStyle='#0b0a08b3';
    c.fill(new Path2D('M-33 32L26 46L-1 45L-32 41Z M45 55Q-19 54-44 70L-23 60Z M-49 87L17 71L-35 88Z'));
    fabric('M-22 25L-25 4Q3-4 23 6L26 29Q-3 22-22 25Z',25,
      ['#101109','#35392e','#656553','#7e7862','#555444','#131610']);
    c.setLineDash([2,1]);
    c.strokeStyle='#c1b08f93';
    c.stroke(new Path2D('M-23 7Q3 0 22 8M-22 22Q1 19 25 26'));
    c.fillStyle='#1d1c17';c.beginPath();c.arc(-9,13,5,0,7);c.fill();
    c.fillStyle='#aba077';c.fillRect(-11,10,4,2);
    c.globalCompositeOperation='source-atop';
    for(let i=-60;i<=60;i+=2) {
      c.fillStyle=i%4?'#14100f1e':'#eee9ca0e';
      c.fillRect(i,0,1,160);
      c.fillRect(-60,i+60,120,1);
    }
    return c.canvas;
  }

  return function draw(ctx,{ms,kind,reach=0,pulse=0,count=0,escape=0,bite=0,reduced=false}) {
    if(!reduced && ms<185)return;
    const {width:w,height:h}=ctx.canvas,span=Math.min(w,h);
    const margin=Math.min(.105,(w/span-1)*.15);
    const time=reduced?650:ms;
    const recoil=reduced?0:bite;
    ctx.save();
    ctx.resetTransform();
    ctx.imageSmoothingEnabled=true;
    if(reduced)ctx.globalAlpha*=1-Math.max(escape,bite);
    sleeve??=jacket();
    for(const side of [-1,1]) {
      const push=reduced?0:((count%2?1:-1)===side?1:-.24)*pulse;
      const wave=Math.sin(time*.009+side*1.34), tremor=Math.sin(time*.038+side);
      const rise=1-unit((time-204-side*26)/212);
      const fall=reduced?0:escape+bite;
      const force=(reduced ? .65 : reach)+.19*wave;
      const bend=unit(.55+.27*wave+.15*tremor-.75*push+.4*fall);
      const frame=Math.round(7*bend),key=frame+(side>0?8:0);
      poses[key]??=hand(frame/7,side);
      const x=w*.5-side*span*(.356+margin+.041*force-.08*push+.035*wave+.09*fall);
      const y=h*.52+span*(.28+.058*wave+.021*tremor-.108*push+.71*rise+.83*fall)
        +(h-span)*.52*(rise+fall);
      const size=span*(.0048+.00064*force-.00075*push);
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(size*side,size);
      ctx.rotate(.27+.115*wave+.17*push+(kind==='library' ? .08 : 0)-.6*recoil);
      ctx.drawImage(poses[key],-46,-98);
      ctx.rotate(.29-.12*wave+.26*push+.45*recoil);
      ctx.drawImage(sleeve,-72,0);
      ctx.restore();
    }
    ctx.restore();
  };
})();
