// All parts come from B_ntt.png. Work at 1000 units per body height, feet at Y = 0.
window.drawBasementCrawl = (() => {
  const tau = 2 * Math.PI;
  const mix = (a, b, f) => a + (b - a) * f;
  const cache = new WeakMap();

  function surface(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas.getContext('2d');
  }

  // Unwrap a front tentacle into a skin strip, using the two edges at each source row.
  // Drawing directly from the image also works when the game is opened via file://.
  function materials(sprite) {
    if (cache.has(sprite)) return cache.get(sprite);
    const torso = surface(290, 550);
    torso.filter = 'saturate(.39) contrast(1.27) brightness(.91)';
    torso.drawImage(sprite, 510, 130, 290, 550, 0, 0, 290, 550);
    const strip = surface(144, 750);
    const edges = [
      [410, 533, 607], [455, 480, 583], [500, 441, 540], [560, 395, 511],
      [620, 351, 482], [695, 310, 461], [780, 272, 423], [845, 247, 384],
      [915, 224, 337], [985, 200, 278], [1050, 171, 218], [1110, 143, 169],
      [1160, 120, 126]
    ];
    let i = 0;
    for (let row = 0; row < strip.canvas.height; row++) {
      const y = 410 + row;
      if (y > edges[i+1][0]) i++;
      const a = edges[i], b = edges[i+1], f = (y-a[0])/(b[0]-a[0]);
      const left = mix(a[1], b[1], f), right = mix(a[2], b[2], f);
      strip.drawImage(sprite, left, y, right-left, 1, 0, row, 144, 1);
    }
    // Dark round underside, narrow wet highlight, muted yellow tip.
    const skin = surface(144,750);
    skin.filter = 'saturate(.31) contrast(1.35) brightness(.85)';
    skin.drawImage(strip.canvas,0,0);
    skin.filter = 'none';
    const shade = skin.createLinearGradient(0,0,144,0);
    for (const [stop,color] of [[0,'#070900d0'],[.26,'#150d044a'],[.40,'#efecc908'],
      [.47,'#fcffd734'],[.53,'#0000'],[.76,'#110d09a3'],[1,'#060502ed']]) shade.addColorStop(stop,color);
    skin.fillStyle = shade;
    skin.fillRect(0,0,144,750);
    const art = { skin: skin.canvas, torso: torso.canvas };
    cache.set(sprite,art);
    return art;
  }

  // Project a tapered tube along a chain of cubic curves. Clip once to the silhouette
  // and overlap the texture slices at joints so sharp bends do not expose seams.
  function tube(ctx, skin, knots, radius, shade, steps = 12) {
    const points = [];
    const n = (knots.length - 1) / 3;
    for (let i = 0; i < n; i++) {
      const [a,b,c,d] = knots.slice(i*3,i*3+4);
      for (let j = i ? 1 : 0; j <= steps; j++) {
        const t = j / steps, u = 1 - t;
        const cubic = k => u*u*u*a[k] + 3*t*u*u*b[k] + 3*t*t*u*c[k] + t*t*t*d[k];
        const v = (i+t)/n;
        points.push({x:cubic(0),y:cubic(1),r:radius*(.72 + .41*Math.sin(v*3.6))*(1-v**4)+.9});
      }
    }
    const last = points.length-1;
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= last; i++) {
      const p = points[i], a = points[Math.max(i-1,0)], b = points[Math.min(i+1,last)];
      const m = p.r / (Math.hypot(b.x-a.x,b.y-a.y) || 1);
      p.nx = (b.y-a.y)*m;
      p.ny = (a.x-b.x)*m;
      ctx.lineTo(p.x+p.nx,p.y+p.ny);
    }
    for (let i = last; i >= 0; i--) {
      const p = points[i];
      ctx.lineTo(p.x-p.nx,p.y-p.ny);
    }
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = '#17160f';
    ctx.fill();
    const slice = skin.height / last;
    for (let i = 0; i < last; i++) {
      const p = points[i], q = points[i+1];
      const dx = q.x-p.x, dy = q.y-p.y, len = Math.hypot(dx,dy) || 1;
      const w = Math.max(p.r,q.r) * 1.04;
      // Cover the outside of a turn all the way to the neighbouring ring.
      const leading = 1.5+Math.abs((p.nx*dx+p.ny*dy)/len);
      const trailing = 1.5+Math.abs((q.nx*dx+q.ny*dy)/len);
      ctx.save();
      ctx.transform(dy/len,-dx/len,dx/len,dy/len,p.x,p.y);
      ctx.drawImage(skin,0,i*slice,skin.width,slice,-w,-leading,w*2,len+leading+trailing);
      ctx.restore();
    }
    const first = points[0];
    const root = ctx.createRadialGradient(first.x,first.y,0,first.x,first.y,2.9*radius);
    root.addColorStop(0,'#040402d6');
    root.addColorStop(1,'#0000');
    ctx.fillStyle = root;
    ctx.fill();
    if (shade > 0) {
      ctx.globalAlpha *= shade;
      ctx.fillStyle = '#090b08';
      ctx.fill();
    }
    ctx.restore();
  }

  function stride(ctx, skin, phase, lunge, side, pair, baseX, baseY) {
    const angle = (phase + [0,.49,.16,.59][pair] + (side < 0 ? .5 : 0)) % 1;
    // Feet carry weight for 58% of the cycle. The other 42% is a fast recovery
    // stroke that picks up, reaches past the body, and strikes the floor.
    const swing = Math.max(0,(angle-.58)/.42);
    const lift = Math.sin(Math.PI*swing);
    const reach = angle < .58 ? .5-angle/.58 : swing*swing*(3-2*swing)-.5;
    const front = pair === 3;
    const z = -.39 + pair*.19 + reach*.62;
    const extension = 1 + .47*z;
    const distance = [755,920,720,403][pair];
    const grab = lunge * [0,.23,.46,1][pair];
    const footX = mix(distance*extension + lift*70, front ? 688 : 846, grab);
    const footY = mix(z*340 - lift*(180+pair*45), front ? -351 : -704, grab);
    const root = side*baseX + 55, peak = [552,698,553,438][pair] + lift*110;
    const knee = mix([475,603,468,322][pair] + z*186, front ? 459 : 700, grab);
    const bend = mix(-peak, front ? -955 : -814, grab);
    const middle = mix(footY,bend,.52);
    const width = (29+pair*12)*extension*(1+grab*.34);
    ctx.save();
    ctx.scale(side,1);
    if (lift < .9 && grab < .6) {
      ctx.save();
      ctx.translate(footX,z*340);
      ctx.scale(102,14);
      const shadow = ctx.createRadialGradient(0,0,0,0,0,1);
      shadow.addColorStop(0,'#020200e1');
      shadow.addColorStop(1,'#0000');
      ctx.globalAlpha *= (1-lift)*(1-grab);
      ctx.fillStyle = shadow;
      ctx.fillRect(-1,-1,2,2);
      ctx.restore();
    }
    tube(ctx,skin,[
      [root,baseY],
      [root+110,baseY+42], [knee-156,bend], [knee,bend],
      [knee+156,bend], [footX+51,middle], [footX+30,mix(footY,middle,.37)],
      [footX+18,mix(footY,middle,.1)], [footX-66-131*grab,footY-14*lift], [footX-96-360*grab,footY-grab*125]
    ],width,[.65,.40,.24,.10][pair],grab>.36?20:12);
    ctx.restore();
  }

  function face(ctx, torso, phase, lunge, x, y) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(-.08*Math.sin(phase*tau+.6) + .036*Math.sin(phase*tau*2));
    ctx.scale(1.94,1.94);
    const gape = .022 + .016*Math.sin(phase*tau*2) + .135*lunge;
    ctx.fillStyle = '#060403';
    ctx.beginPath();
    ctx.ellipse(0,4,39+gape*70,117,0,0,tau);
    ctx.fill();
    if (lunge > 0) {
      ctx.save();
      ctx.clip();
      ctx.globalAlpha *= .105*lunge;
      ctx.drawImage(torso,92,274,78,210,-44,-105,88,210);
      ctx.restore();
    }
    for (const side of [-1,1]) {
      ctx.save();
      ctx.translate(0,120);
      ctx.rotate(gape*side);
      ctx.translate(0,-120);
      ctx.beginPath();
      ctx.moveTo(8,-124);
      if (side < 0) {
        ctx.bezierCurveTo(-72,-132,-130,-6,-51,77);
        ctx.quadraticCurveTo(-20,111,-10,121);
      } else {
        ctx.bezierCurveTo(80,-139,116,-33,76,42);
        ctx.quadraticCurveTo(51,103,-10,121);
      }
      ctx.quadraticCurveTo(-26,-18,8,-124);
      ctx.clip();
      ctx.drawImage(torso,-150,-143);
      ctx.restore();
    }
    ctx.restore();
  }

  return function drawBasementCrawl(ctx,sprite,phase,lunge) {
    if (!sprite.naturalWidth) return;
    phase -= Math.floor(phase);
    lunge = Math.max(0,Math.min(1,lunge));
    const {skin,torso} = materials(sprite);
    const t = phase*tau, x = Math.sin(t)*49*(1-lunge), y = -680 + 41*Math.cos(2*t+.6)*(1-lunge);
    const hubY = y+303;
    ctx.save();
    ctx.scale(.001,.001);
    for (let pair=0;pair<4;pair++) {
      if (pair === 2) {
        for (const side of [-1,1]) {
          ctx.save();
          ctx.scale(side,1);
          const sway = 70*Math.sin(t+side);
          tube(ctx,skin,[
            [side*x,hubY],[245,hubY-99],[251+sway,-664],[309+sway,-828],
            [367+sway,-992],[508+sway,-975+side*sway],[466+sway,-863+side*sway]
          ],24,.17,16);
          ctx.restore();
        }
        ctx.save();
        ctx.translate(x,hubY);
        ctx.scale(1.8,1.9);
        ctx.beginPath();
        ctx.ellipse(0,2,91,128,0,0,tau);
        ctx.clip();
        ctx.drawImage(torso,-150,-315);
        const belly = ctx.createRadialGradient(1,-106,24,0,-106,224);
        belly.addColorStop(0,'#0c0c09a0');
        belly.addColorStop(1,'#090b08f9');
        ctx.fillStyle = belly;
        ctx.fill();
        ctx.restore();
      }
      for (const side of [-1,1]) stride(ctx,skin,phase,lunge,side,pair,x,hubY);
    }
    for (const side of [-1,1]) {
      const bend = 48*Math.cos(t*2+side), tip = 25+.75*bend;
      ctx.save();
      ctx.translate(x,hubY-106);
      ctx.scale(side,1);
      tube(ctx,skin,[
        [32,0],[55,114],[91+bend,160],[102+bend,265],
        [113+bend,370],[tip,374],[tip+12,323]
      ],28,.37,16);
      ctx.restore();
    }
    face(ctx,torso,phase,lunge,x,y);
    ctx.restore();
  };
})();
