// Coordinates are in the original Room 03 world. Its teaching floor remains
// local y=0, so moving the building below it doesn't move saved apparatus.
export const building=Object.freeze({
  floorY:-.015,lowerY:-4.215,eye:1.82,
  outerEast:20.2,mainNorth:2.42,mainSouth:6.18,
  entryZ:4.49,entryGap:Object.freeze([3.84,5.15]),
  eastStair:Object.freeze({
    id:'east',zLobby:2.42,zTurn:-2.04,zBack:-3.48,steps:13,middleY:-2.115,
    upperFlight:Object.freeze([17.12,18.47]),lowerFlight:Object.freeze([18.63,19.96])
  }),
  westStair:Object.freeze({id:'west',x0:6.15,x1:8.65,top:6.18,bottom:13.05,side:-1,steps:26}),
  lift:Object.freeze({x0:15.1,x1:16.80,z0:.30,z1:2.42,cx:15.95,cz:1.36})
});
// Hall wall front = partition centre + half its thickness. The board
// slightly overlaps that wall face; hangers are mounted onto the board.
const coatWallFace=building.mainNorth+.125/2,coatBoardDepth=.054;
export const coatMount=Object.freeze({
  x:6.18, wallFace:coatWallFace, depth:coatBoardDepth,
  boardZ:coatWallFace+coatBoardDepth/2-.002, railZ:coatWallFace+coatBoardDepth+.002
});
// Two legs of the staff passage. Keep the extension east of Room 03:
// the teaching lab glazing and its courtyard stay in their original plane.
export const serviceSpine=Object.freeze({
  west:5.16,north:-2.72,rooms:-.99,east:building.lift.x0,partition:13.83,
  prepDoor:Object.freeze([6.03,7.12]),instrumentsDoor:Object.freeze([10.36,11.50])
});
const b=building,upper=b.floorY,lower=b.lowerY;
const s=serviceSpine;
const path=[
  [5.30,19.97,2.57,6.03],
  [6.30,8.50,5.93,6.36],
  [17.27,18.32,2.28,2.69],
  // Front room doors and generous walkways near the south windows.
  [10.11,10.94,5.93,6.39],[9.00,12.37,6.35,10.48],
  [14.74,15.78,5.93,6.39],[12.84,19.97,6.35,10.48],
  // The lift now opens directly into the public lobby; only the narrow
  // passage to staff rooms turns north through its own doorway.
  [s.partition+.16,s.east-.16,s.north+.19,2.66],
  [s.west+.21,s.east-.16,s.north+.19,s.rooms-.16],
  [s.prepDoor[0]+.10,s.prepDoor[1]-.11,s.rooms-.24,s.rooms+.13],[5.37,8.75,-.95,2.23],
  [s.instrumentsDoor[0]+.12,s.instrumentsDoor[1]-.11,s.rooms-.24,s.rooms+.13],[9.18,s.partition-.18,-.95,2.23],
  [11.20,12.09,2.05,2.70]
];
const ground=[
  [5.19,19.99,2.57,10.42],
  // A glazed waiting room on the near side of the lobby.
  [10.68,13.97,2.06,2.70],[10.61,14.04,-.78,2.23],
  // The return flight opens straight into the entrance lobby.
  [18.78,19.81,2.28,2.73],
  // Walk out of the west stair and around the outside to the main entry.
  [6.31,8.49,12.86,14.23],[6.31,22.83,13.19,14.36],
  [20.45,22.83,3.73,14.36],[19.92,20.48,...b.entryGap]
];
const upperFurniture=[
  [9.18,12.15,9.37,10.49],
  [13.23,19.69,9.36,10.49],
  [8.20,8.80,-1.01,1.31],[5.36,5.91,-1.65,1.95],[5.91,6.16,-1.66,-.85],
  [9.18,9.85,-.82,2.11],[s.partition-.74,s.partition,-.71,2.07],
  [5.28,7.08,2.57,2.91]
];
const lowerFurniture=[
  [9.64,10.58,9.42,10.51],[15.63,16.57,9.39,10.51],[11.76,12.70,9.53,10.51],
  [8.75,8.99,6.18,10.59],
  [10.57,11.09,-.62,1.54],[11.04,13.66,-.73,-.06],[11.55,12.76,.27,1.22],
  [13.37,14.07,-.73,-.02],[12.69,15.21,9.83,10.51],[18.11,19.47,9.77,10.50]
];
const within=(x,z,[a,c,n,s])=>x>=a&&x<=c&&z>=n&&z<=s;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const directions={forward:[1,0],back:[-1,0],left:[0,-1],right:[0,1]};
export function stairHeight(stair,z){
  const fraction=clamp((z-stair.top)/(stair.bottom-stair.top),0,1);
  return upper+(lower-upper)*fraction;
}
export function isBuilding(position){
  return !!position&&(position.x>=5.27||position.y<upper+b.eye-.10);
}
const liftAt=(lift,floor)=>lift?.door>.78&&lift.floor===floor&&!lift.moving;
export function elevatorZone(position){
  const l=b.lift;
  if(!position||position.x<l.x0-.56||position.x>l.x1+.36||position.z<l.z0+.14||position.z>l.z1+1.04)return null;
  const floor=position.y-b.eye>(upper+lower)/2?2:1;
  return {floor,inside:position.z<l.z1-.12&&position.x>=l.x0+.14&&position.x<=l.x1-.14};
}
function eastSurface(x,z,oldY,oldX,oldZ){
  const e=b.eastStair,m=e.middleY;
  if(Math.abs(oldY-m)<.10&&x>=e.upperFlight[0]+.15&&x<=e.lowerFlight[1]-.15&&z>=e.zBack+.17&&z<=e.zTurn+.015)return m;
  if(z<e.zTurn-.018||z>e.zLobby+.03)return null;
  const toTurn=z=>clamp((e.zLobby-z)/(e.zLobby-e.zTurn),0,1);
  for(const [lane,end] of [[e.upperFlight,upper],[e.lowerFlight,lower]]){
    if(x<lane[0]+.15||x>lane[1]-.15)continue;
    const y=end+(m-end)*toTurn(z),prior=end+(m-end)*toTurn(oldZ);
    const within=oldX>=lane[0]+.14&&oldX<=lane[1]-.14&&oldZ>=e.zTurn-.06&&oldZ<=e.zLobby+.06;
    const edge=Math.min(Math.abs(z-e.zTurn),Math.abs(z-e.zLobby))<.17;
    if(Math.abs(y-oldY)<.13&&(within&&Math.abs(prior-oldY)<.13||edge))return y;
  }
  return null;
}

