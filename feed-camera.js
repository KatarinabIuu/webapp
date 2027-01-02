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

// The creature can see over a table. A floor camera, a falling body and
// the points of contact with the tile need the entire ground lane clear.
function cameraLane(grid,x,y,u,v) {
  return wallLine(grid,x,y,u,v) && !grid.furniture?.crosses(x,y,u,v,.025);
}

// Pick a sight line through real open cells, including after a locker pull.
function cameraPosition(angle,distance) {
  const yaw=player.a+({front:0,side:Math.PI/2,cctv:-2.32,floor:-1.2})[angle];
  const {grid}=level;
  let best=-Infinity, camera=player;
  for(let i=0;i<24;i++) {
    const a=yaw+Math.PI*i/12, dx=Math.cos(a),dy=Math.sin(a);
    for(let d=distance;d>.15;d-=.18) {
      const x=player.x-d*dx,y=player.y-d*dy;
      if(!cameraLane(grid,x,y,player.x,player.y))continue;
      const score=d/distance+.4*Math.cos(a-yaw);
      if(score>best){best=score;camera={x,y,a};}
      break;
    }
  }
  return camera;
}

// Invert the exact pitched floor ray used below. Coordinates are relative
// to the actor's feet (500 units per bay), before pan, zoom or lens roll.
// Working in map space keeps cracks on the grout through a resize.
function floorProjection(x,y,a,eye,pitch,unit) {
  const f=Math.cos(a),r=Math.sin(a),c=Math.cos(pitch),s=Math.sin(pitch);
  const horizon=eye/(.83*c);
  return {
    ground(u,v) {
      const right=u/500,down=v/500+horizon-unit*s/c;
      const k=eye/(unit*s+c*down);
      const forward=k*(unit*c-s*down),across=k*right;
      return [x+forward*f-across*r,y+forward*r+across*f];
    },
    screen(px,py,z=0) {
      const forward=(px-x)*f+(py-y)*r,across=(py-y)*f-(px-x)*r;
      const k=unit/Math.max(.05,forward*c+(eye-z)*s);
      return [500*k*across,500*(k*((eye-z)*c-forward*s)-horizon+unit*s/c)];
    }
  };
}

// The player can be cornered right against a wall. Find the nearest
// sight line that also contains the TWO landing zones of the long swing.
// Keep the original camera when the floor is already clear.
function swingCamera(angle,base,local) {
  const hits=feedCues.basement.hits;
  const floor=creatureRig.stage(null,...feedLens[angle]).project([0,0,132]);
  const points=hits.map(at=>{
    const p=slamContact(swingPose(at,hits),angle,floor);
    return local.ground(p.impactX,p.floorY);
  });
  return stageCamera(base,local,points);
}

// Keep enough clear floor for the full actor, including when the camera
// has fallen behind a desk. A narrow lane still beats an obstructed shot.
function stageCamera(base,local,points=[]) {
  const {grid}=level,centre=local.ground(0,0)[0];
  function obstruction(x,y,c,s) {
    const px=x+centre*c,py=y+centre*s;
    if(!cameraLane(grid,x,y,px,py))return Infinity;
    let tight=grid.furniture && !grid.furniture.open(px,py,.48);
    for(const [z,u] of points) {
      const tx=x+z*c-u*s,ty=y+z*s+u*c;
      if(!cameraLane(grid,x,y,tx,ty))return Infinity;
      if(grid.furniture && !grid.furniture.open(tx,ty,.21))tight=true;
    }
    return tight?2.4:0;
  }
  if(obstruction(base.x,base.y,Math.cos(base.a),Math.sin(base.a))===0)return base;
  let best=Infinity,camera=base;
  for(let i=0;i<24;i++){
    const a=base.a+i*Math.PI/12,c=Math.cos(a),s=Math.sin(a);
    const turn=(1-Math.cos(a-base.a))*.26;
    // Search the line of sight around tight corners as well as the
    // central aisle. A portrait lens may have to look down the aisle.
    for(let j=-8;j<=8;j++)for(let k=-8;k<=8;k++){
      const score=turn+.13*(j*j+k*k);
      if(score>=best)continue;
      const px=player.x+j*.36,py=player.y+k*.36;
      const x=px-centre*c,y=py-centre*s;
      if(!clearLine(grid,px,py,player.x,player.y))continue;
      const cost=score+obstruction(x,y,c,s);
      if(cost<best){best=cost;camera={x,y,a};}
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
  const base=cameraPosition(angle,Math.min(3.25,.83*f/size));
  const local=floorProjection(0,0,0,eye,pitch,f/size);
  const {x,y,a}=level.id==='B1'||level.id==='B2'
    ?swingCamera(angle,base,local):stageCamera(base,local);
  const forward=Math.cos(a), lateral=Math.sin(a), cp=Math.cos(pitch), sp=Math.sin(pitch);
  const cx=n*.5, cy=cx+footY*ratio+f*sp/cp-eye*size/(.83*cp);
  const plate=makeSurface(n,n), image=plate.createImageData(n,n);
  const pixels=new Uint32Array(image.data.buffer);
  const surfaceDepth=new Float32Array(n*n);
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
      surfaceDepth[row*n+col]=1/Math.min(plane,d);
      pixels[row*n+col]=tint(color,Math.min(256,light*256)|0);
    }
  }
  // The cutscene has its own pitched lens and depth buffer. Keep the live
  // aiming buffer untouched, sharing just the static model and material data.
  const props=new PropView(level,lightMap,view.props);
  props.draw(pixels,{w:n,h:n,x,y,a,eye,mid:cy,f,pitch,pulse:.89},surfaceDepth,true);
  plate.putImageData(image,0,0);
  const film=makeSurface(n,n);
  film.filter=high?'saturate(.18) brightness(.91) contrast(1.12)':
    fallen?'saturate(.55) brightness(.9) contrast(1.12)':'saturate(.59) brightness(.85) contrast(1.13)';
  film.drawImage(plate.canvas,0,0);
  film.filter='none';
  return {image:film.canvas,extent,plane:floorProjection(x,y,a,eye,pitch,f/size)};
}
