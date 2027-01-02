// Everything from the crown to the gripping tips uses the original 1264 px B2 art.
window.drawBasementCrawl = (() => {
  const tau = Math.PI*2;
  const cache = new WeakMap();

  // Straighten the ribbed surface of each arm once, including its gold tip.
  // Rows are [height, left edge, right edge] in B_ntt.png. This also works
  // from file:// since there's no pixel readback from the image.
  function armSkin(source, rows) {
    const skin=makeSurface(96,384);
    const start=rows[0][0], step=(rows.at(-1)[0]-start)/384;
    for(let i=0,j=1;i<384;i++){
      const y=start+step*i;
      while(rows[j][0]<y) j++;
      const [y0,l0,r0]=rows[j-1], [y1,l1,r1]=rows[j];
      const t=(y-y0)/(y1-y0);
      const l=l0+(l1-l0)*t, r=r0+(r1-r0)*t;
      skin.drawImage(source,l*.5,y*.5,(r-l)*.5,step*.5,0,i,96,1);
    }
    const shade=skin.createLinearGradient(0,0,0,384);
    for(const [u,a] of [[0,.7],[.10,.09],[.22,0],[.34,.37],[.6,0],[1,.03]])
      shade.addColorStop(u,'rgba(23,17,3,'+a+')');
    skin.fillStyle=shade;
    skin.fillRect(0,0,96,384);
    skin.globalCompositeOperation='destination-in';
    const seam=skin.createLinearGradient(0,0,0,24);
    seam.addColorStop(0,'transparent');
    seam.addColorStop(1,'black');
    skin.fillStyle=seam;
    skin.fillRect(0,0,96,384);
    return skin.canvas;
  }

  // Reuse the pitted inner edges in the opening between the split shells.
  // The dark centre stays visible even in the closest attack pose.
  function throat(source) {
    const mouth=makeSurface(112,224);
    mouth.beginPath();
    mouth.ellipse(56,112,56,112,0,0,tau);
    mouth.clip();
    mouth.fillStyle='#090303';
    mouth.fillRect(0,0,112,224);
    mouth.drawImage(source,298,87,28,97,0,0,56,224);
    mouth.drawImage(source,340,87,28,97,56,0,56,224);
    mouth.globalCompositeOperation='multiply';
    mouth.fillStyle='#726133';
    mouth.fillRect(0,0,112,224);
    const dark=mouth.createRadialGradient(56,56,19,56,56,57);
    dark.addColorStop(0,'#090303');
    dark.addColorStop(.55,'#15060538');
    dark.addColorStop(1,'#090302');
    mouth.scale(1,2);
    mouth.fillStyle=dark;
    mouth.fillRect(0,0,112,112);
    const centre=mouth.createLinearGradient(29,0,83,0);
    centre.addColorStop(0,'transparent');
    centre.addColorStop(.5,'#060101');
    centre.addColorStop(1,'transparent');
    mouth.fillStyle=centre;
    mouth.fillRect(0,0,112,112);
    return mouth.canvas;
  }

  function separate(sprite) {
    if (cache.has(sprite)) return cache.get(sprite);
    const source = makeSurface(632,632);
    source.filter = 'saturate(.74) brightness(.86) contrast(1.1)';
    source.drawImage(sprite,0,0,632,632);
    function part(path) {
      const cut = makeSurface(632,632);
      cut.scale(.5,.5);
      cut.clip(new Path2D(path));
      cut.drawImage(source.canvas,0,0,1264,1264);
      return cut.canvas;
    }
    const parts = {
      throat:throat(source.canvas),
      abdomen:part('M549 389 Q651 297 752 384 C842 514 734 588 650 597 C551 586 459 515 549 389Z'),
      jawL:part('M666 157 Q630 275 651 399 C539 354 541 199 632 151 Q663 141 666 157Z'),
      jawR:part('M666 157 C694 121 783 202 742 313 Q717 377 651 399 Q670 263 666 157Z'),
      left:armSkin(source.canvas,[
        [412,548,610],[460,480,572],[500,438,546],[560,395,515],[620,352,490],
        [680,320,480],[740,289,463],[780,272,448],[840,250,417],[900,230,377],
        [960,208,328],[1020,186,272],[1080,159,215],[1140,128,156],[1160,118,133]
      ]),
      right:armSkin(source.canvas,[
        [410,668,731],[460,663,737],[520,675,752],[580,688,783],[640,702,820],
        [700,716,872],[760,723,920],[820,732,963],[880,752,998],[940,790,1026],
        [1000,845,1050],[1060,908,1076],[1120,986,1106],[1160,1045,1130],[1200,1126,1157]
      ])
    };
    const body=parts.abdomen.getContext('2d');
    body.globalCompositeOperation='source-atop';
    const shade=body.createRadialGradient(653,404,64,653,440,159);
    shade.addColorStop(0,'transparent');
    shade.addColorStop(.68,'#28160054');
    shade.addColorStop(1,'#100c04d9');
    body.fillStyle=shade;
    body.fillRect(475,343,365,265);
    // A soft rim of the existing mantle overlaps the proximal third of
    // the nearest roots. No rectangular outline around the jaw or the arms.
    const mantle=makeSurface(160,148);
    mantle.drawImage(parts.abdomen,246,159,160,148,0,0,160,148);
    const soft=mantle.createRadialGradient(80,73,15,80,73,66);
    soft.addColorStop(0,'#000');soft.addColorStop(.61,'#000b');
    soft.addColorStop(1,'#0000');
    mantle.globalCompositeOperation='destination-in';
    mantle.fillStyle=soft;mantle.fillRect(0,0,160,148);
    parts.mantle=mantle.canvas;
    cache.set(sprite,parts);
    return parts;
  }

  // A sloping shoulder, rounded knee, bowed shank and hooked tip. Project
  // the joints first, then wrap the original arm skin along the silhouette.
  const radius=[47,46,44,41,40,39,39,40,42,43,43,44,47,51,55,58,59,57,54,48,41,32,23,14,8,2];
  const texel=[0,12,24,34,43,50,56,62,69,76,83,92,105,122,140,161,181,204,226,248,271,294,317,340,363,384];
  function leg(ctx,skin,{root,knee,ankle,tip,size,depth,grab,side}) {
    const points=[root];
    function curve(cx,cy,end,count) {
      const p=points.at(-1);
      for(let i=1;i<=count;i++) {
        const t=i/count,s=1-t;
        points.push({x:s*s*p.x+2*s*t*cx+t*t*end.x,y:s*s*p.y+2*s*t*cy+t*t*end.y});
      }
    }
    const dx=ankle.x-knee.x,dy=ankle.y-knee.y;
    const bend=(knee.x-root.x)*.34;
    curve(root.x+bend,root.y+63,{x:knee.x-bend,y:knee.y+.34*(root.y-knee.y)},5);
    curve(knee.x,knee.y,{x:knee.x+dx*.31,y:knee.y+dy*.31},6);
    curve(ankle.x+.15*dx,ankle.y-.52*dy,ankle,9);
    curve(ankle.x+.10*dx,ankle.y+.49*(tip.y-ankle.y),tip,5);

    // Unfold out of the planted pose, then rake back around the camera.
    if(grab>0){
      const extend=ramp(grab,0,.48), lift=ramp(grab,.46,.84), close=ramp(grab,.71,1);
      for(let i=1;i<points.length;i++){
        const t=i/(points.length-1), s=1-t;
        const a=3*t*s*s, b=3*t*t*s, c=t*t*t;
        const x=a*(164+225*lift)+b*(495+161*lift-320*close)+c*(791-181*lift-513*close);
        const y=a*(-858+393*lift)+b*(-680-65*lift)+c*(-356-709*lift);
        points[i].x+=extend*(root.x*s*s*s+side*x-points[i].x);
        points[i].y+=extend*(root.y*s*s*s+y-points[i].y);
      }
    }
    // When a leg swings through profile its projected knee can double
    // back. Relax the centreline without moving the attachment or planted tip.
    let prev=points[0];
    for(let i=1;i<points.length-1;i++) {
      const b=points[i],c=points[i+1],w=i<12?.245:.17;
      points[i]={x:b.x+w*(prev.x+c.x-2*b.x),y:b.y+w*(prev.y+c.y-2*b.y)};
      prev=b;
    }
    const rim=[];
    for(let i=0;i<points.length;i++){
      const p=points[Math.max(i-1,0)], q=points[Math.min(i+1,points.length-1)];
      const x=q.y-p.y, y=p.x-q.x;
      const r=size*radius[i]/Math.max(.01,Math.hypot(x,y));
      rim.push({x:x*r,y:y*r});
    }
    ctx.save();
    ctx.beginPath();
    for(let i=0;i<points.length;i++) ctx.lineTo(points[i].x+rim[i].x,points[i].y+rim[i].y);
    for(let i=points.length-1;i>=0;i--) ctx.lineTo(points[i].x-rim[i].x,points[i].y-rim[i].y);
    ctx.closePath();
    // Use a round contour at sharp crests. A ribbon alone collapses if
    // its projected tangent reverses, e.g. a knee facing the camera.
    const crests=[];
    for(let i=2;i<17;i++){
      const p=points[i],a=rim[i-1],b=rim[i+1],r=size*radius[i];
      if(a.x*b.x+a.y*b.y>.73*r*r)continue;
      ctx.moveTo(p.x+r,p.y);
      ctx.arc(p.x,p.y,r,0,tau);
      crests.push(i);
    }
    ctx.clip();
    for(const i of crests) {
      const p=points[i],r=size*radius[i];
      ctx.drawImage(skin,0,texel[i]-14,96,28,p.x-r,p.y-r,r*2,r*2);
    }
    for(let i=0;i<points.length-1;i++) {
      const p=points[i],q=points[i+1];
      const x=q.x-p.x,y=q.y-p.y,d=Math.max(.01,Math.hypot(x,y));
      ctx.save();
      ctx.transform(y/d,-x/d,x/d,y/d,p.x,p.y);
      // The tips pass inches from the lens on a grab, so give their taper
      // additional texture samples only while the camera can resolve them.
      const n=grab>.5 && i>14 ? 4 : 1;
      const h=(texel[i+1]-texel[i])/n, step=d/n;
      for(let j=0;j<n;j++){
        const w=size*(Math.max(radius[i],radius[i+1])+(radius[i+1]-radius[i])*j/n)*1.035;
        const v=texel[i]+j*h;
        const overlap=Math.min(skin.height-v-h,(w*.43+2)*h/step);
        ctx.drawImage(skin,0,v,skin.width,h+overlap,-w,step*j-1,w*2,step*(1+overlap/h)+1);
      }
      ctx.restore();
    }
    if(depth<300) {
      ctx.fillStyle='#110e08';
      ctx.globalAlpha*=Math.min(.65,(300-depth)*.00065);
      ctx.fillRect(-1600,-1500,3200,2200);
    }
    ctx.restore();
  }

  // Foot x/z, raised knee x/z/height, thickness. The last, slender pair
  // are the former feelers, now probing the floor on the inside of the stride.
  // The diagonally opposed groups take turns supporting the animal. During
  // stance each tip moves backwards at walking speed before projection.
  const pairs=[
    [261,481,280,391,862,1.03],
    [601,136,462,144,1029,.84],
    [551,-248,463,-192,893,.76],
    [199,-486,209,-410,736,.68],
    [91,287,146,259,651,.42]
  ];
  function legs(phase,direction,reach,bob,rock,run,rush,thrust,weight) {
    const list=[], s=Math.sin(direction), c=Math.cos(direction);
    // The same longer stride used for footstep timing. Shortening stance
    // lets the legs gather under the body before they rake forwards again.
    const length=1.08*1140/.689*(run ? 1.17+.31*rush : 1)*weight;
    const stance=.52-.112*run;
    function project(x,z,height){
      const depth=z*c-x*s;
      return {x:(x*c+z*s)*(1+.00023*depth), y:-height+depth*(.155-height*.00019),depth};
    }
    for(const side of [-1,1]) for(let i=0;i<pairs.length;i++) {
      const [fx,fz,kx,kz,ky,size]=pairs[i];
      const opposite=(i%2===0)===(side>0);
      const cycle=(phase+(opposite ? .5 : 0)+i*(.028-.012*run))%1;
      const swing=clamp01((cycle-stance)/(1-stance));
      const lift=Math.sin(Math.PI*swing)*weight;
      const stride=length*(stance*.5-cycle+swing*swing*(3-2*swing));
      const grab=i===0 ? ramp(reach,side<0 ? .075 : .14,side<0 ? .96 : 1) : 0;
      const spread=fx*(1+run*.146);
      const tip=project(side*(spread-(82-141*run)*lift),fz+stride,lift*(199+127*run));
      const root=project(side*(63+i*4),fz*.13+thrust,714-bob-i*10);
      root.x+=rock;
      const knee=project(side*(kx+lift*55+run*104),kz+stride*.3+thrust,ky+lift*(124+88*run)-bob*.54);
      const ankle=project(side*(spread+62-lift*(38-66*run)),fz+stride*.86,267+lift*(158+109*run));
      list.push({pair:i,root,knee,ankle,tip,depth:knee.depth+270*grab,size:size*(1+.00038*knee.depth+grab*.55),side,grab,lift});
    }
    return list.sort((a,b)=>a.depth-b.depth);
  }

  return function drawBasementCrawl(ctx,sprite,phase,lunge,direction=0,headTurn=direction,run=0,rush=0,action=null,weight=1,roar=0,expression={}) {
    if(!sprite.naturalWidth) return;
    const parts=separate(sprite);
    const reach=clamp01(lunge),t=phase*tau;
    // Fold low on impact, spring forward off alternating diagonals, then
    // throw the shell out ahead of the abdomen. The eyes track the player.
    const {breath=0,voice=0,push=0,attack=0,tremor=0}=expression;
    const drive=Math.sin(2*t-.27);
    const thrust=run*(114-68*drive)*(1-reach)+48*roar+99*voice;
    const rock=Math.sin(t)*(31+run*29)*(1-reach)+(action?.x||0)+18*tremor+6*breath;
    const bob=(Math.cos(2*t+.45)*26-9+run*(122+88*drive))*(1-reach)+(action?.y||0)-68*roar-32*breath-83*push-46*attack;
    ctx.save();
    ctx.scale(1/1140,1/1140);
    const limbs=legs(phase,direction,action?0:reach,bob,rock,run,rush,thrust,action?.32:weight);
    let anchor;
    if(action?.lash) {
      const index=limbs.findIndex(arm=>arm.side<0&&arm.pair===0);
      const [{root}]=limbs.splice(index,1);
      anchor=[root.x/1140,root.y/1140];
    }
    for(const {tip,grab,lift,size} of limbs) {
      const contact=clamp01(1-grab*6)*clamp01(1-lift*1.85);
      if(contact>0) shadowAt(ctx,tip.x,tip.depth*.155,79*size,17*size,.88*contact);
    }
    const draw=limb=>leg(ctx,limb.side<0?parts.left:parts.right,limb);
    for(const limb of limbs) if(limb.depth<0) draw(limb);
    ctx.save();
    ctx.translate(rock+thrust*Math.sin(direction),-702+bob);
    ctx.scale(1.23+.08*Math.abs(Math.sin(direction))+.067*breath+.13*push,1.21+.034*breath);
    ctx.drawImage(parts.abdomen,-652,-455,1264,1264);
    ctx.restore();
    for(const limb of limbs) if(limb.depth>=0) draw(limb);

    ctx.save();
    ctx.translate(rock+thrust*Math.sin(direction),-699+bob);
    ctx.rotate(.075*Math.sin(t+.11));
    ctx.drawImage(parts.mantle,-180,-172,360,333);
    ctx.restore();

    ctx.translate(rock+thrust*Math.sin(direction)*1.18,-750+bob+run*32-8*roar);
    ctx.rotate((.068+.128*run)*Math.sin(t+.51)*(1-reach)+.11*Math.sin(headTurn-direction)+(action?.turn||0)+roar*.223+.076*tremor-.17*push);
    const size=1.17+.15*reach+.16*run+.096*roar+.078*attack+.059*push;
    ctx.scale(size,size);
    ctx.translate(Math.sin(headTurn)*43,0);
    const turned=typeof drawSquidAngle==='function' ? ramp(Math.abs(headTurn),.52,.82) : 0;
    const angled=turned && directionPose('basement',0);
    const gape=Math.min(.745,.017+.022*(1+breath)+.152*reach+
      run*(.10-.064*drive)*(1-reach)+(action?.open||0)+.093*roar+.574*voice+.037*tremor);
    if(!angled || turned<1){
      const width=25+174*gape;
      ctx.save();
      const lid=-222+86*gape;
      ctx.beginPath();
      ctx.moveTo(-width,lid-5);
      ctx.quadraticCurveTo(0,lid+80*gape,width,lid-5);
      ctx.lineTo(10,2);ctx.lineTo(-18,2);ctx.closePath();
      ctx.clip();
      ctx.fillStyle='#0a0603';ctx.fillRect(-width,-220,width*2,228);
      ctx.drawImage(parts.throat,5-width,-220,width*2,224);
      ctx.restore();
      for(const side of [-1,1]){
        ctx.save();ctx.rotate(side*gape);
        ctx.drawImage(side<0?parts.jawL:parts.jawR,-653,-390,1264,1264);
        if(gape>.163) {
          ctx.scale(side,1);
          ctx.globalAlpha*=ramp(gape,.163,.48);
          for(let i=0;i<6;i++) {
            const y=-184+23*i,x=side*(7-i*1.15);
            const length=15+7*Math.sin(1.5*i);
            ctx.fillStyle=i%2?'#736440':'#897955';
            ctx.beginPath();ctx.moveTo(x+3,y);
            ctx.quadraticCurveTo(x-12,y+3,x-length,y+18);
            ctx.quadraticCurveTo(x-6,y+10,x+4,y+11);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }
    if(angled) {
      ctx.globalAlpha*=turned;
      ctx.translate(0,-117);
      drawSquidAngle(ctx,headTurn,gape,parts.throat);
    }
    ctx.restore();
    return anchor;
  };
})();
