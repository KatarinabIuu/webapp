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
    [222,144,[383,200,1,'M288 193 Q347 107 452 173 L490 233 466 337 291 509 256 503 365 286Z']],
    [330,145,[122,189,-1,'M4 208 Q65 99 205 156 L211 233 144 270 259 504 221 505 12 300Z']],
    [270,180,[96,290,-1,'M0 287 Q59 190 141 268 L175 347 172 507 0 507Z'],[403,275,1,'M345 261 Q451 177 509 287 L509 506 334 506 335 328Z']]
  ],
  library:[
    [182,172,[385,246,1,'M358 124 L404 98 504 166 507 456 198 456 192 301 269 233 355 174Z']],
    [317,154,[124,237,-1,'M0 0 H251 L203 134 290 217 260 280 118 362 0 406Z']],
    [274,169,[99,211,-1,'M0 0H180L188 222 236 472H0Z'],[411,214,1,'M358 0H510V480H327L337 361 355 255Z']]
  ],
  restaurant:[
    [197,195,[364,291,1,'M294 232 L416 197 504 333 504 496 152 496 177 349Z']],
    [320,178,[131,267,-1,'M0 0H173L244 220 295 305 232 490H0Z']],
    [267,220,[86,318,-1,'M0 145L109 188 195 376 180 502H0Z'],[411,318,1,'M512 145L413 185 346 338 342 502H512Z']]
  ],
  exit:[
    [174,165,[371,306,1,'M223 297 L273 223 398 211 466 275 445 446 267 478 151 448 138 384Z']],
    [323,159,[121,282,-1,'M0 0H169L171 107 257 165 265 275 99 386H0Z']],
    [259,200,[85,326,-1,'M0 207L98 203 241 334 205 492H0Z'],[432,327,1,'M512 202L399 206 289 318 268 407 339 490H512Z']]
  ]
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
    edge.addColorStop(x?.92:.82,'black'); edge.addColorStop(1,'transparent');
    body.fillStyle=edge;body.fillRect(0,0,512,512);
  }
  body.globalCompositeOperation='destination-out';
  for(const [x,y,side,path] of masks) {
    const arm=makeSurface(512,512),mask=new Path2D(path);
    arm.clip(mask);
    arm.drawImage(body.canvas,0,0,512,512);
    const joint=body.createRadialGradient(x,y,51,x,y,137);
    joint.addColorStop(0,'transparent');joint.addColorStop(1,'black');
    body.fillStyle=joint;body.fill(mask);
    hands.push({x,y,side,image:arm.canvas});
  }
  const cell={ax,ay,body:body.canvas,hands};
  if(portraits[kind].image)holds.set(key,cell);
  return cell;
}

// Animate the grabbing limb around its wrist. Its lag and the opposite
// reaction at the player's wrist keep a shove distinct from a camera shake.
function gripActor(ctx,kind,id,size,t,force,shove,bite) {
  const cell=gripCell(kind,id);
  if(!cell) {
    ctx.scale(size*.4,size*.4);ctx.translate(0,.74);
    drawWalker(ctx,{kind},enemy,clock,.38,1,0,1);
    return;
  }
  ctx.save();
  ctx.scale(size/512,size/512);
  ctx.translate(-cell.ax,-cell.ay-bite*30);
  ctx.drawImage(cell.body,0,0,512,512);
  for(const {x,y,side,image} of cell.hands) {
    const pull=force+.15*Math.sin(t*.012+side*1.12)-Math.max(0,shove*side)*.75;
    ctx.save();
    const depth=1+pull*.31+.043*Math.sin(t*.009+side);
    ctx.translate(x-side*21*pull,y+9*pull);
    ctx.rotate(side*(pull*.108+.03*Math.cos(t*.009+side)));
    ctx.scale(depth,depth);
    ctx.drawImage(image,-x,-y,512,512);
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
