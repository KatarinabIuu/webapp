// A segment may not pass through the seam where two solid tiles meet.
function clearLine(grid, x0, y0, x1, y1) {
  return !grid.furniture?.crosses(x0,y0,x1,y1,0,true) && wallLine(grid,x0,y0,x1,y1);
}
function wallLine(grid, x0, y0, x1, y1) {
  let x = Math.floor(x0), y = Math.floor(y0);
  const endX = Math.floor(x1), endY = Math.floor(y1);
  if (grid[y]?.[x] !== '.' || grid[endY]?.[endX] !== '.') return false;
  const sx = Math.sign(x1-x0), sy = Math.sign(y1-y0);
  const dx = 1/Math.abs(x1-x0), dy = 1/Math.abs(y1-y0);
  let tx = sx ? (sx > 0 ? x+1-x0 : x0-x)*dx : Infinity;
  let ty = sy ? (sy > 0 ? y+1-y0 : y0-y)*dy : Infinity;
  while (x !== endX || y !== endY) {
    if (y === endY || tx < ty-1e-10) {
      x += sx;
      tx += dx;
    } else if (x === endX || ty < tx-1e-10) {
      y += sy;
      ty += dy;
    } else {
      if (grid[y][x+sx] !== '.' || grid[y+sy]?.[x] !== '.') return false;
      x += sx;
      y += sy;
      tx += dx;
      ty += dy;
    }
    if (grid[y]?.[x] !== '.') return false;
  }
  return true;
}

function signedAngle(a) {
  return Math.atan2(Math.sin(a),Math.cos(a));
}

function rotateTowards(from,to,amount) {
  const diff=signedAngle(to-from);
  return signedAngle(from+Math.max(-amount, Math.min(amount,diff)));
}

const breathLimit=2.8;
const playerPace={walk:1.85,run:3.1};
const giantCharge={seconds:3,topSpeed:playerPace.run*2.5};

class Stalker {
  constructor(grid, speed = 1.6, random = () => Math.random(), kind = 'basement') {
    this.kind=kind;
    this.grid = grid;
    this.speed = speed;
    this.random = random;
    const w = this.width = grid[0].length, n = w*grid.length;
    this.links = Array.from({length:n}, (_,i) => {
      const x = i%w, y = Math.floor(i/w);
      const cells = [];
      if (grid[y][x] !== '.') return cells;
      if (grid[y][x-1] === '.') cells.push(i-1);
      if (grid[y][x+1] === '.') cells.push(i+1);
      if (grid[y-1]?.[x] === '.') cells.push(i-w);
      if (grid[y+1]?.[x] === '.') cells.push(i+w);
      if(!grid.furniture)return cells;
      return cells.filter(j=>!grid.furniture.crosses(x+.5,y+.5,this.cx(j),this.cy(j),.19));
    });
    this.distance = new Int32Array(n);
    this.parent = new Int32Array(n);
    this.queue = new Int32Array(n);
    this.path = [];
    this.reset();
  }

  reset() {
    this.active = this.visible = this.caught = false;
    this.mode = 'idle';
    this.voiceTrail=this.watched=false;
    this.giantSpeed=playerPace.walk;
    this.unseen=0;
    // Count actual discoveries, including witnessed or failed hides.
    this.notices = 0;
    this.x = this.y = this.a = this.travel = this.strideTravel = this.strideWeight = 0;
    this.facing = this.headFacing = this.reaction = 0;
    this.memory = this.scan = this.rush = this.attend = 0;
    this.goal = this.investigate = -1;
    this.hiding = this.peek = this.call = null;
    this.inspectCooldown = 0;
    this.path.length = 0;
  }

  cell(x,y) { return Math.floor(y)*this.width + Math.floor(x); }
  cx(i) { return i%this.width + .5; }
  cy(i) { return Math.floor(i/this.width) + .5; }

  // Reuse the queue as the list of reachable cells for spawning and roaming.
  flood(start) {
    this.distance.fill(-1);
    this.distance[start] = 0;
    this.queue[0] = start;
    let count = 1;
    for (let head=0; head<count; head++) {
      const u = this.queue[head];
      for (const v of this.links[u]) {
        if (this.distance[v] >= 0) continue;
        this.parent[v] = u;
        this.distance[v] = this.distance[u]+1;
        this.queue[count++] = v;
      }
    }
    return count;
  }

