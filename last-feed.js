// Timings (ms) shared by the two actor rigs, the camera and impact sounds.
const feedCues={
  basement:{
    duration:5580,cuts:[1070,2560,4100],stills:[778,1830,3180,4610],
    hits:[1240,2190,2990,4220],
    // The four directional whip cracks and impacts are sample-aligned
    // inside the recording. Keep the falling chips quieter than the body.
    sounds:[[180,'basement',.62],[580,'strain',.52],[1610,'basement',.48,-.3],
      [2420,'shuffle',.32,.37],[3410,'strain',.61,-.23],
      [4590,'shuffle',.51,.52],[5020,'basement',.43]]
  },
  library:{
    duration:4600,cuts:[1050,1810,3070],stills:[640,1550,2420,3640],
    hits:[810,1520,2280,2780,3240],
    sounds:[[220,'library',.6],[705,'rake',.92,.4],[810,'library',.76,-.3],
      [1420,'rake',.9,-.35],[1520,'wrench',.54,.34],[2180,'rake',.91,.4],
      [2280,'library',.61,-.36],[2690,'rake',1,-.42],[2780,'wrench',.67,.34],
      [3240,'slam',.68,-.32],[3830,'library',.45]]
  },
  restaurant:{
    duration:5400,cuts:[1340,2220,3970],stills:[650,1750,2630,4570],
    hits:[530,1210,1630,2220,2840,3660,3970],
    sounds:[[175,'restaurant',.63],[470,'shuffle',.85],[745,'restaurant',.62],[1150,'shuffle',.88],
      [1560,'wrench',.49],[2030,'restaurant',.66],[2280,'gulp',.57],[2840,'gulp',.76],
      [3230,'restaurant',.59],[3660,'gulp',.78],[4110,'shuffle',.52],[4480,'restaurant',.54]]
  },
  exit:{
    duration:4950,cuts:[900,1950,2990],stills:[680,1540,2530,3670],
    hits:[1030,1720,2320,2740,3330,3520],
    sounds:[[150,'exit',.53],[640,'strain',.48],[1030,'wrench',.51,-.19],
      [1520,'strain',.62],[1720,'wrench',.64,.15],[2090,'strain',.77],[2320,'exit',.66],
      [2640,'rake',.71],[2740,'slam',.96],[3330,'shuffle',.85,-.66],
      [3520,'walkLeft',.94,.61],[4100,'exit',.56]]
  }
};

