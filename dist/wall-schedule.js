import * as T from './vendor/three.module.min.js';
const ink=CalendarInk;

export function mountSchedule(h,days,wall){
  const {box,tex,plane,std,V}=h;
  const matte=std(0x473e50,.1,.75), steel=std(0x8a8098,.42,.46);
  // Positive local x is to the right of the door when viewed from the lab.
  const x=1.54,y=2.19,z=.082,w=1.32,height=1.01;
  const bx=2.61,by=2.18,bw=.72,bh=.67;
  const point=(x,y,z)=>wall.localToWorld(V(x,y,z));
  box(w+.076,height+.052,.047,matte,x,y,z-.024,wall,false);
  box(bw+.058,bh+.048,.044,matte,bx,by,z-.024,wall,false);
  for(const tx of [x-.42,x,x+.42])box(.043,.041,.028,steel,tx,y+.496,z+.014,wall,false);
  const sheet=tex(960,760,()=>{}),board=tex(700,655,()=>{});
  const paper=new T.MeshBasicMaterial({map:sheet,toneMapped:false});
  const mat=new T.MeshBasicMaterial({map:board,toneMapped:false});
  plane(w,height,paper,x,y,z,wall);
  plane(bw,bh,mat,bx,by,z,wall);
  const sc=sheet.image.getContext('2d'),bc=board.image.getContext('2d');
  const grid={left:59,top:179,cw:280,ch:169,gap:10};
  const cells=days.map((d,i)=>{
    const row=Math.floor(i/3), col=i%3;
    const x0=grid.left+col*(grid.cw+grid.gap), y0=grid.top+row*(grid.ch+grid.gap);
    const toWorld=(px,py)=>point(x+(px/960-.5)*w,y+(.5-py/760)*height,z+.013);
    return {id:d.id,x0,y0,topLeft:toWorld(x0,y0),bottomRight:toWorld(x0+grid.cw,y0+grid.ch)};
  });
  function fitWords(ctx,str,max){
    const lines=[];let line='';
    for(const word of str.split(' ')){
      const next=line?line+' '+word:word;
      if(line&&ctx.measureText(next).width>max){lines.push(line);line=word;}else line=next;
    }
    if(line)lines.push(line);return lines;
  }
  let last='', lastBoard='';
  function draw(status,now=0,motion=true){
    const id=status?.day??1,done=status?.done??[],baseSignature=id+':'+done.join(',');
    const marks=new Map();
    let animating=false;
    if(motion)for(const [day,at] of status?.ink??[]){
      if(at===null)marks.set(day,[0,0]);
      else if(now-at<ink.duration){
        animating=true;
        marks.set(day,ink.progress(now-at).map(t=>Math.round(t*42)/42));
      }
    }
    const signature=baseSignature+':'+Array.from(marks,([day,strokes])=>day+'='+strokes.join(',')).join(';');
    if(signature===last)return animating;last=signature;
    const active=days.find(d=>d.id===id)??days[0];
    const page=sc.createLinearGradient(0,0,960,760);page.addColorStop(0,'#f0e4d5');page.addColorStop(1,'#d8c8cc');
    sc.fillStyle=page;sc.fillRect(0,0,960,760);
    sc.fillStyle='#695174';sc.font='bold 25px monospace';sc.fillText('AFTER HOURS  /  ROOM 03',59,58);
    sc.fillStyle='#31263c';sc.font='bold 56px Georgia';sc.fillText('Experiment Calendar',59,123);
    sc.strokeStyle='#a691a6';sc.lineWidth=2;sc.beginPath();sc.moveTo(59,150);sc.lineTo(910,150);sc.stroke();
    for(const cell of cells){
      const d=days.find(d=>d.id===cell.id),selected=id===d.id,checked=done.includes(d.id);
      const {x0,y0}=cell;
      sc.fillStyle=selected?'#cdb6d8':d.id>7?'#e1d0d9':'#efe2dc';
      sc.fillRect(x0,y0,grid.cw,grid.ch);
      sc.strokeStyle=selected?'#755486':'#a68fa2';sc.lineWidth=selected?6:2;
      sc.strokeRect(x0+1,y0+1,grid.cw-2,grid.ch-2);
      sc.fillStyle='#593d6b';sc.font='bold 63px Georgia';sc.fillText(String(d.id).padStart(2,'0'),x0+19,y0+77);
      sc.fillStyle='#53435c';sc.font='bold 27px monospace';sc.fillText(d.short.toUpperCase(),x0+19,y0+120);
      if(checked){
        const progress=marks.get(d.id)??[1,1];
        sc.strokeStyle='#743c64';sc.lineCap='round';
        progress.forEach((t,i)=>{
          if(!t)return;
          const s=ink.strokes[i], [[ax,ay],[bx,by],[cx,cy]]=ink.prefix(s,t);
          sc.lineWidth=s.width;sc.beginPath();sc.moveTo(x0+ax,y0+ay);
          sc.quadraticCurveTo(x0+bx,y0+by,x0+cx,y0+cy);sc.stroke();
        });
        if(progress[1]===1){
          sc.font='bold 19px monospace';sc.fillStyle='#683456';sc.fillText('REVIEW',x0+181,y0+54);
        }
      }else if(d.id>7){
        sc.font='bold 17px monospace';sc.fillStyle='#786277';sc.fillText('BONUS',x0+200,y0+50);
      }
    }
    sc.fillStyle='#67536e';sc.font='22px monospace';sc.fillText(done.length+' / '+days.length+' COMPLETE',59,733);
    sc.textAlign='right';sc.fillText('SELECT ANY DAY',910,733);sc.textAlign='left';
    sheet.needsUpdate=true;
    if(baseSignature===lastBoard)return animating;
    lastBoard=baseSignature;
    const gradient=bc.createLinearGradient(0,0,700,650);gradient.addColorStop(0,'#4c3e55');gradient.addColorStop(1,'#292633');
    bc.fillStyle=gradient;bc.fillRect(0,0,700,655);
    bc.strokeStyle='#8c7698';bc.lineWidth=4;bc.strokeRect(13,13,674,629);
    bc.fillStyle='#e0cce6';bc.font='bold 30px monospace';bc.fillText('TODAY’S OBJECTIVE',40,83);
    bc.fillStyle='#e8dbee';bc.font='bold 78px Georgia';bc.fillText('Day '+String(active.id).padStart(2,'0'),39,202);
    bc.strokeStyle='#8b7297';bc.lineWidth=3;bc.beginPath();bc.moveTo(40,232);bc.lineTo(660,232);bc.stroke();
    bc.fillStyle='#efe2ee';bc.font='48px Georgia';
    fitWords(bc,active.goal,610).slice(0,4).forEach((line,i)=>bc.fillText(line,41,304+i*56));
    bc.fillStyle='#c3adcd';bc.font='bold 24px monospace';
    bc.fillText(done.includes(active.id)?'COMPLETED · REVIEW IN NOTEBOOK':'BRIEF IN THE LAB NOTEBOOK',41,600);
    board.needsUpdate=true;
    return animating;
  }
  draw(null);
  function camera(aspect){
    const narrow=aspect<1.22, fov=narrow?53:38;
    const span=narrow?2.27:3.86;
    const depth=Math.max(narrow?2.26:3.14,span/(2*aspect*Math.tan(T.MathUtils.degToRad(fov/2))));
    // Wider framing shows the door and objective together. On phones prioritize the paper.
    const cx=narrow?1.17:1.20, cy=narrow?y:1.94;
    return {eye:point(cx,cy,z+depth),target:point(cx,cy,z),fov};
  }
  return {cells,draw,anchor:[x,y,z],wall,width:w,height,camera};
}
