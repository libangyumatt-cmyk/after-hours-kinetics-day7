const test=require('node:test'),assert=require('node:assert/strict');
const paper=require('../dist/paper-projection.js');
test('worksheet homography pins all four borders to the pencil board',()=>{
  const quad=[[24,37],[325,29],[342,403],[16,433]],w=310,h=320;
  const m=paper.matrix(quad,w,h);
  [[0,0],[w,0],[w,h],[0,h]].forEach(([x,y],i)=>{
    const d=m[3]*x+m[7]*y+m[15];
    assert.ok(Math.abs((m[0]*x+m[4]*y+m[12])/d-quad[i][0])<1e-10);
    assert.ok(Math.abs((m[1]*x+m[5]*y+m[13])/d-quad[i][1])<1e-10);
  });
  assert.equal(paper.matrix([[0,0],[1,1],[2,2],[3,3]],w,h),null);
});
test('the closeup fits a phone and a wide stage without blowing up text',()=>{
  for(const [w,h] of [[390,500],[960,620],[390,844]]){
    const [x,y]=paper.size(w,h);
    assert.ok(x<=w-24&&y<=h-89&&x>250);
  }
});

test('a loose leaf lifts its leading corner continuously and lays flat at both ends',()=>{
  const {bendPoint,flightCurl}=require('../dist/leaf-curl');
  const b=(u,v,direction=1,amount=1)=>bendPoint(u*450,v*490,450,direction,amount);
  assert.deepEqual(b(1,0,1,0),{x:450,y:0,lift:0,slope:0});
  assert.equal(b(0,0).lift,0);
  assert.ok(0<b(.5,0).lift&&b(.5,0).lift<b(1,0).lift);
  assert.equal(b(1,0).lift,b(1,1).lift); // continuous ink along a vertical ruling
  assert.ok(b(1,0).x<450);
  assert.equal(b(0,0,-1).lift,b(1,0).lift);
  assert.ok(Math.abs(b(0,0,-1).x+b(1,0).x-450)<1e-9);
  assert.equal(flightCurl(0,0,false),0);
  assert.ok(flightCurl(.5,0,true)>.9);
  assert.ok(flightCurl(1,.75,true)<1e-8);
});
