const captureSheets={
  basement:'./motion/grip-basement.webp',
  library:'./motion/grip-library.webp',
  restaurant:'./motion/grip-restaurant.webp',
  exit:'./motion/grip-exit.webp'
};

// The first two drawings pull from opposite sides. In the third, both hands
// close in. Each mask starts at a wrist or an arm joint. Coordinates are
// local to the 512px cell, never to the window or the raycast resolution.
const grapples={
  basement:[
    [222,144,[383,200,1,'M288 193Q347 107 446 165L512 230V448L416 410 292 510 256 503 365 286Z']],
    [330,145,[122,189,-1,'M0 202Q65 99 205 156L211 233 144 270 259 504 219 512 98 415 0 462Z']],
    [270,180,[96,290,-1,'M0 287 Q59 190 141 268 L175 347 172 507 0 507Z'],[403,275,1,'M345 261 Q451 177 509 287 L509 506 334 506 335 328Z']]
  ],
  library:[
    [182,172,[385,246,1,'M319 211Q337 99 410 105L492 182 507 393 350 453 368 361 322 321Q258 324 236 354L226 399Q176 310 273 283L308 257Z']],
    [317,154,[124,237,-1,'M0 0H263L240 98 202 119 183 151Q186 179 263 185Q300 194 277 253L268 230Q193 269 140 306L159 365 86 415H0Z']],
    [274,169,[99,211,-1,'M0 0H180L188 222 236 472H0Z'],[411,214,1,'M358 0H510V480H327L337 361 355 255Z']]
  ],
  restaurant:[
    [197,195,[364,291,1,'M320 242Q350 190 436 192L504 333 504 509 248 509 307 382Q257 364 226 378L187 438Q169 334 244 300Z']],
    [320,178,[131,267,-1,'M0 0H191V157Q163 180 157 211Q266 252 269 316Q268 379 225 398Q250 304 148 304L110 353 176 447H0Z']],
    [267,220,[86,318,-1,'M0 145L109 188 195 376 180 502H0Z'],[411,318,1,'M512 145L413 185 346 338 342 502H512Z']]
  ],
  exit:[
    [174,165,[371,306,1,'M215 282Q249 204 414 208L503 274 496 459 321 457Q251 406 225 422Q186 458 164 417Q156 378 219 349L280 333L270 322Q216 329 215 282Z']],
    [323,159,[121,282,-1,'M0 0H169L171 107 257 165 265 275 99 386H0Z']],
    [259,200,[85,326,-1,'M0 207L98 203 241 334 205 492H0Z'],[432,327,1,'M512 202L399 206 289 318 268 407 339 490H512Z']]
  ]
};
// End of the planted upper arm in the 512 px source cell. The palm
// projects towards the camera while the elbow stays seated in the shoulder.
const attachments={
  basement:[[[315,217]],[[174,208]],[[123,276],[391,268]]],
  library:[[[354,215]],[[148,273]],[[121,200],[397,194]]],
  restaurant:[[[371,244]],[[155,224]],[[106,274],[400,269]]],
  exit:[[[367,257]],[[145,244]],[[98,270],[410,271]]]
};
const holds=new Map();
function gripCell(kind,id) {
  const key=kind+id,sheet=preloadedImages[captureSheets[kind]];
  if(!sheet.naturalWidth)return null;
  if(holds.has(key))return holds.get(key);
  const [ax,ay,...masks]=grapples[kind][id];
  const body=makeSurface(512,512),hands=[];
  body.filter='saturate(.76) contrast(1.08) brightness(.94)';
  body.drawImage(sheet,id*512,0,512,506,0,0,512,506);
  body.filter='none';
  restoreFace(body,kind,faceMarks[kind].grip[id]);
  // The outside of the near arm fades out of focus at the edge of the lens.
  body.globalCompositeOperation='destination-in';
  for(const [x,y] of [[512,0],[0,512]]){
    const edge=body.createLinearGradient(0,0,x,y);
    if(x){edge.addColorStop(0,'transparent');edge.addColorStop(.085,'black');}
    edge.addColorStop(x?.92:id===2?.81:.69,'black');
    edge.addColorStop(x||id===2?1:.86,'transparent');
    body.fillStyle=edge;body.fillRect(0,0,512,512);
  }
  const alpha=makeSurface(512,512);
  body.globalCompositeOperation='destination-out';
  for(const [x,y,side,path] of masks) {
    const [rx,ry]=attachments[kind][id][hands.length];
    // Feather the mask at the wrist without touching the tips of the claws.
    const arm=makeSurface(512,512);
    alpha.clearRect(0,0,512,512);
    alpha.save();
    alpha.filter='blur(3px)';
    alpha.fill(new Path2D(path));
    alpha.restore();
    arm.drawImage(body.canvas,0,0);
    arm.globalCompositeOperation='destination-in';
    arm.drawImage(alpha.canvas,0,0);
    const joint=alpha.createRadialGradient(rx,ry,27,rx,ry,116);
    joint.addColorStop(0,'transparent');joint.addColorStop(1,'black');
    alpha.globalCompositeOperation='destination-in';
    alpha.fillStyle=joint;alpha.fillRect(0,0,512,512);
    alpha.globalCompositeOperation='source-over';
    body.drawImage(alpha.canvas,0,0);
    hands.push({x,y,rx,ry,side,image:arm.canvas});
  }
  // The dining-room creature's near talon crosses the ribcage in
  // profile. Continue the adjacent ribs in the small area it uncovers.
  if(kind==='restaurant' && id===1){
    alpha.clearRect(0,0,512,512);
    alpha.drawImage(body.canvas,281,270,47,104,182,269,124,104);
    alpha.globalCompositeOperation='source-atop';
    alpha.fillStyle='#12090670';
    alpha.fillRect(0,0,512,512);
    body.globalCompositeOperation='destination-over';
    body.drawImage(alpha.canvas,0,0);
  }
  const cell={ax,ay,body:body.canvas,hands};
  if(portraits[kind].image)holds.set(key,cell);
  return cell;
}

