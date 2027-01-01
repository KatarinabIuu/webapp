// A partly open door and the same worn tape on each usable piece of furniture.
// The locked puzzle cabinets and the two reading desks keep their own artwork.
function paintHideFixture(kind,{c,rect,path,oval,across,down,plate,screw,shadow,wear,rand,chrome}) {
  function tape(x,y) {
    c.save();
    c.translate(x,y);
    c.rotate(-.22);
    for(const dy of [0,10]) {
      path([0,dy,29,dy,27,dy+2,29,dy+6,0,dy+7,2,dy+4],
        across(0,29,'#ad7026','#ffdc71','#f9bd43','#c48b32'));
      rect(3,dy,23,1,'#ffe2a4');
      wear(4,dy+1,20,4,7);
    }
    c.restore();
  }

  if(kind==='hideLocker') {
    const steel=['#192320','#788575','#414f48','#202922'];
    shadow(75,35,108,217,17);
    rect(76,238,99,18,'#1c1e1a');
    plate(73,35,106,213,across(73,106,...steel));
    plate(70,32,112,7,down(32,7,'#a0a599','#697469','#3c463b'));
    rect(79,42,94,198,across(79,94,'#080906','#0b100f','#19251f','#040605'));
    path([162,56,173,42,173,240,162,217],'#22322d');
    path([80,240,94,219,162,219,173,240],down(219,21,'#0b1210','#435148'));
    rect(89,65,84,5,down(65,5,...steel));
    rect(86,80,87,2,'#3a443c');
    for(const y of [95,133,171,209]) screw(175,y);
    // The door leans out on two exposed hinges, leaving a black gap.
    path([78,42,153,35,153,248,78,240],'#111613');
    path([78,43,148,36,148,246,78,239],
      across(78,70,'#364e45','#78917e','#4f6e60','#688372'));
    path([79,45,145,39,145,243,79,238],
      down(39,205,'#ced4aa35','#19281b12','#0f1b1368'));
    path([79,43,149,36,149,246],'#c0c3a6',1);
    rect(150,37,2,209,'#2c443c');
    wear(80,49,63,184,172);
    for(const y of [64,200]) plate(73,y,8,19,across(73,8,...chrome));
    for(const y of [46,236]) for(const x of [82,143]) screw(x,y);
    for(const y of [81,92,103,193,199,205,211]) {
      const h=y<150?8:5;
      rect(89,y,49,h,'#1e2c24',2);
      rect(90,y-1,47,h-1,down(y-1,h-1,'#a1b29d','#42564a','#0b110d'),1);
      rect(91,y+h-3,45,2,'#090e0c');
    }
    plate(120,129,20,39,'#31473e');
    rect(123,132,14,32,'#0a110f',3);
    rect(125,133,6,29,across(125,6,...chrome),2);
    tape(77,132);
    return;
  }

  const oak=['#452a18','#9d7042','#724b31','#372112'];
  shadow(24,164,208,90,16);
  // The recess darkens towards the back. A thin strip of reflected floor
  // light picks out the back feet and the cable under the worktop.
  rect(30,176,195,80,down(176,80,'#100d0b','#080705','#231d17'));
  path([51,241,189,241,203,256,27,256],down(241,15,'#0e0c09','#554434'));
  for(const x of [52,167]) rect(x,189,11,58,'#211912');
  path([36,191,71,205,100,201,116,186,128,181],'#0c0907',3);
  path([36,190,71,204,100,200,116,185,128,180],'#584b39',1);
  plate(25,175,18,85,across(25,18,...oak));
  plate(178,172,53,81,down(172,81,'#160f0c','#795238','#45362a'));
  for(const y of [184,206,228]) {
    plate(181,y,47,21,across(181,47,...oak));
    wear(182,y+2,43,14,15);
    plate(196,y+6,18,8,down(y+6,8,...chrome));
  }
  plate(43,174,136,18,down(174,18,...oak));
  for(const x of [46,169]) screw(x,186);
  path([38,151,219,151,239,175,16,175],down(151,24,'#4e3627','#c8925d'));
  for(let i=0;i<69;i++)rect(39+rand()*131,152+rand()*22,rand()*46,1,'#3f251755');
  plate(16,174,224,10,down(174,10,...oak));
  wear(20,175,208,8,82);
  rect(26,185,150,45,down(185,45,'#0604027f','#08050300'));
  tape(184,157);
  // Stacked wire trays, abandoned cup, and old coffee ring.
  for(const y of [153,144,135]) {
    plate(48,y,53,9,down(y,9,'#868276','#413f37'));
    rect(51,y+1,47,5,'#24231c');
    for(let j=1;j<5;j++) rect(54,y+j+1,39+rand()*4,.8,j%2?'#92866d':'#dec99f');
  }
  oval(140,164,13,4,'#4c291a80');
  oval(140,164,11,3,'#ac7748');
  oval(116,162,16,3,'#0c0c0854');
  oval(109,154,7,6,'#c2bca4');
  oval(109,154,5,4,'#49372a');
  rect(112,144,16,18,across(112,16,'#686353','#dad5c4','#b9b198','#635845'),3);
  oval(120,145,8,2.5,'#ddd4be');
  oval(120,145,7,1.8,'#2c2319');
}

