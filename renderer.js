// CPU ray casting. All map geometry is a 2D occupancy grid. One ray per
// column supplies wall pixels, interaction picking and sprite occlusion.
const lightingScale=12;
function bakeLights(level) {
  const {grid,w,h,lights}=level, s=lightingScale, stride=w*s;
  const samples=new Float32Array(w*h*s*s);
  const ambient=level.theme==='library'?.34:.27;
  for(let j=0;j<h*s;j++) for(let i=0;i<stride;i++) {
    const x=(i+.5)/s,y=(j+.5)/s,tx=x|0,ty=y|0;
    if(grid[ty][tx]!=='.') continue;
    let flux=0;
    for(const [lx,ly] of lights) {
      const dx=x-lx-.5,dy=y-ly-.5,r=dx*dx+dy*dy;
      if(r<15 && clearLine(grid,x,y,lx+.5,ly+.5)) flux+=(1-r/15)/(1+.72*r);
    }
    // Wall/floor contact shading is baked, never recomputed in the pixel loop.
    const edge=Math.min(grid[ty][tx-1]==='#'?x-tx:1,grid[ty][tx+1]==='#'?tx+1-x:1,
      grid[ty-1][tx]==='#'?y-ty:1,grid[ty+1][tx]==='#'?ty+1-y:1);
    samples[j*stride+i]=(ambient+.94*flux)*(.69+.31*Math.min(1,edge*3.6));
  }
  return samples;
}

function stencil(ctx,code,name) {
  ctx.save();
  ctx.translate(0,-27);
  ctx.fillStyle='rgba(33,26,13,.73)';
  ctx.font='900 64px Arial'; ctx.fillText(code,25,113);
  ctx.fillRect(26,123,136,3);
  ctx.font='bold 15px monospace';ctx.fillText(name,26,149);
  ctx.restore();
}

function fieldTexture(canvas) {
  const data=canvas.getContext('2d').getImageData(0,0,256,256);
  return new Uint32Array(data.data.buffer);
}
function tint(c,k) {
  // 8-bit fixed point lighting. k never exceeds 256.
  return (0xff000000 | ((((c&0xff00ff)*k)>>>8)&0xff00ff) | ((((c&0xff00)*k)>>>8)&0xff00));
}

class CorridorView {
  constructor(canvas) {
    this.canvas=canvas;
    this.ctx=canvas.getContext('2d',{alpha:false});
    this.quality=1;
    this.resize();
  }

  resize() {
    const ratio=innerWidth/innerHeight;
    const area=(matchMedia('(pointer: coarse)').matches?201000:339000)*this.quality;
    const w=this.canvas.width=Math.min(972,Math.round(Math.sqrt(area*ratio)/2)*2);
    const h=this.canvas.height=Math.min(880,Math.round(w/ratio/2)*2);
    this.focal=w/Math.min(1.94,Math.max(1.09,1.61*Math.sqrt(ratio/1.68)));
    this.image=this.ctx.createImageData(w,h);
    this.pixels=new Uint32Array(this.image.data.buffer);
    this.z=new Float32Array(w);
    this.targets=new Array(w);
  }

  load(level) {
    this.level=level;
    this.materials=makeMaterials(level.theme);
    this.tiles={};
    for(const [name,mat] of Object.entries(this.materials)) this.tiles[name]=fieldTexture(mat);
    this.lightMap=bakeLights(level);
    this.lamps=new Uint8Array(level.w*level.h);
    for(const key of level.lamps) this.lamps[key]=1;
    this.walls=[];
    for(let face of ['N','E','S','W']) {
      const wall=[];
      for(let i=0;i<level.w*level.h;i++) {
        const item=level.faces.get(i+face);
        const variant=((i*157+face.charCodeAt(0)*41)%101);
        const feature=level.theme==='library' ? variant<64 : variant<17 ||
          (level.id==='B2' && i===7*level.w+7 && face==='S');
        if(!item) wall.push({pixels:feature?this.tiles.accent:this.tiles.wall});
        else {
          const make=active=>{
            const ctx=makeSurface(256,256);
            ctx.drawImage(this.materials.wall,0,0);
            if(item.kind==='sign') stencil(ctx,item.code,item.name);
            else ctx.drawImage(makeFixture(item.kind,item.label,active),0,0);
            return fieldTexture(ctx.canvas);
          };
          if(item.kind==='sign') wall.push({pixels:make(false)});
          else {
            item.art=item.hide?[make(false)]:[make(false),make(true)];
            wall.push({item,pixels:item.art[0]});
          }
        }
      }
      this.walls[face]=wall;
    }
  }

