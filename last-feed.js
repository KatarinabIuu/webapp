// Each shot describes the zoom, focus in tile units from the feet and roll.
// Reduced motion holds a single composed pose throughout each shot.
const feedCues={
  basement:{
    duration:5100,cuts:[1410,2660,3760],stills:[1080,2270,3050,4270],eye:[-.16,.84],
    shots:[[1,1.11,-.1,-.12,.49,.56,0],[1.27,1.46,-.26,-.31,.56,.73,-.042],
      [1.78,1.99,-.35,-.26,.72,.78,.036],[1.14,1,-.08,0,.49,.46,0]],
    sounds:[[190,'basement',.7],[660,'shuffle',.62],[1220,'wrench',.38],
      [1640,'basement',.68],[2370,'shuffle',.47],[2690,'gulp',.7],[3150,'gulp',.73],[3750,'basement',.87],[4270,'shuffle',.32]]
  },
  library:{
    duration:4600,cuts:[890,1780,3020],stills:[410,1520,2170,3700],eye:[-.04,.55],
    shots:[[1.52,1.3,-.32,-.2,.68,.68,.035],[1.09,1.24,-.13,-.15,.56,.61,-.056],
      [1.52,1.68,-.34,-.28,.74,.77,.022],[1.02,1.19,-.04,-.16,.43,.51,0]],
    sounds:[[320,'library',.73],[575,'shuffle',.37],[814,'wrench',.47],[1280,'shuffle',.6],
      [1735,'gulp',.85],[2160,'library',.69],[2530,'gulp',.72],[3010,'library',.65],[3410,'shuffle',.32]]
  },
  restaurant:{
    duration:5400,cuts:[1340,2220,3970],stills:[650,1750,2630,4570],eye:[.13,.18],
    shots:[[1,1.12,-.39,-.21,.39,.4,.012],[1.45,1.8,-.34,-.33,.28,.3,-.033],
      [1.41,1.79,-.4,-.18,.51,.71,.01],[1.19,1,-.16,-.02,.43,.43,0]],
    sounds:[[175,'restaurant',.63],[470,'shuffle',.85],[745,'restaurant',.62],[1150,'shuffle',.88],
      [1560,'wrench',.49],[2030,'restaurant',.66],[2280,'gulp',.57],[2840,'gulp',.76],
      [3230,'restaurant',.59],[3660,'gulp',.78],[4110,'shuffle',.52],[4480,'restaurant',.54]]
  },
  exit:{
    duration:4950,cuts:[950,2170,3180],stills:[620,1590,2400,3730],eye:[.045,.33],
    shots:[[1.16,1,-.09,-.14,.48,.53,0],[.72,.72,-.08,-.1,.94,1,.019],
      [1.28,1.03,-.19,-.06,1.04,.51,-.025],[1.04,1.23,-.05,0,.47,.45,0]],
    sounds:[[120,'exit',.54],[610,'shuffle',.68],[920,'exit',.94],[1300,'shuffle',.44],
      [1860,'exit',.71],[2210,'gulp',.89],[2650,'exit',.95],[2860,'gulp',.56],[3180,'exit',.92],[3680,'shuffle',.42]]
  }
};
// A high, fixed surveillance camera in the current room. Pick an unobstructed
// reverse shot, including for attacks right next to a wall or in a dead end.
function surveillancePlate(w,h,eye) {
  const frame=makeSurface(w,h);
  const x=player.x,y=player.y;
  let cam=null;
  for(let r=2.55;r>.15&&!cam;r-=.24) {
    for(let i=0;i<16;i++) {
      const a=player.a+Math.PI*(.5+i/8);
      const cx=x+Math.cos(a)*r,cy=y+Math.sin(a)*r;
      if(!clearLine(level.grid,x,y,cx,cy))continue;
      cam={x:cx,y:cy,a:a+Math.PI};
      break;
    }
  }
  view.draw(cam||player,null,clock,...eye);
  frame.filter='saturate(.38) contrast(1.11) brightness(.82)';
  frame.drawImage(view.canvas,0,0,w,h);
  frame.filter='none';
  const shade=frame.createRadialGradient(w*.5,h*.54,h*.15,w*.5,h*.51,Math.max(w*.64,h*.59));
  shade.addColorStop(0,'#151b0e05');
  shade.addColorStop(1,'#030704ed');
  frame.fillStyle=shade;frame.fillRect(0,0,w,h);
  return frame.canvas;
}

