// Fake streams and generated waveforms. No microphone or speakers are opened.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const source=readFileSync(join(__dirname,'..','microphone.js'),'utf8');
function harness(options={}){
  const controls={},events={},graph=[],notes=[];
  let requests=0,closes=0,stops=0,amplitude=0,resolve;
  const track={readyState:'live',enabled:true,muted:false,stop(){stops++;this.readyState='ended'}};
  const stream={getTracks:()=>[track],getAudioTracks:()=>[track]};
  function get(id){
    return controls[id]??={attrs:{},setAttribute(k,v){this.attrs[k]=v;},
      style:{setProperty(k,v){this[k]=v;}}};
  }
  function node(name){
    return {name,connect(other){graph.push([name,other.name]);},disconnect(){},frequency:{}};
  }
  class Context {
    constructor(){this.state='running';this.destination={name:'speaker'};}
    close(){closes++;this.state='closed';return Promise.resolve();}
    createMediaStreamSource(input){assert.equal(input,stream);return node('mic');}
    createBiquadFilter(){return node('filter');}
    createAnalyser(){
      const meter=node('analyser');
      const fill=(samples,byte)=>{
        for(let i=0;i<samples.length;i++) {
          const signal=(i%2?1:-1)*amplitude;
          samples[i]=byte?Math.round(128+signal*128):signal;
        }
      };
      if(options.byte)meter.getByteTimeDomainData=a=>fill(a,true);
      else meter.getFloatTimeDomainData=a=>fill(a,false);
      return meter;
    }
  }
  const navigator={mediaDevices:{getUserMedia(args){
    requests++;assert.equal(args.video,false);assert.equal(args.audio.echoCancellation,true);
    if(options.denied)return Promise.reject(Object.assign(new Error('no'),{name:'NotAllowedError'}));
    if(options.pending)return new Promise(r=>{resolve=r});
    return Promise.resolve(stream);
  }}};
  const on=(k,v)=>events[k]=v;
  const document={getElementById:get,hidden:false,hasFocus:()=>true,addEventListener:on};
  const window={AudioContext:Context,addEventListener:on};
  const mic=runInNewContext(source+'\nroomMic',{document,window,navigator,performance:{now:()=>0},showToast:t=>notes.push(t)});
  return {mic,document,track,graph,get,notes,events,
    stats:()=>[requests,closes,stops],resolve:()=>resolve(stream),db:n=>amplitude=10**(n/20)};
}

test('mic is opt-in and local, gate drives the noise pulse independently of the decaying display',async()=>{
  const h=harness(),m=h.mic;
  assert.deepEqual(h.stats(),[0,0,0]);
  assert.equal(m.sample(15,true,false),0);
  await h.get('mic-hud').onclick();
  assert.deepEqual(h.stats(),[1,0,0]);
  assert.deepEqual(h.graph,[['mic','filter'],['filter','analyser']]);
  const ui=h.get('mic-hud');
  for(const [t,db,band,value,pulse] of [[30,-60,'green',20,false],[240,-48,'green',40,true],
      [281,-36,'yellow',60,false],[470,-18,'red',90,true],[681,-80,'green',0,false]]) {
    h.db(db);
    const sample=m.sample(t,true,false);
    assert.equal(sample>0,pulse);
    assert.equal(ui.attrs['data-band'],band);
    if(value)assert.equal(ui.style['--level'],value+'%');
    assert.equal(h.get('mic-test').style['--level'],ui.style['--level']);
    assert.ok(!m.samples.some(Boolean));
  }
  h.db(-45);m.setThreshold(70);
  assert.equal(m.sample(1000,true,false),0);
  assert.equal(ui.style['--gate'],'70%');
  h.db(-10);
  assert.equal(m.sample(1300,false,true),0);
  assert.equal(h.get('mic-test-value').textContent,'100%');
  assert.equal(m.sample(1650,false,false),0);assert.equal(h.track.enabled,false);
  assert.equal(m.sample(1700,true,false),0);assert.equal(h.track.enabled,true);
  assert.equal(m.sample(1770,true,false),1);
  await m.toggle();
  assert.deepEqual(h.stats(),[1,1,1]);
  assert.equal(h.get('mic-value').textContent,'OFF');
});

test('cancel or hide while requesting permission disposes a late stream without connecting it',async()=>{
  for(const hide of [true,false]){
    const h=harness({pending:true}),m=h.mic;
    const pending=m.toggle();
    assert.equal(m.state,'pending');
    if(hide){h.document.hidden=true;h.events.visibilitychange();}
    else await m.toggle();
    h.resolve();await pending;
    assert.deepEqual(h.stats(),[1,1,1]);assert.equal(m.state,'off');
    assert.deepEqual(h.graph,[]);
  }
});

test('permission refusal, device loss, muted track and byte-only analysers fail safely',async()=>{
  const h=harness({denied:true});await h.mic.toggle();
  assert.equal(h.mic.state,'error');
  assert.match(h.notes[0],/권한/);
  assert.deepEqual(h.stats(),[1,1,0]);
  assert.equal(h.mic.sample(500,true,false),0);
  const q=harness({byte:true});
  await q.mic.toggle();q.db(-20);assert.ok(q.mic.sample(130,true,false)>.5);
  q.track.muted=true;
  assert.equal(q.mic.sample(420,true,false),0);
  q.track.onended();
  assert.deepEqual(q.stats(),[1,1,1]);assert.equal(q.mic.state,'error');
  const r=harness();await r.mic.toggle();r.events.pagehide();
  assert.deepEqual(r.stats(),[1,1,1]);assert.equal(r.mic.state,'off');
});

test('interrupted audio or lost focus cannot replay the last loud sample',async()=>{
  const h=harness();await h.mic.toggle();
  h.db(-13);
  assert.ok(h.mic.sample(30,true,false)>.9);
  assert.equal(h.get('mic-test').attrs['aria-valuenow'],'98');
  h.mic.context.state='interrupted';
  assert.equal(h.mic.sample(410,true,false),0);
  assert.equal(h.get('mic-value').textContent,'0%');
  h.document.hasFocus=()=>false;
  h.mic.context.state='running';
  assert.equal(h.mic.sample(660,true,false),0);
  assert.equal(h.track.enabled,false);
  h.document.hasFocus=()=>true;
  assert.equal(h.mic.sample(890,true,false),0);
  assert.equal(h.track.enabled,true);
  h.db(-88);
  assert.equal(h.mic.sample(1000,true,false),0);
  h.mic.stop();
});