  draw(player,enemy,clock,sway=0,eye=.5) {
    const {width:w,height:h}=this.canvas;
    const {level,ctx,tiles,lightMap,lamps,pixels,z,focal:f}=this;
    const {grid,w:cols}=level;
    const x=player.x,y=player.y,dx=Math.cos(player.a),dy=Math.sin(player.a);
    const mid=h*(.5+sway+(player.pitch||0)), aboveEye=f*(1-eye), belowEye=f*eye, s=lightingScale, stride=cols*s;
    this.horizon=mid/h;
    const electric=level.id==='B2'&&!gameState.flags.b2PowerOn?.86:1;
    const pulse=electric*(reducedMotion.matches?1:.985+.012*Math.sin(clock*4)+.003*Math.sin(clock*19));
    const data=tiles.floor,ceil=tiles.ceiling,bulb=tiles.light;
    const nx=-dy/f,ny=dx/f;
    // Draw between the wall edges in horizontal spans at constant depth.
    for(let j=0;j<h;j++) {
      const offset=j+.5-mid, above=offset<0;
      const dist=(above?aboveEye:belowEye)/Math.abs(offset);
      const start=j*w;
      if(dist>24){ pixels.fill(0xff0b0e0e,start,start+w);continue; }
      const incX=nx*dist,incY=ny*dist;
      let px=x+dist*dx+incX*(.5-.5*w),py=y+dist*dy+incY*(.5-.5*w);
      const exposure=pulse*(above?246:209)/(1+.015*dist*dist);
      for(let i=0;i<w;i++,px+=incX,py+=incY) {
        const sample=((py*256&255)<<8)+(px*256&255);
        const lamp=above && lamps[(py|0)*cols+(px|0)];
        const c=above?(lamp?bulb:ceil)[sample]:data[sample];
        const light=lightMap[(py*s|0)*stride+(px*s|0)]||.12;
        const shade=lamp && (c&255)>=245 && (c>>8&255)>=245 ? 256 :
          Math.min(256,exposure*(light+(lamp?.31:.025)))|0;
        pixels[start+i]=tint(c,shade);
      }
    }
    for(let col=0;col<w;col++) {
      const u=(col+.5-w*.5)/f;
      const rx=dx-dy*u,ry=dy+dx*u;
      let tx=x|0,ty=y|0;
      const sx=rx<0?-1:1,sy=ry<0?-1:1;
      const ax=1/Math.max(1e-9,Math.abs(rx)),ay=1/Math.max(1e-9,Math.abs(ry));
      let walkX=(rx<0?x-tx:tx+1-x)*ax,walkY=(ry<0?y-ty:ty+1-y)*ay;
      let side,dist;
      do {
        side=walkX<walkY;
        if(side){ dist=walkX;walkX+=ax;tx+=sx; }
        else { dist=walkY;walkY+=ay;ty+=sy; }
      } while(grid[ty][tx]==='.');
      z[col]=dist;
      const face=side?(sx>0?'W':'E'):(sy>0?'N':'S');
      const hit=this.walls[face][ty*cols+tx];
      this.targets[col]=hit.item;
      const hx=x+rx*dist,hy=y+ry*dist;
      let a=(side?hy:hx)*256&255;
      if(side?sx<0:sy>0) a=255-a;
      const tex=hit.item?hit.item.art[+hit.item.active()]:hit.pixels;
      const lx=hx-(side?sx*.21:0),ly=hy-(side?0:sy*.21);
      const lm=lightMap[(ly*s|0)*stride+(lx*s|0)]||.22;
      const lit=hit.item?Math.max(lm,.76):lm;
      const shade=Math.min(256,(lit*211+46)*(side?.90:1)*pulse/(1+.012*dist*dist));
      const height=f/dist, top=mid-height*(1-eye), end=Math.min(h,Math.ceil(top+height-.5));
      const first=Math.max(0,Math.ceil(top-.5)), step=256/height;
      let v=(first+.5-top)*step;
      for(let j=first;j<end;j++,v+=step) {
        const c=tex[(v<<8)+a];
        const k=hit.item&&((c&255)>234||(c>>8&255)>234)?244:shade*(1-.000006*(v-66)*(v-66))|0;
        pixels[j*w+col]=tint(c,k);
      }
    }
    ctx.putImageData(this.image,0,0);
    // Small halos stay in the ceiling plane and disappear behind partitions.
    ctx.save();
    ctx.globalCompositeOperation='screen';
    for(const [lx,ly] of level.lights) {
      const vx=lx+.5-x,vy=ly+.5-y,d=vx*dx+vy*dy;
      if(d<.52||d>9) continue;
      const cx=w/2+(vy*dx-vx*dy)*f/d, cy=mid-aboveEye/d;
      if(cx<0||cx>w-1||z[cx|0]<d-.12) continue;
      const glow=ctx.createRadialGradient(cx,cy,0,cx,cy,f*.37/d);
      glow.addColorStop(0,'#fffbc943');glow.addColorStop(.35,'#fff8a71c');glow.addColorStop(1,'#fff8a700');
      ctx.fillStyle=glow;
      ctx.fillRect(cx-f*.4/d,cy-f*.4/d,f*.8/d,f*.8/d);
    }
    ctx.restore();
    if(enemy?.active) this.creature(player,enemy,mid,clock,eye);
  }

