'use strict';
const DeskFolio=(()=>{
  const sheets=typeof module==='undefined'?DeskSheets:require('./desk-sheets');
  const pred=typeof module==='undefined'?PredictionLab:require('./terminal/prediction-core.js');
  const n=v=>v.toFixed(3), pct=v=>(v*100).toFixed(1)+'%', q=v=>v.toPrecision(3);
  const escape=x=>String(x??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
  const button=(a,s)=>'<button type="button" class="ink-button" data-desk="'+a+'">'+s+'</button>';
  const option=(name,label,items,v)=>'<label>'+label+'<select name="'+name+'">'+items.map(x=>'<option'+(String(v)===String(x)?' selected':'')+'>'+x+'</option>').join('')+'</select></label>';
  function verdict(choices,draft){
    return '<p>File the interpretation, not just the number.</p><label>What do the results support?<select name="verdict"><option value="">Choose a conclusion</option>'+
      choices.map((x,i)=>'<option value="'+i+'"'+(String(i)===draft.verdict?' selected':'')+'>'+escape(x)+'</option>').join('')+'</select></label>'+button('submit','File in notebook');
  }
  const worksheet=(key,title,content='',ready=true,lines=[],ledger='')=>({key,title,content,ready,lines,ledger});
  function rate(d,draft,choices){
    const calc=sheets.rateSteps(d.half,d.age), branch=sheets.branchSteps(), [b1,b2]=branch[2][1].split('<br>');
    return [
      worksheet('setup','Set the conditions','<p>Closed A → B. Start at [A]₀ = 1 and [B]₀ = 0.</p><div class="desk-pair">'+
        option('half','Half-life',pred.halfTimes,draft.half??d.half)+option('age','Target age',pred.sampleTimes,draft.age??d.age)+'</div>'+
        '<div class="folio-rule" aria-label="First-order rate law"><span><i>k</i> = ln(2) / <i>t</i><sub>½</sub></span><span>[A](<i>t</i>) = [A]<sub>0</sub> e<sup>−<i>kt</i></sup></span><span>[B](<i>t</i>) = [A]<sub>0</sub> − [A](<i>t</i>)</span></div>'+
        (d.calculated?'':'<section class="folio-row" data-folio-line="rate-start"><strong>Rate constant</strong><div class="ink-math" aria-hidden="true">&nbsp;</div><button type="button" class="folio-trace" data-trace="rate-start" aria-label="Calculate and write the rate constant"><span aria-hidden="true">›</span></button></section>'),d.calculated),
      worksheet('rate','Rate law','',true,calc.map(([_,m],i)=>[['Rate constant','A remaining','B formed'][i],m])),
      worksheet('branches','Two routes out of A','<p>At t = 2, both schemes lose A to B and D.</p><div class="folio-schemes"><span><b>Scheme I</b><br>A → B: 0.45<br>A → D: 0.15</span><span><b>Scheme II</b><br>A → B: 0.15<br>A → D: 0.45</span></div>'+button('work-routes',d.routesWorked?'Branches ready':'Use these rates'),d.routesWorked),
      worksheet('yields','Branch yields','<p><b>Shared total rate:</b> 0.60</p>',true,[['A consumed at t = 2',branch[1][1]],['B in Scheme I',b1],['B in Scheme II',b2]]),
      worksheet('verdict','File the notebook',verdict(choices,draft),false)
    ];
  }
  function candidateLedger(a){
    return '<table class="folio-data"><caption>Four candidates · one update</caption><thead><tr><th>Case</th><th>Expected*</th><th>Prior</th><th>Post.</th></tr></thead><tbody>'+
      a.rows.map(r=>'<tr><th scope="row">'+(r.model===0?'I':'II')+' / '+r.rate.toFixed(2)+'</th><td>'+n(r.mean)+'</td><td>'+pct(r.prior)+'</td><td>'+pct(r.posterior)+'</td></tr>').join('')+
      '</tbody></table><p class="folio-small">* Includes the offset inferred from earlier slips.</p>';
  }
  const frac=(top,bottom,label)=>'<span class="bayes-frac" role="math" aria-label="'+label+'"><span aria-hidden="true">'+top+'</span><span aria-hidden="true">'+bottom+'</span></span>';
  const eq=(name,math)=>'<div><dt>'+name+'</dt><dd>'+math+'</dd></div>';
  function updateRules(){
    return '<aside class="bayes-rules" aria-label="Bayesian update formulas"><h3>Bayesian update</h3><dl>'+
      eq('Predict the reading','μ<sub>h</sub> = m<sub>h</sub> + b̂<sub>h</sub>')+
      eq('Standardize the error','z<sub>h</sub> = '+frac('y − μ<sub>h</sub>','s','reading minus prediction, divided by predictive standard deviation'))+
      eq('Relative likelihood','L<sub>h</sub> = exp(−z<sub>h</sub><sup>2</sup>/2)')+
      eq('Normalize the weights','P(h | y) = '+frac('π<sub>h</sub>L<sub>h</sub>','∑<sub>j</sub> π<sub>j</sub>L<sub>j</sub>','prior times relative likelihood, divided by the sum of the four weights'))+
      '</dl><p><b>m</b> = model forecast; <b>b̂</b> = estimated offset (initially 0); <b>s</b> = predictive standard deviation; <b>π</b> = prior weight. Sum over all four candidates.</p></aside>';
  }
  function readingSlip(index,label,obs){
    const caption='<span class="bayes-slip-kicker">SLIP 0'+(index+1)+' · '+label+'</span>';
    if(!obs)return '<button type="button" class="bayes-ticket bayes-ticket-back" data-desk="pull-'+index+
      '" aria-label="Turn over reading slip"><span class="bayes-ticket-stock">'+caption+
      '<span class="bayes-ticket-action">Turn over</span></span></button>';
    const sample=obs.t===null?'Standard · 0.400 a.u.':'Sample · t = '+escape(obs.t);
    return '<figure class="bayes-ticket bayes-ticket-open" data-reading-ticket="'+index+'" tabindex="-1"><div class="bayes-ticket-stock">'+caption+
      '<div class="bayes-ticket-measure"><div class="folio-reading"><i>y</i> = '+n(obs.y)+' <span>a.u.</span></div>'+
      '<span class="bayes-slip-context">'+sample+'</span></div></div></figure>';
  }
  const workedCase='<div class="bayes-work-label"><b>Worked example</b><span>Model I · k = 0.24</span></div>';
  const updateLabel='<div class="bayes-work-label"><b>Compare the models</b><span>Add the two rate candidates for each model.</span></div>';
  function bayes(d,draft,choices){
    const labels=['First reading','Repeat reading','Reference reading'];
    const pages=labels.flatMap((label,i)=>{
      const obs=d.readings[i], a=obs?sheets.audit(d.readings,i):null;
      if(!obs)return [worksheet('slip-'+i,label,readingSlip(i,label,null)+'<p class="bayes-slip-source">'+['From a simulated sample at t = 6, after a B pulse at t = 5.','Same sample and offset, fresh measurement noise.','Same instrument. Known standard: 0.400 a.u.'][i]+'</p>',false),
        worksheet('update-'+i,'Update '+(i+1),'',false)];
      const o=a.rows[0], z=(obs.y-o.mean)/a.sd;
      return [worksheet('slip-'+i,label,readingSlip(i,label,obs)+(i===0?updateRules():'')+workedCase,true,[
        ['Predicted reading: forecast + offset','μ = '+n(o.expected)+(o.offset<0?' − ':' + ')+n(Math.abs(o.offset))+' ≈ '+n(o.mean)],
        ['Standardized error','z = ('+n(obs.y)+' − '+n(o.mean)+') ÷ '+n(a.sd)+' ≈ '+z.toFixed(2)],
        ['Relative likelihood','L = exp(−z² / 2) ≈ '+q(o.like)]
      ]),worksheet('update-'+i,'Update '+(i+1),updateLabel,true,[
        ['Posterior for the worked candidate','('+q(o.prior)+' × '+q(o.like)+') ÷ '+q(a.weightSum)+' ≈ '+pct(o.posterior)],
        ['Sum Model I’s two rates','P(I) = '+pct(o.posterior)+' + '+pct(a.rows[1].posterior)+' ≈ <b>'+pct(a.after)+'</b>'],
        ['Compare both models','I: '+pct(a.before)+' → <b>'+pct(a.after)+'</b> · II: <b>'+pct(1-a.after)+'</b>']
      ],candidateLedger(a))];
    });
    return [...pages, worksheet('verdict','File the notebook',verdict(choices,draft),false)];
  }
  const directions=(dx,dy)=>Math.abs(dx)>=26&&Math.abs(dx)>Math.abs(dy)*1.2?Math.sign(dx):0;
  function paperPose(dx,dy){
    const x=Math.sign(dx)*Math.min(380,Math.abs(dx)*.92);
    const light=Math.min(1,Math.abs(dx)/46);
    return {x,y:light?light*(Math.max(-15,Math.min(17,dy*.20))-7):0,tilt:Math.sign(dx)*light*3.3,light};
  }
  function paperTurn(dir,{parked,index,advance}){
    if(dir<0)return parked?'retrieve':index>0?'previous':null;
    return dir>0&&!parked?(advance?'advance':'park'):null;
  }
  const canTurn=(page,shown)=>!!page?.ready&&shown>=page.lines.length;
  function render(page,{shown=0,back=false}={}){
    if(back&&page.ledger)return page.ledger;
    return page.content+page.lines.map(([label,formula],i)=>'<section class="folio-row" data-folio-line="'+i+'"><strong>'+label+'</strong>'+
      '<div class="ink-math"'+(i>=shown?' aria-hidden="true"':'')+'>'+formula+'</div>'+
      '<button type="button" class="folio-trace" data-trace="'+i+'" aria-label="Write '+escape(label)+'"'+(i!==shown?' hidden':'')+'><span aria-hidden="true">›</span></button></section>').join('');
  }
  // The notebook produces a continuous stream of blocks. Pagination, not
  // experiment-stage boundaries, decides when to turn the physical sheet.
  function stream(pages,ink,submitted=false){
    const units=[];
    for(const page of pages){
      if(page.content)units.push({key:page.key+'-print',type:'print',html:page.content,ready:page.ready||submitted,page});
      if(!page.ready&&!submitted)break;
      for(const [i,line] of page.lines.entries()){
        const key=page.key+'-line-'+i,done=ink.has(key);
        units.push({key,type:'line',line,ready:done,page});
      }
      if(!submitted&&page.lines.some((_,i)=>!ink.has(page.key+'-line-'+i)))break;
    }
    return units;
  }
  function fit(heights,room){
    if(!heights.length)return 0;
    let n=0;
    for(const h of heights){
      if(n&&h>room)break;
      n++;
    }
    return n;
  }
  function unitMarkup(u,active=false){
    const body=u.type==='print'?u.html:'<section class="folio-row" data-folio-line="'+u.key+'"><strong>'+u.line[0]+'</strong>'+
      '<div class="ink-math"'+(u.ready?'':' aria-hidden="true"')+'>'+u.line[1]+'</div>'+
      '<button type="button" class="folio-trace" data-trace="'+u.key+'" aria-label="Write '+escape(u.line[0])+'"'+(active?'':' hidden')+'><span aria-hidden="true">›</span></button></section>';
    const cls=/^(slip|update)-/.test(u.key)?' bayes-unit':'';
    return '<div class="folio-unit'+cls+'" data-unit="'+u.key+'">'+body+'</div>';
  }
  return {rate,bayes,directions,paperPose,paperTurn,canTurn,render,stream,fit,unitMarkup};
})();
if(typeof module!=='undefined')module.exports=DeskFolio;
