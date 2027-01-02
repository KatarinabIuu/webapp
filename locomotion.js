// Limb phases use distance, not wall time. A full cycle spans two
// footfalls. During stance z falls one unit for every unit travelled, so
// the point touching the floor stays fixed while the torso moves past it.
const locomotion=(()=>{
  const {sin,cos,PI}=Math;
  const unit=x=>Math.min(1,Math.max(0,x));
  function ease(t){const x=unit(t);return x*x*(3-2*x);}
  function stride(kind,run,rush) {
    // Match Stalker.move's stride compensation, easing out of a stop.
    return strideLength[kind]*1000*(1+(.17+.31*rush)*ease(run/.64));
  }
  function contact(phase,stance,length) {
    const cycle=phase-Math.floor(phase);
    const swing=unit((cycle-stance)/(1-stance));
    const progress=ease(swing);
    return {cycle,swing,planted:cycle<stance,
      z:length*(stance*.5-cycle+progress)};
  }

  // A weight shift onto the supporting hip, a small vertical excursion at
  // midstance, then (only in a run) a period with both feet off the floor.
  function human(kind,step,run,rush,weight) {
    const big=kind==='exit',a=step*PI;
    const length=stride(kind,run,rush);
    const stance=(big?.609:.601)-run*(big?.218:.256);
    const support=sin(a+.11)*weight;
    const swing=cos(a-.13)*weight;
    const up=-cos(2*a-(.59+1.28*run))*weight;
    const bounce=up*((big?8:6.8)+(big?7:12)*run);
    const height=(big?199:254)-(big?14:19)*run+bounce;
    const shift=-support*(big?21:13)*(1-.48*run);
    const hips=(big?.176:.138)*swing;
    const twist=-(.166+.154*run)*swing*(big?.86:1);
    function foot(side) {
      const phase=step*.5+(side>0?.5:0);
      const p=contact(phase,stance,length);
      const f=p.swing;
      const arc=sin(PI*f)**2;
      const land=1-ease(p.cycle/(stance*.23))+ease((f-.68)/.26);
      const roll=ease((p.cycle/stance-.68)/.32)*(1-ease((f-.17)/.55));
      // Roll around the ball on push-off, then recover the trailing heel.
      // The heel rolls flat after contact. Correct both height and reach
      // around the pivot instead of letting the toes pass through the floor.
      const angle=weight*((.15-.115*run)*land-(.42+.48*run)*roll);
      const pivotY=angle<0?(big?-29:-38):(big?-28:-21);
      const pivotZ=angle<0?(big?57:96):(big?-14:-4);
      const dy=pivotY*(1-cos(angle))-pivotZ*sin(angle);
      const dz=pivotZ*(1-cos(angle))+pivotY*sin(angle);
      const lift=weight*arc*((big?23:29)+(big?52:68)*run);
      const width=(big?56:32)+weight*arc*(big?14:9)-run*6;
      return {...p,angle,point:[side*width,45+dy+lift,p.z*weight+dz-9]};
    }

    function arm(side,upper,lower) {
      // The upper arm swings opposite the thigh. The forearm lags, folding
      // at the front of a sprint and opening as the elbow drives backwards.
      const lead=side*cos(a-.21)*weight;
      const trail=side*cos(a-.51)*weight;
      const pendulum=(big?.38:.48)+(big?.31:.41)*run;
      const upperAngle=-.17-.31*run+pendulum*lead;
      const bend=(big?.40:.32)+(.12+.135*run)*trail+(big?1.04:1.15)*run;
      const lowerAngle=upperAngle+bend;
      const spread=side*(big?.455:.20);
      const cross=side*((big?.31:.145)-(.16+.49*run)*Math.max(0,trail));
      const line=(len,pitch,out)=>[len*sin(out),-len*cos(out)*cos(pitch),len*cos(out)*sin(pitch)];
      const elbow=line(upper,upperAngle,spread);
      const forearm=line(lower,lowerAngle,cross);
      return {elbow,wrist:elbow.map((v,i)=>v+forearm[i]),flex:lowerAngle*(.35+.245*run)-.09};
    }
    return {height,bounce,shift,hips,twist,support,swing,arm,foot};
  }

  // Fore and hind legs on one side move with the opposite middle leg.
  // A slight overlap at the transfers keeps a load-bearing tripod even
  // at full speed. Each segment lifts only while that foot is unloaded.
  function insect(step,run,rush,weight) {
    const length=stride('restaurant',run,rush);
    const stance=.598-.065*run;
    const rock=sin(PI*step+.35)*weight;
    const load=cos(2*PI*step-.38)*weight;
    function foot(pair,side) {
      const phase=step*.5+((side>0)!==(pair===1)?.5:0)+[0,.012,.025][pair];
      const p=contact(phase,stance,length);
      const arc=sin(PI*p.swing)**2*weight;
      const sweep=sin(2*PI*p.swing)*arc;
      const x=[146,247,120][pair]+[13,17,9][pair]*run+arc*[27,33,21][pair];
      const y=[72,21,27][pair]+arc*([42,47,39][pair]+run*19);
      const z=[129,-32,-198][pair]+p.z*weight-sweep*12;
      return {...p,arc,point:[side*x,y,z]};
    }
    return {foot,rock,load};
  }

  // Four pairs. The front tips feel for a landing, the two outer pairs
  // carry weight, and the rear tips push. Each entry is the position of
  // the toe and carpus, girth, arc height, then the two phase offsets.
  const spiderPairs=[
    [224,498,268,433,935,1.04,222,0,.508],
    [656,224,594,242,1116,.88,173,.568,.081],
    [523,-219,493,-214,986,.8,194,.157,.65],
    [409,-506,378,-432,841,.73,164,.735,.22]
  ];
  function spider(phase,run,rush,weight) {
    // This creature's authored mantle is 1140 units high at .689 tiles.
    const length=stride('basement',run,rush)*1140/(.689*500);
    const stance=.617-.094*run;
    const limbs=[];
    for(const side of [-1,1])for(let pair=0;pair<4;pair++) {
      const [fx,fz,kx,kz,ky,size,height,left,right]=spiderPairs[pair];
      const offset=side<0?left:right;
      const p=contact(phase+offset,stance,length);
      const lift=sin(PI*p.swing)**2*weight;
      const drive=sin(2*PI*p.swing)*lift;
      const spread=fx*(1+.09*run);
      const advance=p.z*weight;
      const reach=pair===0?1:pair===3?-1:0;
      const out=lift*[ -65, 67, 52, -38 ][pair];
      const tip=[side*(spread+out),lift*(height+run*95),fz+advance-reach*drive*34];
      const knee=[side*(kx+run*77+lift*[72,33,49,58][pair]),
        ky+lift*(116+run*73)+drive*43,kz+advance*.327+lift*(58+18*reach)];
      const ankle=[side*(spread+58+out*.58),251+lift*(169+run*78)-drive*39,
        fz+advance*.82+lift*(36+19*reach)];
      limbs.push({pair,side,size,lift,rootZ:fz*.15,knee,ankle,tip,planted:p.planted});
    }
    return limbs;
  }
  return {human,spider,insect};
})();
