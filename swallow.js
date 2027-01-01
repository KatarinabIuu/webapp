// Actors are drawn in world units, with the origin on the floor. The lower
// row of the existing capture sheets supplies the pieces of each rig.
// Atlas mask coordinates are in source pixels, relative to row 500.
const drawSwallow=(()=>{
  const joints={
    basement:{height:383,feet:[null,null,[1275,469]]},
    library:{height:476,feet:[null,[834,510]]},
    restaurant:{height:423,feet:[null,[781,490],[1282,487]]},
    exit:{height:417,feet:[null,null,[1300,499]]}
  };
  let cache,runner;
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
  // Origin at the collar. Angles are relative to the pelvis, then the knee.
  function victim(ctx,x,y,roll,size,arms,knees,t) {
    ctx.save();ctx.translate(x,y);ctx.rotate(roll);ctx.scale(size,size);
    const flail=Math.sin(t*.023);
    function leg(side) {
      ctx.save();
      ctx.translate(side*7,92);
      ctx.rotate(side*knees-.06);
      ctx.drawImage(runner.thigh,-31,-8);
      ctx.translate(8,70);ctx.rotate(-.38+side*(.24+flail*.24));
      ctx.drawImage(runner.shin,-57,-20);
      ctx.restore();
    }
    function arm(side) {
      ctx.save();ctx.translate(side*16,12);ctx.rotate(arms+side*.55+.27*flail);
      ctx.drawImage(runner.arm,-69,-17);ctx.restore();
    }
    ctx.save();ctx.globalAlpha*=.78;
    leg(-1);arm(-1);
    ctx.restore();
    ctx.save();ctx.rotate(.18*flail);
    ctx.drawImage(runner.head,-43,-56);
    ctx.restore();
    leg(1);
    ctx.drawImage(runner.coat,-44,-13);
    arm(1);
    ctx.restore();
  }
  // Local pivot is the right boot. The pinned leg remains taut as momentum
  // swings the free knee, head and sleeves around the point of contact.
  function slam(ctx,x,y,roll,size,arms,t) {
    ctx.save();ctx.translate(x,y);ctx.rotate(roll);ctx.scale(size,size);
    const sway=Math.sin(t*.019);
    const slack=.56+.22*Math.cos(t*.013);
    function arm(side) {
      ctx.save();ctx.translate(side*13,-267);
      ctx.rotate(arms-.45+side*(.25+slack*.67)+sway*.18);
      ctx.drawImage(runner.arm,-69,-17);
      ctx.restore();
    }
    ctx.save();ctx.globalAlpha*=.81;
    ctx.translate(-10,-186);ctx.rotate(slack*.77);
    ctx.drawImage(runner.thigh,-31,-8);
    ctx.translate(8,70);ctx.rotate(-.6+.26*sway);
    ctx.drawImage(runner.shin,-57,-20);ctx.restore();
    arm(-1);
    ctx.drawImage(runner.thigh,-35,-194);
    ctx.save();ctx.translate(4,-116);ctx.rotate(-.17);
    ctx.drawImage(runner.shin,-57,-20);ctx.restore();
    ctx.save();ctx.translate(0,-278);ctx.rotate(.19*sway);
    ctx.drawImage(runner.head,-43,-56);ctx.restore();
    ctx.drawImage(runner.coat,-44,-291);
    arm(1);
    ctx.restore();
  }

  // Tapered glints follow the moving talons. Every trace has a lead and
  // a trailing point, never a persistent mark on the player.
  function slash(c,x,y,rotation,size,phase) {
    if(phase<=0||phase>=1)return;
    c.save();c.translate(x,y);c.rotate(rotation+Math.PI/4);c.scale(size,size);
    const front=ramp(phase,0,.53),tail=ramp(phase,.26,1);
    c.globalAlpha*=Math.sin(Math.PI*phase)**.6;
    c.lineCap='round';
    for(let i=-1;i<=1;i++) {
      for(const [w,color] of [[7,'#aba8b33b'],[2.2,'#f7f2d1']]) {
        c.beginPath();c.strokeStyle=color;c.lineWidth=w;
        for(let j=0;j<13;j++) {
          const a=tail+(front-tail)*j/12;
          c.lineTo(190*(a-.5)-Math.abs(i)*12,i*18-32*(a-.5)**2);
        }
        c.stroke();
      }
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

  function layer(col) {
    const ctx=makeSurface(512,524);
    ctx.translate(-512*col,0);
    return ctx;
  }
  function cut(source,col,mask,hole=mask) {
    const part=layer(col);
    part.clip(new Path2D(mask));
    part.drawImage(source.canvas,col*512,0);
    source.save();
    source.globalCompositeOperation='destination-out';
    source.fill(new Path2D(hole));
    source.restore();
    return part;
  }
  function prepare(kind,img) {
    const body=[];
    function cell(i) {
      const c=layer(i);
      c.filter='saturate(.69) contrast(1.09) brightness(.93)';
      c.drawImage(img,i*512,506,512,518,i*512,6,512,518);
      c.filter='none';
      body[i]=c;
      return c;
    }
    function mouth(c,legs,cavity) {
      c.globalCompositeOperation='destination-out';
      c.fill(new Path2D(legs));
      c.globalCompositeOperation='destination-over';
      c.fillStyle='#080302';
      c.fill(new Path2D(cavity));c.globalCompositeOperation='source-over';
    }
    if(kind==='basement'){
      cell(2);
      return {kind,body};
    }
    if(kind==='library') {
      const c=cell(1);
      mouth(c,'M556 23H688L704 66L727 82L727 110L705 132L635 191L558 220Z',
        'M704 66Q719 94 705 133Q739 124 731 81L714 62Z');
      // Separate the outside arm at the shoulder, elbow, and wrist. The
      // inside contour follows the back leg where these overlap.
      const arm=cut(c,1,
        'M825 121Q842 93 881 116L1006 181V420L907 395L896 369L900 325L885 334L879 371L875 355L897 307L937 208L872 164L838 158Z',
        'M865 103L912 112L1004 181V428L901 393L897 363L900 316L883 321L877 369L859 363L893 302L934 207L869 165Z');
      const fore=cut(arm,1,'M876 307L932 202Q957 174 978 199L988 412L867 400Z',
        'M876 307L941 214L978 211L988 412L867 400Z');
      const claw=cut(fore,1,'M869 333Q916 250 943 291L987 412L870 414Z',
        'M858 337Q923 274 944 296L987 412L855 416Z');
      c.globalCompositeOperation='destination-out';
      c.fill(new Path2D('M877 319H924V376H885L873 363Z M890 163L940 182L933 223L908 202Z'));
      return {kind,body,arm,fore,claw};
    }
    if(kind==='exit') {
      const c=cell(2);
      const back=cut(c,2,'M1080 204L1174 203L1196 266L1153 355Q1205 376 1185 409L1175 450L1148 465H1074Z',
        'M1072 195L1165 212L1198 277L1159 355Q1207 379 1187 415L1186 451L1140 470H1072Z');
      const arm=cut(c,2,'M1290 137Q1361 60 1410 209Q1426 294 1348 386L1332 479H1272L1275 408Q1231 451 1257 398L1283 361L1324 290Z',
        'M1280 342L1334 351L1357 474L1278 477L1247 411Z');
      // Trim the occluded inner contour between the two thighs.
      c.globalCompositeOperation='destination-out';
      c.fill(new Path2D('M1261 400Q1308 259 1352 408V481H1261Z'));
      c.globalCompositeOperation='source-over';
      return {kind,body,arm,back};
    }
    const c=cell(1);
    mouth(c,'M528 86H674L691 137L725 132L720 209L681 214L628 244L525 244Z',
      'M692 129Q682 155 683 216L722 219L730 123Z');
    const edge=new Path2D('M511 0H611L692 134L725 132L720 208L683 211L608 266H511Z');
    const claw=cut(cell(2),2,
      'M1288 246Q1388 191 1427 307L1346 489H1186V360L1300 273Z',
      'M1297 260L1412 326L1346 506H1181L1188 398Z');
    claw.globalCompositeOperation='destination-out';
    const seam=claw.createLinearGradient(0,214,0,278);
    seam.addColorStop(0,'black');seam.addColorStop(1,'transparent');
    claw.fillStyle=seam;claw.fillRect(1265,188,220,95);
    return {kind,body,claw,edge};
  }
  function strike(t,at,decay=160) {
    return t<at?0:Math.exp((at-t)/decay);
  }

  // Keep the point of support on the floor while the torso pulls or buckles.
  function pose(c,p,col,{lean=0,tall=1,dx=0,lift=0}={},move) {
    const data=joints[p.kind],[x,y]=data.feet[col];
    c.save();
    c.scale(1/data.height,1/data.height);
    c.transform(1,0,lean,tall,dx,-lift);
    c.translate(-x,-y);
    c.drawImage(p.body[col].canvas,col*512,0);
    if(move)move();
    c.restore();
  }
  // B2. One flexible leg closes around the boot. The ankle is the pivot,
  // so the other knee and the player's arms trail each change of direction.
  const blows=[1140,2020,2870,3640];
  function thump(c,p,t,angle) {
    const low=angle==='floor',high=angle==='cctv';
    const grab=ramp(t,115,320),hoist=ramp(t,270,800);
    let travel=-1,roll=-2.46*hoist,impact=0;
    let height=31+hoist*411;
    if(t>=795) {
      const drop=ramp(t,800,1140);
      height=442-406*drop;
      roll=-2.46+.89*drop;
    }
    for(let i=0;i<blows.length;i++) {
      const at=blows[i];
      if(t<at)break;
      const side=i%2?1:-1;
      const f=i===3?0:ramp(t,at+103,blows[i+1]);
      const arch=Math.sin(f*Math.PI);
      impact=strike(t,at,134);
      travel=side*Math.cos(f*Math.PI);
      roll=side*Math.PI*(.5-f);
      height=36+arch*169+impact*22*Math.sin((t-at)*.04);
    }
    const lean=-.17*travel*(1-hoist*.2)+.04*Math.sin(t*.011);
    const tall=.95+.075*hoist-.17*impact-.07*ramp(t,3790,4330);
    pose(c,p,2,{lean,tall});
    const loose=ramp(t,3760,4210);
    const x=194*travel,y=-height;
    const rootX=-59-229*lean,rootY=-229*tall;
    const endX=x*(1-loose)*grab+rootX*(1-grab+loose);
    const endY=y*grab*(1-loose)+rootY*(1-grab+loose);
    c.save();c.scale(1/400,1/400);
    const bend=58+52*Math.sin(t*.009);
    if(loose<1) {
      c.save();
      c.globalAlpha=Math.min(1,3*grab,4*(1-loose));
      // Carry the skin from the original front leg along the curve, from
      // a broad pale joint to the tapered gold hook that holds the foot.
      function strip(x1,y1,x2,y2,width,phase) {
        const dy=y2-y1,dx=x2-x1;
        c.save();c.translate(x1,y1);c.rotate(Math.atan2(-dx,dy));
        c.drawImage(p.body[2].canvas,336+13*phase,230+110*phase,30,7,
          -width/2,-3,width,Math.hypot(dx,dy)+6);
        c.restore();
      }
      let x1=rootX,y1=rootY;
      for(let i=1;i<=45;i++) {
        const f=i/45,q=1-f;
        const xx=rootX*q**3+3*(rootX-58)*q*q*f+3*(-95+endX*.45)*q*f*f+endX*f**3;
        const yy=rootY*q**3+3*(rootY-114)*q*q*f+3*(endY-bend)*q*f*f+endY*f**3;
        strip(x1,y1,xx,yy,22+24*q+7*Math.sin(f*7),f);
        x1=xx;y1=yy;
      }
      c.beginPath();c.arc(rootX,rootY,24,0,2*Math.PI);c.clip();
      c.drawImage(p.body[2].canvas,294,168,45,44,rootX-24,rootY-24,48,48);
      c.restore();
    }
    const freeze=Math.min(t,3730);
    const size=low?.93:high?.79:.86;
    const arms=1.03*Math.cos(roll)*Math.sin(freeze*.018);
    c.save();
    c.translate(x,y);
    if(high)c.transform(1,-.06,.1,.93,0,0);
    if(low)c.transform(1,.024,-.04,1.02,0,0);
    slam(c,0,0,roll,size,arms,freeze);
    c.restore();
    if(grab>0&&loose<1) {
      c.save();c.translate(endX,endY);c.rotate(roll);
      c.scale(.46+.45*grab,.72);
      c.lineCap='round';
      for(const [width,color,offset] of [[27,'#483316',4],[22,'#8a652c',1],[11,'#ac8e52',-4],[3,'#c7ac77',-6]]) {
        c.beginPath();c.moveTo(-24,offset);
        c.bezierCurveTo(-12,offset+15,17,offset+7,24,offset-6);
        c.strokeStyle=color;c.lineWidth=width;c.stroke();
      }
      c.restore();
    }
    for(let i=0;i<blows.length;i++)dirt(c,t,blows[i],(i%2?1:-1)*378,0,162);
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
      c.rotate(-.42+side*(.46+lag*.2)+1.63*beat*(1-collapse)+collapse*2.78);
      c.drawImage(runner.arm,-69,-17);c.restore();
    }
    c.restore();
  }

  // Solve a two-bone arm aiming the hooked fingers at an authored target.
  // Rotating each joint independently keeps the talons leading the swipe.
  function reachClaw(c,p,x,y) {
    const sx=852,sy=136,dx=x-sx,dy=y-sy;
    const aim=Math.atan2(dy,dx);
    const d=Math.min(287,Math.max(64,Math.hypot(dx,dy)));
    const bend=Math.acos(Math.min(1,(d*d+124*124-165*165)/(2*d*124)));
    const a=aim-bend,ex=sx+124*Math.cos(a),ey=sy+124*Math.sin(a);
    const b=Math.atan2(sy+d*Math.sin(aim)-ey,sx+d*Math.cos(aim)-ex);
    function segment(part,x,y,ox,oy,rotation) {
      c.save();c.translate(x,y);c.rotate(rotation);
      c.drawImage(part.canvas,512-ox,-oy);c.restore();
    }
    segment(p.arm,sx,sy,852,136,a-.56);
    segment(p.fore,ex,ey,956,201,b-1.91);
    segment(p.claw,ex+94*Math.cos(b),ey+94*Math.sin(b),922,291,b-1.57);
  }
  const cuts=[810,1520,2280,2780];
  function rend(c,p,t,angle) {
    const low=angle==='floor',high=angle==='cctv';
    let recoil=0,arc=0,index=0;
    for(let i=0;i<cuts.length;i++) {
      const at=cuts[i];
      if(t>=at)recoil=strike(t,at,190);
      if(t>=at-260)index=i;
      arc+=ramp(t,at-155,at+155)*(i%2?-1:1);
    }
    const fall=ramp(t,2770,3240),hunch=ramp(t,3000,3550)-ramp(t,3740,4440);
    const at=cuts[index],sweep=ramp(t,at-282,at-40)-ramp(t,at+95,at+275);
    const lean=.064+.14*sweep+.22*hunch-.063*Math.sin(t*.011);
    const tall=.96-.12*arc-.2*hunch;
    const size=low?1.06:high?.88:.97;
    const sink=18*ramp(t,805,1230)+24*ramp(t,1600,1950)+31*ramp(t,2250,2550);
    const x=-214-54*fall-24*recoil;
    const y=(-192*size+sink+12*recoil)*(1-fall)-37*fall;
    const tilt=.08-1.66*fall-.61*recoil-.16*Math.sin(t*.018)*(1-fall);
    pose(c,p,1,{lean,tall});
    c.save();c.scale(1/476,1/476);
    buckle(c,x,y,tilt,fall,recoil,Math.min(t,3230),size);
    const reach=145+128*sweep-40*fall;
    const targetY=62+310*arc+287*fall+sink*.76;
    c.save();c.transform(1,0,lean,tall,-834-510*lean,-510*tall);
    reachClaw(c,p,855-reach,targetY);
    c.restore();
    for(let i=0;i<cuts.length;i++) {
      const phase=(t-cuts[i]+87)/236;
      slash(c,x-27,y-63,i%2?-1.62:.22,1.34,phase);
    }
    dirt(c,t,3240,-329,0,126);
    c.restore();
  }
  function dirt(c,t,at,x,y,strength) {
    const f=(t-at)/480;
    if(f<0||f>1)return;
    c.save();c.globalAlpha*=.68*(1-f);
    for(let i=0;i<28;i++) {
      const spread=Math.sin(3.76*i)*strength*f;
      c.fillStyle=i%3?'#9e8b6b':'#433522';
      c.fillRect(x+spread,y-(12+i)*Math.sin(Math.PI*f),i%6+2,2+i%4);
    }
    c.restore();
  }
  // Diner. A low camera follows the ankle rake. The victim goes in boots
  // first, so the face and grasping hand are the last things left outside.
  function rake(c,p,t) {
    if(t<2220||t>=3970) {
      const after=t>=3970;
      const drag=.64*ramp(t,410,780)+.36*ramp(t,1110,1440);
      const pin=ramp(t,1510,1700)-ramp(t,1900,2180);
      const jerk=strike(t,560)+strike(t,1240);
      const heave=ramp(t,3970,4190)-ramp(t,4230,5020);
      pose(c,p,2,{lean:.105*pin+.04*jerk,tall:1-.21*pin-.12*heave},()=>{
        if(!after) {
          const x=845+163*drag, y=437-34*jerk+Math.sin(t*.022)*6;
          victim(c,x,y,-1.57-.12*jerk,.85,2.85+.32*Math.sin(t*.018),.09,t);
          dirt(c,t,520,x-42,475,106);dirt(c,t,1210,x-40,475,115);
        }
        c.save();
        c.translate(1354,273);
        c.rotate(after?.07*heave:.48*(1-drag)+.12*pin);
        c.scale(1,after?1:1+.24*(1-drag));
        c.drawImage(p.claw.canvas,1024-1354,-273);c.restore();
      });
    }else{
      const bite=.2*ramp(t,2240,2470)+.3*ramp(t,2700,3100)+.5*ramp(t,3150,3840);
      const jaw=Math.sin(t*.025)*(1-bite);
      pose(c,p,1,{tall:.8+.2*ramp(t,2240,2790),lean:.06*jaw},()=>{
        c.save();c.clip(p.edge);
        const x=518+292*bite,y=211+19*jaw-48*bite;
        victim(c,x,y,-1.57-.16*jaw,.84-.22*bite,1.85+.78*jaw,.14,t);
        c.restore();
      });
    }
  }

  // EXIT. The arm textures have their own resting axes and pivot lengths.
  // Attach the hand first, then orient and extend the arm from its shoulder.
  function clasp(c,p,back,x,y,tx,ty) {
    const a=Math.atan2(ty-y,tx-x),len=Math.hypot(tx-x,ty-y);
    const angle=back?1.64:1.79,rest=back?158:231;
    c.save();c.translate(x,y);c.rotate(a);
    c.scale(len/rest,1);c.rotate(-angle);
    c.drawImage((back?p.back:p.arm).canvas,1024-(back?1152:1348),back?-246:-178);
    c.restore();
  }
  // Only discarded clothing is visible when the feed returns. Draw the
  // folded garments as flat shapes, never cut or reveal the player's model.
  const jacket='M-48 -28L-30 -43L-12 -38L6 -51L31 -43L43 -21L42 32L27 36L19 8L17 39L-33 42L-29 9L-59 38L-74 29L-55 7Z';
  const boots='M-46 -20L-16 -44L35 -28L59 -39L72 -24L42 -6L12 -13L49 16L61 7L75 22L51 39L-19 17L-44 11Z';
  function garment(c,t,top) {
    const f=Math.max(0,Math.min(1,(t-2730)/(top?600:790)));
    const end=top?3330:3520;
    const x=top?-237-190*f:-72+416*f;
    const y=top?-282:-182;
    const u=f*(2-f);
    const bounce=strike(t,end,154)*Math.abs(Math.sin((t-end)*.019));
    c.save();
    c.translate(x,y*(1-f*f)-63*Math.sin(Math.PI*f)-18*u-38*bounce);
    c.scale(1,.93-.55*ramp(f,.78,1)+.18*bounce);
    c.rotate((top?-1:1)*Math.PI*(u*2));
    c.fillStyle='#0a0b08';c.fill(new Path2D(top?jacket:boots));
    c.restore();
    dirt(c,t,end,x,0,115);
  }
  function tear(c,p,t,angle) {
    const low=angle==='floor',high=angle==='cctv';
    const lift=ramp(t,230,800);
    let effort=0;
    for(const at of [1030,1720,2320])effort+=ramp(t,at-230,at)-ramp(t,at+32,at+265);
    const pull=ramp(t,805,2700),apart=ramp(t,2660,2880),rest=ramp(t,3130,4240);
    const strain=effort*(1-apart),crouch=ramp(t,15,255)-lift;
    const tall=.94-.16*crouch+.06*lift-.052*strain-.14*rest;
    const lean=.084+.09*crouch-.19*apart+.06*rest-.084*strain;
    const size=(low?.98:high?.83:.91)*(1+.09*strain);
    const roll=-.18-.43*lift-.38*pull-.072*strain;
    const footX=-211+83*lift+47*pull+28*strain;
    const footY=-62-63*lift-43*pull+18*strain;
    const shoulderX=footX+Math.sin(roll)*size*243;
    const shoulderY=footY-Math.cos(roll)*size*243;
    const upperX=shoulderX-98*apart+172*rest;
    const upperY=shoulderY-82*apart+280*rest;
    const lowerX=footX+389*apart-193*rest;
    const lowerY=footY-70*apart+129*rest;
    c.save();c.scale(1/417,1/417);
    clasp(c,p,true,-148-253*lean,-253*tall,upperX,upperY);
    c.restore();
    pose(c,p,2,{lean,tall});
    c.save();c.scale(1/417,1/417);
    if(t<2740) {
      slam(c,footX,footY,roll,size,.47+.9*Math.sin(t*.021),t);
      // A folded row of fingers over the near edge of the coat.
      c.save();c.translate(upperX,upperY);c.rotate(roll);
      c.drawImage(p.back.canvas,68,356,72,94,-43,-34,66,79);
      c.restore();
    } else {
      garment(c,t,true);garment(c,t,false);
      shreds(c,-89,-225,.82,t);
    }
    clasp(c,p,false,48-321*lean,-321*tall,lowerX,lowerY);
    c.restore();
  }
  function warm(kind) {
    const img=preloadedImages[captureSheets[kind]];
    const human=preloadedImages[captureSheets.library];
    if(!img?.naturalWidth||!human?.naturalWidth)return false;
    if(!runner)runner=makeRunner(human);
    if(cache?.kind!==kind)cache=prepare(kind,img);
    return true;
  }
  const actions={basement:thump,library:rend,restaurant:rake,exit:tear};
  function draw(ctx,kind,ms,reduced,angle='side') {
    if(!warm(kind))return;
    const cues=feedCues[kind];
    const t=reduced?cues.stills[cues.cuts.reduce((n,at)=>n+Number(ms>=at),0)]:ms;
    ctx.save();
    if(angle==='front'&&typeof drawFrontFeed==='function')drawFrontFeed(ctx,kind,t);
    else actions[kind](ctx,cache,t,angle);
    // Only silhouettes remain once the power cuts. Actor ink is its own
    // transparent layer; only existing pixels are darkened here.
    if(kind==='exit'&&t>=2340) {
      ctx.globalAlpha=ramp(t,2340,2480);
      ctx.globalCompositeOperation='source-atop';
      ctx.fillStyle='#0a0b08';ctx.fillRect(-3,-3,6,6);
    }
    ctx.restore();
  }
  draw.warm=warm;
  draw.runner=()=>runner;
  Object.assign(draw,{victim,slam,slash,shreds});
  return draw;
})();
