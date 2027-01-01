// Texture the moving parts from the original front, profile and back sheets.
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
    function project(v) {
      const [x,y,z]=yaw(v,angle);
      const k=focal/Math.max(.59*focal,focal-z);
      return {x:x*k,y:(eye-y)*k-eye,z,k};
    }
    function layer(depth,draw) {layers.push({depth,draw});}
    function finish() {
      layers.sort((a,b)=>a.depth-b.depth);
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
    function link(tex,a,b,r1,r2,bias=0,shade=false) {
      const u=project(a),v=project(b),dx=v.x-u.x,dy=v.y-u.y;
      const l=Math.hypot(dx,dy);
      const top=r1*u.k,bottom=r2*v.k;
      // Keep the rounded ends at full size when a forearm points at the
      // camera. Only the distance between their centres foreshortens.
      const width=Math.max(top,bottom)*2;
      const image=shade?tex.dark:tex.image;
      layer((u.z+v.z)*.5+bias,c=>{
        c.save();
        c.translate(u.x,u.y);
        c.rotate(Math.atan2(-dx,dy));
        const h=tex.image.height;
        c.drawImage(image,0,0,tex.image.width,tex.a,-width*.5,-top,width,top+.8);
        if(l>0)c.drawImage(image,0,tex.a,tex.image.width,h-tex.a-tex.b,
          -width*.5,-.6,width,l+1.2);
        c.drawImage(image,0,h-tex.b,tex.image.width,tex.b,-width*.5,l-.8,width,bottom+.8);
        c.restore();
      });
    }
    return {project,layer,finish,ground,piece,link,angle,ctx};
  }

  const specs={
    library:{
      patch:[147,116,40],
      // Source, centre, contour in source pixels, crop radius.
      face:[0,114,72,'M63 43Q64 -5 113 0Q153 4 154 65L167 143Q163 173 140 151L96 112Q63 92 63 43Z',96],
      profile:[1,94,51,'M50 64Q51 2 102 4Q149 4 129 55Q103 71 95 95L83 124L73 107L67 81Z',76],
      back:[2,164,42,'M127 63Q121 -3 160 0Q205 0 201 62L161 81Z',49],
      hand:[0,18,298,'M4 279L34 274L44 302L74 344L61 402H6L0 311Z',119],
      fist:[1,46,235,'M40 211L69 220L68 300L49 329L2 334L0 258Z',104],
      heel:[2,179,414,'M161 388H192L217 461L148 462Z',58],
      foot:[0,90,413,'M76 391H108L112 477L38 480L49 441Z',78],
      boot:[1,117,373,'M99 344H139L150 418H8L26 379Z',115],
      // source, start/end in atlas, start/end radii.
      chest:[2,161,97,161,188,57,41],
      neck:[1,159,68,106,69,31,19],
      upper:[0,67,114,29,195,20,11],
      lower:[1,149,149,59,215,14,9],
      thigh:[1,245,166,135,220,31,21],
      shin:[1,135,222,121,362,19,12],
      arm:[101,110,20,13,9],leg:[122,129,32,19,12],hip:44,shoulder:72
    },
    restaurant:{
      patch:[171,128,52],
      face:[0,251,117,'M158 105Q161 2 251 2Q340 6 347 102Q341 185 267 246Q167 201 158 105Z',136],
      profile:[1,111,80,'M53 67Q69 -2 111 2Q148 1 173 44L156 139Q133 178 81 165Z',106],
      back:[2,188,50,'M119 56Q133 -9 192 0Q243 6 256 55L225 84L164 95Z',89],
      hand:[0,79,242,'M46 217Q70 193 99 209L135 247L190 276L187 343H1V248Z',113],
      fist:[1,89,226,'M84 187L147 217L90 297H0V226Z',110],
      heel:[2,229,308,'M207 283H251L260 343H190Z',63],
      foot:[2,163,304,'M137 287L190 280L193 348H110L115 330Z',61],
      boot:[1,255,242,'M243 217L289 218L282 279H193L200 244Z',70],
      chest:[2,201,103,193,196,90,78],
      neck:[1,225,115,120,104,72,62],
      upper:[1,223,112,176,182,37,27],
      lower:[1,180,178,104,225,31,24],
      thigh:[2,154,196,144,259,36,26],
      shin:[2,144,249,166,306,25,16],
      arm:[108,123,37,27,24],leg:[82,81,39,27,16],hip:56,shoulder:83
    },
    exit:{
      patch:[157,90,71],
      face:[0,199,100,'M99 96Q108 1 184 1Q284 -4 303 87Q306 171 232 203Q144 222 113 152Z',116],
      profile:[1,123,84,'M58 51Q70 1 133 2L188 22L159 118Q129 174 81 150L68 142L74 96Z',102],
      back:[2,194,49,'M137 53Q153 -7 196 1Q245 5 252 62L192 84Z',74],
      hand:[0,37,304,'M6 286L64 277L102 311L98 383L35 397L0 351Z',108],
      fist:[1,79,207,'M6 209Q44 168 111 176L122 231L45 262L9 249Z',98],
      heel:[2,245,409,'M208 376H276L289 463H203Z',72],
      foot:[0,150,417,'M107 397H193L205 491H97Z',89],
      boot:[1,340,409,'M312 386L379 379L391 417L343 451H273V422Z',80],
      chest:[2,193,128,195,213,94,81],
      neck:[2,192,119,187,55,83,63],
      upper:[1,208,117,186,190,51,40],
      lower:[1,182,186,96,207,38,29],
      thigh:[1,246,245,274,311,48,42],
      shin:[1,284,321,340,398,43,34],
      arm:[103,111,52,40,31],leg:[108,105,48,43,33],hip:53,shoulder:90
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
    for(const key of ['face','profile','back','hand','fist','foot','boot','heel']) {
      const [i,x,y,path,r]=spec[key],c=makeSurface(2*r,2*r);
      c.translate(r-x,r-y);c.clip(new Path2D(path));c.drawImage(cells[i].image,0,0);
      if(['hand','foot','boot','heel','fist'].includes(key)) {
        const side=key==='fist';
        const edge=c.createLinearGradient(x+(side?r*.31:0),y-(side?0:r*.35),x,y);
        edge.addColorStop(0,'transparent');edge.addColorStop(1,'black');
        c.globalCompositeOperation='destination-in';c.fillStyle=edge;
        c.fillRect(x-r,y-r,2*r,2*r);
      }
      result[key]={...lit(c.canvas),x:r,y:r};
    }
    for(const key of ['chest','neck','upper','lower','thigh','shin']) {
      const [i,x,y,x2,y2,a,b]=spec[key],dx=x2-x,dy=y2-y;
      const half=Math.max(a,b),len=Math.round(Math.hypot(dx,dy)),height=a+b+len;
      const c=makeSurface(half*2,height);
      c.translate(half,a);
      c.beginPath();c.arc(0,0,a,pi,2*pi);
      c.quadraticCurveTo((a+b)*.51,len*.42,b,len);
      c.arc(0,len,b,0,pi);
      c.quadraticCurveTo(-(a+b)*.45,len*.54,-a,0);c.closePath();c.clip();
      const [tx,ty,sw]=spec.patch;
      c.drawImage(cells[2].image,tx,ty,sw,sw,-half,-a,2*half,height);
      c.save();c.rotate(Math.atan2(dx,dy));
      c.drawImage(cells[i].image,-x,-y);c.restore();
      const shade=c.createLinearGradient(-half,0,half,0);
      shade.addColorStop(0,'#07060861');shade.addColorStop(.38,'#ffeaca13');
      shade.addColorStop(.7,'#18110913');shade.addColorStop(1,'#09070869');
      c.fillStyle=shade;c.fillRect(-half,-a,2*half,height);
      result[key]={...lit(c.canvas),a,b};
    }
    if(portraits[kind].image)cached=result;
    return result;
  }

  // The face follows a rounded head. Project the existing portrait onto
  // its front arc, revealing the original profile at the trailing edge.
  // Cache by yaw so a turn never needs to resample the previous frame.
  function turnFace(r,angle) {
    const side=Math.sign(angle),bearing=Math.abs(angle);
    const crawler=r.kind==='restaurant',heavy=r.kind==='exit';
    const front=crawler?.85:heavy?.96:.9,profile=crawler?1.04:heavy?1.06:1.085;
    const j=Math.round(bearing*12);
    if(!j)return [r.face,front,1];
    if(j>=31)return [r.back,1.19,1];
    if(j>=15&&j<=22)return [r.profile,profile,-side];
    // Keep this cache on the single active rig, alongside its source crops.
    const key=j*side;
    const cache=r.turns??=new Map();
    if(cache.has(key))return cache.get(key);
    if(j>22){
      const back=ramp(j,22,31),z=1.19;
      const c=makeSurface(240,240);
      c.translate(120,120);
      c.save();
      c.scale(-side*profile,profile);
      c.globalAlpha=1-ramp(back,.41,1);
      c.drawImage(r.profile.image,-r.profile.x,-r.profile.y);
      c.restore();
      c.globalAlpha=ramp(back,0,.56);
      c.scale(z,z);
      c.drawImage(r.back.image,-r.back.x-side*9*(1-back),-r.back.y);
      const part=[{image:c.canvas,x:120,y:120},1,1];
      cache.set(key,part);
      return part;
    }
    const a=j/12;
    const radius=(heavy?105:crawler?96:54)*front;
    const depth=(heavy?68:crawler?57:42)*profile;
    const rx=Math.hypot(radius*cos(a),depth*sin(a));
    const w=2*Math.ceil(Math.max(radius,depth)+6),h=Math.ceil(2*r.face.y*front);
    const c=makeSurface(w,h),face=r.face,ear=r.profile;
    c.translate(w*.5,h*.5);
    c.save();
    c.globalAlpha=ramp(a,0,.56);
    c.scale(-side*profile,profile);
    c.drawImage(ear.image,-ear.x,-ear.y);
    c.restore();
    // The mouth recedes into the outline sooner than the high brow.
    const arc=a-(heavy?.24:crawler?.34:.115)*ramp(a,.42,1.04);
    const from=px=>{
      const theta=Math.asin(Math.max(-1,Math.min(1,px/rx)))-side*arc;
      return face.x+(radius/front)*sin(Math.max(-pi/2,Math.min(pi/2,theta)));
    };
    const ry=(heavy?97:crawler?105:72)*(1-.15*ramp(a,.43,1.22));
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

  // All joints below are in the actor's local coordinates. The gaze turns
  // independently from the collar, which turns independently from the hips.
  function figure(s,r,state) {
    const {pelvis,chest,head,feet,hands}=state;
    const {twist=0,hips=0,bank=0,tilt=0,gaze=0,effort=0}=state;
    const crawler=r.kind==='restaurant', heavy=r.kind==='exit';
    const view=s.angle, look=signedAngle(view+gaze), bearing=Math.abs(look);
    const [face,scale,flip]=turnFace(r,look);
    const girth=crawler?89:heavy?102:62;
    const bodyWidth=crawler?78:heavy?86:45;
    const [humerus,forearm,shoulder,elbow,wrist]=r.arm;
    const [femur,tibia,thigh,knee,shin]=r.leg;
    const nape=ramp(bearing,1.39,2.86);
    const crown=add(head,[0,(heavy?57:crawler?21:33)*nape,0]);
    const neck=mix(crown,chest,heavy?.48:.24);
    const reach=state.reach||0;
    s.link(r.chest,chest,pelvis,girth,bodyWidth);
    s.link(r.neck,chest,neck,crawler?75:heavy?85:29,crawler?68:heavy?67:22,1);
    s.piece(face,crown,tilt,scale*(1+effort*.044),flip,
      83-102*ramp(bearing,.59,2.53)+(state.faceBias||0));
    for(const side of [-1,1]) {
      const i=side<0?0:1;
      const foot=feet[i],hand=hands[i];
      const hip=add(pelvis,yaw([side*r.hip,-4,0],hips));
      const root=add(chest,yaw([side*r.shoulder,-side*r.shoulder*sin(bank),0],twist));
      const armFar=sin(view+twist)*side>.32;
      const legFar=sin(view+hips)*side>.42;
      const rise=foot[1], footZ=foot[2]-hip[2];
      const low=state.squat||0;
      const kneePoint=bend(hip,foot,femur,tibia,yaw([side*(crawler?1.25:heavy?.51:.16)+side*low,.1,1],hips));
      const armPole=state.poles?.[i]||[side*(crawler?.53:.48),crawler?.92:heavy?-.65:-.82,-1.02];
      const mid=bend(root,hand,humerus,forearm,yaw(armPole,twist));
      const grasp=state.grip?.[i]||0;
      const bias=hand[2]>chest[2]+50?21:0;
      const sideView=Math.abs(sin(view))>.67;
      const heel=sideView?r.boot:cos(view)<0?r.heel:r.foot;
      const movingFoot=state.footTurn?.[i]||0;
      const footScale=sideView?(heavy?1.12:crawler?.95:1.13):cos(view)<0?(crawler?.89:heavy?1.04:1.18):(heavy?.87:crawler?.91:.93);
      const footRoll=sideView?movingFoot*(sin(view)<0?1:-1):side*(.08+.05*footZ/110);
      const swing=hand[2]-root[2];
      const grip=sideView ||heavy&&grasp>.5;
      const claws=grip?r.fist:r.hand;
      const rotation=(state.claw?.[i]??0)+(sideView?-.3*sin(view):-.09*side);
      const recoil=state.clawScale?.[i]||1;
      const clawScale=(crawler?.84:heavy?.96:1)*recoil*(1+grasp*.12+reach*.26);
      const shoeZ=legFar?-16:5;
      s.ground(foot,heavy?61:46,14,.8*clamp01(1-(rise-27)/90));
      s.link(r.thigh,hip,kneePoint,thigh,knee,shoeZ,legFar);
      s.link(r.shin,kneePoint,foot,knee,shin,shoeZ+1,legFar);
      s.piece(heel,foot,footRoll,footScale,sideView?(sin(view)>0?-1:1):-side,shoeZ+4,legFar);
      const armZ=armFar?-26:6;
      s.link(r.upper,root,mid,shoulder,elbow,armZ,armFar);
      s.link(r.lower,mid,hand,elbow,wrist,armZ+2+bias,armFar&&swing<40);
      const flip=grip?(sideView?(sin(view)>0?-1:1):-side):-side;
      s.piece(claws,hand,rotation,clawScale,flip,armZ+5+bias+(state.clawBias?.[i]||0),
        armFar&&swing<20);
      if(crawler&&hand[1]<140)s.ground(hand,79,13,.63*clamp01((140-hand[1])/65));
    }
  }

  function stridePose(kind,step,run,rush,closing,grab,time,reaction,look,weight) {
    const heavy=kind==='exit',crawler=kind==='restaurant';
    const sway=sin(pi*step)*weight,wave=cos(pi*step)*weight;
    const beat=step%1,stance=(heavy?.59:.57)-run*(heavy?.18:.205);
    const load=sin(pi*clamp01(beat/.44))*weight,float=sin(pi*ramp(beat,.43,1))*weight;
    const air=run*float;
    const ready=sin(pi*clamp01(reaction/.27));
    const length=strideLength[kind]*1000*(run?1.17+.31*rush:1)*weight;
    const breath=sin(time*3.7);
    const rock=(heavy?18:12)*sway*(1-grab);
    const dip=(heavy?13:9)*load*(.53+run)+13*ready;
    const height=(crawler?139:heavy?212:263)-dip+air*(heavy?22:crawler?16:37);
    const drive=run*(1-closing*.5), roll=(.054+.11*run)*wave;
    const forward=crawler?178:heavy?43:45;
    const lean=run*(crawler?31:heavy?44:62)+closing*37;
    const pelvis=[rock,height,crawler?-132:-9];
    const lift=height+(crawler?65:heavy?124:101)-dip*.5-run*(crawler?18:29)-closing*(crawler?12:41)+2.7*breath;
    const chest=[rock*.55+9*wave,lift,pelvis[2]+forward+lean];
    const neck=crawler?78:heavy?52:64;
    const faceHeight=crawler?7:heavy?33:35;
    const head=add(chest,yaw([sway*4,faceHeight+ready*11+breath*3+grab*28,
      neck+19*closing+48*grab],look*.68));
    const state={pelvis,chest,head,feet:[],hands:[],footTurn:[],claw:[],grip:[],
      gaze:look,twist:-.24*wave*(1+drive),hips:.19*wave,
      bank:roll,tilt:(heavy?.07:.11)*sway-.18*ready+(crawler?.065:.04)*breath,
      effort:drive,reach:grab,squat:closing*(heavy?.36:.14)};
    for(const side of [-1,1]) {
      const cycle=(step*.5+(side>0?.5:0))%1;
      const f=clamp01((cycle-stance)/(1-stance)),lift=sin(pi*f)*weight;
      const z=length*(stance*.5-cycle+ramp(f,0,1));
      const ankle=heavy?46:crawler?27:48;
      const foot=[side*((crawler?77:heavy?66:43)+closing*27+lift*12),
        ankle+lift*(crawler?40:heavy?52:61)*(1+.63*run),z*(crawler?.78:heavy?.84:.96)-(crawler?124:0)];
      state.feet.push(foot);
      state.footTurn.push(lift*(.26+run*.46)+.2*load);
      const reach=side*wave;
      let hand;
      if(crawler) {
        const other=(cycle+.5)%1;
        const cross=clamp01((other-stance)/(1-stance));
        const rise=sin(pi*cross)*weight;
        hand=[side*(144+24*run+27*rise),72+rise*(63+run*49),
          151+.82*length*(stance*.5-other+ramp(cross,0,1))];
        state.claw.push(side*.1*rise);
      } else {
        const bend=(1+reach)*.5;
        hand=[chest[0]+side*((heavy?142:125)+21*wave*side+26*run),
          chest[1]-(heavy?166:183)+run*(15+87*bend)+(heavy?14:29)*bend+13*air,
          chest[2]+(heavy?76:98)*reach*(1+.64*run)+run*26];
        state.claw.push(side*(.18-.57*run*bend));
      }
      const seize=ramp(closing,side<0?.17:.37,1);
      const target=add(head,[side*(143-30*grab),-82+109*grab+side*9,155+32*grab]);
      state.hands.push(mix(hand,target,seize));
      state.grip.push(seize);
      state.claw[state.claw.length-1]+=side*.44*seize;
    }
    return state;
  }

  function walk(c,kind,step,run,rush,closing,grab,time,reaction,body,gaze,distance,weight=1) {
    const r=prepare(kind);if(!r)return false;
    const pose=stridePose(kind,step,run,rush,closing,grab,time,reaction,signedAngle(gaze-body),weight);
    const space=stage(c,body,251,Math.max(1050,distance*500));
    c.save();c.scale(1/500,1/500);
    figure(space,r,pose);
    space.finish();
    c.restore();
    return true;
  }
  return {prepare,stage,walk,figure,add,mix,bend,yaw};
})();
