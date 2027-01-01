// Keep the film on the player's side of the lens as the creature moves.
function createStruggle() {
  const canvas = document.getElementById('bleed');
  const ink = canvas.getContext('2d');
  const button = document.getElementById('resist');
  const unit = x => Math.max(0, Math.min(1, x));
  const seed = (Math.random() * 0xffffffff) >>> 0;
  let w, h, film, pixels, depth, spray, drops;
  let state, currentCount, goal;
  button.innerHTML = `
    <span class="breakout-action">
      <kbd>SPACE</kbd>
      <span class="breakout-tap">여기를</span> 연타해서 벗어나기
      <span class="breakout-score"><b></b> / <span></span></span>
    </span>
    <span class="breakout-progress"></span>
    <span class="breakout-timer"><i></i></span>
    <span class="breakout-result"></span>`;
  const total = button.querySelector('.breakout-score span');
  const score = button.querySelector('b');
  const meter = button.querySelector('.breakout-progress');
  const timer = button.querySelector('.breakout-timer i');
  const result = button.querySelector('.breakout-result');
  button.hidden = true;

  // Interpolate from a thin rusty stain through a wet red rim to a dark clot.
  const stops = [
    [0, 75,0,2,0], [65, 128,3,4,68], [93, 147,2,2,116],
    [99, 184,10,6,170], [103, 97,1,3,212], [118, 122,0,1,223],
    [170, 65,1,2,240], [233, 22,0,1,253], [350, 6,0,1,255]
  ];
  const palette = new Uint8ClampedArray(351 * 4);
  for (let i=1; i<stops.length; i++) {
    const a=stops[i-1], b=stops[i];
    for (let j=a[0]; j<=b[0]; j++) {
      const t=(j-a[0])/(b[0]-a[0]);
      for (let c=0; c<4; c++) palette[j*4+c]=a[c+1]*(1-t)+b[c+1]*t;
    }
  }
  const colors = new Uint32Array(palette.buffer);

  function resize() {
    const aspect = Math.max(1, innerWidth)/Math.max(1, innerHeight);
    const width = Math.max(1, Math.round(Math.min(540, Math.sqrt(120000*aspect))));
    const height = Math.max(1, Math.round(Math.min(540, width/aspect)));
    if (w===width && h===height) return;
    canvas.width=w=width;
    canvas.height=h=height;
    film=ink.createImageData(w,h);
    pixels=new Uint32Array(film.data.buffer);
    depth=new Int16Array(w*h);
    let n=seed;
    const rand=() => ((n=Math.imul(n,1664525)+1013904223)>>>0)/4294967296;

    // Cache a rough, uneven meniscus. The frame loop only needs a palette shift.
    for (let step=64; step>=2; step/=2) {
      const stride=Math.ceil(w/step)+1;
      const grid=Float32Array.from({length:stride*(Math.ceil(h/step)+1)},()=>rand()-.5);
      const weight=6*Math.sqrt(step);
      for (let y=0; y<h; y++) {
        const row=Math.floor(y/step)*stride, fy=(y%step)/step;
        for (let x=0; x<w; x++) {
          const p=row+Math.floor(x/step), fx=(x%step)/step;
          const a=grid[p]*(1-fx)+grid[p+1]*fx;
          const b=grid[p+stride]*(1-fx)+grid[p+stride+1]*fx;
          depth[y*w+x]+=weight*(a*(1-fy)+b*fy);
        }
      }
    }
    for (let i=0; i<depth.length; i++) {
      const x=(i%w)/w*2-1, y=Math.floor(i/w)/h*2-.95;
      depth[i]+=Math.sqrt(x*x+y*y)*202-140+rand()*7;
    }

    // Directional spatter with fine satellites breaking off each trail.
    const layer=document.createElement('canvas');
    layer.width=w; layer.height=h;
    const ctx=layer.getContext('2d');
    spray=layer;
    for (let j=0; j<32; j++) {
      const angle=rand()*Math.PI*2, r=.25+rand()*.28;
      ctx.save();
      ctx.translate(w*(.5+r*Math.cos(angle)),h*(.5+r*Math.sin(angle)));
      ctx.rotate(angle+rand()-.5);
      for (let i=0; i<36; i++) {
        const s=.32+rand()**6*2.7, x=rand()**2*80;
        const y=(rand()-.5)*(10+x*.45);
        ctx.fillStyle=i%3 ? '#570002bd' : '#a90805b0';
        ctx.beginPath();
        ctx.moveTo(x-s*rand()*5,y);
        ctx.quadraticCurveTo(x+s,y-1.7*s,x+s,y);
        ctx.quadraticCurveTo(x+s,y+1.4*s,x-s,y+s*.3);
        ctx.fill();
      }
      ctx.restore();
    }
    drops=Array.from({length:20},(_,i)=>({
      x:(i+rand())*w/20, radius:.6+rand()**2*3,
      start:rand()*.4, speed:.34+rand()*.65, lean:rand()*9-4.5
    }));
  }

  function stain(blood, ms, reduced, pulse) {
    if (blood<=0) {
      canvas.hidden=true;
      return;
    }
    canvas.hidden=false;
    const b=unit(blood);
    const beat=reduced ? 0 : Math.sin(ms*.009)*3-pulse*7;
    const fill=Math.round(164*b+unit((b-.78)/.22)**2*156+beat);
    for (let i=0; i<pixels.length; i++) {
      pixels[i]=colors[Math.max(0, Math.min(350, depth[i]+fill))];
    }
    ink.putImageData(film,0,0);
    ink.globalAlpha=unit(b*4)*unit((1-b)*4);
    ink.drawImage(spray,0,0);
    for (const {x,radius:r,start,speed,lean} of drops) {
      const y=(b-start)*speed*h;
      if (y<=0) continue;
      ink.save();
      ink.translate(x,y);
      ink.fillStyle='#430001bc';
      ink.beginPath();
      ink.moveTo(lean-r*2,-y);
      ink.bezierCurveTo(-r,y*-.55,-r*.32,-r*2,-r,0);
      ink.bezierCurveTo(-r,2*r,r,2*r,r,0);
      ink.bezierCurveTo(r*.64,-r*3,r,-y*.68,lean+2*r,-y);
      ink.fill();
      ink.strokeStyle='#fb756256';
      ink.beginPath();
      ink.moveTo(-r*.55,-r*1.8);
      ink.quadraticCurveTo(-r*.82,r*.16,-r*.23,r*.48);
      ink.stroke();
      ink.restore();
    }
    ink.globalAlpha=1;
    canvas.style.opacity=unit(b*8);
  }

  function draw({ms,blood,count,needed,remaining,status,pulse=0,reduced}) {
    stain(blood,ms,reduced,pulse);
    const next=status==='resist' && !Number.isFinite(needed) ? 'spent' : status;
    if (state!==next) {
      state=next;
      button.dataset.state=state;
      button.hidden=state==='grab' || state==='lost';
      button.disabled=state!=='resist';
      result.textContent=state==='escaped' ? '뿌리쳤다' :
        state==='spent' ? '더는 힘이 들어가지 않는다' : '';
    }
    if (state!=='resist') return;
    if (goal!==needed) {
      total.textContent=goal=needed;
      meter.innerHTML='<i></i>'.repeat(needed);
      currentCount=undefined;
    }
    if (currentCount!==count) {
      score.textContent=currentCount=count;
      for (let i=0; i<goal; i++) meter.children[i].classList.toggle('full', i<count);
    }
    timer.style.transform='scaleX('+unit(remaining)+')';
    button.style.setProperty('--press', reduced ? 0 : pulse);
  }

  function dispose() {
    canvas.hidden=button.hidden=true;
    delete button.dataset.state;
  }
  resize();
  return {draw, resize, dispose};
}
