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
        'M510 0H659L707 139L692 183L643 226H510Z',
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
        'M511 0H621L698 93L735 106Q757 133 731 154L683 164L632 237H511Z',
        'M692 91Q726 114 684 163L741 155L750 124L728 95Z']
    }
  };

  let cache;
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
    return {kind,body,hold,back,front,low,high,edge:new Path2D(edge)};
  }

  function kick(ctx,part,col,x,y,rotation) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(rotation);
    ctx.drawImage(part.canvas,col*512-x,-y);
    ctx.restore();
  }
  function lift(ctx,rig,parts,t) {
    const [x,y]=rig.grip,[hx,hy]=rig.hip,[dx,angle,dy]=rig.pull;
    const swing=Math.sin(t*.016),pull=ramp(t,1010,1450);
    const jerk=.33*ramp(t,160,340)-.29*ramp(t,340,580)+pull;
    ctx.save();
    ctx.translate(x+dx*jerk,y+dy*pull+4*swing-11*(jerk-pull));
    ctx.rotate(angle*jerk+.029*swing);
    ctx.translate(-x,-y);
    const flutter=Math.sin(t*.021+.7)*.22;
    kick(ctx,parts.back,0,hx,hy,.065+flutter+.18*pull);
    kick(ctx,parts.front,0,hx,hy,-.09-flutter+.14*pull);
    ctx.drawImage(parts.hold.canvas,0,0);
    ctx.restore();
  }
  function swallow(ctx,rig,parts,t) {
    const [x,y]=rig.mouth;
    // Three separate contractions, with an independent kick between them.
    const draw=.13*ramp(t,1500,1750)+.17*ramp(t,1940,2160)+.7*ramp(t,2440,2980);
    const struggle=Math.sin(t*.024)+.28*Math.sin(t*.041);
    ctx.save();
    ctx.clip(parts.edge);
    ctx.translate(x+draw*161,y);
    ctx.rotate((1-draw)*.079*struggle);
    ctx.scale(1-draw*.25,1-draw*.68);
    ctx.translate(-x,-y);
    kick(ctx,parts.low,1,x,y,-.11*struggle);
    kick(ctx,parts.high,1,x,y,.14*struggle);
    ctx.restore();
  }
  function warm(kind) {
    const img=preloadedImages[captureSheets[kind]];
    if(!img?.naturalWidth)return false;
    if(cache?.kind!==kind)cache=prepare(kind,img);
    return true;
  }
  function draw(ctx,kind,ms,reduced) {
    if(!warm(kind))return;
    const col=ms<1450?0:ms<3010?1:2;
    const t=reduced?[340,1820,3600][col]:ms;
    const rig=joints[kind],[x,y]=rig.feet[col];
    const impact=(start,duration)=>t<start||reduced?0:Math.exp((start-t)/duration);
    const shudder=impact(1450,145)+impact(2010,130)+impact(2550,145)+impact(3010,215);
    const dip=ramp(t,3010,3230)-ramp(t,3230,3790);
    const stagger=reduced?0:.024*Math.sin(t*.011)+.062*shudder*Math.sin(t*.047)+.04*dip;
    const breath=reduced?0:.012*Math.sin(t*.006)+.025*shudder-.072*dip;
    ctx.save();
    ctx.transform(1/rig.height,0,stagger/rig.height,(1+breath)/rig.height,0,0);
    ctx.translate(-x,-y);
    ctx.drawImage(cache.body[col].canvas,col*512,0);
    if(col===0)lift(ctx,rig,cache,t);
    if(col===1)swallow(ctx,rig,cache,t);
    ctx.restore();
  }
  draw.warm=warm;
  return draw;
})();
