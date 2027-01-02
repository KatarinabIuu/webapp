// Dimensions are in the same 256 units per bay as the original artwork.
// A free-standing piece straddles an edge BETWEEN navigation nodes. Both
// aisles remain usable. In a one-cell aisle choose a shallower cabinet.
const useRange=1.72;
const furnishing={
  hideLocker:[112,92,'locker'],hideDesk:[224,94,'table'],
  locker:[170,74,'locker'],vendor:[138,96,'locker'],
  log:[196,91,'table'],book:[196,91,'table'],shelf:[180,57,'tall'],
  door:[138,22],exit:[138,22],keypad:[138,22],breaker:[124,42],panel:[124,42],
  mirror:[118,64],toilet:[92,70],fire:[108,43],tile:[104,103,'floor']
};

function placeFurniture(grid,items) {
  const solids=[];
  for(const item of items){
    const {x,y,dx,dy,kind}=item;
    const [width,depth,type]=furnishing[kind];
    const loose=type==='locker'||type==='table';
    const island=loose && grid[y+2*dy]?.[x+2*dx]==='.';
    const length=loose&&!island?Math.min(65,depth):depth;
    const back=island?1-length/512:type==='floor'?.38:loose?.025:.004;
    const ox=x+.5+dx*(.5+back),oy=y+.5+dy*(.5+back);
    const fx=ox+dx*length/256,fy=oy+dy*length/256;
    const tx=(ox+fx)*.5,ty=(oy+fy)*.5;
    const halfX=(dx?length:width)/512,halfY=(dy?length:width)/512;
    item.body={ox,oy,tx,ty,width,length,depth,island,
      minX:tx-halfX,maxX:tx+halfX,minY:ty-halfY,maxY:ty+halfY,
      tall:type==='locker'||type==='tall',flat:type==='floor',
      low:type==='table'||type==='floor'||kind==='toilet'};
    item.cx=fx+.008*dx;
    item.cy=fy+.008*dy;
    if(type!=='floor')solids.push(item.body);
  }
  // Slab intersection in the ground plane. Inflate by the actor's radius
  // when testing motion. Vision passes over desktops but not through steel.
  function crosses(x,y,u,v,r=0,sight=false) {
    const dx=u-x,dy=v-y;
    for(const b of solids) {
      if(sight&&!b.tall)continue;
      const l=b.minX-r,h=b.maxX+r,t=b.minY-r,k=b.maxY+r;
      if(x<l&&u<l||x>h&&u>h||y<t&&v<t||y>k&&v>k)continue;
      let a=0,z=1;
      if(dx!==0){
        a=Math.max(a,((dx>0?l:h)-x)/dx);
        z=Math.min(z,((dx>0?h:l)-x)/dx);
      }
      if(dy!==0){
        a=Math.max(a,((dy>0?t:k)-y)/dy);
        z=Math.min(z,((dy>0?k:t)-y)/dy);
      }
      if(a<=z)return true;
    }
    return false;
  }
  function open(x,y,r) {
    for(const b of solids)if(x>=b.minX-r && x<=b.maxX+r && y>=b.minY-r && y<=b.maxY+r)return false;
    return true;
  }
  Object.defineProperty(grid,'furniture',{value:{open,crosses}});
}

function fixtureDistance(item,x,y) {
  const b=item.body;
  return Math.hypot(Math.max(b.minX-x,x-b.maxX,0),Math.max(b.minY-y,y-b.maxY,0));
}
function behindFixture(item,x,y) {
  const b=item.body;
  return b.island && b.tall && (x-b.tx)*item.dx+(y-b.ty)*item.dy<-.04;
}

// Enter a free-standing desk through either side of its open knee space.
// The inspection and the exit use the same opening as the player.
function shelterEntrance(item,x,y) {
  const b=item.body;
  if(item.kind==='hideDesk' && b.island && (x-b.tx)*item.dx+(y-b.ty)*item.dy<0) {
    return {...item,cx:b.ox-item.dx*.008,cy:b.oy-item.dy*.008,dx:-item.dx,dy:-item.dy};
  }
  return item;
}
