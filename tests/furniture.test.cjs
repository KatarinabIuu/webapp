const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');

const scripts=['levels','furniture','stalker','props','prop-view','renderer']
  .map(name=>readFileSync(join(__dirname,'..',name+'.js'),'utf8')).join('\n');
// Use plain, opaque texture regions. The projection, meshes, depth tests,
// mobile hit areas and pursuit paths all use the production implementation.
const api={Math,gameState:{flags:{}},makeFixture(){
  const data=new Uint8ClampedArray(256*256*4).fill(255);
  return {getContext:()=>({getImageData:()=>({data})})};
}};
for(const name of scripts.match(/\b(?:handle|open)[A-Z]\w+/g))api[name]=()=>{};
const {levels,buildLevel,Stalker,clearLine,PropView}=
  runInNewContext(scripts+'\n({levels,buildLevel,Stalker,clearLine,PropView})',api);

test('both actors fit on the original routes, with a clear path to every puzzle and refuge',()=>{
  for(const id in levels){
    const l=buildLevel(id),g=l.grid,s=new Stalker(g);
    const open=g.join('').split('.').length-1;
    assert.equal(s.flood(s.cell(...l.start)),open,id);
    assert.ok([...l.faces.values()].every(o=>o.kind==='sign'));
    for(let i=0;i<s.links.length;i++){
      if(g[Math.floor(i/l.w)][i%l.w]!=='.')continue;
      assert.ok(g.furniture.open(s.cx(i),s.cy(i),.19));
      assert.ok(s.distance[i]>=0);
      for(const j of s.links[i])assert.ok(s.links[j].includes(i));
    }
    for(const o of l.fixtures){
      const x=o.x+.5+o.dx,y=o.y+.5+o.dy;
      assert.equal(o.body.ox,o.x+.5+o.dx/2);
      assert.equal(o.body.oy,o.y+.5+o.dy/2);
      assert.equal(g[o.y][o.x],'#');
      assert.ok(o.body.length>=20 && o.body.width>=90);
      assert.ok(s.distance[s.cell(x,y)]>=0 && clearLine(g,x,y,o.cx,o.cy),id+' '+o.label);
      if(o.body.flat)assert.ok(g.furniture.open(o.body.tx,o.body.ty,.19));
      else assert.ok(!g.furniture.open(o.body.tx,o.body.ty,0));
    }
  }
});

test('the camera can see over a desk but not through a locker, and both stop movement',()=>{
  const l=buildLevel('B2'),g=l.grid;
  for(const o of l.shelters) {
    const {tx,ty,tall}=o.body;
    const x=o.cx+o.dx*.32,y=o.cy+o.dy*.32;
    assert.equal(clearLine(g,x,y,tx,ty),!tall);
    assert.ok(g.furniture.open(x,y,.19));
    const s=new Stalker(g,l.speed,()=>.3);
    Object.assign(s,{x,y});
    assert.equal(s.canWalk(tx,ty),false);
    assert.equal(g.furniture.crosses(x,y,tx,ty),true);
    assert.equal(g.furniture.open(o.cx+.13*o.dx,o.cy+.13*o.dy,.185),false);
  }
});

test('the pursuer reaches each real opening and the player has room to exit on the same side',()=>{
  for(const id in levels){
    const l=buildLevel(id),g=l.grid;
    for(const entry of l.shelters){
      const x=entry.cx+entry.dx*.3,y=entry.cy+entry.dy*.3;
      for(const d of [.19,.46,.48]){
        const u=entry.cx+entry.dx*d,v=entry.cy+entry.dy*d;
        assert.ok(g.furniture.open(u,v,.19));
        for(const a of [-.19,.19])for(const b of [-.19,.19])
          assert.equal(g[Math.floor(v+b)][Math.floor(u+a)],'.');
      }
      const s=new Stalker(g,l.speed,()=>0);
      Object.assign(s,{active:true,x:l.start[0],y:l.start[1],mode:'chase',a:0,facing:0,headFacing:0});
      s.target(x,y);s.beginHide({x,y},entry);
      assert.ok(s.startInspection());
      for(let i=0;i<2400&&!s.peek;i++){
        s.updateHidden(.025,false);
        assert.ok(g.furniture.open(s.x,s.y,.189));
      }
      assert.ok(s.peek,id+' '+entry.i);
    }
  }
});

function scene(l,o,angle=0,distance=1.25){
  const w=384,h=256,a=Math.atan2(o.dy,o.dx)+angle;
  const camera={w,h,x:o.body.tx+distance*Math.cos(a),y:o.body.ty+distance*Math.sin(a),
    a:a+Math.PI,mid:o.body.flat?48:h/2,f:230,eye:.5};
  const props=new PropView({...l,fixtures:[{...o,i:0}]},[]);
  const paint=(z=12)=>props.draw(new Uint32Array(w*h),camera,new Float32Array(w).fill(z));
  paint();
  return {props,paint,camera,w,h};
}

test('every type of object is visible, solid in depth and selectable obliquely in either state',()=>{
  for(const id in levels){
    const l=buildLevel(id);
    for(const o of l.fixtures){
      const target={...o,active:()=>false};
      const {props,w,h,paint}=scene(l,target,.48);
      for(const phase of [false,true]){
        props.models[0].item.active=()=>phase;
        paint();
        const hit=props.pick();
        assert.equal(hit?.item.kind,o.kind,id+' '+o.kind);
        const point=props.ids.findIndex(Boolean);
        assert.ok(point>=0);
        assert.equal(props.pick((point%w+.5)/w,(Math.floor(point/w)+.5)/h)?.item.kind,o.kind);
        let min=Infinity,max=0;
        for(const d of props.depth)if(d){min=Math.min(min,d);max=Math.max(max,d);}
        assert.ok(max-min>.01);
      }
      paint(.04);
      assert.equal(props.pick(),null);
      assert.ok(!props.ids.some(Boolean));
    }
  }
});

test('a desk masks the actor at tabletop height but leaves the real opening clear',()=>{
  const l=buildLevel('B2'),o=l.shelters.find(o=>o.kind==='hideDesk');
  const {props,w,h}=scene(l,o);
  const col=w/2;
  assert.equal(props.ids[col+w*171],1);
  assert.equal(props.ids[col+w*208],0);
  assert.equal(props.pick(.5,.05),null);
  const visible=d=>{
    const rows=new Uint8Array(h);
    props.mask({rect(x,y,width,height){rows.fill(1,y,y+height);}},col,col+1,d);
    return rows;
  };
  const back=visible(2),front=visible(.66);
  assert.equal(back[171],0);
  assert.equal(back[208],1);
  assert.equal(front[171],1);
});
