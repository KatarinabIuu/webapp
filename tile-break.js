// Break the existing half-bay tiles in map space. Each fragment starts
// as a tile, then is clipped by the bisectors of nearby fracture sites.
// Geometry is deterministic when a shot is replayed, resized or sought.
function splitTiles(cx,cy,radius,random) {
  function clip(poly,nx,ny,edge) {
    const out=[];
    let a=poly.at(-1),d=a[0]*nx+a[1]*ny-edge;
    for(const b of poly) {
      const e=b[0]*nx+b[1]*ny-edge;
      if((e<=0)!==(d<=0)){
        const t=d/(d-e);
        out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
      }
      if(e<=0)out.push(b);
      a=b;d=e;
    }
    return out;
  }
  const sites=[],pieces=[];
  for(const [count,dist] of [[5,.16],[9,.47],[12,.85],[15,1.42]]) {
    const phase=random()*6.28;
    for(let i=0;i<count;i++){
      const a=phase+6.283*(i+random()*.54)/count,d=radius*dist*(.83+.33*random());
      sites.push([cx+Math.cos(a)*d,cy+Math.sin(a)*d]);
    }
  }
  for(let i=0;i<26;i++){
    const [x,y]=sites[i],impact=Math.max(.08,1-Math.hypot(x-cx,y-cy)/radius);
    const r=radius*.66;
    let poly=[[x-r,y-r],[x+r,y-r],[x+r,y+r],[x-r,y+r]];
    for(const [a,b] of sites){
      if(x===a && y===b)continue;
      poly=clip(poly,a-x,b-y,(a*a+b*b-x*x-y*y)*.5);
    }
    // Split a face again at grout lines. The next tile can crack too,
    // but the two sheets of ceramic never lift up as one continuous slab.
    const u=Math.floor(x*2),v=Math.floor(y*2);
    for(let j=u-1;j<=u+1;j++)for(let k=v-1;k<=v+1;k++){
      let face=poly;
      for(const [nx,ny,d] of [[-1,0,-j],[0,-1,-k],[1,0,j+1],[0,1,k+1]]){
        face=clip(face,nx,ny,d*.5);
        if(face.length<3)break;
      }
      if(face.length>=3)pieces.push({face,impact});
    }
  }
  return pieces;
}

