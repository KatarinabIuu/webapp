// The deck belongs to a play session, not to an individual life or room.
// A retry or an ordinary reload should not repeat the last camera.
const nextDeathAngle=(()=>{
  const angles=['cctv','floor','front','side'], key='the-rooms.camera.v1';
  let deck=[],last;
  try {
    const state=JSON.parse(sessionStorage.getItem(key));
    if(state && angles.includes(state.last) && Array.isArray(state.deck) &&
        state.deck.every(a=>angles.includes(a)) && !state.deck.includes(state.last) &&
        new Set(state.deck).size===state.deck.length) ({deck,last}=state);
  } catch {} // Some file:// or private contexts disable session storage.
  return ()=>{
    if(!deck.length)deck=angles.slice();
    const choices=deck.filter(a=>a!==last);
    last=choices[Math.floor(Math.random()*choices.length)];
    deck.splice(deck.indexOf(last),1);
    try {sessionStorage.setItem(key,JSON.stringify({deck,last}));} catch {}
    return last;
  };
})();

// Pick a sight line through real open cells, including after a locker pull.
function cameraPosition(angle,distance) {
  const yaw=player.a+({front:0,side:Math.PI/2,cctv:-2.32,floor:-1.2})[angle];
  const {grid}=level;
  let best=-Infinity, camera=player;
  for(let i=0;i<24;i++) {
    const a=yaw+Math.PI*i/12, dx=Math.cos(a),dy=Math.sin(a);
    for(let d=distance;d>.15;d-=.18) {
      const x=player.x-d*dx,y=player.y-d*dy;
      if(!clearLine(grid,x,y,player.x,player.y))continue;
      const score=d/distance+.4*Math.cos(a-yaw);
      if(score>best){best=score;camera={x,y,a};}
      break;
    }
  }
  return camera;
}

// Render one tilted room per cutscene. The normal corridor caster only has
// yaw. Here floor, wall and ceiling rays also turn about the horizontal axis.
// This plate stays cached even when the camera hits the floor and rolls over.
function cameraPlate(angle,w,h,scale,footY) {
  const high=angle==='cctv', fallen=angle==='floor';
  const eye=high?.982:fallen?.042:angle==='front'?.49:.34;
  const pitch=high?.57:fallen?-.31:angle==='front'?.047:-.07;
  const extent=Math.ceil(Math.hypot(w,h)*1.08);
  const n=Math.min(extent,fallen?790:720), ratio=n/extent;
  const size=scale*ratio, f=ratio*Math.min(Math.max(w,h)*.76,Math.min(w,h)*1.29);
  const {x,y,a}=cameraPosition(angle,Math.min(3.25,.83*f/size));
  const forward=Math.cos(a), lateral=Math.sin(a), cp=Math.cos(pitch), sp=Math.sin(pitch);
  const cx=n*.5, cy=cx+footY*ratio+f*sp/cp-eye*size/(.83*cp);
  const plate=makeSurface(n,n), image=plate.createImageData(n,n);
  const pixels=new Uint32Array(image.data.buffer);
  const {grid,w:cols}=level, {tiles,walls,lamps,lightMap}=view;
  const stride=cols*lightingScale;
  for(let row=0;row<n;row++) {
    const v=(row+.5-cy)/f, along=cp-sp*v, down=sp+cp*v;
    const ceiling=down<0, plane=(ceiling?eye-1:eye)/down;
    for(let col=0;col<n;col++) {
      const u=(col+.5-cx)/f;
      const dx=along*forward-lateral*u,dy=along*lateral+forward*u;
      const sx=dx<0?-1:1,sy=dy<0?-1:1;
      const ax=1/Math.max(1e-9,Math.abs(dx)),ay=1/Math.max(1e-9,Math.abs(dy));
      let mx=x|0,my=y|0,tx=(sx>0?mx+1-x:x-mx)*ax,ty=(sy>0?my+1-y:y-my)*ay;
      let side,d;
      do {
        side=tx<ty;
        if(side){d=tx;tx+=ax;mx+=sx;}
        else {d=ty;ty+=ay;my+=sy;}
      } while(d<plane && grid[my][mx]==='.');
      let color,light;
      if(plane<=d) {
        const px=x+plane*dx,py=y+plane*dy;
        const lamp=ceiling && lamps[(py|0)*cols+(px|0)];
        const tex=ceiling?(lamp?tiles.light:tiles.ceiling):tiles.floor;
        color=tex[((py*256&255)<<8)+(px*256&255)];
        const flux=lightMap[(py*lightingScale|0)*stride+(px*lightingScale|0)];
        light=lamp?1:(.29+.81*flux)/(1+.025*plane*plane);
      } else {
        const face=side?(sx>0?'W':'E'):(sy>0?'N':'S');
        const wall=walls[face][my*cols+mx],px=x+d*dx,py=y+d*dy;
        let texX=(side?py:px)*256&255;
        if(side?sx<0:sy>0)texX=255-texX;
        const texY=Math.min(255,Math.max(0,(1-eye+d*down)*256|0));
        color=wall.pixels[(texY<<8)+texX];
        const lx=px-(side?sx*.16:0),ly=py-(side?0:sy*.16);
        const flux=lightMap[(ly*lightingScale|0)*stride+(lx*lightingScale|0)];
        light=(.27+.84*flux)*(side?.86:1)/(1+.024*d*d);
      }
      pixels[row*n+col]=tint(color,Math.min(256,light*256)|0);
    }
  }
  plate.putImageData(image,0,0);
  const film=makeSurface(n,n);
  film.filter=high?'saturate(.18) brightness(.91) contrast(1.12)':
    fallen?'saturate(.55) brightness(.9) contrast(1.12)':'saturate(.59) brightness(.85) contrast(1.13)';
  film.drawImage(plate.canvas,0,0);
  film.filter='none';
  return {image:film.canvas,extent};
}
