// Lower atlas row, drawn in source coordinates (y is relative to row 500).
// Keep feet fixed across the three camera cuts. Separate the grip and legs
// once so each limb can pivot while the creature pulls the player closer.
const drawSwallow=(()=>{
  const joints={
    basement:{
      height:424, feet:[[291,476],[785,475],[1275,469]],
      grip:[251,221, 'M0 82H188V145L149 165L129 158Q199 251 234 221L226 279L135 216V398H0Z',
        'M0 82H188V145L149 166L127 166L143 224V398H0Z'],
      pull:[50,.14,6],
      hip:[94,233, 'M13 221Q71 216 140 224V394H13Z',
        'M72 218L88 250L102 286L60 341L66 392H139V217Z'],
      mouth:[693,156, 'M536 78H661L680 132L710 140L690 192L646 181L615 197H535Z',
        'M573 68L629 154L637 183L683 181L725 201V63Z',
        'M180 -110H624L707 139L692 183L656 247L747 550H180Z',
        'M683 127Q674 143 665 183L689 195L709 126Z']
    },
    library:{
      height:507,feet:[[333,510],[834,510],[1350,510]],
      grip:[267,190,'M22 38H161L198 113L192 151L283 183L266 228L198 193L233 252L210 270L211 421H22Z',
        'M22 38H161L185 112L195 157L262 190L269 228L199 194L239 256L202 257L210 420H22Z'],
      pull:[31,.07,11],
      hip:[143,203,'M87 231L103 181Q140 181 171 212L187 241L202 262V417H30L33 254Z',
        'M48 178L144 181Q179 216 159 278L119 341L107 411H32Z'],
      mouth:[715,101, 'M556 23H688L704 66L727 82L727 110L705 132L635 191L558 220Z',
        'M579 29V125L665 107L708 80L725 79L733 22Z',
        'M511 0H675L714 69Q738 98 710 131L633 211H511Z',
        'M704 66Q719 94 705 133Q739 124 731 81L714 62Z']
    },
    restaurant:{
      height:423,feet:[[267,471],[781,490],[1282,487]],
      grip:[222,225,'M18 67H167V168L211 178L246 206L244 263L173 263L165 437H17Z',
        'M18 67H162V168L194 178L203 248L169 252L166 435H17Z'],
      pull:[40,.11,5],
      hip:[109,244,'M16 220Q81 212 147 235L168 271V432H15Z',
        'M87 216Q128 262 119 300L69 381L64 429H170V212Z'],
      mouth:[706,169, 'M528 86H674L691 137L725 132L720 209L681 214L628 244L525 244Z',
        'M574 72V138L663 164L687 140L735 127V79Z',
        'M511 0H611L692 134L725 132L720 208L683 211L608 266H511Z',
        'M692 129Q682 155 683 216L722 219L730 123Z']
    },
    exit:{
      height:467,feet:[[289,499],[807,499],[1300,499]],
      grip:[265,201,'M53 51H219L207 145L211 174L265 195L252 257L185 249L198 300L164 427H53Z',
        'M53 51H217L207 145L210 175L219 239L185 244L198 300L164 427H53Z'],
      pull:[46,.09,15],
      hip:[135,222, 'M46 189Q111 196 157 224L197 270V421H45Z',
        'M100 191Q140 232 149 285L102 367L100 421H198V206Z'],
      mouth:[729,128, 'M573 38H667L698 92L735 106L748 138L735 153L666 166L621 199H578Z',
        'M571 43L577 114L687 124L750 110L746 40Z',
        'M450 -210H645L692 93L735 106Q757 133 731 154L683 164L632 237H450Z',
        'M692 91Q726 114 684 163L741 155L750 124L728 95Z']
    }
  };

  let cache,runner;
  // The adult from the library plate also appears in the two wide stunts.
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
    const torso=part(86,88,92,126,'M95 109Q119 80 151 89Q180 103 170 211L106 188Z');
    // Re-cover the concealed portion of the coat with its own shoulder cloth.
    torso.globalCompositeOperation='source-over';
    torso.drawImage(sheet,123,594,26,23,89,112,90,78);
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
    const data=joints[kind],body=[];
    for(let i=0;i<3;i++) {
      const c=layer(i);
      c.filter='saturate(.69) contrast(1.09) brightness(.93)';
      c.drawImage(img,i*512,506,512,518,i*512,6,512,518);
      c.filter='none';
      body.push(c);
    }
    const [gx,,grip,hole]=data.grip, [,,hips,trousers]=data.hip;
    const [,,legs,knees,edge,cavity]=data.mouth;
    const hold=cut(body[0],0,grip,hole);
    const back=cut(hold,0,hips),front=cut(back,0,trousers);
    const low=cut(body[1],1,legs),high=cut(low,1,knees);
    // Lift the dark clothing out of the shadow in the surveillance footage.
    for(const layer of [hold,back,front,low,high]) {
      layer.globalCompositeOperation='source-atop';
      layer.fillStyle=layer===hold?'#dfd7ac14':'#cac4a428';
      layer.fillRect(0,0,1024,524);
    }
    // The elbow overlaps the stationary upper arm through the lift.
    hold.globalCompositeOperation='destination-out';
    const seam=hold.createLinearGradient(gx-64,0,gx+6,0);
    seam.addColorStop(0,'transparent');seam.addColorStop(1,'black');
    hold.fillStyle=seam;
    hold.fillRect(0,0,512,524);
    // The exposed part of the throat stays dark behind the boots.
    const face=body[1];
    face.globalCompositeOperation='destination-over';
    face.fillStyle='#080302';
    face.fill(new Path2D(cavity));
    // The diner's forward forearm is hinged at the shoulder. In its low
    // stance, the same claw can pin the boot and then rake across the floor.
    const claw=kind==='restaurant' && cut(body[2],2,
      'M1288 246Q1388 191 1427 307L1346 489H1186V360L1300 273Z',
      'M1297 260L1412 326L1346 506H1181L1188 398Z');
    if(claw) {
      claw.globalCompositeOperation='destination-out';
      const seam=claw.createLinearGradient(0,214,0,278);
      seam.addColorStop(0,'black');seam.addColorStop(1,'transparent');
      claw.fillStyle=seam;claw.fillRect(1265,188,220,95);
    }
    return {kind,body,hold,back,front,low,high,claw,edge:new Path2D(edge)};
  }

  function kick(ctx,part,col,x,y,rotation) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(rotation);
    ctx.drawImage(part.canvas,col*512-x,-y);
    ctx.restore();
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
  function legs(c,p,draw,kickAngle,pace) {
    const [x,y]=joints[p.kind].mouth;
    c.save();c.clip(p.edge);
    c.translate(x+draw*167,y);c.rotate((1-draw)*kickAngle);
    c.scale(1-draw*.21,1-draw*.72);c.translate(-x,-y);
    kick(c,p.low,1,x,y,-pace);
    kick(c,p.high,1,x,y,pace);
    c.restore();
  }

  // B2. Loop a tapering tentacle around the torso. Each half turn has
  // separate depth ordering, so the player's coat hides the far strands.
  function coil(c,x,y,angle,turn,wind,front) {
    c.save();
    c.translate(x,y);c.rotate(angle);
    c.lineCap='round';
    const path=new Path2D();
    if(!front) {
      const dx=751-x,dy=243-y;
      const u=dx*Math.cos(angle)+dy*Math.sin(angle);
      const v=dy*Math.cos(angle)-dx*Math.sin(angle);
      path.moveTo(u,v);
      path.bezierCurveTo(u-30,v+58,-106,71,57*Math.cos(turn),6*Math.sin(turn*.63));
    }
    const count=124;
    let last=false;
    for(let i=0;i<count*wind;i++) {
      const q=i/count, phase=turn+q*18.6;
      const show=(Math.sin(phase)>0)===front;
      const xx=Math.cos(phase)*(57-q*17), yy=q*174+6*Math.sin(phase*.63);
      if(show&&last)path.lineTo(xx,yy);
      else path.moveTo(xx,yy);
      last=show;
    }
    for(const [width,color,y] of [[20,'#201708',1],[16,'#766437',0],[11,'#a08a4f',-2],[4,'#d9c994',-4]]) {
      c.save();c.translate(0,y);c.strokeStyle=color;c.lineWidth=width;c.stroke(path);c.restore();
    }
    c.setLineDash([1,4]);c.lineCap='butt';c.lineWidth=13;
    c.strokeStyle='#41311175';c.stroke(path);
    c.restore();
  }
  function reel(c,p,t) {
    if(t>=3760) {
      const drop=strike(t,3760,360);
      pose(c,p,2,{tall:1-.14*drop+.04*Math.sin(t*.012),lean:.09*drop});
      return;
    }
    const wind=ramp(t,130,1320),swing=Math.sin(t*.006)*(1-ramp(t,1700,2450));
    const haul=ramp(t,1330,2280),tight=ramp(t,2250,2670);
    const crush=ramp(t,2690,2990)*.32+ramp(t,3080,3690)*.68;
    const turn=1.1+wind*2.4+.18*Math.sin(t*.014);
    const x=556+swing*36+haul*103+73*tight+197*crush;
    const y=209-120*wind+63*haul+12*Math.sin(t*.012)*(1-tight);
    const angle=swing*.29+haul*1.43+.12*tight;
    pose(c,p,1,{lean:.052*swing,tall:1+.054*Math.sin(t*.008)},()=>{
      c.save();if(t>1790)c.clip(p.edge);
      coil(c,x,y,angle,turn,wind,false);
      victim(c,x,y,angle,.86-crush*.24,-.52+.7*wind,.28-.2*wind,t);
      coil(c,x,y,angle,turn,wind,true);
      c.restore();
    });
  }

  // Archive. The long arm swings around the elbow. The hips lag behind
  // each reversal until the body folds sideways and the jaw snaps shut.
  function whip(c,p,t) {
    if(t<1780) {
      const yank=ramp(t,340,538)-ramp(t,550,865);
      const recoil=ramp(t,755,1040)-ramp(t,1100,1370);
      const snap=ramp(t,1400,1780);
      const arc=.38*yank-.47*recoil+.13*snap;
      pose(c,p,0,{lean:.11*recoil-.06*yank,tall:.91+.085*yank+.06*snap},()=>{
        c.save();c.translate(267+snap*33,190+12*snap);c.rotate(arc);c.translate(-267,-190);
        const lag=.36*Math.sin(t*.019)+.51*yank-.36*recoil+snap*.95;
        kick(c,p.back,0,143,203,lag-.12);
        kick(c,p.front,0,143,203,lag+.27);
        c.drawImage(p.hold.canvas,0,0);
        c.restore();
      });
    }else if(t<3020) {
      const bite=ramp(t,1880,2080)*.18+ramp(t,2190,2410)*.19+ramp(t,2490,2900)*.63;
      const roll=Math.sin(t*.018);
      pose(c,p,1,{lean:roll*.14,tall:1+.073*roll},()=>legs(c,p,bite,.38*roll,.25*Math.sin(t*.028)));
    }else {
      const hunch=ramp(t,3020,3190)-ramp(t,3300,4280);
      pose(c,p,2,{lean:.19*hunch,tall:1-.21*hunch+.05*strike(t,3300)*Math.sin(t*.044)});
    }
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

  // Exit. Compress, launch, then let the collar trace a ballistic arc
  // above the open jaws. The legs continue rotating after the catch.
  function toss(c,p,t) {
    if(t<970) {
      const dip=ramp(t,160,640), throwUp=ramp(t,655,970);
      pose(c,p,0,{tall:1-.25*dip+.34*throwUp,lean:-.072*throwUp},()=>{
        c.save();c.translate(265,201);c.rotate(.43*throwUp-.17*dip);c.translate(-265,-201);
        kick(c,p.back,0,135,222,.16*Math.sin(t*.013)+.58*throwUp);
        kick(c,p.front,0,135,222,-.25*Math.sin(t*.019)+.16*throwUp);
        c.drawImage(p.hold.canvas,0,0);c.restore();
      });
      return;
    }
    if(t<3180) {
      const u=Math.min(1,(t-970)/1260);
      const spring=ramp(t,1800,2200)-ramp(t,2240,2690);
      const drop=strike(t,2690,145);
      pose(c,p,1,{tall:.94+.07*spring-.16*drop,lift:83*spring,lean:-.12*spring},()=>{
        if(t<2260) {
          const progress=ramp(t,1010,2160);
          const x=549+106*u+42*ramp(t,2140,2250),y=3+117*u-622*u*(1-u);
          victim(c,x,y,.38+2.48*progress,.81,.46+.95*Math.sin(t*.014),.52,t);
        }else {
          const gulp=.22*ramp(t,2260,2460)+.78*ramp(t,2570,3060);
          legs(c,p,gulp,.31*(1-gulp),.21*Math.sin(t*.025));
        }
        dirt(c,t,2690,790,495,224);
      });
    }else {
      const land=strike(t,3180,250);
      pose(c,p,2,{tall:1-.23*land+.024*Math.sin(t*.008),lean:.04*land},()=>{
        dirt(c,t,3180,1295,496,234);
      });
    }
  }

  function warm(kind) {
    const img=preloadedImages[captureSheets[kind]];
    const human=preloadedImages[captureSheets.library];
    if(!img?.naturalWidth||!human?.naturalWidth)return false;
    if(!runner)runner=makeRunner(human);
    if(cache?.kind!==kind)cache=prepare(kind,img);
    return true;
  }
  const actions={basement:reel,library:whip,restaurant:rake,exit:toss};
  function draw(ctx,kind,ms,reduced) {
    if(!warm(kind))return;
    const cues=feedCues[kind];
    const t=reduced?cues.stills[cues.cuts.reduce((n,at)=>n+Number(ms>=at),0)]:ms;
    actions[kind](ctx,cache,t);
  }
  draw.warm=warm;
  return draw;
})();
