// Store integers in percent. In a private tab or a file:// copy, storage
// may be unavailable. The live settings still apply until the page closes.
const preferences=(()=>{
  const storageKey='rooms.explorer.look.v1';
  const panel=byId('settings');
  const bindings=[
    ['sensitivity',byId('mouse-sensitivity'),byId('sensitivity-value')],
    ['bob',byId('view-bob'),byId('bob-value')],
    ['micGate',byId('mic-gate'),byId('gate-value')]
  ];
  const values={};
  let saved;
  try { saved=JSON.parse(localStorage.getItem(storageKey)); } catch {}
  function update([name,input,output],value) {
    const min=Number(input.min),max=Number(input.max),step=Number(input.step);
    const percent=Number.isFinite(value)
      ?Math.max(min,Math.min(max,min+step*Math.round((value-min)/step)))
      :Number(input.defaultValue);
    values[name]=percent;
    if(name==='micGate')roomMic.setThreshold(percent);
    input.value=String(percent);
    input.setAttribute('aria-valuetext',percent+'%');
    input.style.setProperty('--fill',100*(percent-min)/(max-min)+'%');
    output.textContent=percent+'%';
  }
  function save() {
    try { localStorage.setItem(storageKey,JSON.stringify(values)); } catch {}
  }
  for(const binding of bindings) {
    const [name,input]=binding;
    update(binding,saved?.[name]);
    input.oninput=()=>{update(binding,Number(input.value));save();};
  }
  function syncMotion(){
    const input=byId('view-bob');
    input.disabled=reducedMotion.matches;
    byId('bob-info').textContent=input.disabled
      ?'기기의 동작 줄이기 설정에 따라 흔들림이 꺼져 있습니다.'
      :'걷거나 뛸 때의 흔들림을 0%로 끌 수 있습니다.';
  }
  syncMotion();
  reducedMotion.addEventListener?.('change',syncMotion);
  byId('reset-settings').onclick=()=>{
    for(const binding of bindings)update(binding);
    save();
  };
  byId('settings-btn').onclick=byId('pause-settings').onclick=()=>panel.showModal();
  byId('close-settings').onclick=()=>panel.close();
  return values;
})();