function createLastFeed(kind,reduced,angle=nextDeathAngle()) {
  const screen=byId('encounter'),out=screen.getContext('2d',{alpha:false});
  const cue=feedCues[kind], overhead=angle==='cctv', fallen=angle==='floor';
  const front=angle==='front', side=angle==='side';
  const texels=145,pivotX=texels*2,pivotY=237;
  const actor=spriteLayer(2*pivotX,340),ink=actor.ink,shadow=makeSurface(2*pivotX,340);
  const cameraHeight=overhead?.55:kind==='basement'?(side?.56:.59):front?.68:.64;
  let w,h,scale,plate,footX,footY,shade,damage;
  function resize() {
    const ratio=Math.min(devicePixelRatio||1,1360/Math.max(innerWidth,innerHeight));
    w=screen.width=Math.max(1,Math.round(innerWidth*ratio));
    h=screen.height=Math.max(1,Math.round(innerHeight*ratio));
    // The fallen lens is almost on its side. Frame the whole swing in
    // camera coordinates before applying roll, including in portrait mode.
    const span=fallen?h:w, rise=fallen?w:h;
    const width=kind==='basement'?(front?3.02:2.83):kind==='exit'?2.58:
      kind==='restaurant'?(front?2.42:2.17):1.74;
    scale=Math.min(rise*cameraHeight,span/width);
    footX=scale*(kind==='basement'?0:kind==='exit'?(front?-.05:.085):
      kind==='restaurant'?.36:front?.165:.312);
    footY=scale*(overhead?.44:kind==='basement'?.532:kind==='library'?.435:.49);
    plate=cameraPlate(angle,w,h,scale,footY);
    if(kind==='basement')damage=createTileDamage(plate.plane,angle,ink.canvas.width,ink.canvas.height,pivotX,pivotY,texels);
    const short=Math.min(w,h);
    shade=out.createRadialGradient(w*.5,h*.49,short*.23,w*.5,h*.5,Math.hypot(w,h)*.54);
    shade.addColorStop(0,'#05060400');shade.addColorStop(.64,'#03040329');
    shade.addColorStop(1,overhead?'#000505ef':'#030403d4');
  }
  resize();

  function paint(ms) {
    const t=ms/cue.duration;
    let hit=-1;
    if(!reduced)while(ms>=cue.hits[hit+1])hit++;
    const age=hit<0?Infinity:ms-cue.hits[hit];
    const force=kind==='basement'?(hit===3?1.86:1.34):1;
    const jolt=force*Math.exp(-age/(kind==='basement'?139:113));
    const shake=jolt?Math.sin(age*.079+1.06)*jolt:0;
    const direction=(hit%2?1:-1)*(kind==='library'?-1:1);
    const recoil=jolt?direction*jolt*Math.cos(age*.034):0;
    // A ceiling mount stays bolted down. The handheld falls, bounces and
    // settles on its side. The two clean shots use different tracking paths.
    const drop=fallen&&!reduced?1-ramp(ms,80,540):0;
    const bounce=fallen&&!reduced && ms>=540?Math.exp((540-ms)/170)*Math.sin((ms-540)*.038):0;
    // In portrait the lens has already started rolling when the shot
    // opens. A wide horizontal start would crop the farthest hand.
    const fallArc=.34+.92*ramp(w/h,.75,1.03);
    const roll=fallen?-1.489+drop*fallArc+bounce*.12+shake*.007:
      overhead?0:recoil*(front?.019:.009);
    const zoom=reduced||overhead?1:fallen?1+(.028+.112*ramp(w/h,.75,1.15))*drop:
      front?1+.068*ramp(t,.12,.72)+jolt*.035:1.047-.045*ramp(t,.32,.91)+jolt*.008;
    const pan=side&&!reduced?scale*(.035*Math.sin(5.2*t-.8)+.014*recoil):
      front?scale*(kind==='library'?.044:.022)*recoil:0;
    const punch=kind==='basement'&&age<240?.017*jolt*Math.sin(age*.041):0;
    const kick=overhead?0:scale*(shake*(front?.023:.014)+bounce*.088+punch);
    out.save();
    out.translate(w/2+pan,h/2+kick);
    out.rotate(roll);out.scale(zoom,zoom);
    const e=plate.extent;
    out.drawImage(plate.image,-e/2,-e/2,e,e);
    if(kind==='exit' && ms>2300) {
      // Backlight the silhouettes against the room as the power falters.
      const rim=out.createRadialGradient(0,0,scale*.15,0,0,scale*1.44);
      rim.addColorStop(0,'#e5dbb3');rim.addColorStop(.56,'#d6c99fba');rim.addColorStop(1,'#dfd6bc00');
      out.globalAlpha=ramp(ms,2300,2500)*.56;
      out.fillStyle=rim;out.fillRect(-e/2,-e/2,e,e);
      out.globalAlpha=1;
    }
    out.translate(footX,footY-drop*scale*.14);
    damage?.ground(out,feedFrameTime(cue,ms,reduced),scale,reduced);
    ink.clearRect(0,0,2*pivotX,340);
    ink.save();
    ink.translate(pivotX,pivotY);ink.scale(texels,texels);
    drawSwallow(ink,kind,ms,reduced,angle);
    ink.restore();
    developSprite(actor,overhead?.055:.018);
    const unit=scale/texels;
    const drawLayer=src=>out.drawImage(src,-pivotX*unit,-pivotY*unit,2*pivotX*unit,340*unit);
    // Cast a moving silhouette on the floor, including the player's
    // separate limbs. Do not read back pixels (also works under file://).
    shadow.clearRect(0,0,2*pivotX,340);
    shadow.drawImage(ink.canvas,0,0);
    shadow.globalCompositeOperation='source-in';
    shadow.fillStyle='#030401';shadow.fillRect(0,0,2*pivotX,340);
    shadow.globalCompositeOperation='source-over';
    out.save();
    out.transform(1,.016,overhead?-.43:.27,overhead?.48:fallen?.056:.17,0,0);
    out.globalAlpha=overhead?.59:.51;
    drawLayer(shadow.canvas);
    out.restore();
    shadowAt(out,0,0,scale*.68,scale*(overhead?.16:.077),.84);
    out.imageSmoothingEnabled=false;
    drawLayer(ink.canvas);
    damage?.flying(out,scale);
    out.restore();

    const tick=reduced?0:Math.floor(ms/52);
    out.fillStyle=shade;out.fillRect(0,0,w,h);
    if(overhead||fallen){
      out.fillStyle=overhead?'#44665433':'#86623b1c';out.fillRect(0,0,w,h);
      out.fillStyle=overhead?'#02080448':'#03050527';
      for(let row=1;row<h;row+=3)out.fillRect(0,row,w,1);

    }
    out.globalAlpha=(overhead?.083:fallen?.072:.034)+jolt*.044;
    out.drawImage(byId('grain'),-(tick*37%147),-(tick*19%91),w+150,h+100);
    out.globalAlpha=1;
    if(overhead||fallen) recorderOverlay(out,w,h,ms,fallen);
    if(side) {
      const border=Math.min(h*.071,w*.041);
      out.fillStyle='#030303';out.fillRect(0,0,w,border);out.fillRect(0,h-border,w,border);
    }
    // The pull is seen in silhouette. Cut the signal before separation
    // and let it return only once the two shapes are already apart.
    const outage=kind==='exit'?ramp(ms,2560,2660)*(1-ramp(ms,2820,2970)):0;
    const fade=Math.max(outage,1-ramp(ms,0,150),ramp(ms,cue.duration-420,cue.duration-20));
    out.fillStyle='rgba(1,2,2,'+fade+')';
    out.fillRect(0,0,w,h);
  }
  return {paint,resize,duration:cue.duration,angle};
}