function createTileDamage(plane,angle,width,height,originX,originY,texels) {
  const floor=creatureRig.stage(null,...feedLens[angle]).project([0,0,132]);
  const hits=feedCues.basement.hits;
  const cache=makeSurface(width,height);
  const surfaces=['#433e34','#6a6457','#524d44','#837965','#686252','#9e9480'];
  function polygon(c,points,color) {
    c.fillStyle=color;c.beginPath();c.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
    c.closePath();c.fill();
  }
  function line(c,points,color,size) {
    c.strokeStyle=color;c.lineWidth=size;c.beginPath();c.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
    c.stroke();
  }
  function event(at,i) {
    let seed=39183+1171*i;
    const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const contact=slamContact(swingPose(at,hits),angle,floor);
    const [x,y]=plane.ground(contact.impactX,contact.floorY);
    const force=[.90,.96,1.12,1.32][i];
    const radius=.235*force;
    const gaps=[];
    for(let j=0;j<10;j++){
      const phi=(j+random())*.628;
      const path=[],length=radius*(1.18+.91*random());
      for(let k=0;k<7;k++){
        const d=length*(.39+.102*k),a=phi+(random()-.5)*.29;
        path.push(plane.screen(x+Math.cos(a)*d,y+Math.sin(a)*d));
      }
      gaps.push(path);
    }
    const fragments=splitTiles(x,y,radius,random).map(({face,impact})=>{
      const centre=face.reduce(([u,v],[a,b])=>[u+a/face.length,v+b/face.length],[0,0]);
      const gap=.053+.23*impact;
      const height=(.006+.028*random()+.019*impact)*force;
      const color=surfaces[Math.floor(random()*(impact>.64?3:surfaces.length))];
      const base=face.map(([a,b])=>plane.screen(a,b));
      const cap=face.map(([a,b])=>plane.screen(a+(centre[0]-a)*gap,b+(centre[1]-b)*gap,
        height*(.21+random()*.95)));
      return {base,cap,color,depth:plane.screen(...centre)[1]};
    }).sort((a,b)=>a.depth-b.depth);
    const chips=[];
    for(let j=0;j<17+7*force;j++) {
      const a=random()*Math.PI*2,d=force*(.13+random()*.33);
      const height=force*(.037+.143*random());
      const dx=d*Math.cos(a),dy=d*Math.sin(a);
      const near=plane.screen(x+dx,y+dy)[1]>contact.floorY;
      chips.push({dx,dy,height,near,size:(j%4===0?10:3)+random()*6,
        duration:Math.sqrt(8*height/3.77)*1000,spin:(random()-.5)*18,
        point:.1+random()*.85,tilt:.38+.44*random(),tint:random()>.72?'#b9af96':'#81786a'});
    }
    return {at,x,y,gaps,fragments,chips};
  }
  const events=hits.map(event);
  function stamp({gaps,fragments}) {
    for(const path of gaps){
      line(cache,path.map(([x,y])=>[x,y+3]),'#ded2b178',2.3);
      line(cache,path,'#191610ec',4.2);
    }
    for(const {base} of fragments){
      polygon(cache,base,'#17150f');cache.lineWidth=3;cache.strokeStyle='#17150f';cache.stroke();
    }
    for(const {base,cap,color} of fragments){
      polygon(cache,[...base,...cap.slice().reverse()],'#302b23');
      polygon(cache,cap,color);
      line(cache,cap.slice(0,2),'#dfd4afbe',3);
    }
  }
  let stamped=0;
  const airborne=[];
  function chip(c,x,y,turn,{size,tint,point,tilt},height) {
    const flip=Math.sin(turn*1.35);
    const pitch=height?Math.abs(flip):angle==='cctv'?.75:.36;
    c.save();c.translate(x,y);c.rotate(height?turn:Math.sin(turn)*.42);
    c.scale(size*(1.13+.23*point),size*(.23+pitch));
    polygon(c,[[-1,.11],[point-.67,-tilt],[1,-.24],[point,.68]],'#221f18');
    const top=[[-1,0],[point-.73,-tilt-.32],[1,-.41],[point,.28]];
    polygon(c,top,height && flip>.12?tint:flip>-.62?'#695f50':'#3a352b');
    line(c,top.slice(0,3),height?'#d6cab1b8':'#bbae9280',.14);
    c.restore();
  }
  function ground(c,ms,scale,reduced) {
    airborne.length=0;
    if(stamped && ms<hits[stamped-1]){
      cache.clearRect(0,0,width,height);
      stamped=0;
    }
    if(ms<hits[0])return;
    if(stamped<hits.length && ms>=hits[stamped]){
      cache.save();cache.translate(originX,originY);cache.scale(texels/500,texels/500);
      while(stamped<hits.length&&ms>=hits[stamped])stamp(events[stamped++]);
      cache.restore();
    }
    c.save();
    const unit=scale/texels;
    c.imageSmoothingEnabled=false;
    c.drawImage(cache.canvas,-originX*unit,-originY*unit,width*unit,height*unit);
    c.scale(scale/500,scale/500);
    for(const e of events){
      if(ms<e.at)break;
      for(const part of e.chips){
        // Two small bounces after the initial ballistic flight. Settle
        // in the same place even if a slow device skips the entire impact.
        const t=reduced?2:Math.min(2,(ms-e.at)/part.duration);
        const f=t<1?t*(1.19-.39*t):1-.20*(2-t)**2;
        const arc=t<1?t*(1-t):t<1.48?(t-1)*(1.48-t):t<1.7?(t-1.48)*(1.7-t):0;
        const z=4*part.height*arc;
        const u=e.x+part.dx*f,v=e.y+part.dy*f;
        const [x,y]=plane.screen(u,v);
        const tilt=part.spin*f;
        if(z>.001){
          c.fillStyle='#0e0b0780';c.fillRect(x-part.size*.8,y,1.6*part.size,3);
          const point=plane.screen(u,v,z);
          if(part.near)airborne.push([...point,tilt,part,z]);
          else chip(c,...point,tilt,part,z);
        }else chip(c,x,y,tilt,part);
      }
    }
    c.restore();
  }
  function flying(c,scale) {
    if(!airborne.length)return;
    c.save();c.scale(scale/500,scale/500);
    for(const part of airborne)chip(c,...part);
    c.restore();
  }
  return {ground,flying};
}
