const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const source=readFileSync(join(__dirname,'..','figure.js'),'utf8');
const {stage,bend,yaw}=runInNewContext(source+'\ncreatureRig');

function near(x,y) {
  assert.ok(Math.abs(x-y)<1e-6,x+' differs from '+y);
}
function length(a,b) {
  return Math.hypot(...a.map((value,i)=>value-b[i]));
}

test('the near shoulder and hand change sides with the view',()=>{
  const left=[-70,313,21],right=[70,313,21];
  for(const sign of [-1,1]) {
    const {project}=stage(null,sign*1.14,250,1730);
    const [a,b]=(sign>0?[left,right]:[right,left]).map(project);
    assert.ok(a.z>b.z);
    assert.ok(a.k>b.k);
    near(project([0,0,0]).y,0);
    near(project([150,250,86]).y,-250);
  }
});

test('arms and legs bend around the pole and keep their lengths through a turn',()=>{
  const start=[12,270,6],end=[58,125,82],pole=[1,.3,-.8];
  const elbow=bend(start,end,101,110,pole);
  near(length(start,elbow),101);
  near(length(end,elbow),110);
  for(let i=-8;i<=8;i++) {
    const turn=v=>yaw(v,i*Math.PI/8);
    const middle=bend(turn(start),turn(end),101,110,turn(pole));
    near(length(turn(elbow),middle),0);
  }
  for(const point of [start,[0,-550,0]]) {
    assert.ok(bend(start,point,103,111,pole).every(Number.isFinite));
  }
});

test('a tilted head uses one uniform scale and paints between the two arms',()=>{
  const trace=[];
  const context={
    save(){},restore(){},translate(){},rotate(angle){trace.push(angle)},
    scale(w,h){near(Math.abs(w),h)},drawImage(image){trace.push(image)}
  };
  const s=stage(context,0,250,1550);
  s.layer(195,()=>trace.push('near'));
  s.piece({image:'head',x:63,y:64},[12,402,129],.47,1.04,-1);
  s.layer(-82,()=>trace.push('far'));
  s.finish();
  assert.deepEqual(trace,['far',.47,'head','near']);
});

// Only the final blit needs Canvas. Inspect the actual surface bytes to
// catch openings in the elbow, including a fully foreshortened forearm.
const skinSource=readFileSync(join(__dirname,'..','skin.js'),'utf8');
function makeSurface(width,height) {
  return {
    canvas:{width,height},
    createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},
    putImageData(image){this.canvas.pixels=image.data}
  };
}
const geometry=['stalker.js','encounters.js'].map(f=>readFileSync(join(__dirname,'..',f),'utf8'));
const angles=runInNewContext(geometry.join('\n')+'\n({ramp,clamp01,signedAngle})');
const rig=runInNewContext(skinSource+'\n'+source+'\ncreatureRig',{atob,makeSurface,...angles});
function render(kind,angle,limb,cut=false) {
  const ink=new Map();
  let plane=0;
  const scale=.232;
  const ctx={
    getTransform:()=>({a:scale,b:0}),
    drawImage({width,pixels},sx,sy,w,h,dx,dy){
      for(let y=0;y<h;y++)for(let x=0;x<w;x++) {
        const p=((sy+y)*width+sx+x)*4;
        if(!pixels[p+3])continue;
        assert.ok(pixels[p]+pixels[p+1]+pixels[p+2]>0);
        const key=(Math.round(scale*dx)+x)+','+(Math.round(scale*dy)+y);
        assert.ok(!ink.has(key),'a shared point painted twice');
        ink.set(key,plane);
      }
    }
  };
  const scene=rig.stage(ctx,angle,250,1180);
  const curve=scene.skin(kind);
  const torso=[[0,310,0],[0,267,0],[0,220,0],[0,171,0]];
  curve(0,torso,[53,51,46,41]);
  curve(0,[[0,310,0],limb[0]],[38,28]);
  curve(1,limb,[28,22,17]);
  if(cut)scene.layer(50,()=>plane++);
  scene.finish();
  return {ink,scale,project:scene.project};
}

test('skin spans the collar and elbow through a turn with no detached pieces',()=>{
  const limb=[[83,310,0],[144,230,52],[97,236,154]];
  for(const kind of ['library','restaurant','exit']) for(const angle of [0,.75,1.5,-1.7,Math.PI]) {
    const {ink}=render(kind,angle,limb);
    assert.ok(ink.size>685);
    const queue=[ink.keys().next().value];
    while(queue.length){
      const key=queue.pop();
      if(!ink.delete(key))continue;
      const [x,y]=key.split(',').map(Number);
      queue.push((x+1)+','+y,(x-1)+','+y,x+','+(y+1),x+','+(y-1));
    }
    assert.equal(ink.size,0,kind+' disconnected at '+angle);
  }
});

test('forearm pointing into the lens keeps its radius and passes the depth plane',()=>{
  const wrist=[83,250,206];
  const {ink,scale,project}=render('library',0,[[83,310,0],[83,250,0],wrist],true);
  const {x,y,k}=project(wrist);
  const r=Math.floor(17*k*scale*.67);
  for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)if(i*i+j*j<=r*r)
    assert.equal(ink.get((Math.floor(x*scale)+i)+','+(Math.floor(y*scale)+j)),1);
  assert.equal(ink.get('0,'+Math.floor(-250*scale)),0);
});

test('a small turn across the former profile change keeps every wrist and toe on its arc',()=>{
  const subject={kind:'library',face:{},arm:[101,110,20,13,9],leg:[122,129,32,19,12],
    hip:44,shoulder:72};
  function renderAt(degrees){
    const angle=Math.PI*degrees/180;
    const scene=rig.stage(null,angle,251,1230);
    const surface=[],pieces=[];
    scene.skin=()=>((id,points)=>{if(id)surface.push(...points.map(scene.project))});
    scene.ground=()=>{};
    scene.piece=tex=>pieces.push(tex);
    rig.figure(scene,subject,{
      pelvis:[0,254,-9],chest:[0,361,41],head:[0,393,97],gaze:-angle,
      hands:[[-136,199,126],[115,198,1]],feet:[[-43,48,63],[45,60,-82]]
    });
    assert.deepEqual(pieces,[subject.face]);
    return surface;
  }
  for(const d of [42,137,-138,-43]) {
    const before=renderAt(d),after=renderAt(d+1);
    assert.equal(before.length,after.length);
    assert.ok(before.length>100);
    for(const [i,p] of before.entries()) {
      assert.ok(Math.hypot(p.x-after[i].x,p.y-after[i].y)<6);
    }
  }
});
