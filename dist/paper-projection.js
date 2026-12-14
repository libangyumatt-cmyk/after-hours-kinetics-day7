'use strict';
const PaperProjection=(()=>{
  const width=.64,depth=.70;
  // Source points are the top-left, top-right, bottom-right and bottom-left
  // of the actual sheet, measured on its 3D plane.
  function matrix(quad,w,h){
    if(!(w>0&&h>0)||quad.some(p=>!p.every(Number.isFinite)))return null;
    const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=quad;
    const dx1=x1-x2,dx2=x3-x2,dx3=x0-x1+x2-x3;
    const dy1=y1-y2,dy2=y3-y2,dy3=y0-y1+y2-y3;
    const det=dx1*dy2-dx2*dy1;
    if(Math.abs(det)<1e-6)return null;
    const g=(dx3*dy2-dx2*dy3)/det,q=(dx1*dy3-dx3*dy1)/det;
    if([1+g,1+q,1+g+q].some(v=>v<=.05))return null;
    return [(x1-x0+g*x1)/w,(y1-y0+g*y1)/w,0,g/w,(x3-x0+q*x3)/h,(y3-y0+q*y3)/h,0,q/h,0,0,1,0,x0,y0,0,1];
  }
  function size(w,h){
    const available=w>755&&w/h>1.28?(w-45)/2.12:w-61;
    const x=Math.max(180,Math.floor(Math.min(available,(h-90)*width/depth,530)));
    return [x,Math.round(x*depth/width)];
  }
  return {width,depth,matrix,size};
})();
if(typeof module!=='undefined')module.exports=PaperProjection;
