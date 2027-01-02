// Sound is measured in the original clip's time domain. Distance, panning,
// muting and room filtering must never change how far a jaw can open.
function vocalLevel(kind,slot,age) {
  const curve=callLevels[kind]?.[slot];
  const bin=age*50,i=Math.floor(bin);
  if(!curve||i<0||i>=curve.length-1)return 0;
  const a=curve.charCodeAt(i),b=curve.charCodeAt(i+1);
  return (a+(b-a)*(bin-i))/255;
}

const breathingRates={basement:2.69,library:2.24,restaurant:3.17,exit:1.85};
function vocalPose(kind,time,call) {
  const {sin,cos}=Math;
  const phase=breathingRates[kind]*time;
  const breath=.83*sin(phase)+.21*sin(2*phase-.7)+.08*sin(.37*phase);
  const slot=call?.slot,age=call?.age||0;
  const level=dt=>slot?vocalLevel(kind,slot,age-dt):0;
  const weight=slot==='rough'?.45:slot==='low'?.34:slot==='final'?.82:1;
  const voice=(level(-.014)*.81+.19*level(.021))*weight;
  // The rib cage follows the mouth, with a slower release. A short kick
  // travels through the throat at the onset of each loud syllable.
  const push=(.36*level(.023)+.42*level(.09)+.22*level(.184))*weight;
  const attack=Math.max(0,voice-.72*level(.095)*weight);
  const tremor=voice*(sin(age*45)+.45*sin(age*73));
  const pant=.063+.045*cos(phase-.83);
  const gape=Math.min(1,Math.max(0,pant+voice*.968+tremor*.052));
  return {breath,voice,push,attack,tremor,gape};
}

