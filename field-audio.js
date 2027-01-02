// One moving, mono sound source for the entire animal. Coordinates match
// CorridorView: east is zero and positive angles turn clockwise toward south.
// The same parameters follow a call already in progress as the player turns.
function creatureSpace(listener,source) {
  const x=source.x-listener.x,y=source.y-listener.y;
  const distance=Math.hypot(x,y),d=Math.max(.001,distance);
  const right=(y*Math.cos(listener.a)-x*Math.sin(listener.a))/d;
  const front=(x*Math.cos(listener.a)+y*Math.sin(listener.a))/d;
  const behind=Math.max(0,-front);
  const wall=source.visible===false;
  const fade=Math.min(1,Math.max(0,(16-distance)/6));
  const direct=fade/(1+(distance/2.7)**2)**.598;
  // A little sound still gets around a corner. Higher frequencies are
  // absorbed first. Behind the listener the pinnae shade the upper range.
  const gain=direct*(wall?.43:1)*(1-.115*behind);
  const cutoff=(wall?1230:8530)/(1+.068*distance)/(1+behind*1.77);
  const pan=right*(wall?.73:.91);
  const delay=right*.00058;
  const bounce=.042+.106*behind+(wall?.21:0)+.077*Math.min(1,distance/9);
  return {distance,gain,cutoff,pan,delay,bounce};
}

// Render interaural timing and intensity together with one short, filtered
// reflection. The graph is reused for footsteps and voices, even on file://.
class CreatureAudio {
  constructor(ctx,destination,random=Math.random) {
    this.ctx=ctx;
    this.random=random;
    this.active=new Set();
    this.next=0;
    this.input=ctx.createGain();
    this.input.gain.value=0;
    this.filter=ctx.createBiquadFilter();
    this.filter.type='lowpass';
    this.filter.Q.value=-2.5;
    this.input.connect(this.filter);
    const mix=ctx.createChannelMerger(2);
    this.ears=[0,1].map(i=>{
      const lag=ctx.createDelay(.01),gain=ctx.createGain();
      this.filter.connect(lag).connect(gain).connect(mix,0,i);
      return {lag:lag.delayTime,level:gain.gain};
    });
    const echo=ctx.createGain();
    echo.gain.value=0;
    this.filter.connect(echo);
    this.echo=echo.gain;
    for(let i=0;i<2;i++) {
      const tap=ctx.createDelay(.05);
      tap.delayTime.value=i?.027:.019;
      echo.connect(tap).connect(mix,0,i);
    }
    mix.connect(destination);
    this.reset();
  }

  prime() {
    if(!this.ready) {
      const bin=atob(fieldSamples);
      const bytes=Uint8Array.from(bin,s=>s.charCodeAt(0));
      this.ready=this.ctx.decodeAudioData(bytes.buffer).then(buffer=>{
        this.buffer=buffer;
        return true;
      }).catch(()=>false); // Continue with ordinary footsteps on a decoder error.
    }
    return this.ready;
  }

  position(listener,source) {
    const space=creatureSpace(listener,source);
    const t=this.ctx.currentTime;
    const follow=(param,target)=>{
      if(this.initial)param.setValueAtTime(target,t);
      else param.setTargetAtTime(target,t,.024);
    };
    follow(this.input.gain,space.gain);
    follow(this.filter.frequency,space.cutoff);
    follow(this.echo,space.bounce);
    for(let i=0;i<2;i++) {
      const sign=i?1:-1;
      follow(this.ears[i].level,Math.sqrt(.5*(1+sign*space.pan)));
      follow(this.ears[i].lag,Math.max(0,-sign*space.delay));
    }
    this.initial=false;
    return space;
  }

  play(slot,volume,rate=1) {
    const ctx=this.ctx,t=ctx.currentTime;
    const [start,span]=fieldClips[this.kind][slot];
    const node=ctx.createBufferSource(),fader=ctx.createGain();
    node.buffer=this.buffer;
    node.playbackRate.value=rate;
    fader.gain.setValueAtTime(0,t);
    fader.gain.linearRampToValueAtTime(volume,t+.006);
    node.connect(fader).connect(this.input);
    const take={node,level:fader.gain,slot};
    this.active.add(take);
    node.onended=()=>{
      this.active.delete(take);
      if(this.voice===take)this.voice=null;
    };
    if(slot!=='step') {
      this.fade(this.voice);
      this.voice=take;
    }
    node.start(t,start,span);
    return span/rate;
  }

