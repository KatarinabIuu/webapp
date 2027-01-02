// The room is still a column raycaster. Only the small pieces of furniture
// use polygons. Clip them against the same wall depths, then keep a depth
// and an object number per covered pixel for the actor mask and picking.
class PropView {
  constructor(level,lightMap,shared) {
    this.level=level;
    this.skins=shared?.skins??new Map();
    this.models=shared?.models??level.fixtures.map(item=>{
      const s=lightingScale, {tx,ty}=item.body;
      const sample=(x,y)=>lightMap[(y*s|0)*level.w*s+(x*s|0)]||0;
      const light=Math.max(sample(tx,ty),sample(item.cx+item.dx*.25,item.cy+item.dy*.25));
      // Build the current state at room load, outside the chase loop. The
      // second state is only needed if this particular puzzle is solved.
      const states=[],active=!!item.active();
      states[+active]=buildProp(item,active,this.skins);
      return {item,light:Math.min(1.14,.79+.3*light),states};
    });
    this.points=Array.from({length:8},()=>({}));
  }

  resize(w,h) {
    this.w=w; this.h=h;
    this.depth=new Float32Array(w*h);
    this.ids=new Uint8Array(w*h);
    this.wall=new Float32Array(w);
    this.edge=[new Float32Array(h*4),new Float32Array(h*4)];
  }

  draw(pixels,camera,z,plate=false) {
    const {w,h,x,y,a,f,eye,pitch=0,pulse=1}=camera;
    if(w!==this.w||h!==this.h)this.resize(w,h);
    else {this.depth.fill(0);this.ids.fill(0);}
    this.camera=camera;
    this.pixels=pixels;
    this.plate=plate;
    this.scene=z;
    if(!plate)for(let i=0;i<w;i++)this.wall[i]=1/z[i];
    this.cos=Math.cos(a);this.sin=Math.sin(a);
    this.cp=Math.cos(pitch);this.sp=Math.sin(pitch);
    const limit=w/(2*f);
    for(const {item,states,light} of this.models) {
      const {tx,ty,width,length}=item.body;
      const forward=(tx-x)*this.cos+(ty-y)*this.sin,side=(ty-y)*this.cos-(tx-x)*this.sin;
      const radius=Math.hypot(width,length)/512+.13;
      if(forward+radius<.02||forward>16||Math.abs(side)-radius>(forward+radius+Math.abs(this.sp))*limit)continue;
      if(!plate&&forward>radius) {
        const l=Math.max(0,Math.floor(w/2+f*(side-radius)/(forward+Math.sign(side-radius)*radius)));
        const r=Math.min(w-1,Math.ceil(w/2+f*(side+radius)/(forward-Math.sign(side+radius)*radius)));
        let i=l;
        while(i<=r&&z[i]<forward-radius)i++;
        if(i>r)continue;
      }
      const state=+!!item.active();
      const faces=states[state]??=buildProp(item,!!state,this.skins);
      const shade=light*pulse/(1+.013*forward*forward);
      this.id=item.i+1;
      for(const face of faces) {
        const {nx,ny,nz,k}=face;
        if(nx*x+ny*y+nz*eye<=k)continue;
        const count=this.project(face.vertices);
        if(count<3)continue;
        const value=face.glow?Math.max(.96,shade):shade;
        this.paint(count,face,Math.min(256,256*face.brightness*value)|0);
      }
    }
  }

  // Clip the convex surface at the near plane in camera space. Keeping
  // u/d and v/d linear in screen space also works right up against a door.
  project(vertices) {
    const {camera:{x,y,eye},cos,sin,cp,sp}=this;
    let last=vertices[vertices.length-1],n=0;
    let dx=last.x-x,dy=last.y-y,dh=eye-last.h;
    let t=dx*cos+dy*sin,px=dy*cos-dx*sin,py=dh*cp-t*sp,pz=t*cp+dh*sp;
    const near=.025;
    for(const p of vertices) {
      dx=p.x-x;dy=p.y-y;dh=eye-p.h;
      t=dx*cos+dy*sin;
      const sx=dy*cos-dx*sin,sy=dh*cp-t*sp,sz=t*cp+dh*sp;
      if((sz<near)!==(pz<near)) {
        const part=(near-pz)/(sz-pz);
        this.point(n++,px+(sx-px)*part,py+(sy-py)*part,near,
          last.u+(p.u-last.u)*part,last.v+(p.v-last.v)*part);
      }
      if(sz>=near)this.point(n++,sx,sy,sz,p.u,p.v);
      last=p;px=sx;py=sy;pz=sz;
    }
    return n;
  }
  point(n,x,y,d,u,v) {
    const p=this.points[n],q=1/d,k=this.camera.f*q;
    p.x=this.w*.5+x*k; p.y=this.camera.mid+y*k;
    p.q=q;p.u=u*q;p.v=v*q;
  }

