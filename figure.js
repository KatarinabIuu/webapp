// Use the original front, profile and back sheets for the face and grip poses.
// The rig operates in three axes: right, up and towards the observer.
// 500 units = one grid tile. Canvas draws only the final projected pieces.
const creatureRig=(()=>{
  const cos=Math.cos,sin=Math.sin,pi=Math.PI;
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const mul=(a,f)=>[a[0]*f,a[1]*f,a[2]*f];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const size=v=>Math.hypot(...v);
  const norm=a=>mul(a,1/Math.max(.001,size(a)));
  const mix=(a,b,f)=>add(a,mul(sub(b,a),f));
  function yaw([x,y,z],angle) {
    return [x*cos(angle)+z*sin(angle),y,z*cos(angle)-x*sin(angle)];
  }
  // Two bone solution. The pole is expressed in body space, so a knee
  // points forward even while its planted foot is behind the hips.
  function bend(a,b,length,other,pole) {
    const delta=sub(b,a),d=Math.max(.001,size(delta)),axis=mul(delta,1/d);
    const back=norm(sub(pole,mul(axis,dot(pole,axis))));
    const along=Math.max(.08*d,Math.min(d*.92,(d*d+length*length-other*other)/(2*d)));
    const out=Math.sqrt(Math.max(0,length*length-along*along));
    return add(add(a,mul(axis,along)),mul(back,out));
  }

  // A continuous, depth-sorted scene. Perspective and pitch are applied
  // to *joints*, never as a shear or vertical scale on the finished body.
  function stage(ctx,angle,eye,focal) {
    const layers=[];
    let surface;
    function skin(kind) {
      surface=creatureSkin(kind,{ctx,project});
      return surface.strand;
    }
    function project(v) {
      const [x,y,z]=yaw(v,angle);
      const k=focal/Math.max(.59*focal,focal-z);
      return {x:x*k,y:(eye-y)*k-eye,z,k};
    }
    function layer(depth,draw) {layers.push({depth,draw});}
    function finish() {
      layers.sort((a,b)=>a.depth-b.depth);
      if(surface)return surface.draw(layers);
      for(const entry of layers)entry.draw(ctx);
    }
    function ground(v,rx,ry,alpha=.74) {
      const p=project([v[0],0,v[2]]);
      shadowAt(ctx,p.x,p.y,p.k*rx,p.k*ry,alpha);
    }
    function piece(tex,p,rotation,scale=1,flip=1,bias=0,shade=false) {
      const pt=project(p);
      layer(pt.z+bias,c=>{
        c.save();
        c.translate(pt.x,pt.y);
        c.rotate(rotation);
        c.scale(pt.k*scale*flip,pt.k*scale);
        c.drawImage(shade?tex.dark:tex.image,-tex.x,-tex.y);
        c.restore();
      });
    }
    return {project,layer,finish,ground,piece,skin,angle,ctx};
  }

  const specs={
    library:{
      // Source, centre, contour in source pixels, crop radius.
      face:[0,114,72,'M63 43Q64 -5 113 0Q153 4 154 65L167 143Q163 173 140 151L96 112Q63 92 63 43Z',96],
      profile:[1,94,51,'M50 64Q51 2 102 4Q149 4 129 55Q103 71 95 95L83 124L73 107L67 81Z',76],
      back:[2,164,42,'M127 63Q121 -3 160 0Q205 0 201 62L161 81Z',49],
      hand:[0,18,298,'M4 279L34 274L44 302L74 344L61 402H6L0 311Z',119],
      fist:[1,46,235,'M40 211L69 220L68 300L49 329L2 334L0 258Z',104],
      // Two bone lengths followed by the root, joint and end radii.
      arm:[101,110,20,13,9],leg:[124,132,32,19,12],hip:44,shoulder:72
    },
    restaurant:{
      face:[0,251,117,'M158 105Q161 2 251 2Q340 6 347 102Q341 185 267 246Q167 201 158 105Z',136],
      profile:[1,111,80,'M53 67Q69 -2 111 2Q148 1 173 44L156 139Q133 178 81 165Z',106],
      back:[2,188,50,'M119 56Q133 -9 192 0Q243 6 256 55L225 84L164 95Z',89],
      hand:[0,79,242,'M46 217Q70 193 99 209L135 247L190 276L187 343H1V248Z',113],
      fist:[1,89,226,'M84 187L147 217L90 297H0V226Z',110],
      arm:[120,135,33,23,22],leg:[105,118,31,21,15],hip:56,shoulder:83
    },
    exit:{
      face:[0,199,100,'M99 96Q108 1 184 1Q284 -4 303 87Q306 171 232 203Q144 222 113 152Z',116],
      profile:[1,123,84,'M58 51Q70 1 133 2L188 22L159 118Q129 174 81 150L68 142L74 96Z',102],
      back:[2,194,49,'M137 53Q153 -7 196 1Q245 5 252 62L192 84Z',74],
      hand:[0,37,304,'M6 286L64 277L102 311L98 383L35 397L0 351Z',108],
      fist:[1,79,207,'M6 209Q44 168 111 176L122 231L45 262L9 249Z',98],
      arm:[103,111,52,40,31],leg:[112,115,48,43,33],hip:53,shoulder:90
    }
  };

  function lit(image) {
    const c=makeSurface(image.width,image.height);
    c.drawImage(image,0,0);
    c.globalCompositeOperation='source-atop';c.fillStyle='#0b090740';
    c.fillRect(0,0,image.width,image.height);
    return {image,dark:c.canvas};
  }
  let cached;
  function prepare(kind) {
    if(cached?.kind===kind)return cached;
    const cells=[walkingPose(kind),directionPose(kind,0),directionPose(kind,4)];
    if(!cells.every(Boolean))return null;
    const spec=specs[kind];
    const result={kind,...spec};
    for(const key of ['face','profile','back','hand','fist']) {
      const [i,x,y,path,r]=spec[key],c=makeSurface(2*r,2*r);
      c.translate(r-x,r-y);c.clip(new Path2D(path));c.drawImage(cells[i].image,0,0);
      if(key==='hand'||key==='fist') {
        const side=key==='fist';
        const edge=c.createLinearGradient(x+(side?r*.31:0),y-(side?0:r*.35),x,y);
        edge.addColorStop(0,'transparent');edge.addColorStop(1,'black');
        c.globalCompositeOperation='destination-in';c.fillStyle=edge;
        c.fillRect(x-r,y-r,2*r,2*r);
      }
      result[key]={...lit(c.canvas),x:r,y:r};
    }
    if(portraits[kind].image)cached=result;
    return result;
  }

  // The face follows a rounded head. Project the existing portrait onto
  // its front arc, revealing the original profile at the trailing edge.
  // Cache by yaw so a turn never needs to resample the previous frame.
  function turnFace(r,angle,gape) {
    const side=Math.sign(angle),bearing=Math.abs(angle);
    const crawler=r.kind==='restaurant',heavy=r.kind==='exit';
    const front=crawler?.85:heavy?.96:.9,profile=crawler?1.04:heavy?1.06:1.085;
    const j=Math.round(bearing*12);
    if(j>=31)return [r.back,1.19,1];
    const frame=Math.round((gape??.10)*20);
    if(!j)return [gape==null?r.face:jawRig.face(r,false,frame),front,1];
    if(j>=15&&j<=22)return [jawRig.face(r,true,frame),profile,-side];
    // Keep this cache on the single active rig, alongside its source crops.
    const key=(32*j+frame)*side;
    const cache=r.turns??=new Map();
    if(cache.has(key))return cache.get(key);
    if(cache.size>=36)cache.delete(cache.keys().next().value);
    const ear=jawRig.face(r,true,frame);
    if(j>22){
      const back=ramp(j,22,31),z=1.19;
      const c=makeSurface(316,316);
      c.translate(158,158);
      c.save();
      c.scale(-side*profile,profile);
      c.globalAlpha=1-ramp(back,.41,1);
      c.drawImage(ear.image,-ear.x,-ear.y);
      c.restore();
      c.globalAlpha=ramp(back,0,.56);
      c.scale(z,z);
      c.drawImage(r.back.image,-r.back.x-side*9*(1-back),-r.back.y);
      const part=[{image:c.canvas,x:158,y:158},1,1];
      cache.set(key,part);
      return part;
    }
    const a=j/12;
    const face=jawRig.face(r,false,frame);
    const extra=frame/20;
    const radius=(heavy?111+14*extra:crawler?103+41*extra:55+38*extra)*front;
    const depth=(heavy?68:crawler?57:42)*profile;
    const rx=Math.hypot(radius*cos(a),depth*sin(a));
    const w=2*Math.ceil(Math.max(radius,depth)+20),h=Math.ceil(2*face.y*front);
    const c=makeSurface(w,h);
    c.translate(w*.5,h*.5);
    c.save();
    c.globalAlpha=ramp(a,0,.56);
    if(!heavy&&!crawler) {
      // Use the skull, not the profile's second chin, behind the long jaw.
      c.beginPath();
      c.rect(-110,-100,220,108+123*ramp(a,.71,1.18));
      c.clip();
    }
    c.scale(-side*profile,profile);
    c.drawImage(ear.image,-ear.x,-ear.y);
    c.restore();
    // The mouth recedes into the outline sooner than the high brow.
    const arc=a-(heavy?.24:crawler?.34:.115)*ramp(a,.42,1.04);
    const from=px=>{
      const theta=Math.asin(Math.max(-1,Math.min(1,px/rx)))-side*arc;
      return face.x+(radius/front)*sin(Math.max(-pi/2,Math.min(pi/2,theta)));
    };
    const ry=(heavy?117+48*extra:crawler?130:87+44*extra)*(1-.15*ramp(a,.43,1.22));
    const margin=1+.25*(1-ramp(a,.03,.58));
    c.beginPath();c.ellipse(0,heavy?1:crawler?3:2,rx*margin,ry*margin,0,0,pi*2);c.clip();
    // Once the profile takes over, keep the silhouette opaque around
    // an open mouth. Never lay a translucent jaw over the corridor.
    if(j>=11)c.globalCompositeOperation='source-atop';
    c.globalAlpha=1-ramp(a,.835,1.25);
    for(let x=-w*.5;x<w*.5;x+=2) {
      const left=from(x),right=from(x+2);
      if(right>left+.001)c.drawImage(face.image,left,0,right-left,face.image.height,
        x,-face.y*front,2,face.image.height*front);
    }
    const part=[{image:c.canvas,x:w*.5,y:h*.5},1,1];
    cache.set(key,part);
    return part;
  }

  // Draw the sole, instep and toes in the same space as the ankle.
  // Flex around the ankle during the swing, keeping the sole flat in stance.
  function plant(curve,kind,side,id,ankle,a) {
    const big=kind==='exit',low=kind==='restaurant';
    const angle=(low?1.99:.12)*side;
    const sole=(x,y,z)=>add(ankle,yaw([side*x,y*cos(a)+z*sin(a),z*cos(a)-y*sin(a)],angle));
    if(big) {
      curve(id,[ankle,sole(0,-8,-4),sole(0,-10,24),sole(0,-17,49)],
        [31,34,34,27]);
      for(const x of [-20,0,20])curve(id,
        [sole(x,-28,-14),sole(x,-29,30),sole(x,-29,57-Math.abs(x)*.18)],[15,16,15]);
      return;
    }
    const f=low?.61:1;
    const ball=sole(0,-31*f,55*f);
    curve(id,[ankle,sole(0,-21*f,-4*f),sole(0,-26*f,22*f),ball],
      low?[16,14,13,12]:[12,18,16,15]);
    const count=low?3:5;
    for(let j=0;j<count;j++){
      const s=j/(count-1)-.5,x=s*(low?31:48);
      const len=(97-.9*j-22*s*s)*f;
      const r=low?8:7.8-.43*j;
      curve(id,[ball,sole(x*.85,-33*f,65*f),sole(x,-37*f,len-13),sole(x,-38*f,len)],
        [13,r*1.3,r,r*.78]);
    }
  }

  // Each row of fingers curls from the same palm. Project the knuckles
  // and tips separately so the silhouette also works nearly edge-on.
  function palm(curve,kind,side,id,wrist,roll,grip,reach,flex=0,fold=0) {
    const big=kind==='exit',low=kind==='restaurant';
    const size=1+.11*grip+(low?.12:.19)*reach;
    const yawAngle=side*(low?.06:-.14-.51*grip);
    const point=(x,y,z)=>{
      const p=side*x*cos(roll)+y*sin(roll),q=y*cos(roll)-side*x*sin(roll);
      return add(wrist,mul(yaw([p,q*cos(flex)+z*sin(flex),z*cos(flex)-q*sin(flex)],yawAngle),size));
    };
    if(low) {
      const centre=point(0,-19,28);
      curve(id,[wrist,centre,point(0,-31,40)],[27,31,24]);
      for(let j=0;j<4;j++){
        const x=(j-1.5)*30,f=1-Math.abs(j-1.5)*.21;
        const hinge=point(x*1.04,-25,64*f);
        curve(id,[centre,point(x*.79,-21,42*f),hinge],[19,17,14.8],j*11);
        curve(5+j,[hinge,point(x*1.19,-37,82*f),point(x*1.26,-54,90*f),
          point(x*1.23,-69,88*f-13*grip)],[14.7,11,7.2,2.8],j*8);
      }
    }else if(big) {
      const centre=point(1,-23,10);
      curve(id,[wrist,centre,point(1,-36,16)],[33,34,29]);
      for(let j=-1;j<=1;j++) {
        const x=j*24;
        curve(id,[centre,point(x,-38,27),point(x,-61+10*fold,40+5*fold),
          point(x-7,-78+27*fold,51+6*fold),point(x-19,-83+51*fold,44-15*grip+4*fold)],[21,15,14,12,7]);
      }
      curve(id,[centre,point(-29,-21,37),point(-43,-30,57),point(-46,-48,60)],
        [24,16,13,7]);
    }else {
      const centre=point(-3,-28,11);
      curve(id,[wrist,centre,point(-6,-40,14)],[11,16,13]);
      for(let j=-1;j<=1;j++) {
        const x=j*14,h=j===0?7:-6;
        curve(id,[centre,point(x-4,-42,16),point(x*1.26-10,-66+5*fold,27+11*fold),
          point(x*1.34-16,-83-h+31*fold,35+16*fold),
          point(x*1.37-29,-96-h+62*fold,39+grip*13+7*fold)],
          [9,6.6,6.3,4.7,1.6],j*13);
      }
      curve(id,[centre,point(-24,-28,17),point(-41,-38,29),point(-47,-56,43)],
        [11,8,6,1.8]);
    }
  }

  // A second pair of thoracic legs shares the torso's depth and material.
  // Their feet stay outboard of the foreclaws, even when those claws reach
  // up to seize the player. The small hook has its own keratin highlight.
  function middleLeg(s,strand,state,side,i) {
    const {pelvis,chest,twist=0,hips=0}=state;
    const thorax=mix(pelvis,chest,.56);
    const root=add(thorax,yaw([side*61,3,0],(hips+twist)*.5));
    const foot=state.middle[i];
    const rise=foot[1]-21;
    const knee=add(mix(root,foot,.61),[side*26,(root[1]-foot[1])*.61+48+rise*.4,-29]);
    const elbow=add(mix(root,knee,.42),[0,9,0]);
    const spur=add(mix(knee,foot,.64),[side*24,0,-6]);
    const claw=add(foot,[side*15,-12,10]);
    const id=9+i;
    strand(0,[thorax,root],[42,28],140);
    strand(id,[root,elbow,mix(elbow,knee,.78),knee,spur,foot,claw],
      [24,27,17,19,10,9,6],i*34);
    strand(5+i,[claw,add(foot,[side*24,-15,15]),add(foot,[side*24,-20,21])],[6,4,1.5],15);
    strand(id,[spur,add(spur,[side*16,19,-12])],[7,1],8);
    s.ground(foot,44,10,.72*clamp01(1-rise/44));
  }

  // All joints below are in the actor's local coordinates. The gaze turns
  // independently from the collar, which turns independently from the hips.
  function figure(s,r,state) {
    const {pelvis,chest,head,feet,hands}=state;
    const {twist=0,hips=0,bank=0,tilt=0,gaze=0,effort=0}=state;
    const crawler=r.kind==='restaurant', heavy=r.kind==='exit';
    const view=s.angle, look=signedAngle(view+gaze), bearing=Math.abs(look);
    const expression=state.expression||s.expression;
    const [face,scale,flip]=turnFace(r,look,expression?.gape);
    const girth=(crawler?85:heavy?92:58)*(1+(expression?.breath||0)*.044+(expression?.push||0)*.124);
    const bodyWidth=crawler?71:heavy?76:44;
    const [humerus,forearm,shoulder,elbow,wrist]=r.arm;
    const [femur,tibia,thigh,knee,shin]=r.leg;
    const nape=ramp(bearing,1.39,2.86);
    const crown=add(head,[0,(heavy?57:crawler?21:33)*nape,0]);
    const neck=mix(crown,chest,heavy?.40:.21);
    const reach=state.reach||0;
    const strand=s.skin(r.kind);
    const waist=add(mix(chest,pelvis,.61),[0,-6,heavy?18:-9]);
    strand(0,[chest,mix(chest,waist,.5),waist,pelvis],
      [girth,girth*.96,bodyWidth*(heavy?1.12:.93),bodyWidth]);
    strand(0,[chest,neck],[crawler?74:heavy?81:32,crawler?65:heavy?68:24],45);
    // Broad collar and hips connect both limbs through the trunk.
    const collar=add(chest,yaw([0,heavy?5:0,-12],twist));
    const seat=add(pelvis,yaw([0,-4,-8],hips));
    const jawDrop=expression?.push||0;
    const muzzle=add(crown,yaw([0,jawDrop*(crawler?3:11),jawDrop*(heavy?22:11)],gaze));
    s.piece(face,muzzle,tilt+(.022*(expression?.tremor||0)),scale*(1+effort*.044),flip,
      83-102*ramp(bearing,.59,2.53)+(state.faceBias||0));
    for(const side of [-1,1]) {
      const i=side<0?0:1;
      const foot=feet[i],hand=hands[i];
      const hip=add(pelvis,yaw([side*r.hip,-4-side*(state.hipRoll||0),0],hips));
      const root=add(chest,yaw([side*r.shoulder,-side*r.shoulder*sin(bank),0],twist));
      const rise=foot[1];
      const low=state.squat||0;
      const kneePole=crawler?[side*1.2,1.12,-.69]:[side*((heavy?.18:.09)+low),.1,1];
      const kneePoint=bend(hip,foot,femur,tibia,yaw(kneePole,hips));
      const armPole=state.poles?.[i]||[side*(crawler?.53:.48),crawler?.92:heavy?-.65:-.82,-1.02];
      const mid=bend(root,hand,humerus,forearm,yaw(armPole,twist));
      const grasp=state.grip?.[i]||0;
      const movingFoot=state.footTurn?.[i]||0;
      // Let the wrist follow the projected forearm. Ease into the old
      // authored pose for planted talons and a closed grip.
      const elbowScreen=s.project(mid),wristScreen=s.project(hand);
      const curl=Math.atan2(elbowScreen.x-wristScreen.x,
        Math.max(36,wristScreen.y-elbowScreen.y));
      const flex=crawler?clamp01((hand[1]-75)/54)*.18:heavy?.23:.32;
      const rotation=(state.claw?.[i]??0)-.09*side
        +curl*flex*(1-grasp);
      s.ground(add(foot,[0,0,crawler?13:heavy?19:26]),heavy?64:54,14,.8*clamp01(1-(rise-27)/90));
      const inner=add(mix(hip,kneePoint,.29),[0,0,6]);
      const calf=add(mix(kneePoint,foot,.34),[0,0,-5]);
      const id=3+i;
      strand(0,[seat,hip],[bodyWidth*.86,thigh*.94],90);
      strand(id,[hip,inner,mix(hip,kneePoint,.73),kneePoint,calf,mix(kneePoint,foot,.8),foot],
        [thigh*.91,thigh*.98,knee*1.08,knee*.9,knee*1.024,shin*.96,shin],i*13);
      plant(strand,r.kind,side,id,foot,movingFoot);
      if(crawler)middleLeg(s,strand,state,side,i);
      const delt=mix(root,mid,.185);
      strand(0,[collar,mix(collar,root,.69),root],[girth*.70,shoulder*1.155,shoulder*1.025],37);
      strand(1+i,[root,delt,mix(root,mid,.54),mid,mix(mid,hand,.26),mix(mid,hand,.79),hand],
        [shoulder,shoulder*1.02,shoulder*.88,elbow*.91,elbow*1.095,wrist*.91,wrist*1.16],i*19);
      if(state.clawBias) {
        // In the fixed shot each gripping hand must cover the actor at
        // the authored contact point, independently of camera depth.
        const armFar=sin(view+twist)*side>.32;
        const sideView=Math.abs(sin(view))>.67;
        const closed=sideView||heavy&&grasp>.5;
        const flip=sideView?(sin(view)>0?-1:1):-side;
        const bias=(armFar?-21:11)+wrist*.62+(hand[2]>chest[2]+50?21:0);
        const scale=(crawler?.84:heavy?.96:1)*(1+grasp*.12+reach*.26);
        s.piece(closed?r.fist:r.hand,hand,rotation,scale,flip,bias+state.clawBias[i],
          armFar&&hand[2]-root[2]<20);
      }else{
        palm(strand,r.kind,side,1+i,hand,rotation,grasp,reach,state.wristPitch?.[i],(state.fold||0)*(1-grasp));
      }
      if(crawler&&hand[1]<140)s.ground(hand,79,13,.63*clamp01((140-hand[1])/65));
    }
  }

  function stridePose(kind,step,run,rush,closing,grab,time,reaction,look,weight,expression) {
    const heavy=kind==='exit',crawler=kind==='restaurant';
    const gait=crawler?locomotion.insect(step,run,rush,weight):locomotion.human(kind,step,run,rush,weight);
    const {breath,push,voice,attack,tremor}=expression;
    const ready=noticePulse(reaction),drive=run*(1-closing*.5);
    const recoil=heavy?attack*61-push*40:crawler?attack*22-push*26:attack*45-push*24;
    const sway=crawler?gait.rock:gait.support;
    const bounce=crawler?-gait.load*(5+run*5):gait.bounce;
    const shift=(crawler?gait.rock*(15+6*run):gait.shift)*(1-grab);
    const height=(crawler?124-12*run+bounce:gait.height)-ready*13;
    const pelvis=[shift,height,crawler?-147:-9];
    const twist=crawler?-.115*sway:gait.twist;
    const hips=crawler?.09*sway:gait.hips;
    const bank=(crawler?.097:heavy?.073:.053)*sway+(heavy?-.046:crawler?.037:-.12)*push;
    // Hips carry the weight. The ribcage counter-rotates, and the eyes
    // retain part of their height as the knees compress on contact.
    const forward=crawler?183:heavy?38:34;
    const lean=run*(crawler?16:heavy?35:51)+closing*38+ready*(crawler?18:heavy?-21:-14);
    const chest=[shift*(crawler?-.72:.71)+(heavy?-6:crawler?8:-13)*push,
      height+(crawler?47:heavy?132:109)-run*(crawler?6:heavy?17:23)-closing*(crawler?8:40)
        +(heavy?9:7)*breath+ready*(crawler?28:heavy?32:24)+(crawler?24:heavy?27:18)*push+recoil*.29,
      pelvis[2]+forward+lean+(crawler?29:heavy?12:0)*push-recoil];
    const neck=crawler?87:heavy?52:64;
    const faceHeight=crawler?14:heavy?33:35;
    const head=add(chest,yaw([sway*(crawler?-7:4),faceHeight+ready*(crawler?18:heavy?12:26)
      +breath*3+grab*28-bounce*(crawler?.15:.4),neck+19*closing+48*grab+ready*(crawler?11:20)],look*.68));
    head[0]+=crawler?9*tremor:heavy?4*tremor:27*attack+7*tremor;
    head[1]+=crawler?26*attack-13*voice:heavy?21*attack+8*push:17*voice+6*tremor;
    head[2]+=crawler?26*voice+11*breath:heavy?25*voice:16*push+8*tremor;
    const state={pelvis,chest,head,expression,feet:[],middle:[],hands:[],poles:[],
      footTurn:[],wristPitch:[],claw:[],grip:[],gaze:look,twist,hips,bank,fold:.83*run,
      hipRoll:crawler?0:(heavy?6:4)*sway,
      tilt:(crawler?.108:heavy?.046:.054)*sway+(crawler?.19:heavy?-.095:-.27)*ready+(crawler?.065:.04)*breath,
      effort:drive+.75*ready,reach:grab,squat:closing*(heavy?.36:.14)};
    state.tilt+=crawler?.102*tremor-.19*push:heavy?.11*push-.19*attack:.42*attack-.31*push;
    const r=specs[kind];
    for(const side of [-1,1]) {
      const seize=ramp(closing,side<0?.17:.37,1);
      let hand,claw;
      if(crawler) {
        const front=gait.foot(0,side),middle=gait.foot(1,side),rear=gait.foot(2,side);
        state.feet.push(rear.point);
        state.middle.push(middle.point);
        state.footTurn.push(-rear.arc*.41);
        hand=front.point;
        state.poles.push([side*1.3,1.18,-.55]);
        claw=side*(.09+.17*front.arc);
      }else{
        const foot=gait.foot(side);
        foot.point[0]+=side*closing*19;
        state.feet.push(foot.point);
        state.footTurn.push(foot.angle);
        const arm=gait.arm(side,r.arm[0],r.arm[1]);
        const root=add(chest,yaw([side*r.shoulder,-side*r.shoulder*sin(bank),0],twist));
        hand=add(root,yaw(arm.wrist,twist));
        state.poles.push(mix(arm.elbow,[side*59,-81,-107],seize));
        state.wristPitch.push(arm.flex*(1-seize));
        claw=side*(.13-.22*run);
        hand[0]+=side*((heavy?26:43)*push+6*breath);
        hand[1]+=(heavy?24:9)*attack+10*tremor;
        hand[2]-=(heavy?35:13)*push;
      }
      hand[0]+=side*ready*(crawler?16:heavy?24:39);
      hand[1]+=ready*(crawler?17:heavy?31:46);
      hand[2]+=ready*(crawler?19:heavy?39:22);
      const target=add(head,[side*(143-30*grab),-82+109*grab+side*9,155+32*grab]);
      if(crawler)target[1]=Math.max(target[1],98+37*grab);
      state.hands.push(mix(hand,target,seize));
      state.grip.push(seize);
      state.claw.push(claw+side*.44*seize);
    }
    return state;
  }

  function walk(c,kind,step,run,rush,closing,grab,time,reaction,body,gaze,distance,weight=1,expression=vocalPose(kind,time)) {
    const r=prepare(kind);if(!r)return false;
    const pose=stridePose(kind,step,run,rush,closing,grab,time,reaction,signedAngle(gaze-body),weight,expression);
    const space=stage(c,body,251,Math.max(1050,distance*500));
    c.save();c.scale(1/500,1/500);
    figure(space,r,pose);
    space.finish();
    c.restore();
    return true;
  }
  return {prepare,stage,walk,figure,add,mix,bend,yaw};
})();
