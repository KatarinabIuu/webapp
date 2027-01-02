const feedLens={
  cctv:[-.97,1190,2200],side:[-1.32,186,2290],front:[0,263,2290],floor:[-.73,28,1820]
};

// Share one landing point between the held ankle, the shoulders, the dust
// and the fractured tile. The body reaches the ground beyond the boot.
function slamContact(pose,angle,floor) {
  const depth=angle==='cctv'?.84:angle==='floor'?.93:angle==='side'?.91:1;
  const x=pose.x*depth+.32*floor.x;
  const floorY=floor.y+(angle==='cctv'?pose.x*.161:angle==='side'?pose.x*.049:0);
  return {depth,x,y:floorY-pose.y*depth,floorY,impactX:x+242*pose.side*depth};
}

// A stroke is parameterised by the time of floor contact, so seeking,
// slow frames and the four camera angles all share identical hit frames.
// The ankle leads. The knee, trunk and arms trail the tug in that order.
function swingPose(ms,hits) {
  const {PI,sin,exp}=Math;
  const blend=(a,b,t)=>a+(b-a)*t;
  let i=0;
  while(i<hits.length&&ms>=hits[i])i++;
  const last=i===hits.length;
  const n=last?i-1:i;
  const side=n%2?1:-1,from=last?side:i?-side:-1;
  const elapsed=ms-(i?hits[i-1]:0);
  const begin=[318,126,119,182][n];
  const span=hits[n]-(hits[n-1]??0)-begin;
  const u=last?0:clamp01((elapsed-begin)/span);
  const stop=i===3?.714:i===2?.57:.646;
  const lift=ramp(u,0,stop),drive=clamp01((u-stop)/(1-stop));
  const whip=drive**2.32;
  const carry=lift*(1-whip),snatch=sin(lift*PI);
  const recoil=i?1.48*exp(-elapsed/151)*(1-exp(-elapsed/22)):0;
  // Arrest the boot before it rebounds. The body stays down between hits.
  const rebound=i&&elapsed>34?Math.abs(sin((elapsed-34)*.025))*recoil:0;
  const transfer=sin(PI*drive);
  const reach=[242,268,224,281];
  const initialX=i?reach[i-1]:151-36*ramp(ms,210,318);
  const startX=from*(initialX+21*rebound);
  const apex=(i?side:1)*(i===3?45:i===2?94:69);
  const x=blend(blend(startX,apex,lift)+from*29*snatch,
    side*reach[n],drive*(2-drive));
  const y=39+[236,227,187,278][n]*carry+63*rebound+23*snatch;
  const floor=1-ramp(y,39,111);
  // A bending knee takes up the slack as the ankle reverses. On the
  // downswing the leg straightens and pulls the head through a longer arc.
  const raised=side*(i===3?.13:i===2?.57:.36);
  const turn=blend(from*PI*.5,raised,ramp(u,.052,stop+.088));
  const roll=blend(turn,side*PI*.5,drive**1.58)
    -from*.106*rebound+side*.23*transfer;
  const flex=ramp(y,40,158);
  const knee=(from*(.45*snatch+.12*carry)-side*.24*transfer)*flex;
  const lag=(from*(.47*snatch+.24*carry)-side*.32*transfer)*flex-from*.15*rebound;
  const jerk=side*transfer*.76+from*recoil*.29;
  return {x,y,roll,knee,lag,floor,carry,jerk,side:from,
    impact:recoil,rebound,wind:snatch,drive};
}

// A tapering muscular arm, with a travelling bend rather than a rigid
// pivot. Fit the free length to the chord at each instant. A shorter chord
// folds the slack into a loop instead of compressing the suction cups.
function tentaclePath(ax,ay,tipX,tipY,ms,pose,reach) {
  const {hypot,sin,cos,PI}=Math;
  const {wind,carry,impact,drive}=pose;
  const dx=tipX-ax,dy=tipY-ay,distance=hypot(dx,dy);
  const phase=ms*.0071+1.18*carry-.62*impact;
  const wave=.5-.5*cos(2*PI*drive);
  const length=Math.max(distance+7,162+reach*(384+21*wind+27*impact-97*wave));
  const offsets=[],count=48;
  for(let i=0;i<=count;i++){
    const f=i/count,arc=sin(PI*f);
    const pulse=sin(phase-7.8*f)*arc,loop=sin(2*PI*f);
    // The reversal travels from the mantle to the free tip. The tip
    // stays wrapped, even when the rest of the arm doubles back.
    const curl=sin(phase*.67-2.5*f);
    const x=-107*loop+66*pulse+arc*(54*curl-66+48*pose.jerk);
    const y=-arc*(121+47*carry)+83*loop+52*arc*cos(phase-8.8*f);
    offsets.push([x,y]);
  }
  // Arc length is monotonic in the transverse displacement, so a fixed
  // number of inexpensive bisections also works on a paused frame.
  let lo=0,hi=3;
  for(let j=0;j<9;j++) {
    let n=0;
    const k=(hi+lo)*.5;
    for(let i=1;i<=count;i++) {
      const a=offsets[i-1],b=offsets[i];
      n+=hypot(dx/count+k*(b[0]-a[0]),dy/count+k*(b[1]-a[1]));
    }
    if(n>length)hi=k;else lo=k;
  }
  const scale=(hi+lo)*.5;
  return offsets.map(([x,y],i)=>{
    const f=i/count;
    const size=7+21*(1-f)**.91+(5.3+2.7*sin(phase-9*f))*sin(PI*f);
    return [ax+dx*f+scale*x,ay+dy*f+scale*y,size];
  });
}
