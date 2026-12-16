import * as T from './vendor/three.module.min.js';
const ink=CalendarInk;
const width=960,height=910,unit=1.32/width;
const tabs=(ink.paged?ink.pages:[]).map((p,i)=>({x:-175+(i%2)*12,y:208+i*220,w:182,h:185}));
const arrows=ink.paged?[{x:563,y:751,w:171,h:151},{x:751,y:751,w:171,h:151}]:[];
const dark='#382e42',plum='#664b77',rule='#c3b1b2';
const pad=n=>String(n).padStart(2,'0');
function text(g,value,x,y,font,color=dark,align='left'){
  g.font=font;g.textAlign=align;g.fillStyle=color;g.fillText(value,x,y);
}
function stroke(g,d,color=rule,size=2){
  g.lineWidth=size;g.strokeStyle=color;g.stroke(new Path2D(d));
}
function disc(g,x,y,r,color){
  g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
}
function paperStock(){
  const tile=document.createElement('canvas');tile.width=tile.height=128;
  const g=tile.getContext('2d'),grain=g.createImageData(128,128);
  let seed=17;
  for(let i=0;i<grain.data.length;i+=4){
    seed=(seed*16807)%2147483647;
    grain.data.set([86,54,52,seed%17],i);
  }
  g.putImageData(grain,0,0);return tile;
}
function printLeaf(g,index,active,done,marks,stock,days){
  const page=ink.pages[index],cells=ink.layout(index);
  g.lineCap=g.lineJoin='round';
  const shade=g.createLinearGradient(0,0,12,height);
  for(const [u,c] of [[0,'#d5c6be'],[.072,'#f9f1df'],[.71,'#f5ecdd'],[1,'#f1e3d5']])shade.addColorStop(u,c);
  g.fillStyle=shade;g.fillRect(0,0,width,height);
  g.fillStyle=g.createPattern(stock,'repeat');g.fillRect(0,0,width,height);
  for(let i=0;i<12;i++)disc(g,73+i*74,31,10,'#4e434f');
  text(g,index===1?'FALL 2026    /    ROOM 03':'EXPERIMENTS    /    ROOM 03',50,94,'bold 27px monospace',plum);
  text(g,page.title,46,174,'bold 79px Georgia');
  if(ink.paged)text(g,pad(index+1)+' / '+pad(ink.pages.length),908,158,'bold 39px monospace',plum,'right');
  stroke(g,'M49 197H911 M49 745H911',plum,3);
  for(const {id,x,y,w,h} of cells){
    g.save();g.translate(x,y);
    const selected=id===active,wide=h>200;
    // The print sits inside the full touch cell. Leave paper around every date.
    if(!wide){
      if(x>48)stroke(g,'M-6 17V153');
      if(y>210)stroke(g,'M19 -8H261');
    }else if(x>50)stroke(g,'M-8 40V460');
    const scale=wide?.86:.89;
    g.translate((1-scale)*w/2,(1-scale)*h/2);
    g.scale(scale,scale);
    if(selected){
      g.fillStyle='#dfd1e8';g.fillRect(0,0,w,h);
      g.fillStyle=plum;g.fillRect(0,0,7,h);
    }
    const d=days.find(d=>d.id===id);
    text(g,id===ink.vis.id?'01':pad(id),21,90,'bold 81px Georgia',plum);
    g.font=wide?'bold 55px Georgia':'bold 47px Georgia';
    g.fillStyle=dark;g.fillText(id===ink.vis.id?d.title:d.short,19,143,w-27);
    if(wide){
      // A small ink drawing for each experiment, deliberately independent of its result.
      g.translate(16,196);
      stroke(g,'M22 4V213H365','#86738f',4);
      for(const y of [52,104,156])stroke(g,'M26 '+y+'h338','#cbbccb',2);
      if(id===ink.vis.id){
        stroke(g,'M26 206C79 206 63 27 116 27S152 206 237 206',plum,7);
        stroke(g,'M132 206C225 206 189 72 259 72S289 206 366 206','#497171',7);
        text(g,'Curcumin',428,50,'italic 52px Georgia',plum);
        text(g,'Absorption and',428,120,'40px Georgia');
        text(g,'fluorescence',428,169,'40px Georgia');
      }else if(id===8){
        stroke(g,'M34 30C124 139 192 155 355 184',plum,6);
        g.setLineDash([13,14]);stroke(g,'M34 30C127 162 208 85 355 42','#637d80',6);g.setLineDash([]);
        for(const [x,y] of [[34,30],[79,71],[136,94]])disc(g,x,y,8,plum);
      }else{
        for(let i=0;i<4;i++){
          const x=43+82*i;
          stroke(g,'M'+x+' 156v-83h58v83','#766483',4);
          disc(g,x+29,73,8,plum);
          text(g,'S'+(i+1),x+29,195,'bold 30px monospace',plum,'center');
        }
      }
      g.translate(-16,-196);
      text(g,id===ink.vis.id?'VISIBLE LIGHT    /    SIMULATION':id===8?'MODEL TEST':'ARCHIVE  /  C1_E1',21,475,'bold 28px monospace',plum);
    }
    if(done.includes(id)){
      const progress=marks.get(id)??[1,1];
      g.strokeStyle='#863553';
      progress.forEach((t,i)=>{
        if(!t)return;
        const s=ink.strokes[i],[[a,b],[c,d],[e,f]]=ink.prefix(s,t);
        g.lineWidth=s.width+1;g.beginPath();g.moveTo(a,b);
        g.quadraticCurveTo(c,d,e,f);g.stroke();
      });
      if(progress[1]===1)text(g,'REVIEW',w-12,57,'bold 31px monospace','#803c5a','right');
    }
    g.restore();
  }
  if(cells.length===7||!ink.paged){
    // On a single leaf the footer is free for the pen sketch.
    g.save();
    if(ink.paged){g.translate(418,601);g.scale(.87,.87);}
    else{g.translate(583,774);g.scale(.69,.69);}
    stroke(g,'M8 121H460 M50 9H127 M65 10V50L29 105Q24 118 40 118H139Q151 118 142 105L109 50V10','#826f90',5);
    stroke(g,'M53 73Q74 61 90 73T123 73 M210 109C259 15 339 22 444 13 M210 13C261 109 361 100 444 109','#9482a1',5);
    for(const [x,y] of [[83,98],[107,89],[263,63],[345,27],[426,108]])disc(g,x,y,6,'#886b98');
    g.restore();
  }
  text(g,page.days.filter(d=>done.includes(d)).length+' / '+page.days.length+' complete',52,838,'italic 43px Georgia',plum);
  arrows.forEach(({x,y,w,h},i)=>{
    const dir=i?1:-1,enabled=!!ink.pages[index+dir];
    g.save();g.translate(x+w/2,y+h/2);g.scale(dir,1);
    disc(g,0,0,51,enabled?'#735684':'#e3d7d3');
    stroke(g,'M-24 0H23 M3 -20L24 0 3 20',enabled?'#fff8ed':'#a0949d',7);
    g.restore();
  });
}