  // Approach a disturbance by crossing an aisle first when there is room.
  // Avoid materialising on screen. Only the original noise position is known.
  crossing(player,count) {
    let best=null, high=-Infinity;
    for(let j=1;j<count;j++) {
      const start=this.queue[j], x=this.cx(start), y=this.cy(start);
      const dx=x-player.x,dy=y-player.y,d=Math.hypot(dx,dy);
      if(d<2.85||d>6.5||this.distance[start]>9)continue;
      const hidden=!clearLine(this.grid,x,y,player.x,player.y);
      if(!hidden && dx*Math.cos(player.a)+dy*Math.sin(player.a)>d*.28)continue;
      for(const next of this.links[start]) {
        const inc=next-start, vx=this.cx(next)-x, vy=this.cy(next)-y;
        if(dx*vx+dy*vy<-.21*d)continue;
        let exposed=0;
        for(let n=1;n<=4;n++){
          const end=start+n*inc;
          if(!this.links[end-inc]?.includes(end))break;
          const ex=this.cx(end),ey=this.cy(end);
          const range=Math.hypot(ex-player.x,ey-player.y);
          if(range>7.5 || !clearLine(this.grid,ex,ey,player.x,player.y))continue;
          exposed++;
          if(n<2||exposed<2)continue;
          const score=this.random()*3+Number(hidden)*3+exposed*.45-range;
          if(score>high){high=score;best={start,end};}
        }
      }
    }
    return best;
  }

  spawn(player) {
    // A timer can expire inside a locker. Keep the same breath supply
    // and never let an arriving patrol witness an earlier entry.
    const occupied=this.hiding;
    this.reset();
    this.hiding=occupied;
    if (this.grid[Math.floor(player.y)]?.[Math.floor(player.x)] !== '.') return false;
    const count = this.flood(this.cell(player.x,player.y));
    let best = -1, tier = -1, score = -Infinity;
    for (let j=1; j<count; j++) {
      const i = this.queue[j], x = this.cx(i), y = this.cy(i);
      const d = Math.hypot(x-player.x,y-player.y);
      if (d < 2.5) continue;
      const hidden = !clearLine(this.grid,x,y,player.x,player.y);
      const rank = (d >= 4 ? 2 : 0) + Number(hidden);
      const ahead = Math.cos(Math.atan2(y-player.y,x-player.x)-player.a);
      const weight = this.random()*5 - Math.abs(this.distance[i]-8) - (hidden ? 0 : 3*ahead);
      if (rank < tier || (rank === tier && weight <= score)) continue;
      best = i;
      tier = rank;
      score = weight;
    }
    if (best < 0) return false;
    const pass = this.random()<.74 && this.crossing(player,count);
    if(pass)best=pass.start;
    this.active = true;
    this.mode = 'patrol';
    if(occupied)this.inspectCooldown=1.25;
    this.x = this.cx(best);
    this.y = this.cy(best);
    this.visible = clearLine(this.grid,this.x,this.y,player.x,player.y);
    // First pass approaches the area that triggered the spawn. Subsequent
    // patrols are independent of the player until a sound or sighting.
    let first = best;
    while (this.distance[first] > 2) first = this.parent[first];
    if(pass) {
      this.investigate=first;
      first=pass.end;
    }
    const look=pass ? first : this.parent[best];
    this.a = Math.atan2(this.cy(look)-this.y,this.cx(look)-this.x);
    this.facing = this.headFacing = this.a;
    this.target(this.cx(first),this.cy(first));
    return true;
  }

  // A moving target only needs a fresh route when it crosses a tile boundary.
  target(x,y,limit = Infinity) {
    if (this.grid[Math.floor(y)]?.[Math.floor(x)] !== '.') return false;
    const i = this.cell(x,y);
    if (i !== this.goal) {
      const start = this.cell(this.x,this.y);
      this.flood(start);
      if (this.distance[i] < 0 || this.distance[i] > limit) return false;
      this.path.length = 0;
      for (let v=i; v!==start; v=this.parent[v]) this.path.push(v);
      this.path.push(start);
      this.goal = i;
    }
    this.gx = Math.max(this.cx(i)-.3,Math.min(this.cx(i)+.3,x));
    this.gy = Math.max(this.cy(i)-.3,Math.min(this.cy(i)+.3,y));
    if(this.grid.furniture?.crosses(this.cx(i),this.cy(i),this.gx,this.gy,.19)) {
      this.gx=this.cx(i);this.gy=this.cy(i);
    }
    return true;
  }

