// Reuse the painted lettering, dials, drawers and wear from the original
// art as texture regions. Panels that can be seen edge-on have their own
// thickness. All coordinates here are local to the footprint in furniture.js.
const propMaterials=(()=>{
  const cache=new Map();
  function rgb(hex) {
    const n=parseInt(hex,16);
    return (0xff000000|(n>>16)|(n&0xff00)|((n&255)<<16))>>>0;
  }
  // Repeating grain and chipped enamel for the newly exposed edges and backs.
  function surface(ink,grain=false) {
    if(cache.has(ink))return cache.get(ink);
    const c=rgb(ink),tex=new Uint32Array(256*256);
    let seed=c;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216;
    for(let y=0;y<256;y++) {
      const stripe=rand()*16,band=grain?13*Math.sin(y*.44)+8*Math.sin(y*.085):0;
      for(let x=0;x<256;x++) {
        const swirl=grain?14*Math.sin(y*1.7+Math.sin(x*.027+y*.163)*4):0;
        let k=Math.min(256,206+rand()*25+stripe+swirl+band)|0;
        if(rand()<.006)k-=54;
        tex[y*256+x]=tint(c,k);
      }
    }
    const mat={tex};
    cache.set(ink,mat);
    return mat;
  }
  // Pool of amber light underneath the desk lamp, anchored to the grain.
  function lamplit(wood) {
    if(cache.has('lamp'))return cache.get('lamp');
    const tex=new Uint32Array(wood.tex);
    for(let y=0;y<91;y++)for(let x=0;x<196;x++) {
      const a=Math.exp(-(((x-55)/70)**2+((y-35)/45)**2));
      const c=tex[y*256+x];
      const r=Math.min(255,(c&255)+a*86),g=Math.min(255,(c>>8&255)+a*65);
      tex[y*256+x]=0xff000000|r|(g<<8)|((c>>16&255)+a*26<<16);
    }
    const mat={tex,glow:true};cache.set('lamp',mat);
    return mat;
  }
  function shade() {
    if(cache.has('shade'))return cache.get('shade');
    const tex=new Uint32Array(65536);
    for(let y=0;y<256;y++) for(let x=0;x<256;x++) {
      const u=Math.max(0,Math.abs(x-127.5)-66),v=Math.max(0,Math.abs(y-127.5)-46);
      const edge=Math.max(0,1-Math.hypot(u/61,v/81));
      tex[y*256+x]=(142*edge*edge*(3-2*edge))<<24;
    }
    const mat={tex,shadow:true};
    cache.set('shade',mat);
    return mat;
  }
  return {rgb,surface,shade,lamplit};
})();

