// One texture spans a 2.6 m bay. Build opaque, fully lit tiles once per
// district. No external images or per-frame canvas operations are needed.
var makeMaterials = (() => {
  const N = 256;
  let seed;
  function random() {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const choose = list => list[Math.floor(random()*list.length)];

  // Periodic value noise. Wrapping the last pair of samples prevents a square
  // outline from appearing in the carpet or on long stretches of wallpaper.
  function field(cells) {
    const out = new Float32Array(N*N);
    const samples = Float32Array.from({length:cells*cells}, () => random()-.5);
    for (let y=0; y<N; y++) {
      const v = y*cells/N, iy = v|0, a = iy*cells, b = (iy+1)%cells*cells;
      const fy = (v-iy)*(v-iy)*(3-2*(v-iy));
      for (let x=0; x<N; x++) {
        const u = x*cells/N, ix = u|0, next = (ix+1)%cells;
        const fx = (u-ix)*(u-ix)*(3-2*(u-ix));
        const top = samples[a+ix]*(1-fx) + samples[a+next]*fx;
        const bottom = samples[b+ix]*(1-fx) + samples[b+next]*fx;
        out[y*N+x] = top*(1-fy)+bottom*fy;
      }
    }
    return out;
  }

  let ctx, fields, ceiling, light;
  function begin(base) {
    const c = document.createElement('canvas');
    c.width = c.height = N;
    ctx = c.getContext('2d', {alpha:false, willReadFrequently:true});
    if (base) ctx.drawImage(base,0,0);
  }
  function box(x,y,w,h,color) {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,w,h);
  }
  function line(x,y,u,v,color,width=1) {
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(u,v);
    ctx.stroke();
  }
  function shade(x,y,w,h,colors,across=false) {
    const grad = ctx.createLinearGradient(x,y,across ? x+w : x,across ? y : y+h);
    colors.forEach((s,i) => grad.addColorStop(i/(colors.length-1),s));
    box(x,y,w,h,grad);
  }
  function age(strength,grain,material='') {
    const [large,medium,fine,grit] = fields;
    const img = ctx.getImageData(0,0,N,N);
    const d = img.data;
    for (let i=0; i<N*N; i++) {
      const p = i*4;
      const m = large[i]*.93 + medium[i]*.78 + fine[i]*.48 + grit[i]*.34;
      let value = m*strength + (random()+random()-1)*grain;
      if (material==='carpet') {
        const pile = (i & 1 ? -1 : 1) * (5 + fine[i]*11);
        value += pile + (i & 256 ? 2 : -2) + Math.min(0,m+.32)*39;
      } else if (material==='paper') {
        value += (i & 1 ? 1.8 : -1.8) + Math.min(0,m+.36)*25;
      } else if (material==='paint') {
        value += Math.min(0,m+.43)*41;
      }
      const gain = .24 + d[p+1]/260;
      d[p]   = Math.min(240,d[p]   + gain*(value+medium[i]*4));
      d[p+1] = Math.min(240,d[p+1] + gain*value);
      d[p+2] = Math.min(240,d[p+2] + gain*(value-medium[i]*8));
    }
    ctx.putImageData(img,0,0);
  }

  function suspendedCeiling() {
    begin();
    box(0,0,N,N,'#bcb9a8');
    for (let y=-32; y<N; y+=64) for (let x=0; x<N; x+=64) {
      box(x,y,64,64,choose(['#c8c4b4','#bcb9aa','#c4bfad','#c7c4b9','#c3c1b2']));
      // The split row at the seam is one continuous acoustic panel.
      if (y===-32 || y===224) box(x,y,64,64,'#c3bfaf');
      box(x,y,1,64,'#5e5a50');
      box(x,y+1,64,1,'#5b594f');
      box(x+1,y,2,64,'#e1ded2');
      box(x,y+2,64,2,'#d5d1c5');
      box(x+3,y+4,1,60,'#58453380');
      box(x+3,y+4,61,1,'#574632a0');
      shade(x+4,y+5,60,7,['#453e3529','#4f362300']);
    }
    for (let i=0; i<4400; i++) {
      box(random()*N,random()*N,.5+random()*1.6,.72,choose(['#302c2866','#3f3b314d','#463b2d30']));
    }
    age(21,19);
    ceiling=ctx.canvas;
    begin(ceiling);
    // Metal frame, bevels, dark sockets, twin diffusers. Reserve the renderer's
    // emissive threshold for these two cores, not the surrounding fittings.
    box(63,95,131,67,'#312f26');
    shade(65,97,127,63,['#e9e7d9','#b1afa1','#727165']);
    box(69,101,119,55,'#59584d');
    shade(71,103,115,51,['#77786a','#e4e4cc','#abae99','#e7e8d4','#8d8e7f']);
    for (let x=78; x<183; x+=12) {
      box(x,103,1,51,'#433d2f40');
      box(x+1,103,1,51,'#f0f0d76a');
    }
    for (const y of [110,135]) {
      box(72,y-2,112,16,'#48473f');
      shade(76,y-3,104,18,['#979788','#edecd6','#ededcc','#a1a08a']);
      box(77,y,102,11,'#fffef0');
      box(77,y+2,102,6,'#fffffc');
    }
    light=ctx.canvas;
  }

  function scuffs(count,base,spread) {
    for (let i=0; i<count; i++) {
      const x=random()*N, y=base+random()*random()*spread;
      const w=random()*3+.4;
      box(x,y,w,random()*1.6+.3,choose(['#45342366','#63564060','#261b1260','#fff4c461']));
    }
  }
  function trim(wood=false) {
    shade(0,0,N,16,['#281c1882','#42270926','#301a1100']);
    shade(0,205,N,37,['#20120b00','#291c1448']);
    shade(0,239,N,17,wood ? ['#482b1c','#814927','#2d2018','#4e3422','#21170c'] :
      ['#4a4731','#78745c','#524e3a','#3b3a2f','#24271e']);
    box(0,242,N,1,'#fadf9660');
    box(0,246,N,1,'#231f1777');
    scuffs(103,238,16);
  }
  function chevrons(exit) {
    box(0,0,N,N,exit ? '#d1c486' : '#ddd085');
    // Two-pass register on worn woven paper, with staggered leaf pairs.
    ctx.beginPath();
    for (let y=-32; y<N; y+=32) for (let x=0; x<=N; x+=16) {
      for (const hand of [-1,1]) {
        const leaf = (cx,cy) => {
          ctx.moveTo(cx+hand*.65,cy);
          ctx.lineTo(cx+hand*6.5,cy-5);
          ctx.lineTo(cx+hand*5,cy+1.3);
          ctx.lineTo(cx+hand*.65,cy+5.6);
          ctx.closePath();
        };
        leaf(x,y+3);
        leaf(x,y+10);
        leaf(x+8,y+19);
        leaf(x+8,y+26);
      }
    }
    ctx.save();
    ctx.translate(0,1);
    ctx.fillStyle=exit?'#ffe7833b':'#fff3af70';
    ctx.fill();
    ctx.restore();
    ctx.fillStyle=exit?'#82734028':'#79611e65';
    ctx.fill();
    for (let x=0; x<N; x+=64) {
      box(x,0,1,N,'#4f381543');
      box(x+1,0,1,N,'#fff6cb55');
      shade(x+2,0,6,N,['#46340b1f','#6e511400'],true);
    }
    if (exit) {
      box(0,148,N,99,'#929d77');
      box(0,132,N,13,'#4e6958');
      box(0,146,N,2,'#26362480');
      shade(0,158,N,17,['#34261590','#3c341800']);
      shade(0,148,N,12,['#3e4937','#c1be9c','#79836a','#444c3c','#363629']);
      for(let x=23; x<N; x+=84) box(x,153,2,2,'#393a2b');
    }
    trim();
    age(32,15,'paper');
  }
  function plant() {
    box(0,0,N,N,'#d0b565');
    box(0,142,N,114,'#778469');
    box(0,136,N,6,'#393d2e');
    box(0,133,N,2,'#f0d890');
    for (let x=0; x<N; x+=128) {
      box(x,0,1,N,'#362c1e7e');
      box(x+1,0,1,N,'#f8eacd53');
      for (const u of [x+15,x+112]) for (let v=22; v<230; v+=92) {
        box(u-1,v,4,4,'#efdfab6d');
        box(u-1,v-1,4,4,'#31251861');
        box(u,v,2,2,'#2e291a53');
      }
    }
    for (let i=0; i<70; i++) {
      const x=random()*N;
      shade(x,0,.3+random()*4,random()*75,['#51391842','#58402200']);
      shade(x,142,.3+random()*2,random()*59,['#3523155c','#493b1700']);
    }
    scuffs(174,134,15);
    scuffs(300,237,-51);
    trim();
    age(41,26,'paint');
  }
  function tiles(y0,size,colors) {
    for(let y=y0; y<N; y+=size) for(let x=0; x<N; x+=size) {
      const swatch=colors[((x+y-y0)/size)%colors.length];
      box(x,y,size,size,'#544c3e');
      box(x+1,y+1,size-1,size-1,choose(swatch));
      box(x+1,y+1,size-1,1,'#ffffd35c');
      box(x+1,y+1,1,size-1,'#f2efcc35');
      box(x+1,y+size-1,size-1,1,'#3f382728');
    }
  }
  function diner() {
    box(0,0,N,N,'#cec6aa');
    tiles(96,16,[['#8fae9b','#a3bca9','#a1baa5','#94ad9d']]);
    shade(0,84,N,12,['#4e7164','#617f6e','#436558','#354742']);
    box(0,87,N,1,'#d2d7b5');
    box(0,112,N,3,'#556e59');
    trim();
    age(31,17,'paint');
  }
  function woodwork() {
    box(0,0,N,N,'#ccaa67');
    for(let x=0; x<N; x+=16) {
      box(x,0,1,157,'#71421996');
      box(x+1,0,3,157,'#a6561527');
      box(x+5,0,1,157,'#f0cc7f');
    }
    box(0,151,N,105,'#835337');
    for(let x=0; x<N; x+=64) {
      shade(x+4,160,56,75,['#24140e','#a77444','#321c11','#352014','#b78655','#432311'],true);
      shade(x+8,164,48,67,['#402519','#6d4026','#7b4a2b','#a16135']);
      box(x+6,232,52,1,'#cf9a56');
    }
    for(let i=0; i<85; i++) box(random()*N,164,random()*1.7,67,'#160e0926');
    shade(0,142,N,17,['#462414','#af7841','#41281c','#87522c','#321e12']);
    trim(true);
    age(34,17,'paper');
  }

  function grille(x,y,w,h) {
    shade(x+3,y+2,w,h+6,['#181810aa','#221c10a0','#392c1953']);
    box(x-1,y-1,w+2,h+2,'#37352c');
    shade(x,y,w,h,['#d3cfc0','#89877a','#807d6e','#5f5c4d']);
    box(x+8,y+7,w-16,h-14,'#15160f');
    for(let v=y+9; v<y+h-8; v+=5) {
      shade(x+9,v,w-18,3,['#b4b3a1','#666354','#27241f']);
    }
    for(const u of [x+3,x+w-5]) for(const v of [y+3,y+h-5]) {
      box(u,v+1,2,2,'#d2ceb6');
      box(u,v,2,2,'#39332b');
    }
  }
  function pipe(x,w,rust) {
    shade(x+3,0,w+8,N,['#22190f7a','#2a251999','#26180900'],true);
    shade(x,0,w,N,rust ?
      ['#422414','#95552b','#c47c4a','#a5572e','#67361e','#3a2118'] :
      ['#383830','#928f75','#d4cbb2','#9e9882','#615e4e','#333127'],true);
    for (const v of [38,176]) {
      box(x-3,v+4,w+9,12,'#28251c92');
      shade(x-3,v,w+6,12,['#3e3a31','#bbaf91','#766d57','#413830'],true);
      box(x-3,v,w+6,1,'#efdfa3');
      box(x-3,v+8,w+6,2,'#37261f9c');
      box(x-2,v+3,2,3,'#363023');
      box(x+w,v+3,2,3,'#363023');
      for (let i=0;i<11;i++) shade(x+random()*w,v+10,1.5,random()*26,['#54281789','#66281100']);
    }
  }
  function shelves() {
    box(0,0,N,N,'#251b11');
    const palette = ['#785538','#8f823d','#40534c','#653026','#74422d','#5e5538',
      '#977b49','#544134','#3e4348','#93493b','#8b633b','#a6925c','#55382b'];
    for (let x=0; x<N; x+=128) {
      for (let y=13; y<233; y+=44) {
        const floor=y+39;
        box(x+5,y,118,39,'#20180e');
        let u=x+7;
        while (u<x+119) {
          const width=4+Math.floor(random()*6);
          const height=21+Math.floor(random()*14);
          const v=floor-height;
          const color=choose(palette);
          box(u,v,width,height,color);
          box(u+1,v+1,1,height-1,'#ffc5724a');
          box(u+width-1,v,1,height,'#281a0bc8');
          if(random()>.35) {
            box(u,v+3,width-1,1,'#dabb6f9d');
            box(u,floor-5,width-1,1,'#ddb1678a');
            box(u+1,v+6,width-2,6,'#20190d78');
            box(u+2,v+8,width-3,1,'#d6bb7dbd');
            box(u+2,v+10,width-3,.65,'#cfad6d99');
          }
          u+=width+(random()>.83?2:0);
        }
        shade(x+4,y,120,39,['#130b08bc','#130f081c','#18130800','#170d07a4']);
        shade(x+4,floor,120,5,['#ba8651','#7c4727','#482d1a','#3a2617']);
      }
      shade(x,0,9,N,['#301a10','#9d6d45','#573119','#6e4026','#291608'],true);
      shade(x+120,0,8,N,['#221509','#442012','#9a6843','#422315'],true);
    }
    shade(0,0,N,13,['#23160d','#643a20','#a17344','#572f18','#2e190d']);
    shade(0,233,N,23,['#a36935','#6a3e23','#4f2c1a','#2e180d']);
    age(22,18);
  }
  function feature(theme) {
    switch(theme) {
      case 'plant':
        grille(15,41,105,60);
        pipe(145,11,false);
        pipe(171,28,true);
        pipe(217,20,false);
        break;
      case 'office':
        grille(48,27,160,35);
        break;
      case 'diner':
        box(9,34,238,123,'#554b39');
        box(11,36,234,119,'#303328');
        for(let y=40; y<147; y+=8) shade(17,y,222,7,['#aeac99','#858579','#535448']);
        shade(6,151,244,14,['#f2e7c6','#b5b39c','#666458','#514b3c']);
        shade(6,165,244,16,['#342e26b2','#332a2000']);
        break;
      case 'exit':
        grille(25,44,91,55);
        grille(140,44,91,55);
        break;
    }
    age(7,10);
  }

  function floorSeams() {
    for(let d=0;d<256;d+=128) {
      box(d,0,1.6,256,'#302c238f');
      box(d+2,0,1,256,'#ffefbb4a');
      box(0,d,256,1.6,'#31271989');
      box(0,d+2,256,1,'#ffefbb42');
    }
  }
  function ground(theme) {
    if (theme==='office' || theme==='library') {
      box(0,0,N,N,theme==='office' ? '#aaa076' : '#825d44');
      if (theme==='library') {
        for(let x=-N; x<=N; x+=16) {
          line(x,0,x+N,N,'#deac6127');
          line(x+N,0,x,N,'#d6a46327');
        }
      }
      age(43,54,'carpet');
      if(theme==='office')floorSeams();
    } else if (theme==='plant') {
      box(0,0,N,N,'#979282');
      for (let i=0;i<3400;i++) box(random()*N,random()*N,random()*2,random()*1.5,choose(['#3d351f74','#5a4d3361','#d0c6a550']));
      age(46,37,'paint');
      floorSeams();
    } else {
      const white=['#b5ae96','#bab69d','#b8b6a0','#b6b09b'];
      tiles(0,32,theme==='diner' ? [white,['#65766b','#6b7e72','#67796e']] : [white]);
      for (let i=0;i<50;i++) {
        const x=random()*N, y=random()*N;
        line(x,y,x+random()*9,y+random()*4,'#4135213f',.75);
      }
      age(31,25,'paint');
    }
  }

  return function makeMaterials(theme) {
    if (!fields) {
      seed=381;
      fields=[4,8,16,64].map(field);
      suspendedCeiling();
    }
    seed=457;
    begin();
    if (theme==='plant') plant();
    else if (theme==='diner') diner();
    else if (theme==='library') woodwork();
    else chevrons(theme==='exit');
    const wall=ctx.canvas;
    begin(wall);
    if (theme==='library') shelves();
    else feature(theme);
    const accent=ctx.canvas;
    begin();
    ground(theme);
    return {wall,accent,floor:ctx.canvas,ceiling,light};
  };
})();