  paint(n,face,k) {
    const {points,w,h,edge,depth,ids,wall,id,pixels,plate,scene}=this;
    let low=h,high=0;
    for(let i=0,j=n-1;i<n;j=i++) {
      let a=points[j],b=points[i];
      const right=b.y>a.y;
      if(!right){a=points[i];b=points[j];}
      const from=Math.max(0,Math.ceil(a.y-.5)),to=Math.min(h,Math.ceil(b.y-.5));
      if(from>=to)continue;
      const line=edge[+right],inv=1/(b.y-a.y);
      low=Math.min(low,from);high=Math.max(high,to);
      const dx=(b.x-a.x)*inv,dq=(b.q-a.q)*inv,du=(b.u-a.u)*inv,dv=(b.v-a.v)*inv;
      for(let y=from;y<to;y++) {
        const m=y*4,r=y+.5-a.y;
        line[m]=a.x+dx*r;line[m+1]=a.q+dq*r;line[m+2]=a.u+du*r;line[m+3]=a.v+dv*r;
      }
    }
    const [left,right]=edge,{tex,color,shadow}=face;
    const solid=tint(color,k);
    for(let y=low;y<high;y++) {
      const m=y*4,x0=left[m],x1=right[m];
      const from=Math.max(0,Math.ceil(x0-.5)),to=Math.min(w,Math.ceil(x1-.5));
      if(to<=from)continue;
      const inv=1/(x1-x0),r=from+.5-x0;
      const dq=(right[m+1]-left[m+1])*inv,du=(right[m+2]-left[m+2])*inv,dv=(right[m+3]-left[m+3])*inv;
      let q=left[m+1]+dq*r,u=left[m+2]+du*r,v=left[m+3]+dv*r;
      for(let x=from,i=y*w+x;x<to;x++,i++,q+=dq,u+=du,v+=dv) {
        if(q<=(plate?scene[i]:wall[x])||q<=depth[i])continue;
        if(tex) {
          const c=tex[((v/q&255)<<8)+(u/q&255)];
          if(shadow) {pixels[i]=tint(pixels[i],256-(c>>>24));continue;}
          if((c>>>24)<120)continue;
          pixels[i]=tint(c,(c&255)>240&&(c>>8&255)>190?Math.max(k,232):k);
        } else pixels[i]=solid;
        depth[i]=q;ids[i]=id;
      }
    }
  }

  // Clip the billboard in strips. A head can appear over the desk, with
  // the lower legs visible through its open knee space in the same column.
  mask(ctx,left,right,d) {
    const {w,h,wall,depth}=this,near=1/(d-.035);
    let visible=false,start=-1;
    for(let x=left;x<=right;x++) {
      let y=0;
      if(x<right&&wall[x]<=near) {
        while(y<h&&depth[y*w+x]<=near)y++;
        if(y===h) {
          if(start<0)start=x;
          continue;
        }
        if(y>0) {ctx.rect(x,0,1,y);visible=true;}
        while(y<h) {
          while(y<h&&depth[y*w+x]>near)y++;
          const from=y;
          while(y<h&&depth[y*w+x]<=near)y++;
          if(y>from){ctx.rect(x,from,1,y-from);visible=true;}
        }
      }
      if(start>=0) {ctx.rect(start,0,x-start,h);visible=true;start=-1;}
    }
    return visible;
  }

  pick(ratio=.5,row=null) {
    if(!this.camera)return null;
    const {camera:{x,y,a,f},level:{fixtures},ids,w,h,scene}=this;
    const col=Math.max(0,Math.min(w-1,ratio*w|0)),line=Math.min(h-1,Math.max(0,(row??.5)*h|0));
    const hit=id=>{
      const item=fixtures[id-1];
      return {item,distance:fixtureDistance(item,x,y)};
    };
    const direct=ids[line*w+col];
    // Screen taps only use the visible silhouette plus a small touch margin.
    // FPS/E also reaches low furniture and the loose tile at the player's feet.
    const aim=row===null,dx=Math.max(10,Math.round(w*.046)),dy=aim?h:Math.max(12,Math.round(h*.055));
    let best=Infinity,chosen=direct;
    if(!direct)for(let j=Math.max(0,line-dy);j<=Math.min(h-1,line+dy);j+=2) {
      for(let i=Math.max(0,col-dx);i<=Math.min(w-1,col+dx);i+=2) {
        const id=ids[j*w+i];
        if(!id)continue;
        const score=Math.abs(i-col)+Math.abs(j-line)*(aim?.1:1);
        if(score<best&&1/this.depth[j*w+i]<scene[col]+.28){best=score;chosen=id;}
      }
    }
    let result=chosen?hit(chosen):null;
    // A distant door seen over a low desk should not steal E from the
    // desk. Deliberately looking up or tapping a specific pixel still wins.
    if(!aim || this.camera.mid>h*.62)return result;
    const cos=Math.cos(a),sin=Math.sin(a);
    for(const item of fixtures) {
      const b=item.body;
      if(!b.low)continue;
      const distance=fixtureDistance(item,x,y);
      if(distance>useRange||distance>=(result?.distance??Infinity))continue;
      const reach=(b.tx-x)*cos+(b.ty-y)*sin;
      if(reach<0||reach>scene[col]+.01)continue;
      const across=Math.abs((b.ty-y)*cos-(b.tx-x)*sin);
      if(across>Math.abs(b.maxX-b.tx)*Math.abs(sin)+Math.abs(b.maxY-b.ty)*Math.abs(cos)+.025)continue;
      if(!clearLine(this.level.grid,x,y,b.tx,b.ty))continue;
      result={item,distance};
    }
    return result;
  }
}
