// Straight-on surveillance angle. One tile is 500 drawing units. The
// shoulder follows the chest while the wrist stays on its moving target.
const drawFrontFeed=(()=>{
  const rigs={
    library:{
      pose:0,feet:[134,478],shoulder:[72,121],reach:118,radius:19,
      body:'M35 0H237L210 118L200 162L220 211L198 342L195 387L232 462V484H37L67 380L66 331L56 182L74 140Z',
      upper:[0,70,121,27,197,'M15 223Q3 181 46 91L75 79Q108 102 89 135L38 222Z'],
      lower:[0,27,193,17,300,'M0 220L18 174Q50 166 40 216L29 315L9 324Z'],
      hand:[0,24,305,'M7 288Q20 273 32 298L66 351V416H4Z',1.19]
    },
    restaurant:{
      pose:4,feet:[232,460],shoulder:[139,111],reach:124,radius:34,
      body:'M119 0H342L325 124L301 238L347 279L409 345V468H6L65 307L164 252L146 183Z',
      upper:[0,142,108,73,144,'M36 174Q31 93 126 64Q174 67 163 133Q71 186 36 174Z'],
      lower:[0,73,146,78,257,'M36 236L36 158Q70 105 110 145L92 189L110 266L48 283Z'],
      hand:[0,78,257,'M2 294L43 248Q80 226 111 245L184 274V342H0Z',.92]
    },
    exit:{
      pose:0,feet:[193,489],shoulder:[91,137],reach:114,radius:43,
      body:'M102 0H302L306 127L271 206L294 298L282 386V495H96L114 315L92 228L115 199L88 143Z',
      upper:[0,87,146,43,231,'M6 225L68 111Q111 75 125 168L92 246Q44 281 6 225Z'],
      lower:[0,43,227,44,307,'M0 320V221Q48 151 92 220L72 318L38 339Z'],
      hand:[1,308,241,'M236 247Q249 188 304 191Q414 212 357 279Q268 314 236 247Z',-.88]
    }
  };
  let rig;
  // Keep the original portrait and use its own arm, elbow and fingers
  // as separate pieces. Trim each piece once, before drawing the action.
  function prepare(kind) {
    if(rig?.kind===kind)return rig;
    const spec=rigs[kind];
    if(!walkingPose(kind,0)||!walkingPose(kind,spec.pose))return null;
    function cut(id,path) {
      const image=walkingPose(kind,id).image;
      const c=makeSurface(image.width,image.height);
      c.clip(new Path2D(path));
      c.drawImage(image,0,0);
      return c.canvas;
    }
    const part=([id,x,y,xx,yy,path])=>({
      image:cut(id,path),x,y,angle:Math.atan2(yy-y,xx-x),length:Math.hypot(xx-x,yy-y),radius:spec.radius
    });
    const [id,x,y,path,scale]=spec.hand;
    rig={...spec,kind,body:cut(spec.pose,spec.body),upper:part(spec.upper),
      lower:part(spec.lower),hand:{x,y,scale,image:cut(id,path)}};
    return rig;
  }

  function link(c,part,x,y,tx,ty,side) {
    c.save();c.translate(x,y);c.scale(-side,1);
    c.rotate(Math.atan2(ty-y,(x-tx)*side)-Math.PI/2);
    const length=Math.max(1,Math.hypot(tx-x,ty-y)),radius=part.radius;
    c.beginPath();c.roundRect(-radius,-radius,radius*2,length+2*radius,radius);c.clip();
    c.scale(1,length/part.length);
    c.rotate(Math.PI/2-part.angle);
    c.drawImage(part.image,-part.x,-part.y);
    c.restore();
  }
  function actor(c,r,tall,lean,hands,player) {
    const [cx,cy]=r.feet,[sx,sy]=r.shoulder;
    const shoulders=[];
    for(const [side,x,y] of hands) {
      const ax=side*(cx-sx)+lean*(sy-cy), ay=(sy-cy)*tall;
      const dx=x-ax,dy=y-ay,len=Math.max(1,Math.hypot(dx,dy));
      const flex=Math.sqrt(Math.max(0,r.reach*r.reach-len*len*.25));
      const elbow=ax+dx*.5+side*flex*(r.kind==='exit'?.52:.7+.3*Math.abs(dy)/len);
      const bend=ay+dy*.5+(r.kind==='library'?.16:r.kind==='exit'?.99:.6)*flex;
      link(c,r.upper,ax,ay,elbow,bend,side);
      shoulders.push([elbow,bend]);
    }
    c.save();c.transform(1,0,lean,tall,0,0);
    c.drawImage(r.body,-cx,-cy);c.restore();
    hands.forEach(([side,x,y],i)=>link(c,r.lower,...shoulders[i],x,y,side));
    player();
    for(const [side,x,y,angle] of hands) {
      const h=r.hand;
      c.save();c.translate(x,y);c.rotate(angle);
      c.scale(-side*h.scale,Math.abs(h.scale));
      c.drawImage(h.image,-h.x,-h.y);c.restore();
    }
  }

  function impact(t,at,life=135) {
    return t<at?0:Math.exp((at-t)/life);
  }
  function dust(c,x,elapsed) {
    if(elapsed<0||elapsed>430)return;
    const f=elapsed/430;
    c.save();c.globalAlpha*=.68*(1-f);
    for(let i=0;i<32;i++) {
      c.fillStyle=i%3?'#b6a287':'#625640';
      c.fillRect(x+(54+3*i)*Math.cos(i*1.7)*f,-(12+i*1.6)*Math.sin(f*Math.PI),3+i%7,2+i%5);
    }
    c.restore();
  }

  // Dark creature of the archives. A wind-up always precedes the
  // intersecting claw path. The body buckles around its supporting foot.
  function claws(c,r,t) {
    const hits=[810,1520,2280,2780];
    const fall=ramp(t,2820,3240);
    let lean=.043, flinch=0,shock=0;
    const hands=[-1,1].map(side=>{
      let x=side*192,y=-202,angle=-side*.34;
      hits.forEach((at,i)=>{
        if(side!==(i%2?1:-1))return;
        const d=t-at;
        const wind=ramp(d,-470,-140),sweep=ramp(d,-145,125),rest=ramp(d,124,395);
        const swing=wind-rest, follow=sweep-rest;
        x+=side*(36*swing-343*follow)-42*swing;
        y+=-212*swing+304*follow;
        angle+=side*(.91*swing-.28*follow);
        lean+=side*(.14*swing-.31*follow);
        flinch-=side*impact(t,at,182);
        shock+=impact(t,at);
      });
      return [side,x,y+82*fall,angle];
    });
    const tall=1-.089*shock-.17*fall+.018*Math.sin(t*.013);
    shadowAt(c,-72-130*fall,0,83+140*fall,24,.84);
    actor(c,r,tall,lean,hands,()=>{
      const roll=flinch*.43-.1-1.47*fall+.083*Math.sin(t*.013)*(1-fall);
      c.save();c.translate(-73,-13-32*fall);c.scale(-1,1);
      drawSwallow.slam(c,0,0,-roll,.91,1.87+.4*flinch+fall,Math.min(t,3350));
      c.restore();
    });
    hits.forEach((at,i)=>drawSwallow.slash(c,-78,-192,i%2?1.45:.14,1.32,(t-at+86)/222));
    dust(c,-299,t-3240);
  }

  // The restaurant creature drags a boot along the floor, pins it and
  // lifts it to the dark centre of the mouth. The jaw occludes each bite.
  function drag(c,r,t) {
    const pull=.63*ramp(t,330,750)+.37*ramp(t,1040,1430);
    const pin=ramp(t,1470,1680)-ramp(t,1770,2030);
    const hoist=ramp(t,1820,2280),release=ramp(t,3670,4160);
    const jerk=impact(t,495)+impact(t,1190);
    const bite=.2*ramp(t,2240,2590)+.31*ramp(t,2710,3110)+.49*ramp(t,3200,3890);
    const gulp=impact(t,2280)+impact(t,2840)+impact(t,3230)+impact(t,3660);
    const lean=.23*(1-hoist)+.059*gulp;
    const tall=.69-.114*pin+.23*hoist-.09*gulp-.18*release+.024*Math.sin(t*.009);
    const x=(-302+174*pull)*(1-hoist)-318*lean*hoist;
    const y=(-42-37*jerk+13*pin)*(1-hoist)-318*tall*hoist;
    const roll=-1.56-.097*jerk-.73*hoist;
    const feed=(hoist-release);
    const hands=[[-1,x-104*hoist-34*release,y-50+85*hoist+97*release,-.39-.34*feed],
      [1,143-69*feed,-98-109*feed,.39+.37*feed]];
    shadowAt(c,x-155,0,232,25,.88*(1-hoist));
    actor(c,r,tall,lean,hands,()=>{
      if(bite>=1)return;
      c.save();c.translate(x,y);c.rotate(roll);c.scale(-1,1);
      if(hoist>.94) {
        c.beginPath();c.rect(-500,-500,1000,508);c.clip();
      }
      drawSwallow.slam(c,0,360*bite,0,.92,2.7+.19*Math.sin(t*.028),t);
      c.restore();
    });
    dust(c,-448,t-510);dust(c,-342,t-1180);
  }

  // Both fists stay closed on the collar and the boot while the creature
  // strains. The power cut covers the separation. Only the silhouettes
  // of the jacket and trousers fall against the relit wall.
  function strain(c,r,t) {
    const pull=[1030,1720,2320].reduce((s,at)=>s+ramp(t,at-362,at)-ramp(t,at,at+325),0);
    const part=ramp(t,2660,3000),rest=ramp(t,3120,4120);
    const lift=ramp(t,90,688),toss=ramp(t,2490,2810);
    const width=113+30*pull+22*toss+134*part;
    const y=-175-78*lift-46*pull-47*toss+156*rest+8*Math.sin(t*.018);
    const wobble=(1-part)*(35*Math.sin(t*.006)+6*Math.sin(t*.058)*pull);
    const hands=[[-1,-width+95*rest,y+wobble,-.38+.68*part],[1,width-95*rest,y-wobble,.38-.68*part]];
    const tall=.91+.08*lift+.047*pull+.1*toss-.184*rest+.02*Math.sin(t*.009);
    actor(c,r,tall,wobble*.0011,hands,()=>{
      if(t<2740) {
        const size=Math.hypot(width+32,wobble)/139;
        drawSwallow.slam(c,width,y-wobble,-Math.PI/2-Math.atan2(wobble,width+32),size,
          1.47+.46*Math.sin(t*.022),t);
        return;
      }
      for(const side of [-1,1]) {
        const end=side<0?3330:3520;
        const f=clamp01((t-3000)/(end-3000));
        const settle=ramp(t,end,end+280);
        const px=side*(width+95*f), py=(y-44)*(1-f*f)-36*f*f-
          22*impact(t,end,85)*Math.sin(Math.max(0,t-end)*.022);
        shadowAt(c,px,0,133,22,.72*f);
        c.save();c.translate(px,py);
        c.rotate(side*(f*Math.PI-.54*Math.sin(f*Math.PI)));
        c.beginPath();c.ellipse(side<0?-16:-52,0,side<0?115:113,155,0,0,2*Math.PI);c.clip();
        drawSwallow.slam(c,side<0?278:0,0,-Math.PI/2,1,2.6+.72*settle,Math.min(t,3625));
        c.restore();dust(c,px,t-end);
      }
      drawSwallow.shreds(c,0,-298,.98,t);
    });
  }
  // Follow the ribbing of the original foreleg. The near end is drawn
  // as a loop over the boot, with the rest of the strand behind it.
  let skin;
  function tendril(c,image,ax,ay,x,y,side) {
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
      const xx=ax*s*s*s+3*s*s*f*(ax+170*side)+3*s*f*f*(x+94*side)+f*f*f*x;
      const yy=ay*s*s*s+3*s*s*f*(ay-130)+3*s*f*f*(y-138)+f*f*f*y;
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

  function hammer(c,t) {
    const hits=[1140,2020,2870,3640];
    const n=hits.findIndex(at=>at>t);
    const i=n<0?3:n,side=i%2?1:-1;
    const start=hits[i-1]||0;
    const f=clamp01((t-start-80)/(hits[i]-start-80));
    const sweep=f*f*(1.6-.6*f),rise=Math.sin(Math.PI*sweep);
    const loss=ramp(t,3730,4190);
    const bounce=hits.reduce((sum,at)=>sum+impact(t,at)*Math.sin(Math.max(0,t-at)*.026),0);
    const x=side*(sweep*2-1)*205;
    const y=-54-228*rise-47*bounce+8*loss;
    const angle=side*(sweep*2-1)*1.61-.11*rise;
    const lean=-.114*x/205, tall=1+.072*rise-.09*bounce+.024*Math.sin(t*.008);
    const image=preloadedImages[portraits.basement.file];
    c.save();c.transform(438,0,438*lean,438*tall,0,0);
    drawBasementCrawl(c,image,0,.52+.35*rise,0,0);
    c.restore();
    shadowAt(c,x*1.68,0,225,22,.83-.52*rise);
    const wrist=x*(1-loss)+54*loss,wristY=y-217*loss;
    const fade=1-ramp(t,3880,4170);
    c.save();c.globalAlpha*=fade;
    if(fade)tendril(c,image,-296*lean,-268*tall,wrist,wristY,x*.0024+.37);
    c.restore();
    drawSwallow.slam(c,x,y,angle,.955,2.72+.47*Math.sin(.018*t)*(1-loss)+.38*loss,Math.min(t,3980));
    c.save();c.translate(wrist,wristY);c.rotate(angle);c.globalAlpha*=fade;
    for(const [w,tint] of [[13,'#38270d'],[10,'#a28646'],[3,'#d0b675']]) {
      c.lineWidth=w;c.lineCap='round';c.strokeStyle=tint;
      c.beginPath();c.moveTo(-17,-21);c.quadraticCurveTo(0,-10,26,-13);
      c.moveTo(-15,-7);c.quadraticCurveTo(5,2,27,0);c.stroke();
    }
    c.restore();
    hits.forEach((at,index)=>dust(c,index%2?421:-421,t-at));
  }

  const actions={library:claws,restaurant:drag,exit:strain};
  return function drawFrontFeed(c,kind,t) {
    c.save();c.scale(1/500,1/500);
    if(kind==='basement')hammer(c,t);
    else {
      const r=prepare(kind);
      if(r)actions[kind](c,r,t);
    }
    c.restore();
  };
})();
