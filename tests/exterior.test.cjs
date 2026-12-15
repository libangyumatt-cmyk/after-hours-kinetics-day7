const {test}=require('node:test');
const assert=require('node:assert/strict');
const T=require('../dist/vendor/three.module.min.js');
const {standingY}=require('../dist/lab-walk.js');
const {buildExterior,courtyardWindow:pane}=require('../dist/exterior.js');

test('lit facades and trees clear the sill from standing Room poses and a step forward',()=>{
  // The sky texture is the only part of the exterior that needs a canvas.
  const ctx={createLinearGradient:()=>({addColorStop(){}}),fillRect(){}};
  global.document={createElement:()=>({getContext:()=>ctx})};
  let outside;
  try{outside=buildExterior();}finally{delete global.document;}
  outside.updateMatrixWorld();
  const [blocks,trees]=outside.children;
  const matrix=new T.Matrix4(),point=new T.Vector3();
  for(const eye of [
    new T.Vector3(.79,standingY,3.91),    // wide Room
    new T.Vector3(.88,standingY,4.43),    // portrait Room
    new T.Vector3(.71,standingY,3.45)
  ]){
    // The right pane is the one still in frame in portrait orientation.
    function throughPane(mesh,i){
      mesh.getMatrixAt(i,matrix);
      point.setFromMatrixPosition(matrix).applyMatrix4(mesh.matrixWorld);
      if(point.z>=pane.z)return false;
      point.lerpVectors(eye,point,(pane.z-eye.z)/(point.z-eye.z));
      return point.x>pane.x+.06&&point.x<pane.x+pane.width/2-.06&&
        point.y>pane.bottom+.06&&point.y<pane.top-.06;
    }
    let lights=0,leaves=0;
    for(let i=0;i<blocks.count;i++){
      if(blocks.instanceColor.getX(i)>.5&&throughPane(blocks,i)&&matrix.elements[0]>.15)lights++;
    }
    for(let i=0;i<trees.count;i++)if(throughPane(trees,i))leaves++;
    assert.ok(lights>=8,`Only ${lights} lit windows clear the frame at z=${eye.z}`);
    assert.ok(leaves>=2,`Only ${leaves} tree crowns clear the frame at z=${eye.z}`);
  }
});