export function mountSchedule(h,days,wall){
  const {box,tex,plane,std,V}=h;
  const matte=std(0x473e50,.1,.75),steel=std(0xb7a0ab,.4,.43);
  const x=1.54,y=2.19,z=.098,w=width*unit,H=height*unit;
  const bx=2.61,by=2.18,bw=.72,bh=.67;
  const point=(x,y,z)=>wall.localToWorld(V(x,y,z));
  const px=u=>x+(u-width/2)*unit,py=v=>y+(height/2-v)*unit;
  box(w+.052,H+.073,.042,matte,x,y-.005,z-.049,wall,false);
  box(bw+.058,bh+.048,.044,matte,bx,by,z-.024,wall,false);
  const rim=std(0xd9cabf,.03,.9);
  for(let i=1;i<=3;i++)box(w,.006+H,.006,i%2?rim:steel,x+.003*i,y-.006*i,z-.006*i,wall,false);
  for(let i=0;i<12;i++){
    const loop=h.ring(.046,.006,steel,px(73+i*74),py(3),z+.002,wall);
    loop.rotation.set(0,Math.PI/2,0);
  }
  const basic=map=>new T.MeshBasicMaterial({map,toneMapped:false});
  const stock=paperStock(),sheet=tex(1440,1365,()=>{}),board=tex(700,655,()=>{});
  plane(w,H,basic(sheet),x,y,z,wall);
  plane(bw,bh,basic(board),bx,by,z,wall);
  function fitWords(ctx,str,max){
    const lines=[];let line='';
    for(const word of str.split(' ')){
      const next=line?line+' '+word:word;
      if(line&&ctx.measureText(next).width>max){lines.push(line);line=word;}else line=next;
    }
    if(line)lines.push(line);return lines;
  }
  const bc=board.image.getContext('2d');
  const cells=[];
  function target(selector,r,min){
    cells.push({selector,min,topLeft:point(px(r.x),py(r.y),z),bottomRight:point(px(r.x+r.w),py(r.y+r.h),z)});
  }
  ink.pages.forEach((p,i)=>ink.layout(i).forEach(r=>target('[data-day="'+r.id+'"]',r,44)));
  arrows.forEach((r,i)=>target('[data-turn="'+(i?1:-1)+'"]',r,44));
  const tags=tabs.map((r,i)=>{
    target('[data-leaf="'+i+'"]',r,44);
    const map=tex(300,304,()=>{});
    const tag=plane(unit*r.w,unit*r.h,basic(map),px(r.x+r.w/2),py(r.y+r.h/2),z-.023,wall);
    tag.rotation.z=i%2?-.043:.029;
    return map;
  });
  function printTags(index){
    tags.forEach((map,i)=>{
      const g=map.image.getContext('2d'),selected=index===i;
      const wash=g.createLinearGradient(0,0,300,50);
      wash.addColorStop(0,selected?'#dbc4f3':'#c2b1ce');wash.addColorStop(.76,selected?'#ceafe8':'#bba9ca');wash.addColorStop(1,'#796980');
      g.fillStyle=wash;g.fillRect(0,0,300,304);
      g.fillStyle=selected?plum:'#a093ac';g.fillRect(0,0,18,304);
      g.lineJoin=g.lineCap='round';
      stroke(g,i?'M66 53H121Q144 53 144 72Q146 53 165 53H214V157H167Q146 157 144 173Q136 157 115 157H66Z M144 72V166':
        'M106 40H179 M119 40V94L78 157Q74 171 95 171H190Q212 171 205 157L165 94V40 M106 123H180',dark,11);
      text(g,ink.pages[i].tab,140,251,'bold 65px Georgia',dark,'center');
      map.needsUpdate=true;
    });
  }

  // Only the moving leaf bends. Its blank back and cast shade have no
  // writing, so the next page is readable as soon as the edge clears it.
  const cols=12,rows=46,geometry=new T.PlaneGeometry(w,H,cols,rows);
  const flying=tex(1440,1365,()=>{}),front=basic(flying);
  front.vertexColors=true;
  const back=new T.MeshBasicMaterial({color:0xf2e6d5,side:T.BackSide,vertexColors:true,toneMapped:false});
  const colors=new T.BufferAttribute(new Float32Array((cols+1)*(rows+1)*3),3);
  geometry.setAttribute('color',colors);
  const leaf=h.put(geometry,front,x,y,z+.003,wall,false);
  const reverse=h.put(geometry,back,x,y,z+.003,wall,false);
  const shade=tex(4,128,g=>{
    const gr=g.createLinearGradient(0,0,0,128);
    gr.addColorStop(0,'#37203f00');gr.addColorStop(.68,'#37203f');gr.addColorStop(1,'#37203f00');
    g.fillStyle=gr;g.fillRect(0,0,4,128);
  });
  const shadow=plane(w,H*.47,new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}),x,y,z+.001,wall);
  for(const object of [leaf,reverse,shadow]){object.visible=false;object.frustumCulled=false;}
  function curl(p){
    const pos=geometry.attributes.position;
    let edge=H;
    for(let i=0;i<=cols;i++){
      const side=i/cols-.5,{angle,over,curve,twist}=ink.bend(p,side);
      let down=0,lift=0;
      for(let j=0;j<=rows;j++){
        const k=j*(cols+1)+i,u=(j-.5)/rows;
        const tilt=T.MathUtils.clamp(angle+curve*(2*u-1)+twist,0,Math.PI);
        if(j){
          const ds=H*T.MathUtils.clamp(j/rows-over,0,1/rows);
          down+=Math.cos(tilt)*ds;lift+=Math.sin(tilt)*ds;
        }
        const tone=1-.32*Math.sin(tilt)-.11*Math.sin(Math.PI*p)*j/rows;
        pos.setXYZ(k,w*side,H*.5-down,lift);
        colors.setXYZ(k,tone,tone,tone);
      }
      if(i===cols/2)edge=down;
    }
    pos.needsUpdate=colors.needsUpdate=true;
    shadow.position.y=y+H/2-Math.max(.24*H,Math.min(.76*H,edge));
    shadow.material.opacity=.23*Math.sin(Math.PI*p);
  }
  function print(map,index,id,done,marks){
    const g=map.image.getContext('2d');g.setTransform(1.5,0,0,1.5,0,0);
    printLeaf(g,index,id,done,marks,stock,days);
    map.needsUpdate=true;
  }
  let last='',lastBoard='',lastIndex=-1,lastTurn=null;
  function draw(status,now=0,motion=true){
    const id=status?.wallDay??status?.day??1,done=status?.done??[],baseSignature=id+':'+done.join(',');
    const {index,turn}=status?.calendar??{index:ink.pageOf(id)};
    const fraction=turn?T.MathUtils.clamp((now-turn.start)/ink.turnMs,0,1):1;
    const flipping=!!turn&&motion&&fraction<1;
    const forward=flipping&&index>turn.from;
    const base=flipping&&!forward?turn.from:index;
    const marks=new Map();
    let animating=false;
    if(motion)for(const [day,at] of status?.ink??[]){
      if(at===null)marks.set(day,[0,0]);
      else if(now-at<ink.duration){
        animating=true;
        marks.set(day,ink.progress(now-at).map(t=>Math.round(t*42)/42));
      }
    }
    if(lastIndex!==index){printTags(index);lastIndex=index;}
    leaf.visible=reverse.visible=shadow.visible=flipping;
    if(flipping){
      if(turn!==lastTurn)print(flying,forward?turn.from:index,id,done,marks);
      curl(forward?fraction:1-fraction);
      animating=true;
    }
    lastTurn=turn;
    const signature=baseSignature+':'+base+':'+Array.from(marks,([day,strokes])=>day+'='+strokes.join(',')).join(';');
    if(signature!==last){print(sheet,base,id,done,marks);last=signature;}
    if(baseSignature===lastBoard)return animating;
    lastBoard=baseSignature;
    const active=days.find(d=>d.id===id)??days[0];
    const gradient=bc.createLinearGradient(0,0,700,650);gradient.addColorStop(0,'#4c3e55');gradient.addColorStop(1,'#292633');
    bc.fillStyle=gradient;bc.fillRect(0,0,700,655);
    bc.strokeStyle='#8c7698';bc.lineWidth=4;bc.strokeRect(13,13,674,629);
    bc.fillStyle='#e0cce6';bc.font='bold 30px monospace';bc.fillText('TODAY’S OBJECTIVE',40,83);
    bc.fillStyle='#e8dbee';bc.font='bold 78px Georgia';bc.fillText(id===ink.vis.id?'VIS 01':'Day '+String(active.id).padStart(2,'0'),39,202);
    bc.strokeStyle='#8b7297';bc.lineWidth=3;bc.beginPath();bc.moveTo(40,232);bc.lineTo(660,232);bc.stroke();
    bc.fillStyle='#efe2ee';bc.font='48px Georgia';
    fitWords(bc,active.goal,610).slice(0,4).forEach((line,i)=>bc.fillText(line,41,304+i*56));
    bc.fillStyle='#c3adcd';bc.font='bold 24px monospace';
    bc.fillText(done.includes(active.id)?'COMPLETED · REVIEW IN NOTEBOOK':'BRIEF IN THE LAB NOTEBOOK',41,600);
    board.needsUpdate=true;
    return animating;
  }
  draw(null);
  function camera(sw,sh){
    // Reclaim the index margin for the nine dates when there is only one leaf.
    const narrow=sw<655;
    const span=narrow?(ink.paged?1140:width):1890;
    const margin=narrow?(ink.paged?24:34):72;
    const scale=Math.max(.238,Math.min((sw-margin)/span,(sh-140)/height));
    const fov=narrow?42:35;
    const depth=unit*sh/(2*scale*Math.tan(T.MathUtils.degToRad(fov/2)));
    const cx=narrow?(ink.paged?px(393):x):x+.19;
    return {eye:point(cx,y,z+depth),target:point(cx,y,z),fov};
  }
  return {cells,draw,anchor:[x,y,z],wall,width:w,height:H,camera};
}