// Cache the inner surface at the raycaster's resolution. Holes are genuinely
// transparent so the corridor, its light and the moving creature all stay live.
function makeHideInterior(kind,w,h) {
  const surface=document.createElement('canvas');
  surface.width=w;
  surface.height=h;
  const c=surface.getContext('2d',{willReadFrequently:true});
  const locker=kind==='hideLocker';
  c.scale(w/1000,h/600);
  let seed=311;
  const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  function line(x,y,u,v,...stops) {
    const g=c.createLinearGradient(x,y,u,v);
    stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color));
    return g;
  }
  function box(x,y,width,height,color) {
    c.fillStyle=color;
    c.fillRect(x,y,width,height);
  }
  function poly(points,color) {
    c.beginPath();
    for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.fillStyle=color;
    c.fill();
  }
  function screw(x,y) {
    c.save();
    c.translate(x,y);
    c.scale(1,Math.min(1.45,.6*w/h));
    for(const [r,dy,tint] of [[9,1,'#0a0907'],[7,0,'#544735'],[6,1,'#231d17']]) {
      c.beginPath();
      c.arc(0,dy,r,0,2*Math.PI);
      c.fillStyle=tint;
      c.fill();
    }
    c.rotate(rand()*2);
    box(-5,-1,10,3,'#090705');
    c.restore();
  }
  if(locker) {
    box(0,0,1000,600,line(0,0,0,600,'#020403','#18221f','#25302b','#141a16','#030403'));
    for(let i=0;i<1200;i++) {
      const x=rand()*1000,y=rand()*600;
      box(x,y,rand()*5,2+rand()**5*65,i%2?'#140a074d':'#70513829');
    }
    // Painted folded edges of the door and its frame.
    for(const side of [1,-1]) {
      c.save();
      if(side<0){c.translate(1000,0);c.scale(-1,1);}
      box(0,0,78,600,line(0,0,78,0,'#060706','#1e2723','#050606','#181d18'));
      box(77,0,6,600,'#080806');
      box(83,0,2,600,'#4c5342');
      for(const y of [154,293,435])screw(59,y);
      c.restore();
    }
    for(const [y,size] of [[127,74],[242,111],[394,74]]) {
      // Vents bend down and in when viewed from the inside.
      const lip=y<242?10:y>242?-9:0;
      const contour=[96,y-11,904,y-11,916,y+size+8,84,y+size+8];
      poly(contour,line(0,y-11,0,y+size+8,'#475346','#080907','#020201','#111714'));
      const opening=[103,y+9,897,y+9,883,y+size-7,117,y+size-7];
      c.save();
      c.globalCompositeOperation='destination-out';
      poly(opening,'#000');
      c.restore();
      poly([103,y+9,897,y+9,884,y+16+lip,116,y+16+lip],
        line(0,y+9,0,y+25,'#000b','#09060010'));
      poly([117,y+size-7,883,y+size-7,876,y+size-17+lip,124,y+size-17+lip],
        line(0,y+size-7,0,y+size-25,'#040605c9','#09070000'));
      box(118,y+size-7,764,4,'#857451');
      box(128,y+size-7,738,1.5,'#cbb48a');
      for(let i=0;i<118;i++){
        const x=122+rand()*748;
        box(x,y+size-6,2+rand()*6,2+rand()**5*13,'#46220eae');
      }
      box(156,y+size+8,688,9,line(0,y+size+8,0,y+size+17,'#59614d73','#20251c00'));
    }
  } else {
    // Foreshortened planks, support braces, scuffed legs and a dangling cord.
    for(const side of [1,-1]) {
      c.save();
      if(side<0){c.translate(1000,0);c.scale(-1,1);}
      poly([0,78,111,134,120,584,0,614],line(0,0,120,0,'#110c07','#1b120b','#392418','#21180e','#5f4426'));
      poly([0,78,81,160,73,600,0,600],line(0,0,81,0,'#080503','#271e15','#0c0906'));
      for(let i=0;i<170;i++)
        box(rand()*107,133+rand()*389,1+rand()*2,13+rand()*55,i%2?'#110b0740':'#ad794218');
      poly([95,141,218,151,115,239],line(100,155,147,199,'#080604','#342214','#704922'));
      poly([94,146,190,152,112,215],'#130f0b');
      screw(96,208);
      c.restore();
    }
    c.lineWidth=6;
    c.strokeStyle='#090907';
    c.beginPath();
    c.moveTo(640,126);c.bezierCurveTo(682,237,821,241,868,121);
    c.stroke();
    box(0,0,1000,126,line(0,0,0,126,'#0c0906','#2f1d0e','#130d08'));
    for(let i=-2;i<7;i++) {
      const x=i*200;
      const u=500+(x-500)*.63;
      poly([x,0,x+4,0,u+2,126,u,126],'#060404');
      poly([x+5,0,x+8,0,u+5,126,u+3,126],'#7b522f50');
    }
    box(0,105,1000,51,line(0,105,0,156,'#090604','#362312','#1a1007','#372211','#0b0805'));
    for(let i=0;i<290;i++)box(rand()*1000,110+rand()*40,8+rand()*92,1.5,i%2?'#68472e30':'#0d0a0647');
    box(0,156,1000,3,'#806344');
    for(const x of [90,126,874,910])screw(x,130);
  }
  const shade=c.createRadialGradient(500,300,150,500,300,549);
  shade.addColorStop(0,'#04030200');
  shade.addColorStop(.63,'#0403016b');
  shade.addColorStop(1,'#010101eb');
  box(0,0,1000,600,shade);
  const film=c.getImageData(0,0,w,h), pixels=film.data;
  for(let i=0;i<pixels.length;i+=4) {
    if(pixels[i+3]<240)continue;
    const noise=(rand()+rand()-1)*12;
    for(let j=0;j<3;j++)pixels[i+j]+=noise;
  }
  c.putImageData(film,0,0);
  return surface;
}

const hideInteriors=new Map();
function drawHideInterior(ctx,kind,depth,clock,reduced) {
  if(depth<=0)return;
  const {width:w,height:h}=ctx.canvas;
  let mask=hideInteriors.get(kind);
  if(!mask || mask.width!==w || mask.height!==h) {
    mask=makeHideInterior(kind,w,h);
    hideInteriors.set(kind,mask);
  }
  ctx.save();
  const open=1-depth;
  const locker=kind==='hideLocker';
  const rise=reduced?0:Math.sin(clock*2.7)*.006;
  ctx.globalAlpha*=reduced?depth:Math.min(1,depth*(locker?3:2));
  ctx.translate(w*.5,h*(.5+rise));
  if(!reduced) {
    if(locker) {
      // Hinges are on the right when looking out of the locker.
      ctx.translate(w*.5,0);
      ctx.transform(Math.cos(open*1.56),open*.12*h/w,0,1+open*.16,0,0);
      ctx.translate(-w*.5,0);
    } else {
      ctx.translate(0,-h*open*.12);
      ctx.scale(1+open*.75,1+open*.75);
    }
  }
  ctx.drawImage(mask,-w*.5,-h*.51,w,h*1.02);
  ctx.restore();
}
