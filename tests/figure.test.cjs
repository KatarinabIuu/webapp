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

test('an arm pointed at the lens keeps its rounded ends when fully foreshortened',()=>{
  const sizes=[];
  const context={
    save(){},restore(){},translate(){},rotate(){},
    drawImage(image,...args){sizes.push(args.slice(-2))}
  };
  const s=stage(context,0,250,1180);
  s.link({image:{width:50,height:123},a:25,b:21},[0,250,0],[0,250,206],25,21);
  s.finish();
  assert.equal(sizes.length,2);
  for(const [w,h] of sizes) {
    assert.ok(w>=50&&h>=21);
    assert.ok(Number.isFinite(w)&&Number.isFinite(h));
  }
});
