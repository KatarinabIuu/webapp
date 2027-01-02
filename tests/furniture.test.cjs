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
const {levels,buildLevel,Stalker,clearLine,shelterEntrance,behindFixture,PropView}=
  runInNewContext(scripts+'\n({levels,buildLevel,Stalker,clearLine,shelterEntrance,behindFixture,PropView})',api);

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
      const step=o.body.island?2:1;
      const x=o.x+.5+step*o.dx,y=o.y+.5+step*o.dy;
      assert.ok(s.distance[s.cell(x,y)]>=0 && clearLine(g,x,y,o.cx,o.cy),id+' '+o.label);
      if(o.body.flat)assert.ok(g.furniture.open(o.body.tx,o.body.ty,.19));
      else assert.ok(!g.furniture.open(o.body.tx,o.body.ty,0));
    }
  }
});

test('a locker blocks sight, a desk permits sight, neither permits grabbing or walking through',()=>{
  const l=buildLevel('B2'),g=l.grid;
  for(const o of l.shelters.filter(o=>o.body.island)) {
    const {tx,ty,tall}=o.body;
    const x=tx+o.dx*.5,y=ty+o.dy*.5,u=tx-o.dx*.5,v=ty-o.dy*.5;
    assert.equal(clearLine(g,x,y,u,v),!tall);
    assert.equal(behindFixture(o,u,v),tall);
    const s=new Stalker(g,l.speed,()=>.3);
    Object.assign(s,{active:true,x,y,mode:'chase',a:Math.PI,facing:Math.PI,headFacing:Math.PI});
    assert.equal(s.canWalk(u,v),false);
    assert.ok(!s.links[s.cell(x,y)].includes(s.cell(u,v)));
    s.target(u,v);
    let detour=false;
    for(let t=0;t<280&&!s.caught;t++){
      s.update(.025,{x:u,y:v});
      assert.ok(g.furniture.open(s.x,s.y,.189));
      if(Math.abs(s.y-ty)>o.body.width/512)detour=true;
    }
    assert.ok(s.caught&&detour);
  }
});

test('the pursuer reaches each real opening and the player has room to exit on the same side',()=>{
  for(const id in levels){
    const l=buildLevel(id),g=l.grid;
    for(const o of l.shelters){
      for(const side of o.kind==='hideDesk'&&o.body.island?[1,-1]:[1]){
        const x=o.body.tx+o.dx*side*.5,y=o.body.ty+o.dy*side*.5;
        const entry=shelterEntrance(o,x,y);
        assert.ok(entry.dx===side*o.dx&&entry.dy===side*o.dy);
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
        assert.ok(s.peek,id+' '+o.i+' / '+side);
      }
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