function buildProp(item,active,skins) {
  const {body:b,dx,dy,kind,label}=item,faces=[];
  const {surface,rgb}=propMaterials;
  const key=kind+':'+label+':'+active;
  function art(u,v,w,h,glow=false) {
    if(!skins.has(key))skins.set(key,fieldTexture(makeFixture(kind,label,active)));
    return {tex:skins.get(key),u,v,w,h,glow};
  }
  function vertex([x,y,z],u,v) {
    const offset=(x-128)/256,deep=z*b.length/(256*b.depth);
    return {x:b.ox+dy*offset+dx*deep,y:b.oy-dx*offset+dy*deep,h:1-y/256,u,v};
  }
  function face(points,mat,brightness=1) {
    const brush=typeof mat==='string'?{color:rgb(mat)}:mat;
    const {tex,color=0,glow=false,shadow=false}=brush;
    const u=brush.u??0,v=brush.v??0;
    const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
    const w=brush.w??(shadow?256:len(points[0],points[1]));
    const h=brush.h??(shadow?256:len(points[0],points.at(-1)));
    const vertices=points.map((p,i)=>vertex(p,u+(i===1||i===2?w:0),v+(i>=2?h:0)));
    const [p,q,r]=vertices;
    const ax=q.x-p.x,ay=q.y-p.y,az=q.h-p.h,bx=r.x-p.x,by=r.y-p.y,bz=r.h-p.h;
    const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
    const k=nx*p.x+ny*p.y+nz*p.h;
    faces.push({vertices,nx,ny,nz,k,tex,color,glow,shadow,brightness});
  }
  function front(x,y,w,h,z,mat,br=1) {
    face([[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]],mat,br);
  }
  function top(x,y,w,z0,z1,mat,br=1.13) {
    face([[x,y,z0],[x+w,y,z0],[x+w,y,z1],[x,y,z1]],mat,br);
  }
  function box(x,y,w,h,z0,z1,mat,panel=mat,lid=mat) {
    const r=x+w,t=y+h;
    front(x,y,w,h,z1,panel);
    top(x,y,w,z0,z1,lid);
    face([[r,y,z1],[r,y,z0],[r,t,z0],[r,t,z1]],mat,.79);
    face([[x,y,z0],[x,y,z1],[x,t,z1],[x,t,z0]],mat,.68);
    face([[r,y,z0],[x,y,z0],[x,t,z0],[r,t,z0]],mat,.76);
    face([[x,t,z1],[r,t,z1],[r,t,z0],[x,t,z0]],mat,.44);
  }
  // Elliptic rings can change radius and height independently. Their
  // inward-facing counterparts form a real recess in the sink and cup.
  function ring(x,z,y,rx,rz,y2,rx2,rz2,mat,cap=false,segments=12) {
    const point=(a,h,w,d)=>[x+w*Math.cos(a),h,z+d*Math.sin(a)];
    const step=Math.PI*2/segments;
    for(let i=0;i<segments;i++) {
      const a=i*step,n=a+step;
      const p=point(a,y,rx,rz),q=point(n,y,rx,rz);
      const shade=y===y2?1.12:.72+.29*Math.cos(a+step*.5-.72);
      const edge=[q,p,point(a,y2,rx2,rz2),point(n,y2,rx2,rz2)];
      if(y2===y&&rx2<rx)edge.reverse();
      face(edge,mat,shade);
      if(cap)face([[x,y,z],p,q],cap,1.1);
    }
  }
  const steel=surface('768879'),green=surface('547061'),dark=surface('363f38');
  const wood=surface('a47044',true),oak=surface('795033',true),stain=surface('543422',true);
  const metal=surface('a1a28f'),red=surface('b53822'),china=surface('e0dfcd');
  const black='131716',brass='bc9954',chrome='c4c5ac',edge='7a7965';
  const shade=propMaterials.shade();
  function shadow(x,w,back,depth,y=255.94) {
    top(x-w*.17,y,w*1.34,back-depth*.23,back+depth*1.32,shade);
  }
  function tape(x,y,z,w=32) {
    for(const d of [0,9]) {
      const v=y+d;
      face([[x,v,z],[x+w,v-6,z],[x+w-2,v,z],[x+1,v+6,z]],'ffc550');
      face([[x+2,v,z+.15],[x+w-2,v-6,z+.15],[x+w-4,v-5,z+.15],[x+3,v+1,z+.15]],'ffedac');
    }
  }
  function handle(x,y,z,w) {
    for(const s of [x,x+w-4])box(s,y,4,5,z,z+6,edge);
    box(x,y,w,4,z+4,z+8,edge,chrome);
    top(x,y-.1,w,z+4,z+8,'f8f6d5');
    front(x,y+2,w,1.8,z+8.1,'77725b');
    front(x+1,y,w-2,1,z+8.1,'f1e8bc');
  }
  function foot(x,z,w,deep) {
    shadow(x,w,z,deep);
    box(x,245,w,11,z,z+deep,black);
  }
  function ventSide(x,y,z,count,width,side) {
    for(let i=0;i<count;i++) {
      const t=y+i*5,lo=side?z+width:z,hi=side?z:z+width;
      face([[x,t,lo],[x,t,hi],[x,t+3,hi],[x,t+3,lo]],'151e18');
      face([[x,t-1,lo],[x,t-1,hi],[x,t,hi],[x,t,lo]],'a39e80',.8);
    }
  }
  const half=b.width/2,l=128-half;
  if(['door','keypad','exit','mirror','breaker','panel','fire'].includes(kind)) {
    const base=kind==='mirror'?28:kind==='fire'?49:kind==='breaker'||kind==='panel'?44:25;
    front(l-28,base,b.width+56,Math.min(256-base,kind==='mirror'?180:190),.3,shade);
  }
  if(!['panel','breaker','fire'].includes(kind))shadow(l,b.width,0,b.depth);
  if(kind==='hideLocker') {
    // A hollow carcass, visible shelves, and a partly open hinged leaf.
    // The hinge line stays put while its free edge projects into the aisle.
    foot(79,4,98,51);
    box(74,36,108,212,1,6,dark,black);
    for(const x of [74,174])box(x,35,8,213,0,61,green,steel);
    for(const y of [36,239])box(74,y,108,9,2,61,green,steel);
    for(const y of [66,218])box(82,y,92,4,5,55,dark,green);
    box(72,32,112,7,0,64,steel,art(70,32,112,7));
    box(74,240,108,7,58,63,green);
    for(const side of [0,1]) {
      ventSide(side?182.15:73.85,62,13,4,34,side);
      ventSide(side?182.15:73.85,204,13,4,34,side);
      const u=side?57:4,v=61-u,x=side?182.2:73.8;
      const strip=(y,z,t,h,ink)=>face([[x,y,z],[x,y,t],[x,y+h,t],[x,y+h,z]],ink,.78);
      for(const z of [u,v]) {
        const t=z+(side?-1:1);
        strip(42,z,t,194,'182e27');
        strip(42,t,t+(side?-1:1),194,'81927f');
      }
      for(const y of [43,234])strip(y,u,v,1.5,'344237');
      // Frayed ends of the yellow tape wrap onto the flank.
      const a=side?61:43,c=104-a;
      for(const y of [136,145])face([[x,y,a],[x,y-3,c],[x,y+2,c],[x,y+5,a]],'f2b451',.93);
    }
    // The back has rolled edges, a recessed panel and an inventory stamp.
    for(const x of [81,171])box(x,42,3,197,.1,1.1,steel);
    box(89,57,29,13,.25,1.25,metal);
    for(let i=0;i<10;i++)box(92+i*2.3,59,1+i%3*.3,7,.1,.4,dark);
    for(const y of [51,221])box(89,y,74,2,.1,1.1,steel);
    const door=(u,v,t=0)=>[81+u-.29*t,v,62+u*.295+t];
    const p=door(0,42),q=door(84,42),r=door(84,239),s=door(0,239);
    face([p,q,r,s],art(79,43,69,196));
    face([q,door(84,42,-4),door(84,239,-4),r],dark);
    face([door(0,42,-4),door(84,42,-4),q,p],metal);
    face([door(84,42,-4),door(0,42,-4),door(0,239,-4),door(84,239,-4)],green,.53);
    for(const y of [63,201])box(76,y,7,17,59,65,metal,art(73,y,8,17));
    for(const y of [81,92,103,193,199,205,211]) {
      face([door(13,y,.8),door(71,y,.8),door(71,y+2,3),door(13,y+2,3)],steel);
    }
    box(133,133,6,30,77,86,edge,chrome);
    for(const y of [134,158])box(133,y,9,4,75,84,edge);
  } else if(kind==='hideDesk') {
    // A clear opening runs all the way through under the top. No painted
    // floor or fake shadow on the far side of the desk.
    for(const z of [6,69]) {
      shadow(25,18,z,16);
      box(25,182,18,74,z,z+16,oak,art(25,182,18,74));
      box(24,250,20,6,z-1,z+17,stain);
      box(43,182,135,11,z+2,z+12,stain,art(43,181,135,11));
    }
    box(27,188,10,16,21,70,oak);
    foot(182,9,45,72);
    box(178,181,53,71,5,81,oak,stain);
    for(const z of [10,72])box(230,185,2,62,z,z+4,stain);
    for(const y of [185,243])box(230,y,2,4,12,74,stain);
    for(const y of [184,206,228]) {
      box(181,y,47,20,79,85,oak,art(181,y,47,20));
      handle(196,y+7,85,18);
    }
    box(16,174,224,10,0,94,oak,art(16,174,224,10),wood);
    top(17,173.9,222,90,93,'c29361');
    shadow(45,54,9,42,173.9);
    for(let i=0;i<3;i++) {
      const y=147+i*9;
      box(45,y,54,9,9,51,dark,art(48,135+9*i,53,9),metal);
      box(50,y+1,44,5,13,52,edge,art(51,136+9*i,47,5));
    }
    top(49,146.9,44,13,48,'c2b596');
    for(let i=0;i<5;i++)top(54,146.7,27-i*2,20+i*4,21+i*4,edge);
    shadow(108,23,45,23,173.9);
    ring(121,56,153,10,10,174,9,9,china,'e7dfc8');
    ring(121,56,152.8,8.1,8.1,153,8,8,stain,'3b2314');
    for(const y of [156,166])box(106,y,8,3,54,57,china);
    box(104,157,3,10,54,57,china);
    ring(150,48,173.85,13,13,173.85,11,11,oak);
    tape(185,188,85.3,29);
    for(const z of [51,62])face([[178,173.7,z],[212,173.7,z-8],[211,173.7,z-2],[180,173.7,z+6]],'ffc54d');
  } else if(kind==='log'||kind==='book') {
    const log=kind==='log';
    for(const x of [40,199])for(const z of [5,68]) {
      shadow(x,17,z,17);
      box(x,182,17,74,z,z+17,oak,art(x,182,17,74));
      box(x-1,247,19,9,z-1,z+18,stain);
    }
    box(43,181,170,26,8,78,oak,stain);
    box(30,178,196,10,0,91,oak,art(30,182,196,8),propMaterials.lamplit(wood));
    top(31,177.94,194,87,90,'cc9358');
    for(const x of [55,129]) {
      box(x,188,72,19,78,83,oak,art(x,188,72,19));
      handle(x+26,195,83,20);
    }
    for(let i=0;i<3;i++) {
      const x=172+2*i,y=171-7*i;
      box(x,y,31,7,6,44,stain,art(x,157-i*6,31,7),[oak,green,oak][i]);
    }
    shadow(54,43,7,37,177.94);
    ring(75,26,172,20,16,178,23,18,brass,'85562c');
    ring(75,26,107,3.5,3.5,173,3.5,3.5,metal,brass,8);
    ring(75,26,103,5,5,108,5,5,brass,brass,8);
    const hood=log?'dea554':'559162';
    ring(75,26,106,16,12,111,25,17,hood,hood);
    ring(75,26,111,25,17,122,31,21,hood);
    ring(75,26,122,31,21,125,31,21,brass,'fff6bd');
    ring(75,26,124,25,17,129,15,12,'fff4ad','ffffce');
    box(100,121,1,23,26,27,brass);
    box(99,142,3,4,25,28,brass);
    const x=log?107:91,w=log?58:86;
    shadow(x,w,38,48,177.95);
    box(x-1,175,w+2,3,36,87,stain,'633319');
    box(x,172.9,w,2.1,37,86,stain,'d0af73');
    if(log) {
      face([[x+2,153,38],[x+w-2,153,38],[x+w-2,172,84],[x+2,172,84]],art(117,143,37,34,true));
      face([[x+w-2,153,38],[x+2,153,38],[x+2,173,38],[x+w-2,173,38]],oak);
      front(x+2,172,w-4,1.3,84,'c38e49');
      face([[x+w-2,172,84],[x+w-2,153,38],[x+w-2,173,38],[x+w-2,173,84]],'dbbb85');
      face([[x+2,153,38],[x+2,172,84],[x+2,173,84],[x+2,173,38]],'dbbb85');
      for(let i=0;i<7;i++)box(x-1,152+i*2.6,7,2,39+i*6,42+i*6,black);
    } else {
      const fold=[170,165,163,163,168,163,163,165,170];
      for(let j=0;j<8;j++) {
        const a=fold[j],t=fold[j+1],l=x+j*w/8,r=l+w/8;
        face([[l,a-9,38],[r,t-9,38],[r,t,85],[l,a,85]],art(95+j*10,154,10,22,true));
        face([[l,a,85],[r,t,85],[r,173,85],[l,173,85]],j<4?'f8d986':'dfb672');
        face([[l,a+2,85.1],[r,t+2,85.1],[r,t+3,85.1],[l,a+3,85.1]],'be9053');
        face([[r,t-9,38],[l,a-9,38],[l,173,38],[r,173,38]],'be9053');
      }
      face([[x,161,38],[x,170,85],[x,173,85],[x,173,38]],'d2b47a');
      face([[x+w,170,85],[x+w,161,38],[x+w,173,38],[x+w,173,85]],'d2b47a');
    }
    const marker=log?151:132;
    face([[marker,167,78],[marker+5,167,78],[marker+5,178,92],[marker,178,92]],'a82216');
    front(marker,178,5,16,92,'bc2c16');
  } else if(kind==='shelf') {
    box(43,38,170,218,0,12,stain,'1e1610');
    for(const x of [43,204])box(x,39,9,217,4,51,oak,wood);
    for(let i=0;i<5;i++) {
      const y=46+i*40;
      box(50,y+38,156,4,9,52,oak,art(49,y+38,158,3));
      for(let x=52;x<204;x+=19) {
        const z=40+(x*7+3*i)%8;
        if(i===4 && x>=71 && x<147)continue;
        box(x,y+1,19,37,12,z,stain,art(x,y+1,19,37));
      }
      if(i===4) {
        front(71,y,10,38,42,art(71,y,10,38));
        front(135,y,12,38,42,art(135,y,12,38));
      }
    }
    box(38,30,180,14,0,56,oak,art(38,30,180,14));
    box(40,248,176,8,0,55,stain,art(40,248,176,8));
    if(!active) {
      box(96,207,20,37,20,56,black,'191b17','ddd0a3');
      for(const y of [210,213,237,240])front(97,y,18,1,56.2,'f5cf77');
      face([[106,216,56.3],[113,225,56.3],[106,233,56.3],[99,225,56.3]],'ffda81');
      front(109,241,5,13,56.4,'ec3819');
    }
  } else if(kind==='locker') {
    for(const x of [43,99,155]) {
      foot(x+4,4,48,56);
      box(x,62,58,186,0,61,steel,green);
      box(x+3,66,52,177,61,65,green,art(x+3,66,52,177));
      box(x+39,138,12,37,65,68,metal,art(x+39,138,12,37));
      box(x+42,141,6,14,68,72,metal,art(x+42,141,6,14));
      if(x===99&&!active) {
        box(106,135,32,32,65,70,dark,art(106,135,32,32));
        box(114,143,16,16,70,74,metal,art(114,143,16,16));
      }
      for(const y of [78,208])for(let i=0;i<5;i++)
        box(x+12,y+5*i,34,2,65,67,dark,art(x+12,y+5*i,34,2));
    }
    for(const side of [0,1])ventSide(side?213.1:42.9,84,14,5,33,side);
  } else if(kind==='vendor') {
    foot(65,8,126,70);
    box(59,58,138,193,0,83,red,art(59,58,138,193));
    box(65,64,126,27,83,90,metal,art(65,64,126,27,true));
    box(66,94,98,104,83,84,dark,art(66,94,98,104,true));
    for(const x of [66,160])box(x,94,4,104,84,90,red,art(x,94,4,104));
    for(const y of [94,194])box(66,y,98,4,84,90,red,art(66,y,98,4));
    for(const y of [119,151,183])box(70,y,90,9,84,88,dark,art(70,y,90,9));
    box(167,104,23,80,83,90,dark,art(167,104,23,80));
    box(169,128,19,8,90,94,metal,art(169,128,19,8));
    box(80,205,96,31,83,85,dark,art(80,205,96,31));
    for(const y of [205,232])box(80,y,96,5,85,92,dark);
    if(!active)face([[112,216,86],[141,216,86],[140,244,96],[112,244,96]],art(112,216,29,28));
    for(const side of [0,1]) {
      const x=side?197.1:58.9;
      ventSide(x,203,11,7,60,side);
      const u=side?82:0,v=82-u;
      for(const y of [78,90])face([[x,y,u],[x,y,v],[x,y+5,v],[x,y+5,u]],'e4d0a2',.84);
      face([[x,109,u],[x,125,v],[x,169,v],[x,153,u]],art(66,64,125,26),.84);
    }
    for(const x of [67,188])box(x,66,3,171,-1,1,dark);
  } else if(['door','keypad','exit'].includes(kind)) {
    const pad=kind==='keypad',exit=kind==='exit';
    box(62,43,132,213,0,4,dark,black);
    box(71,52,114,203,3,8,steel,art(71,52,114,203));
    for(const x of [62,188])box(x,43,6,213,0,15,metal,art(x,43,6,213));
    for(const y of [65,135,218])box(68,y,6,15,6,13,metal,art(68,y,6,15));
    box(68,43,120,6,0,15,metal,art(68,43,120,6));
    box(78,218,100,29,8,10,metal,art(78,218,100,29));
    if(exit) {
      box(104,71,48,56,8,13,steel,art(104,71,48,56));
      box(77,145,102,20,8,15,dark,art(77,145,102,20));
      box(84,149,87,12,15,22,metal,art(84,149,87,12));
    } else {
      box(161,138,15,36,8,12,metal,art(161,138,15,36));
      box(163,144,9,9,12,19,metal);
      box(142,145,30,7,17,22,metal,art(142,145,30,7));
    }
    const y=pad?117:136,h=pad?47:24;
    box(198,y,23,h,0,12,dark,art(198,y,23,h,true));
    if(pad)for(let i=0;i<12;i++) {
      const x=201+i%3*6,t=132+Math.floor(i/3)*7;
      box(x,t,5,6,12,14,metal,art(x,t,5,6));
    }
    box(69,11,118,27,0,11,dark,art(69,11,118,27,true));
    box(73,14,110,21,11,13,green,art(73,14,110,21,true));
  } else if(kind==='panel'||kind==='breaker') {
    for(const [x,y,h,w] of [[96,0,82,8],[108,0,84,6],[150,0,87,12],[102,167,89,8]]) {
      box(x,y,w,h,0,10,metal,art(x,y,w,h));
      for(let j=y+15;j<y+h-8;j+=57)box(x-1,j,w+2,5,0,12,metal,art(x-1,j,w+2,5));
    }
    box(66,65,124,118,0,26,dark,art(66,65,124,118));
    box(71,71,113,106,26,29,metal,art(71,71,113,106));
    box(84,78,72,16,29,31,dark,art(84,78,72,16));
    box(161,79,14,14,29,33,dark,art(161,79,14,14,true));
    if(kind==='panel') {
      for(let i=0;i<4;i++) {
        const x=79+24*i,y=active?119:133;
        box(x,102,23,54,29,33,metal,art(x,102,23,54));
        box(x+4,y,16,12,33,42,dark,art(x+4,y,16,12));
      }
    } else {
      const y=active?110:148;
      box(127,100,43,67,29,32,dark,art(127,100,43,67));
      for(const x of [138,155])box(x,y+2,5,8,32,40,metal);
      box(125,y,47,13,37,42,red,art(125,y,47,13));
    }
  } else if(kind==='fire') {
    box(74,68,108,136,0,27,red,art(74,68,108,136));
    box(79,74,98,124,27,32,red,art(79,74,98,124));
    for(const x of [86,154])box(x,102,3,78,32,37,dark,'612412');
    for(const y of [102,177])box(86,y,71,3,32,37,dark,'612412');
    box(155,80,14,14,32,35,dark,art(155,80,14,14,true));
    const y=active?155:119;
    box(158,y,16,10,32,43,brass,art(158,y,16,10));
  } else if(kind==='mirror'||kind==='toilet') {
    const sink=kind==='mirror';
    if(sink) {
      box(76,46,104,107,0,6,metal,art(76,46,104,107));
      for(const x of [76,175])box(x,46,5,107,6,9,metal,art(x,46,5,107));
      for(const y of [46,148])box(76,y,104,5,6,9,metal,art(76,y,104,5));
      ring(128,30,191,7,7,256,7,7,metal);
      box(79,166,98,10,0,30,china);
      for(const x of [101,143])box(x,155,12,12,9,19,metal,art(x,155,12,10));
      box(124,149,8,18,8,16,metal,art(124,149,8,17));
      box(124,149,8,6,13,35,metal,chrome);
      box(124,155,8,4,28,35,metal);
    } else {
      box(91,160,74,47,0,24,china,art(91,161,74,31));
      box(90,158,76,7,0,25,china,art(90,158,76,7));
      box(97,172,13,7,24,30,metal,art(97,169,13,6));
      ring(128,37,222,16,17,251,20,24,china);
      ring(128,37,251,23,26,256,25,28,china,china);
      box(84,179,8,6,0,12,metal);
      ring(85,10,173,8,8,192,8,8,china,china);
      ring(85,10,172.8,3,3,173,3,3,oak,stain,8);
    }
    const y=sink?167:205,z=sink?35:44,w=sink?59:39,r=sink?29:26;
    ring(128,z,y,w,r,y+6,w,r,china);
    ring(128,z,y+6,w,r,y+15,w*.91,r*.92,china);
    ring(128,z,y+15,w*.91,r*.92,y+29,w*.58,r*.54,surface('bcbeaa'));
    ring(128,z,y,w,r,y,w*.8,r*.78,china);
    ring(128,z,y+15,w*.52,r*.52,y,w*.8,r*.78,metal,sink?'4e524d':'28302e');
    ring(128,z,y+14.8,7,5,y+15,7,5,black,black,8);
  } else if(kind==='tile') {
    // Broken ceramic on the floor with an exposed recess and a removable
    // card. The player can step on the tile, unlike a cabinet or desk.
    box(76,254,104,2,0,103,dark,dark,'605a48');
    top(80,253.9,96,4,99,black);
    box(81,251,91,3,5,21,metal,metal,china);
    box(164,251,12,3,20,87,metal,metal,china);
    if(!active) {
      top(112,252,47,26,58,'fff2c0');
      top(112,251.9,47,31,37,'23241f');
      top(116,251.9,10,42,51,'ce8e37');
      top(134,251.9,21,42,52,art(128,197,16,8));
    }
    const shards=[
      [[78,248,19],[99,242,27],[119,241,52],[75,252,67]],
      [[75,252,67],[119,241,52],[137,246,99],[78,252,103]],
      [[123,242,56],[153,245,70],[139,246,97]],
      [[153,249,86],[172,251,91],[155,248,101]]
    ];
    for(const [i,part] of shards.entries()) {
      const [p,q,t,r]=part;
      const ceramic=surface(i%2?'c5c3aa':'e3ddbe');
      face([p,q,t],ceramic);
      if(r)face([p,t,r],ceramic);
      for(let j=0;j<part.length;j++) {
        const a=part[j],c=part[(j+1)%part.length];
        face([c,a,[a[0],254,a[2]],[c[0],254,c[2]]],metal,.74);
      }
    }
  }
  return faces;
}
