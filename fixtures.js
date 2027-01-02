// Painted texture atlas for each type of fixture and its puzzle states.
// props.js samples regions for labels, doors, switches and other individual faces.
function makeFixture(kind, label = '', active = false) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d');
  let seed = 419;
  const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  const dark = '#161614', chrome = ['#403d34','#d8d7b8','#8b8e81','#474942','#22221f'];
  const amber = '#f9ca6b', mint = '#5dffbb', red = '#ff4121';

  function gradient(g, colors) {
    colors.forEach((color,i) => g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  const across = (x,w,...colors) => gradient(c.createLinearGradient(x,0,x+w,0),colors);
  const down = (y,h,...colors) => gradient(c.createLinearGradient(0,y,0,y+h),colors);
  function rect(x,y,w,h,ink,r=0) {
    c.fillStyle = ink;
    if (!r) return c.fillRect(x,y,w,h);
    c.beginPath();
    c.roundRect(x,y,w,h,r);
    c.fill();
  }
  function oval(x,y,rx,ry,ink) {
    c.beginPath();
    c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    c.fillStyle = ink;
    c.fill();
  }
  function path(points,ink,stroke=0) {
    c.beginPath();
    for (let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    if (stroke) {
      c.lineWidth = stroke;
      c.strokeStyle = ink;
      c.stroke();
    } else {
      c.fillStyle = ink;
      c.fill();
    }
  }
  function text(s,x,y,sz,ink,max=220) {
    c.font = 'bold '+sz+'px "Arial","Malgun Gothic",sans-serif';
    c.textAlign = 'center';
    c.fillStyle = ink;
    c.fillText(s,x,y,max);
  }
  function halo(x,y,r,hex) {
    const g = c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,hex);
    g.addColorStop(1,hex.slice(0,7)+'00');
    rect(x-r,y-r,2*r,2*r,g);
  }
  function shadow(x,y,w,h,blur=10) {
    c.save();
    c.shadowColor = '#0a0805';
    c.shadowBlur = blur;
    c.shadowOffsetX = 3;
    c.shadowOffsetY = 5;
    rect(x,y,w,h,'#0c0c09d9',2);
    c.restore();
  }
  function plate(x,y,w,h,ink) {
    rect(x,y,w,h,dark,1);
    rect(x+1,y+1,w-2,h-2,ink);
    rect(x+1,y+1,w-2,1,'#fffee987');
    rect(x+1,y+2,1,h-4,'#fffee941');
    rect(x+w-3,y+2,2,h-2,'#17100e61');
    rect(x+1,y+h-3,w-3,2,'#09090568');
  }
  function screw(x,y) {
    oval(x,y,1.8,1.8,dark);
    oval(x,y-.5,1.4,1.35,'#aaa996');
    rect(x-.9,y-.6,1.8,.75,'#30271a');
  }
  function led(x,y,on=active) {
    const tint = on ? mint : red;
    oval(x,y,6,6,'#151411');
    oval(x,y,4.4,4.4,tint);
    halo(x,y,23,tint+'9c');
    oval(x-1,y-1.5,2.5,1.7,'#ffffdb');
  }
  function wear(x,y,w,h,n=70) {
    for (let i=0;i<n;i++) {
      const px=x+rand()*w, py=y+rand()*h;
      rect(px,py,.5+rand()*1.5,1+rand()**6*11,'#4119083a');
      rect(px,py,1+rand()*3,.7,'#f5d9a13d');
    }
  }
  function pipe(x,y,h,w=8) {
    rect(x+3,y,w,h,'#0807067a');
    rect(x,y,w,h,across(x,w,...chrome));
    for (let t=y+15;t<y+h-8;t+=57) {
      rect(x-1,t,w+2,6,dark);
      rect(x-1,t,w+2,4,across(x,w,...chrome));
    }
  }
  function vent(x,y,w,n) {
    for (let j=0;j<n;j++) {
      rect(x,y+j*5-1,w,1,'#ffffdc5a');
      rect(x,y+j*5,w,3,down(y+j*5,3,'#00000050','#090904cf'),1);
    }
  }

  function door() {
    const exit = kind === 'exit', pad = kind === 'keypad';
    shadow(62,44,132,216);
    plate(62,43,132,218,across(62,132,'#69685b','#a5a393','#434539','#5c6057'));
    rect(68,49,120,209,'#0c0d0b');
    const tint = exit ? ['#646e57','#455849','#2c382f'] : ['#9a9c8b','#7a8177','#4c524b'];
    plate(71,52,114,203,down(52,203,...tint));
    rect(72,53,112,46,down(53,46,'#0000006b','#00000000'));
    for (const y of [65,135,218]) rect(68,y,6,15,across(68,6,...chrome));
    for (let i=0;i<4;i++) {
      screw(65,50+i*65);
      screw(190,50+i*65);
    }
    plate(78,218,100,29,across(78,100,'#505451','#949282','#64635b'));
    for (const x of [82,174]) for (const y of [222,243]) screw(x,y);
    wear(73,58,107,182,167);
    wear(77,212,99,29,80);
    if (exit) {
      plate(104,71,48,56,'#656f60');
      rect(109,76,38,46,down(76,46,'#090c0b','#24302b'));
      for (let i=0;i<7;i++) rect(111+i*5,76,.6,46,'#c7d6b32f');
      for (let i=0;i<8;i++) rect(109,79+i*5,38,.6,'#c7d6b32f');
      rect(78,148,100,24,'#11110e9f');
      plate(77,145,102,20,'#444738');
      plate(84,149,87,12,down(149,12,...chrome));
      text('P U S H',127,157,7,dark);
    } else {
      oval(128,101,6,6,down(95,12,...chrome));
      oval(128,101,3.4,3.4,dark);
      oval(127,99,1.25,1.25,'#fdffec');
      plate(161,138,15,36,down(138,36,...chrome));
      oval(168,161,3.5,3.5,dark);
      rect(144,148,28,7,'#1110099a',3);
      rect(142,145,30,7,down(145,7,...chrome),3);
      vent(108,187,40,4);
    }
    const y = pad ? 127 : 146;
    shadow(198,y-10,23,pad?47:24,5);
    plate(198,y-10,23,pad?47:24,'#474a43');
    if (pad) {
      rect(201,y-6,16,7,dark);
      rect(202,y-5,14,4,active?mint:red);
      for (let i=0;i<12;i++) {
        const x=201+i%3*6, row=y+5+Math.floor(i/3)*7;
        rect(x,row,5,6,down(row,6,'#cfccba','#565950'));
        text([1,2,3,4,5,6,7,8,9,'*',0,'#'][i],x+2.5,row+4,4,dark);
      }
    } else led(209,y+1);
    shadow(69,11,118,27);
    plate(69,11,118,27,'#33382e');
    rect(73,14,110,21,exit?'#198147':'#243832');
    halo(128,23,63,exit?'#70ff976e':'#8be3bb30');
    text(label || (exit?'EXIT':'STAIRS'),128,31,18,'#faffdf',105);
  }

  function powerBox() {
    const panel = kind === 'panel';
    pipe(96,0,82);
    pipe(108,0,84,6);
    pipe(150,0,87,12);
    pipe(102,167,89);
    shadow(66,65,124,118);
    plate(66,65,124,118,down(65,118,'#95937f','#777969','#514e3d'));
    plate(71,71,113,106,across(71,113,'#787a70','#939583','#6d705f'));
    wear(72,75,106,92,95);
    for (const x of [76,178]) for (const y of [76,171]) screw(x,y);
    plate(84,78,72,16,'#272c28');
    text(panel?'DISTRIBUTION':'MAIN POWER',120,89,9,'#dedcc3',67);
    led(168,86);
    if (panel) {
      rect(78,101,98,56,dark);
      for (let i=0;i<4;i++) {
        const x=79+i*24, y=active?119:133;
        plate(x,102,24,54,down(102,54,'#c1b68f','#a09577'));
        text(i+1,x+12,115,13,dark);
        rect(x+5,118,14,28,dark,2);
        rect(x+4,y,16,12,down(y,12,active?'#98ffb3':'#d56c3a',active?'#236b50':'#682112','#161514'),2);
        for(let j=0;j<3;j++) rect(x+6,y+3+j*2,12,1,'#08090991');
        screw(x+12,150);
      }
      vent(92,162,70,2);
    } else {
      path([82,139,102,102,122,139],'#34321d');
      path([86,137,102,107,118,137],'#edbb39');
      path([102,114,107,114,101,123,107,121,98,135,101,125,96,127],dark);
      vent(89,148,28,4);
      plate(127,100,43,67,'#3b3930');
      rect(134,106,29,55,'#0c0e0d');
      text('ON',148,116,10,'#abccaa');
      text('OFF',148,158,9,'#eea575');
      const y=active?110:148;
      for (const x of [138,155]) rect(x,Math.min(y,132),4,25,across(x,4,...chrome));
      rect(125,y,47,13,down(y,13,'#f6844c','#a12711','#460d0b'),3);
      rect(127,y+2,43,1,'#ffd4b1ac');
    }
  }

  function lockers() {
    shadow(43,62,170,189);
    for (const x of [43,99,155]) {
      rect(x+3,240,49,16,'#252b26');
      plate(x,62,58,186,across(x,58,'#4a5948','#868e76','#48534c'));
      plate(x+3,66,52,177,down(66,177,'#8c9586','#657163','#535d50'));
      wear(x+4,69,45,162,72);
      vent(x+12,78,34,5);
      vent(x+12,208,34,5);
      plate(x+16,109,25,11,'#ccc4a5');
      text((x-43)/56+41,x+29,117,8,dark);
      plate(x+39,138,12,37,down(138,37,...chrome));
      rect(x+42,143,6,18,dark,2);
      rect(x+42,141,6,14,across(x+42,6,...chrome),2);
      if (x!==99) continue;
      if (active) {
        rect(x+6,125,28,64,'#131a15');
        rect(x+6,175,28,8,'#393e38');
      } else {
        oval(123,153,16,16,'#121714ab');
        oval(122,151,16,16,down(135,32,...chrome));
        oval(122,151,14,14,'#262521');
        for (let i=0;i<24;i++) {
          const a=i*Math.PI/12;
          oval(122+Math.cos(a)*12,151+Math.sin(a)*12,.7,.7,'#eee4c5');
        }
        oval(122,151,9,9,down(142,18,...chrome));
        path([119,134,125,134,122,140],red);
      }
    }
  }

  function desk() {
    const journal = kind === 'log';
    const oak = ['#352517','#93643a','#603b20','#352418'];
    shadow(42,176,17,83,18);
    shadow(199,176,17,83,18);
    for (const x of [40,199]) {
      rect(x,178,17,78,across(x,17,...oak));
      rect(x,180,17,76,down(180,76,'#000000ea','#00000008','#00000087'));
    }
    plate(44,183,168,26,down(183,26,'#160d09','#4b2918'));
    for (const x of [55,129]) {
      plate(x,188,72,19,across(x,72,...oak));
      plate(x+26,195,20,8,down(195,8,...chrome));
    }
    path([45,157,211,157,226,183,30,183],down(157,26,'#482819','#956544','#ae7950'));
    for (let i=0;i<70;i++) rect(46+rand()*125,158+rand()*24,rand()*36,.7,'#281c1547');
    plate(30,182,196,8,down(182,8,...oak));
    oval(77,165,24,6,'#20140f');
    oval(77,162,21,6,down(156,12,'#ceb06f','#51360e'));
    rect(74,107,6,55,across(74,6,...chrome));
    path([50,119,101,119,179,174,31,174],down(119,55,'#ffdf8097','#ffce5a08'));
    halo(79,136,75,'#ffbd4e83');
    halo(106,164,53,'#ffd88d74');
    oval(76,120,29,6,'#fbf3ad');
    oval(76,105,6,6,'#986b35');
    path([46,121,52,110,61,105,90,105,100,110,106,121],
      down(105,16,journal?'#74543a':'#243928',journal?'#f5c477':'#639760',journal?'#a15e24':'#124533'));
    rect(46,119,60,2,'#d8bc77');
    rect(101,120,.8,21,'#856c2f');
    oval(101,141,1.5,2,'#d1a652');
    for (let i=0;i<3;i++) {
      const x=172+i*2,y=157-i*6;
      rect(x,y,31,7,['#472821','#252a21','#7d4f2a'][i]);
      rect(x+1,y+1,26,4,'#ab9871');
    }
    if (journal) {
      path([112,137,156,140,176,180,114,180],'#4a2412');
      path([115,140,154,142,171,178,117,178],down(140,38,'#f8ecc2','#ffd99a'));
      text('LOG',139,151,7,'#6e3412');
      for (let y=155;y<176;y+=3) rect(122,y,26+rand()*9,.8,'#584124a6');
      for (let i=0;i<9;i++) rect(112,141+i*4,7,1.8,dark);
      rect(155,155,3,25,'#b04a32');
    } else {
      rect(93,150,85,30,'#422315');
      for (const d of [-1,1]) {
        c.save();
        c.translate(136,178);
        c.scale(d,1);
        path([0,-25,15,-32,35,-30,42,0,18,-3,0,1],across(0,42,'#674220','#eed192','#fff1ae','#cc9950'));
        for (let y=-23;y<-4;y+=3) path([5,y,16,y-3,23+rand()*10,y-2],'#6044269e',.9);
        c.restore();
      }
      path([137,174,142,174,143,189,140,186,137,190],'#a82918');
    }
  }

  function bookcase() {
    shadow(43,34,170,223);
    plate(43,34,170,224,across(43,170,'#4f2b10','#865737','#492612'));
    const palette = ['#774232','#6e4a27','#a78b5f','#334435','#39403f','#603726','#a46943'];
    for (let row=0;row<5;row++) {
      const y=46+row*40;
      rect(52,y,152,38,'#100c08');
      for (let x=54;x<194;) {
        const w=4+Math.floor(rand()*7), h=23+Math.floor(rand()*13);
        const start=y+38-h, color=palette[Math.floor(rand()*palette.length)];
        rect(x,start,w-1,h,color);
        rect(x,start,w-1,h,across(x,w,'#fff6b644','#21100900','#0e0c0baf'));
        rect(x,start+4,w-1,1,'#eec7857a');
        rect(x,y+33,w-1,1,'#ffe7987a');
        for(let j=0;j<3;j++) rect(x+1,start+8+j*2,w-3,.8,'#ffde8c67');
        x+=w;
      }
      rect(52,y,152,18,down(y,18,'#070504b2','#0e070000'));
      rect(49,y+38,158,3,down(y+38,3,'#d69d6a','#321a0a'));
    }
    const y=207;
    rect(81,y,54,37,'#100d0b');
    if (!active) {
      halo(108,223,36,'#ffb7256b');
      c.save();
      c.translate(108,244);
      c.rotate(-.24);
      rect(-10,-38,20,37,across(-10,20,'#111210','#2a2923','#060706'));
      for (const t of [-35,-31,-7,-4]) rect(-9,t,18,1,'#e2c271');
      path([0,-26,6,-19,0,-12,-6,-19],'#e4c786');
      path([4,-2,10,-2,11,12,8,9,4,13],'#d43918');
      c.restore();
    }
    plate(38,30,180,14,down(30,14,'#996844','#50321d'));
    plate(40,248,176,9,'#694525');
  }

  function vending() {
    shadow(59,58,138,196);
    rect(66,248,124,9,dark);
    plate(59,58,138,193,down(58,193,'#c04629','#921e13','#4f1912'));
    plate(65,64,126,27,'#f4e9ba');
    halo(131,83,80,'#ffed9c53');
    text('C O L D   D R I N K S',128,82,13,'#a01f14',112);
    plate(66,94,98,104,'#28301d');
    rect(70,98,90,96,down(98,96,'#fff6cf','#847b52','#332817'));
    for (let j=0;j<3;j++) {
      const y=98+j*32;
      rect(71,y,88,22,down(y,22,'#fffdd6','#b0b694'));
      for (let i=0;i<6;i++) {
        const x=74+i*14;
        rect(x,y+3,10,18,['#c13217','#287756','#38678a','#e6aa2a','#bd3623','#68442b'][(i+j*3)%6],2);
        rect(x,y+4,10,17,across(x,10,'#4a240e66','#ffffb965','#140b0149'));
        rect(x+1,y+3,8,1,'#ffffde');
        rect(x+1,y+9,8,4,'#fff5d9');
        rect(x+1,y+20,8,1,'#f2d4b7');
        rect(x,y+24,10,4,'#dfd1a7');
        rect(x+2,y+25,6,2,'#66522e');
      }
      rect(70,y+21,90,3,dark);
      rect(70,y+29,90,3,'#18150e');
    }
    path([79,98,100,98,86,194,70,194],'#ffffff21');
    plate(167,104,23,80,'#26251f');
    rect(170,110,17,9,'#314d32');
    text('100',178,117,7,mint);
    rect(170,130,17,4,'#060707');
    oval(178,147,6,6,down(141,12,...chrome));
    rect(177,143,2,8,dark);
    rect(171,166,15,9,'#050706');
    wear(65,199,120,41);
    plate(80,205,96,31,'#4e4943');
    rect(84,210,88,22,'#161918');
    if (!active) {
      path([112,216,141,216,139,244,133,241,130,244,119,242,112,245],down(216,29,'#8e7347','#fff3be','#cec5a3'));
      for(let i=0;i<5;i++) rect(116,222+i*4,13+rand()*9,1,'#493e2c');
    }
  }

  function mirror() {
    shadow(76,46,104,107);
    plate(76,46,104,107,down(46,107,...chrome));
    rect(81,51,94,97,down(51,97,'#142420','#617063','#95a395'));
    rect(113,81,33,56,'#263631');
    rect(117,85,25,47,'#101b18');
    path([82,52,113,80,113,135,82,148],'#60736c');
    path([174,53,146,80,146,137,174,148],'#455854');
    path([81,90,114,102,114,137,81,148],'#364845');
    path([174,91,146,102,146,137,174,148],'#202e2b');
    path([111,58,145,58,138,69,118,69],'#b5c9a3');
    halo(129,63,32,'#edffde7a');
    path([133,51,169,51,109,148,81,148,81,134],'#defffb26');
    wear(82,52,88,83,133);
    if (active) {
      for(let i=0;i<10;i++) {
        const a=i*Math.PI/5;
        const f=52/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a)));
        const pts=[124,101,124+13*Math.cos(a+.28),101+16*Math.sin(a+.28),
          124+29*Math.cos(a),101+30*Math.sin(a),124+f*Math.cos(a),101+f*Math.sin(a)];
        path(pts,'#151a15',2.1);
        path(pts,'#eef6e8',.7);
      }
      oval(124,101,6,5,'#101815');
    }
    pipe(122,179,77,13);
    shadow(76,165,104,20);
    path([69,169,187,169,176,193,163,198,93,198,80,194],down(169,29,'#ececd3','#bcbcac','#564f44'));
    oval(128,169,59,10,'#d7d6bd');
    oval(128,170,44,7,down(163,14,'#312d24','#a6aa99'));
    for (const x of [101,143]) plate(x,155,12,10,across(x,12,...chrome));
    rect(124,149,8,17,across(124,8,...chrome),2);
    rect(124,149,21,6,down(149,6,...chrome),3);
  }

  function tile() {
    path([97,186,84,173,86,159,69,151,64,138],dark,1.6);
    path([158,193,175,171,183,174,196,162],dark,1.3);
    shadow(94,182,64,56);
    rect(93,181,66,57,'#4b4031');
    rect(98,185,58,49,'#100e09');
    if (!active) {
      halo(134,197,40,'#ffbf468a');
      c.save();
      c.translate(113,191);
      c.rotate(-.18);
      rect(0,0,36,24,'#fff3cd',2);
      rect(0,4,36,5,'#26281e');
      rect(3,12,10,8,'#c7902b');
      text('EXIT',24,18,6,'#401501');
      c.restore();
    }
    const front=[81,198,102,203,110,213,139,219,133,251,76,244];
    path(front,'#171810',6);
    path(front,down(198,53,'#ede6cd','#b5b6a0','#737967'));
    path([81,198,102,203,110,213,139,219],'#fff6cf',2);
    path([104,204,101,214,115,223,111,233],'#272314',1.4);
    wear(84,218,44,16,26);
    for(let i=0;i<9;i++) {
      const x=135+rand()*38,y=243+rand()*10;
      path([x,y,x+5,y-5,x+9,y+1],i%2?'#c6beab':'#5f5746');
    }
  }

  function stall() {
    for (const x of [50,188]) {
      rect(x+5,217,8,39,across(x+5,8,...chrome));
      plate(x,45,18,182,across(x,18,'#647265','#aab4a1','#54604e'));
      wear(x+1,51,14,166,40);
    }
    plate(50,40,156,9,down(40,9,...chrome));
    shadow(91,160,74,48);
    const porcelain = ['#8b8b7d','#e9edd8','#c9cbb8','#bfbfa8','#848570'];
    rect(91,160,74,47,across(91,74,...porcelain),7);
    rect(90,158,76,7,down(158,7,'#f4f2d9','#a1aa95'),3);
    rect(97,169,13,6,down(169,6,...chrome),3);
    rect(111,211,34,44,across(111,34,...porcelain),3);
    oval(128,252,23,4,'#a1a089');
    oval(128,214,38,24,down(190,48,'#efefe0','#d3d3bf','#565d4d'));
    oval(128,208,39,15,down(193,30,'#dddac9','#858c76'));
    oval(128,205,39,13,'#e2e5d5');
    oval(128,205,31,9,down(196,18,'#131918','#8a9589'));
    wear(94,166,61,25,24);
    pipe(73,182,32,6);
    rect(67,177,18,20,down(177,20,'#ddddc3','#f9f2dd','#9a927f'),4);
  }

  function cabinet() {
    shadow(74,68,108,136);
    plate(74,68,108,136,down(68,136,'#d7492e','#961e12','#5d1d16'));
    plate(79,74,98,124,across(79,98,'#932a16','#c33928','#932515'));
    wear(81,77,91,111,106);
    text('F I R E',120,94,15,'#fff2d3');
    led(162,87);
    plate(86,102,71,78,'#4c1f18');
    rect(89,105,65,72,'#251f15');
    for(let i=0;i<6;i++) {
      const r=29-4*i;
      oval(122,139,r,r,'#3b3024');
      oval(122,138,r-1,r-1,down(138-r,2*r,'#b39a67','#736340'));
    }
    oval(122,138,8,8,'#561c0e');
    oval(122,138,5,5,down(133,10,...chrome));
    path([90,106,127,106,95,176,90,176],'#fff8e528');
    plate(160,110,12,61,'#531813');
    rect(163,115,6,51,'#181412');
    const y = active ? 155 : 119;
    rect(158,y,16,10,down(y,10,'#f1d5a2','#af802f','#523514'));
    text('EMERGENCY',128,192,9,'#ffe0b6');
  }

  const painters = {
    door, exit: door, keypad: door, breaker: powerBox, panel: powerBox,
    locker: lockers, log: desk, book: desk, shelf: bookcase, vendor: vending,
    mirror, tile, toilet: stall, fire: cabinet
  };
  if (kind==='hideLocker' || kind==='hideDesk') {
    paintHideFixture(kind,{c,rect,path,oval,across,down,plate,screw,shadow,wear,rand,chrome});
  } else painters[kind]?.();
  // Scuffed emulsion on solid areas, leaving shadow and glow falloff untouched.
  const pixels = c.getImageData(0,0,256,256);
  const data = pixels.data;
  for (let i=0;i<data.length;i+=4) {
    if (data[i+3]<226) continue;
    const noise=(rand()+rand()-1)*22;
    for(let k=0;k<3;k++) data[i+k]+=noise;
  }
  c.putImageData(pixels,0,0);
  return canvas;
}
