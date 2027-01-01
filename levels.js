// World coordinates are in tiles, clockwise from east. Fixture normals point
// into the walkable cell. Only that face may be seen or used.
const levels = {
  B2: {
    name:'기계실', code:'B2', theme:'plant', w:16, h:14, start:[4.35,11.5,-1.38],
    speed:1.54, wait:48, wake:f=>f.b2PowerOn,
    goal:f=>f.b2PowerOn ? 'B1으로 가는 비상문 찾기' : '배전반의 전원 올리기',
    blocks:[[1,4,3,1],[3,3,1,1],[6,2,2,4],[10,1,1,2],[12,4,1,3],
      [3,7,1,2],[5,7,3,1],[8,7,1,4],[11,9,3,1],[1,11,1,1],[11,12,1,1]],
    lights:[[5,9],[6,9],[2,6],[5,5],[2,2],[8,1],[9,5],[13,3],[12,7],[10,10],[14,12],[7,12]],
    signs:[[3,8,'S','B2','MACHINERY'],[6,4,'W','02','POWER'],[8,9,'E','B1','STAIRWAY']],
    hiding:[[3,8,'E','hideLocker'],[8,10,'E','hideDesk'],[7,4,'E','hideLocker'],[12,5,'E','hideLocker']],
    items:[
      [6,7,'S','breaker','주 배전반',handleB2Breaker,'b2PowerOn'],
      [14,0,'S','door','B1 비상계단',handleB2Door,'b2PowerOn']
    ]
  },
  B1: {
    name:'전기실', code:'B1', theme:'office', w:19,h:15,start:[8.5,13.4,-1.57],
    speed:1.63, wait:55, wake:f=>f.b1RoomPuzzleSolved||f.b1RightLeverFound,
    goal:f=>!f.b1RoomPuzzleSolved?'일지를 읽고 제어반 회로 복구하기':!f.b1RightLeverFound?'사물함에서 비상 레버 찾기':'서재로 가는 문 열기',
    blocks:[[1,5,4,1],[3,8,1,4],[6,1,1,3],[6,6,1,4],[6,11,2,1],[8,5,3,2],
      [11,8,1,5],[13,1,1,5],[13,7,4,1],[14,10,1,2],[16,3,1,2],[2,2,1,1]],
    lights:[[8,12],[9,8],[5,12],[2,9],[5,6],[3,3],[1,1],[7,4],[10,2],[12,6],[15,2],[16,6],[16,10],[12,9],[14,13]],
    signs:[[9,6,'S','B1','DISTRIBUTION'],[6,7,'E','01','ELECTRIC'],[11,10,'W','02','STORAGE']],
    hiding:[[6,11,'S','hideDesk'],[3,9,'W','hideLocker'],[10,6,'E','hideDesk'],[14,11,'E','hideLocker']],
    items:[
      [8,14,'N','door','B2 기계실',()=>scheduleRoom('B2'),'back'],
      [0,8,'E','log','기술자의 일지',openB1ClueModal],
      [3,0,'S','panel','동력 제어반',openB1RoomPuzzle,'b1RoomPuzzleSolved'],
      [18,9,'W','locker','잠긴 사물함',handleB1RightLocker,'b1RightLeverFound'],
      [10,0,'S','door','01 서재',handleB1BossDoor,f=>f.b1RoomPuzzleSolved&&f.b1RightLeverFound]
    ]
  },
  library: {
    name:'서재',code:'01',theme:'library',w:16,h:16,start:[7.5,14.2,-1.57],
    speed:1.7,wait:40,wake:f=>f.libraryBossClueFound,
    goal:f=>!f.libraryBossClueFound?'책상 위의 책 조사하기':!f.libraryKeyFound?'서쪽 책장의 검은 책 조사하기':'열쇠로 식당 문 열기',
    blocks:[[1,11,3,1],[5,9,1,4],[9,11,4,1],[11,9,1,2],[2,4,1,5],[5,3,1,4],
      [7,5,2,3],[10,2,1,5],[12,6,2,1],[13,2,1,2],[7,1,1,1]],
    lights:[[7,12],[10,13],[2,13],[4,9],[1,6],[3,2],[6,4],[8,2],[9,8],[14,4],[12,8],[13,12]],
    signs:[[7,7,'S','01','ARCHIVE'],[11,9,'W','03','REFERENCE'],[5,5,'W','A','STACKS']],
    hiding:[[5,10,'E','hideDesk'],[9,11,'N','hideDesk'],[2,6,'E','hideLocker'],[12,6,'S','hideDesk']],
    items:[
      [7,15,'N','door','B1 전기실',()=>scheduleRoom('B1'),'back'],
      [9,11,'S','book','펼쳐진 책',handleLibraryBossBook,'libraryBossClueFound'],
      [0,5,'E','shelf','검은 책',handleLibrarySecretShelf,'libraryKeyFound'],
      [15,2,'W','door','02 식당',handleLibraryDoor,'libraryKeyFound']
    ]
  },
  restaurant: {
    name:'식당',code:'02',theme:'diner',w:19,h:16,start:[3.5,14.2,-1.57],
    speed:1.75,wait:45,wake:f=>f.vendingMachineSolved||f.toiletMirrorBroken||f.toiletKeycardFound,
    goal:f=>!f.vendingMachineSolved?'자판기의 쪽지 읽기':!f.toiletKeycardFound?'화장실에서 마스터 키카드 찾기':'보안 번호를 눌러 출구 복도로 이동하기',
    blocks:[[1,9,1,1],[4,8,3,2],[5,12,1,3],[8,10,1,3],[9,6,1,3],[3,4,1,2],[6,2,1,4],
      [11,1,1,4],[11,7,1,6],[12,7,3,1],[14,10,1,3],[14,3,1,3],[16,2,2,1]],
    lights:[[3,12],[5,10],[2,7],[2,2],[5,5],[8,2],[7,7],[10,10],[8,14],[12,13],[16,12],[16,8],[17,4],[13,2],[12,6]],
    signs:[[4,9,'S','02','CAFETERIA'],[11,10,'W','WC','RESTROOM'],[14,7,'S','WC','WASHROOM'],[9,7,'W','03','SERVICE']],
    hiding:[[4,9,'W','hideDesk'],[11,10,'E','hideLocker'],[6,4,'E','hideDesk'],[14,4,'W','hideDesk']],
    items:[
      [3,15,'N','door','01 서재',()=>scheduleRoom('library'),'back'],
      [0,10,'E','vendor','음료 자판기',openVendingPuzzle,'vendingMachineSolved'],
      [18,12,'W','mirror','거울',handleToiletMirror,'toiletMirrorBroken'],
      [16,15,'N','tile','들뜬 타일',handleToiletFloorTile,'toiletKeycardFound'],
      [18,9,'W','toilet','변기',()=>triggerSkibidiEvent()],
      [8,0,'S','keypad','EXIT 보안문',openRestaurantKeypad,'restaurantDoorOpen']
    ]
  },
  EXIT: {
    name:'출구 복도',code:'03',theme:'exit',w:17,h:16,start:[3.5,14.2,-1.57],
    speed:1.87,wait:8,wake:f=>f.exitBreakerPulled,
    goal:f=>!f.toiletKeycardFound?'식당 화장실에서 키카드 찾기':!f.exitBreakerPulled?'소화전 안의 비상 전원 내리기':'마스터 키카드로 최종 출구 열기',
    blocks:[[1,9,2,1],[4,4,1,8],[2,2,3,1],[6,1,1,5],[7,8,2,1],[7,11,1,4],[10,3,1,10],[12,2,2,1],[13,5,1,3],[13,10,3,1],[12,12,1,1]],
    lights:[[3,12],[2,7],[4,3],[5,6],[6,10],[9,13],[8,7],[8,2],[11,1],[12,5],[12,10],[14,13],[15,8],[14,3]],
    signs:[[4,10,'W','03','EVACUATION'],[10,8,'W','03','FIRE HOSE'],[13,6,'E','00','GROUND']],
    hiding:[[4,9,'W','hideLocker'],[7,11,'E','hideDesk'],[10,6,'W','hideLocker'],[13,7,'E','hideLocker']],
    items:[
      [3,15,'N','door','02 식당',()=>scheduleRoom('restaurant'),'back'],
      [0,4,'E','fire','소화전 비상 전원',handleExitFireCabinet,'exitBreakerPulled'],
      [16,3,'W','exit','최종 출구',handleFinalExitDoor,f=>f.exitBreakerPulled&&f.toiletKeycardFound]
    ]
  }
};