  patrol() {
    const count = this.flood(this.cell(this.x,this.y));
    let next = this.queue[count-1], candidates = 0;
    for (let j=1; j<count; j++) {
      const i = this.queue[j];
      if (this.distance[i] < 4 || this.distance[i] > 11) continue;
      candidates++;
      if (this.random() < 1/candidates) next = i;
    }
    this.mode = 'patrol';
    this.target(this.cx(next),this.cy(next));
  }

  nextPatrol() {
    if (this.investigate >= 0) {
      this.target(this.cx(this.investigate),this.cy(this.investigate));
      this.investigate = -1;
    } else this.patrol();
  }

  // Seeing the player enter is a one-time observation. Hearing a sprint
  // or remembering a chase around a corner cannot identify a hiding spot.
  beginHide(player,spot) {
    this.voiceTrail=false;
    const anchor=this.goal>=0 ? this.goal : this.cell(this.x,this.y);
    this.attend=0;
    this.hiding={
      x:spot.cx,y:spot.cy,dx:spot.dx,dy:spot.dy,anchor,checks:0,
      air:breathLimit,gasp:0,returning:false,fakeout:false
    };
    if (!this.active || this.caught) return false;
    const dx=player.x-this.x, dy=player.y-this.y, d=Math.hypot(dx,dy);
    const pursuit=this.mode==='chase';
    const facing=dx*Math.cos(this.headFacing)+dy*Math.sin(this.headFacing);
    this.visible=clearLine(this.grid,this.x,this.y,spot.cx,spot.cy);
    const inView=this.kind==='restaurant'?this.inSight(d,facing,pursuit):d<(pursuit?10:8)&&facing>.31*d;
    const seen=this.visible && inView &&
      clearLine(this.grid,this.x,this.y,player.x,player.y);
    if (seen && this.target(spot.cx+spot.dx*.48,spot.cy+spot.dy*.48)) {
      this.mode='extract';
      this.investigate=-1;
      if (!pursuit) {this.reaction=.27;this.notices++;}
      return true;
    }
    this.rush=0;
    if (pursuit || this.mode==='search') {
      // Decide once, before following the trail to the last known position.
      this.hiding.inspect=this.random()<.5;
      this.mode='search';
      this.memory=this.reaction=0;
      this.investigate=-1;
      this.scan=1.35;
      this.target(this.cx(anchor),this.cy(anchor));
    } else if (this.goal<0) this.patrol();
    return false;
  }

  // Follow only the last known position. Sweep two short adjacent aisles,
  // then walk away, preferring an exit beyond the next corner.
  searchRoute(leaving=false) {
    const h=this.hiding, ax=this.cx(h.anchor), ay=this.cy(h.anchor);
    const count=this.flood(this.cell(this.x,this.y));
    if (++h.checks>2) leaving=true;
    let best=-1, high=-Infinity;
    for(let j=1;j<count;j++) {
      const i=this.queue[j], steps=this.distance[i];
      if (steps>(leaving?9:3)) break;
      const x=this.cx(i), y=this.cy(i), range=Math.hypot(x-ax,y-ay);
      if (!leaving && (range>2.9 || i===h.anchor)) continue;
      const score=this.random()+(leaving
        ? range+Number(!clearLine(this.grid,ax,ay,x,y))*3
        : -Math.abs(steps-2)-.5*Math.abs(range-2));
      if (score>high) {best=i;high=score;}
    }
    if (best<0) {this.patrol();return;}
    if (leaving) this.mode='depart';
    this.scan=1.35;
    this.target(this.cx(best),this.cy(best));
  }

  startInspection(returning=false) {
    const h=this.hiding;
    // In a narrow aisle keep the creature clear of the opposite wall.
    const reach=[1.2,.76,.54,.4,.28].find(d=>{
      const x=h.x+h.dx*d,y=h.y+h.dy*d;
      return clearLine(this.grid,h.x,h.y,x+h.dx*.195,y+h.dy*.195) &&
        !this.grid.furniture?.crosses(h.x,h.y,x,y) && (!this.grid.furniture || this.grid.furniture.open(x,y,.19));
    });
    if(!reach || !this.target(h.x+h.dx*reach,h.y+h.dy*reach)) return false;
    h.returning=returning;
    if (returning) this.reaction=.27;
    this.mode='inspect';
    this.investigate=-1;
    this.inspectCooldown=12;
    return true;
  }