function createLastFeed(kind,reduced) {
  const screen=byId('encounter'),out=screen.getContext('2d',{alpha:false});
  let w,h,scale,plate;
  const cue=feedCues[kind];
  const actor=spriteLayer(604,615),ink=actor.ink;
  function resize() {
    const ratio=Math.min(devicePixelRatio||1,1360/Math.max(innerWidth,innerHeight));
    w=screen.width=Math.round(innerWidth*ratio);
    h=screen.height=Math.round(innerHeight*ratio);
    scale=Math.min(h*.645,w*.67);
    plate=surveillancePlate(w,h,cue.eye);
  }
  resize();

  function paint(ms){
    const shot=cue.cuts.reduce((n,at)=>n+Number(ms>=at),0);
    const [z0,z1,x0,x1,y0,y1,tilt]=cue.shots[shot];
    const f=reduced?.5:ramp(ms,cue.cuts[shot-1]||0,cue.cuts[shot]||cue.duration);
    const zoom=z0+(z1-z0)*f;
    const limit=kind==='restaurant' ? [.54,.8,.92,.92][shot] : .92;
    const size=Math.min(scale*zoom,w*limit);
    const x=w*.5-size*(x0+(x1-x0)*f);
    const y=h*.5+size*(y0+(y1-y0)*f);
    const roll=reduced?0:tilt*(1-f*.65);
    const kick=kind==='exit' && !reduced && ms>2690 && ms<3000 ?
      h*.015*Math.sin(ms*.08)*Math.exp((2690-ms)/134) : 0;
    out.save();
    // Clamp the plate to its safe overscan on both narrow and wide displays.
    // The character can travel farther than the tracking camera.
    const crop=Math.max(1.14,zoom),abs=Math.abs(Math.sin(roll));
    const padX=Math.max(0,.5*(w*(crop-1)-abs*h)-3);
    const padY=Math.max(0,.5*(h*(crop-1)-abs*w)-3);
    const panX=Math.max(-padX,Math.min(padX,x-.5*w));
    const panY=Math.max(-padY,Math.min(padY,y-.5*h-crop*.5*scale+kick));
    out.translate(w*.5,h*.5);out.rotate(roll);
    out.drawImage(plate,panX-w*.5*crop,panY-h*.5*crop,w*crop,h*crop);
    out.restore();
    out.save();
    out.translate(x,y+kick);out.rotate(roll);
    shadowAt(out,0,0,size*.58,size*.058,.88);
    if(kind==='restaurant' && shot<=1)shadowAt(out,-size*.51,0,size*.57,size*.055,.8);
    ink.clearRect(0,0,ink.canvas.width,ink.canvas.height);
    ink.save();
    ink.translate(345,565);ink.scale(273,273);
    drawSwallow(ink,kind,ms,reduced);
    ink.restore();
    developSprite(actor,.044);
    out.imageSmoothingEnabled=false;
    out.drawImage(ink.canvas,-345*size/273,-565*size/273,ink.canvas.width*size/273,ink.canvas.height*size/273);
    out.restore();
    out.fillStyle='#2a494020';out.fillRect(0,0,w,h);
    out.fillStyle='#02050438';
    for(let row=1;row<h;row+=3)out.fillRect(0,row,w,1);
    const tick=reduced?0:Math.floor(ms/56);
    const loss=cue.cuts.some(at=>Math.abs(ms-at)<55);
    out.globalAlpha=loss&&!reduced?.18:.058;
    out.drawImage(byId('grain'),-(tick*37%147),-(tick*19%91),w+150,h+100);
    out.globalAlpha=1;
    if(!reduced&&loss) {
      const row=(tick*41)%(h*.76);
      out.drawImage(screen,0,row,w,h*.12,w*.05,row,w,h*.12);
    }
    const border=Math.round(Math.min(w,h)*.061),px=Math.max(13,Math.round(border*.45));
    out.fillStyle='#060907';out.fillRect(0,0,w,border);out.fillRect(0,h-border,w,border);
    out.font='bold '+px+'px monospace';
    out.textBaseline='middle';
    out.shadowColor='#000';out.shadowBlur=3;
    const inset=Math.max(px,border*.74), line=border+px*1.7;
    out.fillStyle='#d8e4d9';out.textAlign='left';
    out.fillText('CAM '+level.code,inset,line);
    out.textAlign='right';
    out.fillText('REC',w-inset,line);
    out.fillStyle='#eb4833';out.beginPath();out.arc(w-inset-2.65*px,line,.33*px,0,Math.PI*2);out.fill();
    out.fillStyle='#dbded9';out.textAlign='left';
    const digits=n=>String(Math.floor(n)).padStart(2,'0');
    out.fillText('00:00:'+digits(ms/1000)+':'+digits(ms%1000*.024),inset,h-border-1.62*px);
    out.shadowBlur=0;
    out.fillStyle='rgba(0,0,0,'+Math.max(1-ramp(ms,0,164),ramp(ms,cue.duration-425,cue.duration-20))+')';
    out.fillRect(0,0,w,h);
  }
  return {paint,resize,duration:cue.duration};
}

function playLastFeed(room,onEnd) {
  const layer=byId('jumpscare-layer'),skip=byId('skip-feed');
  const kind=encounters[roomMonsters[room]].kind;
  const film=createLastFeed(kind,reducedMotion.matches);
  const controller=new AbortController(),signal=controller.signal;
  let raf,start=performance.now(),paused,last=-100;
  layer.classList.remove('hidden');
  skip.hidden=false;
  audio.duckAmbience();
  function finish(){
    cancelAnimationFrame(raf);
    controller.abort();
    skip.hidden=true;
    layer.classList.add('hidden');
    audio.duckAmbience(false);
    onEnd();
  }
  function animate(){
    const ms=performance.now()-start;
    if(ms>=film.duration&&!document.hidden) {finish();return;}
    if(!document.hidden&&ms-last>=1000/25) {
      for(const [at,sound,volume] of feedCues[kind].sounds) {
        if(last<at&&ms>=at)audio.playFootstep(sound,-.06,volume);
      }
      film.paint(ms);
      last=ms;
    }
    raf=requestAnimationFrame(animate);
  }
  skip.addEventListener('click',finish,{signal});
  window.addEventListener('keydown',event=>{
    if(event.code==='Escape'&&!event.repeat){event.preventDefault();finish();}
    else if(event.code==='Space')event.preventDefault();
  },{signal});
  window.addEventListener('resize',film.resize,{signal});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)paused=performance.now();
    else if(paused!=null){start+=performance.now()-paused;paused=null;}
  },{signal});
  animate();
}