function nextSurface(x,z,oldY,oldX,oldZ,options){
  const east=eastSurface(x,z,oldY,oldX,oldZ);
  if(east!==null)return east;
  // Do not snap to a lobby while feet are still on one of its paired flights.
  if(z<b.eastStair.zLobby-.04&&x>=b.eastStair.upperFlight[0]&&x<=b.eastStair.lowerFlight[1])return null;
  for(const stair of [b.westStair]){
    if(x<stair.x0+.15||x>stair.x1-.15)continue;
    const a=Math.min(stair.top,stair.bottom),d=Math.max(stair.top,stair.bottom);
    if(z<a-.03||z>d+.03)continue;
    const height=stairHeight(stair,z),from=stairHeight(stair,oldZ);
    const prevOn=oldX>stair.x0+.14&&oldX<stair.x1-.14&&oldZ>=a-.05&&oldZ<=d+.05;
    if(Math.abs(height-oldY)<.18&&(prevOn&&Math.abs(from-oldY)<.19||Math.min(Math.abs(z-stair.top),Math.abs(z-stair.bottom))<.15))return height;
  }
  const floor=Math.abs(oldY-upper)<.18?2:Math.abs(oldY-lower)<.18?1:0;
  if(!floor)return null;
  const l=b.lift;
  if(x>=l.x0+.16&&x<=l.x1-.16&&z>=l.z0+.15&&z<=l.z1+.19){
    const interiorWas=oldX>=l.x0+.14&&oldX<=l.x1-.14&&oldZ<l.z1-.08;
    if(z<l.z1-.09||oldZ<l.z1-.09){
      // Closed panels never admit crossing, but leave an occupant room to
      // move within the cabin while the elevator is parked.
      if(liftAt(options.lift,floor)||(interiorWas&&z<=l.z1-.10))return floor===2?upper:lower;
      return null;
    }
    if(liftAt(options.lift,floor))return floor===2?upper:lower;
  }
  if(floor===2){
    if(x<5.34)return z>=3.88&&z<=4.72&&(options.labDoorOpen||x>=5.275)&&x>=5.215?upper:null;
    if(path.some(r=>within(x,z,r))&&!upperFurniture.some(r=>within(x,z,r)))return upper;
  }else{
    if(x>=19.92&&x<=20.48&&z>=b.entryGap[0]&&z<=b.entryGap[1]&&!options.entryOpen)return null;
    if(x>=6.04&&x<=8.75&&z>=6.19&&z<12.87)return null;
    if(ground.some(r=>within(x,z,r))&&!lowerFurniture.some(r=>within(x,z,r)))return lower;
  }
  return null;
}
export function stepBuilding(position,gaze,direction,seconds=.2,options={}){
  const length=Math.hypot(gaze.x,gaze.z);
  if(!length||options.lift?.moving&&options.lift.rider)return position;
  const [f,s]=typeof direction==='string'?directions[direction]:direction;
  const k=2.06*seconds/length;
  const dx=(f*gaze.x-s*gaze.z)*k,dz=(f*gaze.z+s*gaze.x)*k;
  let {x,z}=position,y=position.y-b.eye;
  const count=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.051));
  for(let i=0;i<count;i++){
    let nx=x+dx/count,nz=z+dz/count;
    const px=nextSurface(nx,z,y,x,z,options);
    if(px!==null){x=nx;y=px;}
    const pz=nextSurface(x,nz,y,x,z,options);
    if(pz!==null){z=nz;y=pz;}
  }
  return {x,y:y+b.eye,z};
}