  // Step away in view of the opening when possible. In a narrow passage
  // use the adjacent aisle instead. Every route is on the walkable grid.
  feint() {
    const h=this.hiding;
    const count=this.flood(this.cell(this.x,this.y));
    let best=-1, high=-Infinity;
    for (let j=1;j<count;j++) {
      const i=this.queue[j];
      if (this.distance[i]>2) break;
      const x=this.cx(i), y=this.cy(i);
      const d=Math.hypot(x-this.x,y-this.y);
      if (d<1) continue;
      const ahead=(x-this.x)*h.dx+(y-this.y)*h.dy;
      if (ahead<-.5) continue;
      const score=ahead/d+Number(this.canWalk(x,y))-Math.abs(d-1.6)*.4;
      if (score>high) {high=score;best=i;}
    }
    if (best<0 || !this.target(this.cx(best),this.cy(best))) return false;
    h.fakeout=true;
    this.mode='depart';
    return true;
  }

  // The same air supply spans the warning, the retreat and a possible
  // second look. Keeping the key down at zero cannot refill it.
  breathe(dt,holding) {
    const h=this.hiding;
    h.gasp=Math.max(0,h.gasp-dt);
    if (!holding) h.air=Math.min(breathLimit,h.air+dt*1.55);
    else if (h.air>0) {
      if (h.air>dt+1e-9) h.air-=dt;
      else {
        h.gasp=.8-Math.max(0,dt-h.air);
        h.air=0;
      }
    }
  }

  inspectBreath(dt,holding) {
    const p=this.peek, h=this.hiding;
    const {warn,hold}=p, retreat=.85, release=warn+hold;
    const before=p.age;
    const air=h.air, gasping=h.gasp>1e-9;
    this.breathe(dt,holding);
    p.age+=dt;
    // Count just the part of this tick within the hold window. Repeated
    // taps share one small allowance for delayed or interrupted input.
    if (!holding) h.gap+=Math.max(0,Math.min(p.age,release)-Math.max(before,warn));
    // An update can straddle the release cue. Emptying the lungs during
    // the withdrawal is audible but cannot undo a successful hold.
    const exhausted=before<release-1e-9 &&
      (gasping || (holding && h.air===0 && before+air<release-1e-9));
    if (h.gap>.15+1e-9 || exhausted) {
      this.peek=null;
      h.returning=false;
      this.notices++;
      this.mode='extract';
      this.target(h.x+h.dx*.48,h.y+h.dy*.48);
      return;
    }
    let t=1;
    if (p.age+1e-9<warn) {
      p.phase='warn';
      p.duration=warn;
      p.remaining=warn-p.age;
      t=p.age/warn;
    } else if (p.age+1e-9<release) {
      p.phase='hold';
      p.duration=hold;
      p.remaining=Math.min(hold,release-p.age);
    } else if (p.age+1e-9<release+retreat) {
      p.phase='retreat';
      p.duration=retreat;
      p.remaining=Math.min(retreat,release+retreat-p.age);
      t=p.remaining/retreat;
    } else {
      this.peek=null;
      this.inspectCooldown=12;
      h.anchor=this.cell(this.x,this.y);
      h.returning=false;
      if (!p.returning && this.random()<.35 && this.feint()) return;
      this.searchRoute(true);
      return;
    }
    p.lean=t*t*(3-2*t);
  }

  endHide() {
    this.hiding=this.peek=null;
    if (this.mode==='extract') {
      this.mode='chase';
      this.memory=1.65;
    } else if (this.mode==='inspect') {
      this.mode='search';
      this.scan=1.35;
    } else if (this.mode==='depart') this.mode='patrol';
  }

  react(dt) {
    this.reaction=Math.max(0,this.reaction-dt);
    this.headFacing=rotateTowards(this.headFacing,this.a,dt*38);
    if (this.reaction<.16) this.facing=rotateTowards(this.facing,this.a,dt*23);
  }

