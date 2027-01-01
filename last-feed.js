// A high, fixed surveillance camera in the current room. Pick an unobstructed
// reverse shot, including for attacks right next to a wall or in a dead end.
function surveillancePlate(w,h) {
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
  view.draw(cam||player,null,clock,-.145,.825);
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
  const actor=spriteLayer(432,336),ink=actor.ink;
  function resize() {
    const ratio=Math.min(devicePixelRatio||1,1360/Math.max(innerWidth,innerHeight));
    w=screen.width=Math.round(innerWidth*ratio);
    h=screen.height=Math.round(innerHeight*ratio);
    scale=Math.min(h*.645,w*.67);
    plate=surveillancePlate(w,h);
  }
  resize();

  function paint(ms){
    const close=ms>=1450&&ms<3010;
    // The middle shot crops tightly on the struggling boots. Keep them
    // inside the portrait gate as well as the wide one.
    const zoom=reduced?1:close?Math.min(w/scale*.85,1.44+.14*ramp(ms,1610,2800)):1+.058*ramp(ms,50,1440);
    const feet=h*.51+scale*.49;
    const size=scale*zoom;
    const x=w*.5+size*(close&&!reduced?.092:.042);
    const y=close&&!reduced?h*.5+size*.644:feet;
    out.save();
    out.translate(x,y);
    out.scale(zoom,zoom);
    out.drawImage(plate,-(w*.5+scale*.042),-feet,w,h);
    out.restore();
    shadowAt(out,x,y,scale*.61,scale*.084,.95);
    ink.clearRect(0,0,432,336);
    ink.save();
    ink.translate(216,310);ink.scale(255,255);
    drawSwallow(ink,kind,ms,reduced);
    ink.restore();
    developSprite(actor,.044);
    out.imageSmoothingEnabled=false;
    out.drawImage(ink.canvas,x-216*size/255,y-310*size/255,432*size/255,336*size/255);
    out.fillStyle='#2a494020';out.fillRect(0,0,w,h);
    out.fillStyle='#02050438';
    for(let row=1;row<h;row+=3)out.fillRect(0,row,w,1);
    const tick=reduced?0:Math.floor(ms/56);
    const loss=Math.min(Math.abs(ms-1450),Math.abs(ms-3010))<68;
    out.globalAlpha=loss&&!reduced?.35:.082;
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
    out.fillStyle='rgba(0,0,0,'+Math.max(1-ramp(ms,0,164),ramp(ms,3890,4280))+')';
    out.fillRect(0,0,w,h);
  }
  return {paint,resize};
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
    if(ms>=4300&&!document.hidden) {finish();return;}
    if(!document.hidden&&ms-last>=1000/25) {
      for(const [at,sound,volume] of [[115,'shuffle',.84],[370,kind,.88],
        [1420,'gulp',1],[2040,'gulp',.72],[2550,'gulp',.84],[3005,kind,1],[3420,'shuffle',.5]]) {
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