function recorderOverlay(ctx,w,h,ms,fallen) {
  const px=Math.max(12,Math.round(Math.min(w,h)*.027));
  const digits=n=>String(Math.floor(n)).padStart(2,'0');
  const time='00:00:'+digits(ms/1000)+':'+digits(ms%1000*.024);
  const inset=px*1.6;
  ctx.save();
  ctx.font='bold '+px+'px monospace';
  ctx.textBaseline='middle';ctx.shadowColor='#000';ctx.shadowBlur=3;
  ctx.fillStyle=fallen?'#fff4dd':'#d2e7d9';ctx.strokeStyle=ctx.fillStyle;
  ctx.lineWidth=Math.max(1,px*.105);
  ctx.fillText(fallen?'SP  '+time:'CAM '+level.code+'  /  CH 04',inset,inset);
  ctx.textAlign='right';ctx.fillText('REC',w-inset,inset);
  if(fallen){
    ctx.strokeRect(inset,h-inset-px,px*2,px);
    ctx.fillRect(inset+px*.16,h-inset-px*.86,px*.45,px*.72);
    ctx.fillRect(inset+px*2,h-inset-px*.73,px*.19,px*.46);
    for(const sx of [-1,1])for(const sy of [-1,1]){
      ctx.save();ctx.translate(w*.5+sx*w*.103,h*.5+sy*h*.106);ctx.scale(sx,sy);
      ctx.globalAlpha=.46;ctx.beginPath();ctx.moveTo(-px,0);ctx.lineTo(0,0);
      ctx.lineTo(0,-px);ctx.stroke();ctx.restore();
    }
  }else{
    ctx.textAlign='left';ctx.fillText(time,inset,h-inset);
  }
  ctx.fillStyle='#ea5039';ctx.beginPath();ctx.arc(w-inset-2.57*px,inset,.31*px,0,Math.PI*2);ctx.fill();
  ctx.restore();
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
  audio.playFinal(kind);
  function finish(){
    cancelAnimationFrame(raf);
    controller.abort();
    skip.hidden=true;
    layer.classList.add('hidden');
    audio.stopFinal();
    audio.duckAmbience(false);
    onEnd();
  }
  function animate(){
    const ms=performance.now()-start;
    if(ms>=film.duration&&!document.hidden) {finish();return;}
    if(!document.hidden&&ms-last>=1000/48) {
      if(film.angle==='floor' && !reducedMotion.matches && last<540 && ms>=540)audio.playFootstep('drop',-.26,.62);
      if(kind==='basement')feedCues.basement.hits.forEach((at,i)=>{
        if(last<at&&ms>=at)audio.playFootstep('ceramic',i%2?.62:-.62,i===3?.32:.24);
      });
      for(const [at,sound,volume,pan=0] of feedCues[kind].sounds) {
        if(last<at&&ms>=at)audio.playFootstep(sound,pan,volume*.38);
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
    if(document.hidden) {
      paused=performance.now();
      audio.stopFinal();
    } else if(paused!=null) {
      const ms=paused-start;
      start+=performance.now()-paused;
      paused=null;
      if(ms<film.duration)audio.playFinal(kind,ms);
    }
  },{signal});
  animate();
}
