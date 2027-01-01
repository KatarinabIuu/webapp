// The mantle, rear feelers and both gold-tipped arms are individual parts of
// B_ntt.png. Coordinates below follow the original 1264 px illustration.
window.drawBasementCrawl = (() => {
  const tau = Math.PI*2;
  const cache = new WeakMap();
  function separate(sprite) {
    if (cache.has(sprite)) return cache.get(sprite);
    const source = makeSurface(632,632);
    source.filter = 'saturate(.74) brightness(.86) contrast(1.1)';
    source.drawImage(sprite,0,0,632,632);
    const left='M478 449 C562 353 652 379 620 460 Q569 474 535 526 C488 619 492 791 395 887 Q244 1063 140 1177 L90 1188 C307 751 252 764 382 551 Z';
    const right='M666 397 C687 368 730 383 736 420 C748 602 995 789 1044 963 Q1111 1143 1183 1228 L1125 1220 C862 1056 764 941 722 819 Q673 590 663 442 Z';
    const curl='M638 411 L672 428 C675 636 541 752 570 886 Q579 993 745 1070 L705 1082 C548 1057 478 950 476 847 C469 719 628 595 638 411Z';
    function part(path,...remove) {
      const cut = makeSurface(632,632);
      cut.scale(.5,.5);
      cut.save();
      cut.clip(new Path2D(path));
      cut.drawImage(source.canvas,0,0,1264,1264);
      cut.globalCompositeOperation='destination-out';
      for(const mask of remove) cut.fill(new Path2D(mask));
      cut.restore();
      return cut.canvas;
    }
    const parts = {
      crownL:part('M280 264 L304 172 H473 L466 36 H541 L548 198 L575 287 L596 398 L540 404 L485 381 L390 319 L286 380 Z'),
      crownR:part('M708 355 L782 274 L849 175 H939 L934 336 L847 373 L826 419 L789 423 L721 379Z'),
      finL:part('M64 517 L104 357 L389 367 L526 445 L514 472 L475 469 L344 531 L307 523 L300 468 L245 510Z',left),
      finR:part('M731 388 L805 432 Q855 410 912 336 L1142 350 L1203 553 L1047 518 L937 444 Q825 550 745 467 Z'),
      skirtL:part('M614 470 L417 553 L19 619 L30 899 L124 885 L258 724 L465 610 L604 553 Z',left,curl),
      skirtR:part('M738 484 L837 499 L1001 519 L1125 557 L1237 704 L1222 766 L1095 693 L1120 893 H989 L821 708 L785 601 Z',right),
      tail:part('M645 468 L692 495 L705 743 L766 998 L708 998 L708 887 L622 942 L601 853 L565 768 L610 554Z',right,curl),
      curl:part(curl),
      abdomen:part('M572 349 L706 283 L741 364 L761 503 L671 598 L576 542 L540 422Z'),
      left:part(left),
      right:part(right),
      jawL:part('M666 157 Q630 275 651 399 C539 354 541 199 632 151 Q663 141 666 157Z'),
      jawR:part('M666 157 C694 121 783 202 742 313 Q717 377 651 399 Q670 263 666 157Z')
    };
    // The front arm obscures part of the coiled feeler in the source.
    // Continue the same textured taper behind it so it stays connected on lift.
    const bridge=parts.skirtL.getContext('2d');
    bridge.save();
    bridge.translate(309,635);
    bridge.rotate(-.41);
    bridge.beginPath();
    bridge.ellipse(131,1,165,38,0,0,tau);
    bridge.clip();
    bridge.drawImage(source.canvas,182,203,17,15,-36,-44,344,98);
    bridge.globalCompositeOperation='source-atop';
    bridge.fillStyle='#2119066e';
    bridge.fillRect(-35,-50,345,99);
    bridge.restore();
    cache.set(sprite,parts);
    return parts;
  }

  function swing(ctx,image,px,py,angle,stretch=1) {
    ctx.save();
    ctx.translate(px,py);
    ctx.rotate(angle);
    ctx.scale(1,stretch);
    ctx.drawImage(image,-px,-py,1264,1264);
    ctx.restore();
  }

  // Project the two chains of flexing segments towards the lens. Each arm
  // plants its tip, pulls the mantle forward, then curls up on the return.
  function pull(ctx,image,side,cycle,reach,bob) {
    const left=side<0;
    const swing=Math.max(0,(cycle-.57)/.43);
    const lift=Math.sin(Math.PI*swing);
    const plant=cycle<.57 ? 1-cycle/.57 : swing*swing*(3-2*swing);
    const pluck=reach*(left ? .94 : 1);
    const length=left?793:824, start=388;
    const tipY=1170-158*lift*(1-pluck)+plant*29-bob-pluck*164;
    const steps=18;
    const joints=[];
    for(let i=0;i<=steps;i++){
      const u=i/steps;
      const wave=Math.sin(u*4.1-cycle*tau)*Math.sin(Math.PI*u);
      const depth=1+(.25*(plant-.55)+pluck*.52)*u;
      const srcX=(left?579:698)+side*(left?470:468)*u;
      const srcY=start+length*u;
      const x=srcX+side*(wave*36+u*u*(100*(plant-.6)-lift*144)+pluck*(189*u-258*u*u));
      const y=start+(tipY-start)*u-(45*lift+pluck*55)*Math.sin(Math.PI*u);
      joints.push({x,y,srcX,srcY,depth});
    }
    for(let i=0;i<steps;i++){
      const p=joints[i],q=joints[i+1], h=q.srcY-p.srcY;
      const sx=(p.depth+q.depth)*.5, skew=(q.x-p.x-(q.srcX-p.srcX)*sx)/h;
      ctx.save();
      ctx.transform(sx,0,skew,(q.y-p.y)/h,p.x,p.y);
      ctx.drawImage(image,0,p.srcY*.5,image.width,(h+5)*.5,-p.srcX,0,1264,h+5);
      ctx.restore();
    }
  }

  return function drawBasementCrawl(ctx,sprite,phase,lunge) {
    if(!sprite.naturalWidth) return;
    const parts=separate(sprite);
    const reach=clamp01(lunge),t=phase*tau;
    const rock=Math.sin(t)*31*(1-reach);
    const bob=(Math.cos(2*t+.45)*26-9)*(1-reach);
    ctx.save();
    ctx.scale(1/1140,1/1140);
    ctx.translate(-655+rock,-1165+bob);
    for(const side of [-1,1]) {
      const a=t+(side>0?Math.PI:0);
      swing(ctx,side<0?parts.crownL:parts.crownR,656,390,
        side*.1*Math.sin(a+1),1+.09*Math.cos(t+side));
      swing(ctx,side<0?parts.skirtL:parts.skirtR,658,484,
        .155*Math.sin(a+.5)-side*.26*reach,.9+.1*Math.cos(t*2+side));
      swing(ctx,side<0?parts.finL:parts.finR,648,431,
        .185*Math.sin(a+1.6)-side*.45*reach,1+.14*Math.sin(t+side));
    }
    swing(ctx,parts.tail,652,482,.105*Math.sin(t-1.1),.93+.032*Math.cos(t));
    ctx.save();
    ctx.beginPath();ctx.ellipse(650,454,106,112,0,0,tau);ctx.clip();
    ctx.drawImage(sprite,552,373,190,186,535,333,234,244);
    ctx.restore();
    swing(ctx,parts.abdomen,653,433,.03*Math.sin(t));
    swing(ctx,parts.curl,654,443,.18*Math.sin(t+.35),.95+.07*Math.cos(t));
    pull(ctx,parts.left,-1,(phase+.5)%1,reach,bob);
    pull(ctx,parts.right,1,phase%1,reach,bob);

    ctx.translate(653,390);
    ctx.rotate(.068*Math.sin(t+.51)*(1-reach));
    ctx.scale(1+.15*reach,1+.15*reach);
    const gape=.012+.018*(1+Math.sin(2*t))+.156*reach;
    ctx.fillStyle='#0b0705';ctx.beginPath();
    ctx.ellipse(5,-108,30+65*gape,111,0,0,tau);ctx.fill();
    for(const side of [-1,1]){
      ctx.save();ctx.rotate(side*gape);
      ctx.drawImage(side<0?parts.jawL:parts.jawR,-653,-390,1264,1264);
      ctx.restore();
    }
    ctx.restore();
  };
})();