function buildLevel(id) {
  const base=levels[id], {w,h}=base;
  const rows=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>!x||!y||x===w-1||y===h-1?'#':'.'));
  for(const [x,y,bw,bh] of base.blocks) {
    for(let j=y;j<y+bh;j++) for(let i=x;i<x+bw;i++) rows[j][i]='#';
  }
  const grid=rows.map(r=>r.join(''));
  const faces=new Map(), lamps=new Set(base.lights.map(([x,y])=>y*w+x));
  function place([x,y,face,kind,label,action,test],i) {
    const [dx,dy]={E:[1,0],W:[-1,0],S:[0,1],N:[0,-1]}[face];
    const obj={x,y,face,kind,label,action,test,i,cx:x+.5+dx*.501,cy:y+.5+dy*.501,dx,dy,
      active:()=>typeof test==='function'?test(gameState.flags):test==='back'||Boolean(gameState.flags[test])};
    faces.set((y*w+x)+face,obj);
    return obj;
  }
  const objects=base.items.map(place);
  // Kept separate from puzzle objectives and entry/exit ordering.
  const shelters=base.hiding.map(([x,y,face,kind],i)=>{
    const label=kind==='hideLocker'?'사물함에 숨기':'책상 밑에 숨기';
    const spot=place([x,y,face,kind,label],objects.length+i);
    spot.hide=true;
    spot.action=()=>enterShelter(spot);
    return spot;
  });
  for(const [x,y,face,code,name] of base.signs) faces.set((y*w+x)+face,{kind:'sign',code,name});
  return {...base,id,grid,objects,shelters,faces,lamps};
}