  updateHidden(dt,holdingBreath=false) {
    const h=this.hiding;
    if (!h || this.caught || !Number.isFinite(dt) || dt<=0) return false;
    const steps=Math.ceil(dt/.05);
    dt/=steps;
    for (let i=0;i<steps;i++) {
      this.inspectCooldown=Math.max(0,this.inspectCooldown-dt);
      if (this.peek) {
        this.inspectBreath(dt,holdingBreath);
        continue;
      }
      this.breathe(dt,holdingBreath);
      if (!this.active) continue;
      // A passing patrol can check a nearby opening. Never roll every frame
      // or turn a wall between rooms into a reason to change the route.
      if (this.mode==='patrol' && !this.inspectCooldown && this.visible &&
          Math.hypot(h.x-this.x,h.y-this.y)<3.25) {
        this.inspectCooldown=5;
        if (this.random()<.18) this.startInspection();
      }
      const extract=this.mode==='extract';
      if ((extract || this.mode==='inspect') && this.reaction>0) {
        this.a=Math.atan2(h.y-this.y,h.x-this.x);
        this.react(dt);
        continue;
      }
      if (Math.hypot(this.gx-this.x,this.gy-this.y)>.055) {
        this.move(dt);
      } else if (extract || this.mode==='inspect') {
        this.a=Math.atan2(h.y-this.y,h.x-this.x);
        if (Math.abs(signedAngle(this.a-this.facing))<.16) {
          if (!extract) {
            this.headFacing=this.facing=this.a;
            h.gap=0;
            const warn=h.returning ? .68+.27*this.random() : 1.1+.55*this.random();
            const hold=1.55+this.random();
            this.peek={age:0,returning:h.returning,warn,hold,
              phase:'warn',duration:warn,remaining:warn,lean:0};
            continue;
          }
          this.caught=true;
          this.mode='chase';
          return true;
        }
      } else if (this.mode==='search') {
        this.scan-=dt;
        if (this.scan>0) {
          const sweep=Math.sin(this.scan*Math.PI*2/1.35);
          this.facing=rotateTowards(this.facing,this.a+sweep*1.2,dt*5);
          this.headFacing=rotateTowards(this.headFacing,this.a+sweep*1.85,dt*9);
          continue;
        }
        if (!h.inspect || !this.startInspection()) this.searchRoute();
        h.inspect=false;
      } else if (h.fakeout) {
        h.fakeout=false;
        if (!this.startInspection(true)) this.searchRoute(true);
      } else this.nextPatrol();
      this.facing=rotateTowards(this.facing,this.a,dt*(extract?16:6.8));
      this.headFacing=rotateTowards(this.headFacing,this.a,dt*13);
      // A clear line to the opening does not reveal its occupant.
      this.visible=clearLine(this.grid,this.x,this.y,h.x,h.y);
    }
    return false;
  }

  // Sweeping all four corners of the body allows route shortcuts without
  // sliding through walls or clipping a pillar on a diagonal.
  canWalk(x,y) {
    if(this.grid.furniture?.crosses(this.x,this.y,x,y,.19))return false;
    for (let ox=-.19; ox<=.19; ox+=.38) {
      for (let oy=-.19; oy<=.19; oy+=.38) {
        if (!wallLine(this.grid,this.x+ox,this.y+oy,x+ox,y+oy)) return false;
      }
    }
    return true;
  }