  fade(take) {
    if(!take||take.fading)return;
    take.fading=true;
    const t=this.ctx.currentTime;
    take.level.cancelScheduledValues(t);
    take.level.setTargetAtTime(0,t,.009);
    take.node.stop(t+.054);
    if(this.voice===take)this.voice=null;
  }

  pause(keepMotion=false) {
    if(this.actor && !keepMotion)this.actor.call=null;
    if(this.paused)return;
    this.paused=true;
    this.pending=0;
    for(const take of this.active)this.fade(take);
    if(!keepMotion)this.next=Math.min(this.next,.74);
    this.initial=true;
  }

  reset() {
    this.pause();
    this.actor=null;
    this.lastNotice=0;
    this.next=0;
  }

  pitch() {
    return .956+.088*this.random();
  }

  // One clock drives both the sample and the jaw. A muted game can
  // still show a warning without queuing an old cry on unmute.
  call(slot,volume,rate,silent) {
    const live=!silent && !!this.buffer;
    const start=live?this.ctx?.currentTime:null;
    this.actor.call={slot,rate,age:0,start};
    if(live)return this.play(slot,volume,rate);
    return fieldClips[this.kind][slot][1]/rate;
  }

  advanceCall(dt) {
    const call=this.actor.call;
    if(!call)return;
    call.age=call.start!=null && this.ctx.state==='running'
      ? (this.ctx.currentTime-call.start)*call.rate
      : call.age+dt*call.rate;
    if(call.age>=fieldClips[this.kind][call.slot][1])this.actor.call=null;
  }

  update(kind,actor,listener,dt,stepped,muted=false) {
    if(!actor?.active||actor.caught) {
      if(this.actor)this.reset();
      return false;
    }
    if(this.actor!==actor||kind!==this.kind) {
      this.reset();
      this.kind=kind;
      this.actor=actor;
      this.next=.12+this.random()*.32;
      this.rough=this.random()<.5;
    }
    const noticed=actor.notices>this.lastNotice;
    this.lastNotice=actor.notices||0;
    this.advanceCall(dt);
    this.paused=false;
    if(noticed)this.pending=.25;
    if(!this.buffer && !muted) {
      this.pending=Math.max(0,this.pending-dt);
      return false;
    }
    const silent=muted||!this.position(listener,actor).gain;
    if(silent) {
      for(const take of this.active)this.fade(take);
      this.initial=true;
    }
    const pursuit=actor.mode==='chase'||actor.mode==='extract';
    const inspecting=actor.mode==='inspect'||actor.peek;
    if(kind!=='library' && stepped && !silent)this.play('step',pursuit?.78:.61,this.pitch()*(pursuit?1.06:1));
    if(!pursuit)this.pending=0;
    this.next-=dt;
    // Sighting is an edge in the AI, not a line-of-sight poll. A corner,
    // a turn, a feint or an uninterrupted chase cannot restart the scream.
    if(this.pending>0 && pursuit) {
      this.pending=0;
      this.next=this.call('alert',.82,this.pitch(),silent)+.23;
    }else if(inspecting) {
      if(this.voice && this.voice.slot!=='alert')this.fade(this.voice);
      if(actor.call?.slot!=='alert')actor.call=null;
      this.next=Math.max(this.next,.81);
    }else if(this.next<=0 && !actor.hiding?.fakeout && actor.mode!=='extract') {
      const slot=this.rough?'rough':'low';
      this.rough=!this.rough;
      const gain=pursuit?.39:actor.mode==='search'?.23:.255;
      const span=this.call(slot,gain,this.pitch()*(pursuit?1.22:.99),silent);
      this.next=span+(pursuit?.32+.59*this.random():.94+1.52*this.random());
    }
    return true;
  }
}
