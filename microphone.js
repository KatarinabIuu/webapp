// Local input only. Measure the level of the current PCM window, then
// discard it. Never route microphone samples to playback or save a clip.
class MicSignal {
  constructor() {this.reset();}
  reset() {
    this.level=this.nextPulse=0;
    this.sounding=false;
  }

  read(samples,dt,threshold) {
    let energy=0;
    const bytes=samples instanceof Uint8Array;
    for(let i=0;i<samples.length;i++){
      const v=bytes?(samples[i]-128)/128:samples[i];
      energy+=v*v;
    }
    // -72 to -12 dBFS occupies the full scale. Use the actual signal for
    // hearing, with a small hysteresis. Only the indicator decays slowly.
    const db=10*Math.log10(Math.max(1e-10,energy/samples.length));
    const volume=Math.max(0,Math.min(1,(db+72)/60));
    this.level=Math.max(volume,this.level*Math.exp(-dt/.175));
    this.nextPulse=Math.max(0,this.nextPulse-dt);
    if(volume<threshold-.04)this.sounding=false;
    if(volume>=threshold)this.sounding=true;
    if(!this.sounding||this.nextPulse>0)return 0;
    this.nextPulse=.20;
    return volume;
  }
}

class RoomMicrophone {
  constructor() {
    const get=id=>document.getElementById(id);
    this.button=get('mic-hud');
    this.switch=get('mic-switch');
    this.note=get('mic-status');
    this.meters=[this.button,get('mic-test')];
    this.text=[get('mic-value'),get('mic-test-value')];
    this.signal=new MicSignal();
    this.state='off';
    this.generation=0;
    this.threshold=.35;
    this.button.onclick=this.switch.onclick=()=>this.toggle();
    this.status('off');
  }

  status(state,message='') {
    this.state=state;
    const live=state==='on',pending=state==='pending';
    const caption=pending?'요청 취소':live?'마이크 끄기':'마이크 켜기';
    this.switch.textContent=caption;
    for(const el of [this.switch,this.button]) {
      el.setAttribute('aria-pressed',String(live));
      el.setAttribute('data-mode',state);
    }
    this.button.title=caption+' (V)';
    this.button.setAttribute('aria-label',caption);
    this.note.textContent=message||(pending?'브라우저에서 마이크 사용을 허용해 주세요.':
      live?'지금은 입력 테스트 중입니다. 플레이 중 흰 선을 넘기면 괴물이 소리를 듣습니다.':
      '마이크를 켜면 주변 소리도 괴물이 들을 수 있습니다.');
    this.lastPaint='';
    this.paint();
  }

  setThreshold(percent) {
    this.threshold=percent/100;
    for(const meter of this.meters)meter.style.setProperty('--gate',percent+'%');
  }

  paint() {
    const v=Math.round(this.signal.level*100);
    const value=this.state==='on'?v+'%':this.state==='pending'?'···':this.state==='error'?'!':'OFF';
    const band=v>=75?'red':v>=50?'yellow':'green';
    const stamp=value+this.signal.sounding+this.state;
    if(this.lastPaint===stamp)return;
    this.lastPaint=stamp;
    this.meters[1].setAttribute('aria-valuenow',String(v));
    this.meters[1].setAttribute('aria-valuetext',value);
    for(const [i,meter] of this.meters.entries()){
      meter.setAttribute('data-band',band);
      meter.setAttribute('data-live',String(this.state==='on'));
      meter.setAttribute('data-sound',String(this.signal.sounding));
      meter.style.setProperty('--level',v+'%');
      this.text[i].textContent=value;
    }
  }

  stop(message='') {
    // Also invalidate a permission prompt still waiting for a response.
    this.generation++;
    const {stream,source,filter,analyser,context}=this;
    this.stream=this.source=this.filter=this.analyser=this.context=this.samples=null;
    if(stream)for(const track of stream.getTracks())track.stop();
    source?.disconnect();
    filter?.disconnect();
    analyser?.disconnect();
    if(context&&context.state!=='closed')context.close().catch(()=>{});
    this.signal.reset();
    this.status(message?'error':'off',message);
    if(message&&!document.getElementById('settings').open)showToast(message);
  }

  async toggle() {
    if(this.state==='on'||this.state==='pending'){this.stop();return;}
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio||!navigator.mediaDevices?.getUserMedia) {
      this.stop('이 환경에서 마이크를 사용할 수 없습니다. HTTPS 또는 로컬 실행을 확인하세요.');
      return;
    }
    const ticket=++this.generation;
    this.status('pending');
    try {
      // Start both operations in the player's click/keypress. The input
      // context is separate so muting game effects never disables hearing.
      const ctx=this.context=new Audio();
      const running=ctx.state==='suspended'?ctx.resume():Promise.resolve();
      running.catch(()=>{}); // Permission may still be pending on rejection.
      const input=await navigator.mediaDevices.getUserMedia({
        audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:false},video:false
      });
      if(ticket!==this.generation){for(const track of input.getTracks())track.stop();return;}
      this.stream=input;
      const track=input.getAudioTracks()[0];
      if(!track||track.readyState==='ended')throw new Error('missing microphone');
      track.onended=()=>{if(this.generation===ticket)this.stop('마이크 연결이 끊어졌습니다. 다시 켜 주세요.');};
      await running;
      if(ticket!==this.generation)return;
      const source=this.source=ctx.createMediaStreamSource(input);
      const filter=this.filter=ctx.createBiquadFilter();
      filter.type='highpass';
      filter.frequency.value=85;
      const analyser=this.analyser=ctx.createAnalyser();
      analyser.fftSize=2048;
      this.samples=analyser.getFloatTimeDomainData?
        new Float32Array(analyser.fftSize):new Uint8Array(analyser.fftSize);
      source.connect(filter);
      filter.connect(analyser);
      this.enabled=true;
      this.readyAt=0;
      this.signal.reset();
      this.last=performance.now();
      this.status('on');
    }catch(error) {
      if(ticket!==this.generation)return;
      const reason=error.name==='NotAllowedError'?'마이크 권한이 꺼져 있습니다. 브라우저에서 사용을 허용해 주세요.':
        error.name==='NotFoundError'?'연결된 마이크가 없습니다.':'마이크를 열 수 없습니다. 입력 장치와 권한을 확인하세요.';
      this.stop(reason);
    }
  }

  sample(now,playing,testing) {
    if(this.state!=='on')return 0;
    const enable=(playing||testing)&&!document.hidden&&document.hasFocus();
    const track=this.stream.getAudioTracks()[0];
    if(!track||track.readyState==='ended'||this.context.state==='closed'){
      this.stop('마이크 연결이 끊어졌습니다. 다시 켜 주세요.');
      return 0;
    }
    if(enable!==this.enabled){
      this.enabled=track.enabled=enable;
      this.signal.reset();
      this.last=now;
      this.readyAt=now+60;
      this.paint();
    }
    if(!enable||now<this.readyAt)return 0;
    const dt=Math.max(0,Math.min(.5,(now-this.last)/1000));
    this.last=now;
    if(track.muted||this.context.state!=='running')this.signal.reset();
    else {
      if(this.analyser.getFloatTimeDomainData)this.analyser.getFloatTimeDomainData(this.samples);
      else this.analyser.getByteTimeDomainData(this.samples);
      const pulse=this.signal.read(this.samples,dt,this.threshold);
      this.samples.fill(0);
      this.paint();
      return playing?pulse:0;
    }
    this.paint();
    return 0;
  }
}

const roomMic=new RoomMicrophone();
window.addEventListener('pagehide',()=>roomMic.stop());
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)roomMic.stop();
});