  move(dt,tracking=this.visible) {
    let x = this.gx, y = this.gy;
    if (!this.canWalk(x,y)) {
      const path = this.path;
      let k = Math.max(0,path.length-4);
      while (k < path.length && !this.canWalk(this.cx(path[k]),this.cy(path[k]))) k++;
      if (k === path.length) {
        // A shortcut can leave the old route behind as a target hugs a corner.
        this.goal = -1;
        this.target(x,y);
        return;
      }
      path.length = k+1;
      x = this.cx(path[k]);
      y = this.cy(path[k]);
    }
    const dx = x-this.x, dy = y-this.y, d = Math.hypot(dx,dy);
    if (d < .00001) return;
    const heading=Math.atan2(dy,dx);
    const turn=Math.abs(signedAngle(heading-this.a));
    this.a=heading;
    const pursuit = this.mode==='chase' || this.mode==='extract';
    const giant=this.kind==='exit';
    if(!giant) {
      if(!pursuit)this.rush=0;
      else if(!tracking)this.rush=Math.max(0,this.rush-dt*2.8);
      else this.rush=Math.max(0,this.rush-.8*Math.max(0,turn-.45*dt));
    }
    if (Math.abs(signedAngle(this.a-this.facing))>1.08) return;
    if(!giant && pursuit && tracking)this.rush=Math.min(1,this.rush+dt/1.9);
    const hurry=this.mode==='inspect' && this.hiding?.returning;
    // A distant call sends the diner hunter scurrying to its source.
    // Reserve the full sprint and the alarm cry for a visual discovery.
    const pace = pursuit ? 1.25+.9*this.rush : this.voiceTrail ? 1.25 :
      this.mode==='patrol' ? .58 : hurry ? 1.3 : .79;
    const step = Math.min(d,dt*(giant?this.giantSpeed:this.speed*pace));
    this.x += dx*step/d;
    this.y += dy*step/d;
    this.travel += step;
    const stride=giant?1+.95*this.rush:pursuit?1.17+.31*this.rush:this.voiceTrail?1.12:1;
    this.strideTravel+=step/stride;
  }

  // Short sounds cross nearby partitions even when the walking route
  // around the wall is long. Every additional solid bay muffles them.
  propagation(point,range) {
    const dx=point.x-this.x,dy=point.y-this.y,d=Math.hypot(dx,dy);
    if(d>=range)return 0;
    if(!clearLine(this.grid,this.x,this.y,point.x,point.y)){
      const n=Math.ceil(d*5);
      let solid=0;
      for(let i=1;i<n;i++){
        const x=this.x+dx*i/n,y=this.y+dy*i/n;
        if(this.grid[y|0]?.[x|0]!=='.')solid++;
      }
      range*=.66/(1+.49*Math.max(0,solid*d/n-1));
    }
    return Math.max(0,1-d/range);
  }

  hearStep(player,running) {
    if(!this.active||this.caught||this.hiding||this.voiceTrail)return 0;
    return this.followNoise(player,this.propagation(player,running?6.4:3.85));
  }

  // Only the diner hunter can localise an audible microphone pulse at
  // any distance. Save a position, never a live reference to the player.
  hearVoice(player,volume) {
    if(!this.active||this.caught||!Number.isFinite(volume)||volume<=0)return 0;
    const keen=this.kind==='restaurant';
    const strength=keen?1:this.propagation(player,1.7+5.1*Math.min(volume,1));
    if(!strength)return 0;
    if(this.hiding) {
      // A noise leads to an inspection. It cannot skip the breath test or
      // restart an inspection already in progress.
      if(this.peek||this.mode==='inspect'||this.mode==='extract')return strength;
      if(!this.startInspection())return 0;
      this.hiding.fakeout=false;
      this.hiding.inspect=false;
      this.attend=0;
      return strength;
    }
    return this.followNoise(player,strength,keen);
  }

  followNoise(point,strength,priority=false) {
    if(!(strength>0)||!this.target(point.x,point.y))return 0;
    this.investigate=-1;
    this.voiceTrail=priority;
    if(this.mode==='chase') {
      this.memory=Math.max(this.memory,.43+strength*.84);
    }else{
      // Repeated sounds update the destination without freezing the listener.
      if(this.mode!=='search')this.attend=priority?.09:.16+strength*.23;
      this.mode='search';
      this.scan=1.12+1.73*strength;
      this.soundAngle=Math.atan2(this.gy-this.y,this.gx-this.x);
      this.soundTurn=5+16*strength;
    }
    return strength;
  }

  inSight(d,facing,tracking,loudStep=false) {
    // The six-legged hunter sees a short, narrow cone. Hearing a sound
    // behind it turns the head first, without granting a visual lock.
    if(this.kind==='restaurant')return d<(tracking?5.6:4.6) && facing>.9*d;
    return (d<8&&facing>.31*d)||(tracking&&d<10)||d<2.1||(loudStep&&d<5);
  }