  creature(player,enemy,mid,clock,eye) {
    const {x,y,a}=player,dx=enemy.x-x,dy=enemy.y-y;
    const d=dx*Math.cos(a)+dy*Math.sin(a);
    if(d<.12) return;
    const {ctx,canvas,z,focal:f}=this;
    const cx=canvas.width/2+(dy*Math.cos(a)-dx*Math.sin(a))*f/d;
    // The player camera is recessed behind the slats. Leave enough depth
    // for the actor to reach the opening without intersecting the lens.
    const depth=enemy.hiding?Math.max(.86,d):d;
    const size=f/depth, foot=mid+size*eye;
    const left=Math.max(0,Math.floor(cx-1.5*size)),right=Math.min(canvas.width,Math.ceil(cx+1.5*size));
    ctx.save();ctx.beginPath();
    let visible=false;
    for(let i=left;i<right;) {
      if(z[i]<d-.04){i++;continue;}
      const begin=i++;
      while(i<right&&z[i]>=d-.04)i++;
      ctx.rect(begin,0,i-begin,canvas.height);
      visible=true;
    }
    if(visible) {
      ctx.clip();
      ctx.translate(cx,foot);
      ctx.scale(size,size);
      const profile=encounters[roomMonsters[this.level.id]];
      const scale=lightingScale;
      const light=this.lightMap[(enemy.y*scale|0)*this.level.w*scale+(enemy.x*scale|0)];
      const distance=Math.max(depth,Math.hypot(dx,dy));
      const bearing=Math.atan2(-dy,-dx);
      drawWalker(ctx,profile,enemy,clock,distance,Math.min(1,light),
        signedAngle(bearing-enemy.facing),0,signedAngle(bearing-enemy.headFacing));
    }
    ctx.restore();
  }

  pick(ratio=.5, row=.5) {
    const w=this.canvas.width,mid=Math.floor(w*ratio);
    // A small tolerance in screen space only applies to the nearest visible face.
    for(let r=0;r<w*.065;r++) for(const col of [mid+r,mid-r]) {
      const item=this.targets[col];
      if(!item || this.z[col]>this.z[mid]+.55) continue;
      if(Math.abs((row??.5)-(this.horizon??.5))*this.canvas.height>this.focal*.55/this.z[col]+12) continue;
      return {item,distance:Math.hypot(player.x-item.cx,player.y-item.cy)};
    }
    return null;
  }
}
