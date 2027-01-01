// Keep the film on the player's side of the lens as the creature moves.
function createStruggle() {
  const canvas = document.getElementById('bleed');
  const ink = canvas.getContext('2d');
  const button = document.getElementById('resist');
  const unit = x => Math.max(0, Math.min(1, x));
  const seed = (Math.random() * 0xffffffff) >>> 0;
  let w, h, film, pixels, depth;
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

  // Let the edges of the image lose exposure as the grip tightens.
  const stops = [
    [0, 33,34,25,0], [62, 26,28,22,24], [96, 20,24,20,70],
    [118, 14,19,17,167], [153, 9,13,12,219], [200, 4,6,5,245],
    [240, 2,4,4,254], [350, 0,0,0,255]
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

    // Cache an uneven vignette. The frame loop only needs a palette shift.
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

  }

  function dim(darkness, ms, reduced, pulse) {
    if (darkness<=0) {
      canvas.hidden=true;
      return;
    }
    canvas.hidden=false;
    const b=unit(darkness);
    const beat=reduced ? 0 : Math.sin(ms*.009)*3-pulse*7;
    const fill=Math.round(164*b+unit((b-.78)/.22)**2*156+beat);
    for (let i=0; i<pixels.length; i++) {
      pixels[i]=colors[Math.max(0, Math.min(350, depth[i]+fill))];
    }
    ink.putImageData(film,0,0);
    canvas.style.opacity=unit(b*8);
  }

  function draw({ms,darkness,count,needed,remaining,status,pulse=0,reduced}) {
    dim(darkness,ms,reduced,pulse);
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
