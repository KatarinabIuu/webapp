// The camera deck lives in a classic script. Exercise the real selection
// function with the same storage across simulated page loads.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');

const source=readFileSync(join(__dirname,'..','feed-camera.js'),'utf8');
function loadCamera(sessionStorage,roll) {
  return runInNewContext('Math.random=()=>roll;\n'+source+'\nnextDeathAngle',{sessionStorage,roll});
}

function checkSequence(draw) {
  let last;
  for(let cycle=0;cycle<10;cycle++) {
    const angles=[];
    for(let i=0;i<4;i++) {
      const angle=draw();
      assert.notEqual(angle,last);
      angles.push(angle);
      last=angle;
    }
    assert.deepEqual(angles.sort(),['cctv','floor','front','side']);
  }
}

test('retries and reloads finish each four-angle deck before reshuffling',()=>{
  const tab=new Map();
  const storage={getItem:key=>tab.get(key)??null,setItem:(key,value)=>tab.set(key,value)};
  // Always choose the first available item. A reset on reload would
  // immediately repeat that camera.
  checkSequence(()=>loadCamera(storage,0)());
});

test('a missing or blocked session store leaves a working in-memory deck',()=>{
  checkSequence(loadCamera(undefined,0));
  const fail=()=>{throw Error('storage blocked')};
  checkSequence(loadCamera({getItem:fail,setItem:fail},.999));
});

test('invalid saved data cannot disable a camera or supply an unknown angle',()=>{
  for(const value of ['{','{"last":"front","deck":["floor","floor"]}',
    '{"last":"front","deck":["front"]}','{"last":"side","deck":["unrecognized"]}']) {
    checkSequence(loadCamera({getItem:()=>value,setItem:()=>{}},.55));
  }
});