// Animate the grabbing limb around its wrist. Its lag and the opposite
// reaction at the player's wrist keep a shove distinct from a camera shake.
function gripActor(ctx,kind,id,size,t,force,shove,bite,elapsed=t/1000) {
  const cell=gripCell(kind,id);
  if(!cell) {
    ctx.scale(size*.4,size*.4);ctx.translate(0,.74);
    drawWalker(ctx,{kind},enemy,clock,.38,1,0,1);
    return;
  }
  ctx.save();
  ctx.scale(size/512,size/512);
  ctx.translate(-cell.ax,-cell.ay-bite*30);
  const voice=vocalPose(kind,elapsed,{slot:'grip',age:elapsed});
  ctx.translate(voice.tremor*3,-voice.attack*11-voice.push*4);
  ctx.drawImage(cell.body,0,0,512,512);
  jawRig.close(ctx,cell.body,kind,id,Math.max(voice.gape,bite));
  for(const {rx,ry,side,image} of cell.hands) {
    const pull=force+.15*Math.sin(t*.012+side*1.12)-Math.max(0,shove*side)*.75;
    ctx.save();
    const depth=1+pull*.288+.035*Math.sin(t*.009+side);
    const recoil=shove*side;
    ctx.translate(rx-side*13*pull+shove*6,ry+pull*4+4*recoil);
    ctx.rotate(side*(pull*.102+.028*Math.cos(t*.009+side))-.062*shove);
    ctx.scale(depth,depth);
    ctx.drawImage(image,-rx,-ry,512,512);
    ctx.restore();
  }
  ctx.restore();
}

function warmEncounter(room) {
  const kind=encounters[roomMonsters[room]].kind;
  // Only one species inhabits a floor. Drop other floors' large pose
  // canvases before caching this one, retaining the original source files.
  for(const cache of [holds,gradedFrames]) {
    for(const key of cache.keys())if(!key.startsWith(kind))cache.delete(key);
  }
  const img=preloadedImages[captureSheets[kind]];
  const warm=()=>{
    if(gameState.currentRoom===room && img.naturalWidth) {
      for(let i=0;i<3;i++)gripCell(kind,i);
      if(kind!=='basement')creatureRig.prepare(kind);
    }
  };
  const portrait=preloadedImages[portraits[kind].file];
  if(!portrait.complete)portrait.addEventListener('load',warm,{once:true});
  if(!img.complete)img.addEventListener('load',warm,{once:true});
  else if(window.requestIdleCallback)requestIdleCallback(warm,{timeout:450});
  else setTimeout(warm,40);
}