// The original faces are mapped to eye / hinge coordinates just once.
// Animate only the mouth: move both tooth rows as units, interpolate the
// flexible tissue in between, then return the jaw to its original angle.
// No readbacks of the artwork are necessary, including on file://.
const jawRig=(()=>{
  const sources=new WeakMap();
  const size=452,mid=size/2;
  let band;
  function source(image,kind,mark,profile) {
    if(sources.has(image))return sources.get(image);
    const [x,y,a,sx,sy]=mark;
    const split=!profile&&(kind==='restaurant'||kind==='basement');
    const c=makeSurface(size,size);
    c.translate(mid,mid);
    if(split)c.rotate(-Math.PI*.5);
    c.scale(1/sx,1/sy);
    c.rotate(-a);
    c.drawImage(image,-x,-y);
    const src={image:c.canvas,split};
    sources.set(image,src);
    return src;
  }

  function render(ctx,image,kind,mark,open,profile=false,closeup=false) {
    const src=source(image,kind,mark,profile);
    const [x,y,angle,sx,sy]=mark;
    const ink=band??=makeSurface(size,size);
    ink.clearRect(0,0,size,size);
    const jaw=kind==='exit',mask=kind==='library',shell=kind==='basement';
    const split=src.split;
    const width=shell?12:22;
    // All positions are measured on the unstretched portrait. Only the
    // dark throat stretches. Keep the eyes, teeth and jaw tips intact.
    const gap=split?(shell?35*open-9:63*open-17):
      profile?(jaw?67*open-23:mask?37*open-11:8*open):
      jaw?131*open-53:117*open-46;
    const top=split?-width:profile?(jaw?-2:mask?11:-28):jaw?37:62;
    const bottom=split?width:profile?(jaw?40:mask?42:51):jaw?99:118;
    const edge=split?.5:jaw?.25:0;
    const offset=u=>Math.max(0,Math.min(1,(u-top)/(bottom-top)))-edge;
    const target=u=>Math.round(mid+u+offset(u)*gap*(split?2:1));
    let y0=target(-mid);
    for(let u=-mid;u<mid;) {
      const next=Math.min(mid,u+(u<top-40||u>bottom+50?9:2));
      const y1=target(next);
      if(y1>y0) {
        const d=(u+next)*.5;
        let spread=0,slide=0;
        if(profile) {
          // A profile has only one visible hinge. Drop the chin back
          // towards the neck, or thrust a split beak out past the eye.
          slide=kind==='restaurant'?-23*open*ramp(d,-47,29):
            (jaw?27:13)*open*(offset(d)+edge);
        }else if(split) {
          spread=-open*.084*(1-ramp(Math.abs(d),5,81));
          slide=(d<0?1:-1)*open*(shell?6:9)*ramp(Math.abs(d),2,34);
        }else{
          const rim=ramp(d,top-21,top+25)*(1-ramp(d,bottom+4,bottom+45));
          spread=(mask?.91:.22)*(open-.18)*rim;
          slide=(mask?-12:7)*open*(offset(d)+edge);
        }
        ink.drawImage(src.image,0,mid+u,size,next-u,
          Math.round(slide-mid*spread),y0,Math.round(size*(1+spread)),y1-y0);
      }
      y0=y1;u=next;
    }
    if(profile&&(mask||kind==='restaurant')){
      // The profile sheet only shows the exterior lip. The inside comes
      // into view along the leading edge as the jaw unhinges.
      ink.save();
      ink.translate(mid,mid);
      const width=mask?1+9*open:4+17*open;
      const bottom=mask?38+33*open:67+4*open;
      const x=mask?-35:-41-12*open,y=mask?9:-37;
      const lip=mask?-17+15*open:-30-19*open;
      const rim=ink.createLinearGradient(x,y,lip+width,bottom);
      rim.addColorStop(0,mask?'#252326':'#2c190e');
      rim.addColorStop(.42,'#030202');rim.addColorStop(.71,'#0a0706');
      rim.addColorStop(1,mask?'#3b3530':'#4d2916');
      ink.fillStyle=rim;
      ink.beginPath();
      ink.moveTo(x,y);
      ink.bezierCurveTo(x+width*1.33,y+2,lip+width,bottom-10,lip,bottom);
      ink.quadraticCurveTo((lip+x)*.5-width*.46,(bottom+y)*.5,x,y);
      ink.fill();
      ink.restore();
    }
    if(closeup) {
      // Feather the moving patch into the neck without lifting the
      // grabbing hand or flattening the whole torso.
      const radius=shell?91:mask?126:192;
      const cy=split?0:mask?91:60;
      const g=ink.createRadialGradient(mid,mid+cy,radius*.61,mid,mid+cy,radius);
      g.addColorStop(0,'black');g.addColorStop(1,'transparent');
      ink.globalCompositeOperation='destination-in';
      ink.fillStyle=g;ink.fillRect(0,0,size,size);
      ink.globalCompositeOperation='source-over';
    }
    ctx.save();
    ctx.translate(x,y);ctx.rotate(angle);ctx.scale(sx,sy);
    if(split)ctx.rotate(Math.PI*.5);
    ctx.drawImage(ink.canvas,-mid,-mid);
    ctx.restore();
  }

  // Reuse a small number of open-mouth poses while the camera turns.
  function face(r,profile,frame) {
    const key=profile?-1-frame:frame;
    const cache=r.jaws??=new Map();
    if(cache.has(key))return cache.get(key);
    const cell=profile?r.profile:r.face;
    const [x,y,a,sx,sy]=profile?[0,0,0,1,1]:faceMarks[r.kind].walk;
    const pad=profile?45:64,rad=cell.x+pad;
    const c=makeSurface(2*rad,2*rad);
    c.translate(pad,pad);
    render(c,cell.image,r.kind,[cell.x+x,cell.y+y,a,sx,sy],frame/20,profile);
    const result={image:c.canvas,x:rad,y:rad};
    cache.set(key,result);
    if(cache.size>24)cache.delete(cache.keys().next().value);
    return result;
  }
  function close(ctx,image,kind,id,open) {
    // Close-ups are already wide-eyed and fill the frame. Preserve the
    // shoulder seams in these hand-painted holds.
    render(ctx,image,kind,faceMarks[kind].grip[id],.23+open*.66,false,true);
  }
  return {face,close};
})();