  // Observation uses the player's lens and the solid scene, independent
  // of which way the giant is facing. The speed rule gives no information
  // about a player who silently slipped around a corner.
  watch(player,dt,camera={}) {
    const dx=this.x-player.x,dy=this.y-player.y,a=player.a||0;
    const forward=dx*Math.cos(a)+dy*Math.sin(a),side=dy*Math.cos(a)-dx*Math.sin(a);
    const inFrame=forward>.12 && Math.abs(side)<=forward*(camera.halfWidth??.83)+.13;
    this.watched=!!(!camera.covered && inFrame && clearLine(this.grid,player.x,player.y,this.x,this.y));
    // Reset before this step moves the giant. The player's sprint never
    // changes its walking speed or the time needed for a fresh charge.
    const away=this.watched?0:this.unseen+Math.max(0,dt);
    this.unseen=away>=giantCharge.seconds-1e-9?giantCharge.seconds:away;
    this.rush=this.unseen/giantCharge.seconds;
    this.giantSpeed=playerPace.walk+(giantCharge.topSpeed-playerPace.walk)*this.rush;
  }

  sense(dt,player,loudStep) {
    const dx = player.x-this.x, dy = player.y-this.y, d = Math.hypot(dx,dy);
    const facing = dx*Math.cos(this.headFacing)+dy*Math.sin(this.headFacing);
    this.visible = clearLine(this.grid,this.x,this.y,player.x,player.y);
    const seen=this.visible && this.inSight(d,facing,this.mode==='chase',loudStep);
    if(seen||Math.hypot(this.gx-this.x,this.gy-this.y)<.16)this.voiceTrail=false;
    this.inspectCooldown=Math.max(0,this.inspectCooldown-dt);
    if (seen) {
      // Stop mid-step. The head whips around first and the shoulders follow.
      if (this.mode !== 'chase') {
        this.reaction = .27;
        this.notices++;
      }
      this.mode = 'chase';
      this.attend=0;
      this.memory = 1.65;
      this.target(player.x,player.y);
    } else {
      if (this.mode === 'chase' && (this.memory -= dt) <= 0) {
        this.mode = 'search';
        this.scan = 2.45;
      }
      // Face the last footfall, not the player's present location. A
      // quiet player may already have moved or entered a hiding place.
      if(this.mode==='search' && this.attend>0) {
        this.attend=Math.max(0,this.attend-dt);
        this.headFacing=rotateTowards(this.headFacing,this.soundAngle,dt*this.soundTurn);
        this.facing=rotateTowards(this.facing,this.soundAngle,dt*this.soundTurn*.56);
        this.a=this.facing;
        this.rush=0;
        return;
      }
    }
    if(this.mode!=='patrol')this.investigate=-1;
    if (this.mode!=='chase' && this.kind!=='exit') this.rush=0;
    const look = Math.atan2(dy,dx);
    if (this.reaction > 0) {
      if (seen) this.a = look;
      this.react(dt);
      return;
    }
    if (Math.hypot(this.gx-this.x,this.gy-this.y) > .055) {
      this.move(dt,seen);
    } else if (this.mode === 'patrol') {
      this.nextPatrol();
    } else if (!seen) {
      if (this.mode === 'chase') {
        this.mode = 'search';
        this.rush=0;
        this.scan = 2.45;
      }
      this.a += 2.6*dt;
      this.scan -= dt;
      if (this.scan <= 0) this.patrol();
    }
    this.facing = rotateTowards(this.facing, this.a, dt*(seen ? 16 : 6.8));
    this.headFacing = rotateTowards(this.headFacing, seen ? look : this.a, dt*13);
  }

  update(dt,player,footfall = null,camera={}) {
    if (this.hiding) return this.updateHidden(dt);
    if (!this.active || this.caught || !Number.isFinite(dt)) return false;
    const running=footfall==='run'||footfall===true;
    const heard=footfall && this.hearStep(player,running);
    const steps = Math.max(1,Math.ceil(dt/.05));
    for (let i=0; i<steps; i++) {
      if(this.kind==='exit')this.watch(player,(camera.elapsed??dt)/steps,camera);
      this.sense(Math.max(0,dt)/steps,player,i===0&&heard&&running);
      this.visible = clearLine(this.grid,this.x,this.y,player.x,player.y);
      if (this.reaction <= 0 && this.visible && Math.hypot(player.x-this.x,player.y-this.y) < .74 &&
          !this.grid.furniture?.crosses(this.x,this.y,player.x,player.y)) {
        this.caught = true;
        return true;
      }
    }
    return false;
  }
}
