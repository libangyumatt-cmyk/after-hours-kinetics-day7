'use strict';
const DeskSheets=(()=>{
  const prediction=typeof module==='undefined'?PredictionLab:require('./terminal/prediction-core.js');
  const seq=typeof module==='undefined'?Seq:require('./terminal/sequence-core.js');
  const n=x=>x.toFixed(3), pct=x=>(100*x).toFixed(1)+'%';
  const names=['First reading','Repeat','Reference'];
  const goals=['Start with four equally likely candidates.','The second reading has fresh scatter and the same zero offset.','The standard is exactly 0.400 a.u. Its reading helps locate the common offset.'];
  const attr=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const button=(action,label,primary=false)=>'<button type="button" data-desk="'+action+'"'+(primary?' class="ink-button"':'')+'>'+label+'</button>';
  const dropdown=(label,key,items,value)=>'<label>'+label+'<select name="'+key+'">'+items.map(v=>'<option'+(String(v)===String(value)?' selected':'')+'>'+attr(v)+'</option>').join('')+'</select></label>';
  const pair=(...html)=>'<div class="desk-pair">'+html.join('')+'</div>';
  const block=(badge,title,body)=>'<section class="ink-block"><h3><span>'+badge+'</span> '+title+'</h3>'+body+'</section>';
  function finish(choices,verdict,ready){
    if(!ready)return '';
    return block('→','File your conclusion','<label>What do the results support?<select name="verdict"><option value="">Choose a conclusion</option>'+
      choices.map((x,i)=>'<option value="'+i+'"'+(String(i)===verdict?' selected':'')+'>'+attr(x)+'</option>').join('')+
      '</select></label>'+button('submit','File in notebook',true));
  }
  function write(id,title,lines,active){
    return '<div class="ink-check written-work" data-work="'+id+'"'+(active===id?' data-writing="true"':'')+'><div class="work-caption"><small>'+title+'</small>'+
      '</div><ol class="ink-lines">'+
      lines.map(([name,math],i)=>'<li><span class="ink-line-number" aria-hidden="true">'+(i+1)+'.</span><div><strong>'+name+'</strong>'+
        math.split('<br>').map(line=>'<div class="ink-math">'+line+'</div>').join('')+'</div></li>').join('')+
      '</ol></div>';
  }
  function rateSteps(half,age){
    const k=prediction.toRate(half), {a,b}=prediction.split(k,0,age);
    return [
      ['Find the rate constant','k = ln(2) ÷ '+half+' ≈ '+n(k)],
      ['Put the age into the rate law','[A] = 1 × exp(−('+n(k)+' × '+age+')) ≈ <b>'+n(a)+'</b>'],
      ['Account for the A that reacted','[B] = 1 − '+n(a)+' ≈ <b>'+n(b)+'</b>']
    ];
  }
  function branchSteps(){
    const [[kb,kd],[kb2]]=prediction.routeCases, t=prediction.exampleTime, [a,b]=prediction.answer(), k=kb+kd;
    return [
      ['Add both routes out of A','k<sub>total</sub> = '+kb.toFixed(2)+' + '+kd.toFixed(2)+' = '+k.toFixed(2)+' in both schemes'],
      ['Find how much A reacts','A consumed = 1 − exp(−'+k.toFixed(2)+' × '+t+') ≈ '+n(a.used)],
      ['Give B only its share','[B]<sub>I</sub> = '+n(a.used)+' × ('+kb.toFixed(2)+' ÷ '+k.toFixed(2)+') ≈ <b>'+n(a.b)+'</b><br>'+
        '[B]<sub>II</sub> = '+n(b.used)+' × ('+kb2.toFixed(2)+' ÷ '+k.toFixed(2)+') ≈ <b>'+n(b.b)+'</b>']
    ];
  }
  function rate(d,draft,choices,guided,writing){
    const params=pair(dropdown('Half-life t½','half',prediction.halfTimes,draft.half??d.half),dropdown('Target age t','age',prediction.sampleTimes,draft.age??d.age));
    const calc=d.calculated?write('rate','RATE LAW · MODEL VALUES, NOT MEASUREMENTS',rateSteps(d.half,d.age),writing):'';
    const rates='<div class="ink-diagrams">'+
      [['I','0.45','0.15'],['II','0.15','0.45']].map(([id,b,c])=>'<div><span>SCHEME '+id+'</span><p>A <sup>'+b+'</sup> → B<br>A <sup>'+c+'</sup> → D</p></div>').join('')+'</div>';
    const branches=d.calculated?block('02','Same loss of A, different routes',
      '<p>Start again at [A]₀ = 1. Both schemes consume A, but some of that A becomes D.</p>'+rates+
      button('work-routes',d.routesWorked?'Write both yields again':'Work out both B yields',true)+
      (d.routesWorked?write('routes','TWO BRANCHES · COMPARE AT t = 2',branchSteps(),writing):'')):'';
    return block('01','Follow a closed A → B model','<p>Start at [A]₀ = 1 and [B]₀ = 0. Choose a half-life and an age; the sheet works the arithmetic.</p>'+
      params+button('work',d.calculated?'Work it out again':'Work out A and B',true)+calc)+branches+finish(choices,draft.verdict,d.routesWorked);
  }
  function audit(readings,index){
    const data=readings.slice(0,index+1), reading=data.at(-1);
    if(!reading||index<0)return null;
    const before=seq.posterior(data.slice(0,-1)),after=seq.posterior(data),sd=Math.sqrt(seq.sigma**2+before.variance);
    const rows=before.stats.map((prior,i)=>{
      const {h}=prior, expected=seq.expected(h,reading.t), mean=expected+prior.b;
      return {model:h.model,rate:h.k,expected,mean,offset:prior.b,prior:prior.w,like:Math.exp(-.5*((reading.y-mean)/sd)**2),posterior:after.stats[i].w};
    });
    return {rows,sd,before:before.pI,after:after.pI,weightSum:rows.reduce((a,r)=>a+r.prior*r.like,0)};
  }
  function posteriorSteps(reading,expected){
    const row=expected.rows[0], rival=expected.rows[1], z=(reading.y-row.mean)/expected.sd, w=row.prior*row.like;
    const sign=row.offset<0?'−':'+';const odds=x=>x.toPrecision(3);
    return [
      ['Predict the reading for Model I, k = 0.24','Forecast '+n(row.expected)+' '+sign+' '+n(Math.abs(row.offset))+' shared-offset estimate ≈ '+n(row.mean)],
      ['Score the gap','z = ('+n(reading.y)+' − '+n(row.mean)+') ÷ '+n(expected.sd)+' ≈ '+z.toFixed(2)+'<br>Relative likelihood = exp(−z² / 2) ≈ '+odds(row.like)],
      ['Multiply and normalize','Weight = '+odds(row.prior)+' × '+odds(row.like)+' ≈ '+odds(w)+'<br>Divide by '+odds(expected.weightSum)+' (sum of all four weights) ≈ '+pct(row.posterior)],
      ['Add Model I’s two rates','P(Model I) = '+pct(row.posterior)+' + '+pct(rival.posterior)+' ≈ <b>'+pct(expected.after)+'</b><br>Model I was '+pct(expected.before)+' · Model II is now <b>'+pct(1-expected.after)+'</b>']
    ];
  }
  function posterior(d,draft,choices,guided,index,revealed,writing){
    const i=Math.max(0,Math.min(index<0?d.readings.length-1:index,d.readings.length-1)), reading=d.readings[i];
    const slips=names.map((name,j)=>{
      const row=d.readings[j],selected=row&&j===i;
      return '<button type="button" class="reading-slip" data-desk="'+(row?'slip-'+j:'pull-'+j)+'"'+(selected?' aria-pressed="true"':row?' aria-pressed="false"':'')+
        (!row&&j!==d.readings.length?' disabled':'')+'><span>'+String(j+1).padStart(2,'0')+' / '+name+'</span><strong>'+
        (row?n(row.y)+' a.u.':j===d.readings.length?'Turn over slip':'Still face down')+'</strong><small>'+(j===2?'Standard':'Held at t = 6')+'</small></button>';
    }).join('');
    let work='';
    if(reading){
      const ready=revealed.has(i), expected=ready?audit(d.readings,i):null;
      work=block('0'+(i+1),'Work the '+names[i].toLowerCase(),'<p>'+goals[i]+'</p>'+
        (guided?'<p class="ink-aside">Watch one candidate worked out in ink, then compare the four weights.</p>':'')+
        button('audit',ready?'Write the update again':'Work out the probability update',true)+
        (ready?write('audit-'+i,'WORKED EXAMPLE · VALUES ARE ROUNDED',posteriorSteps(reading,expected),writing)+
          '<details class="paper-ledger"><summary>Compare all four candidates</summary><div class="ink-table-scroll"><table><caption>One update · four candidates</caption><thead><tr><th scope="col">Model · k</th><th scope="col">Raw forecast</th><th scope="col">Offset-adjusted</th><th scope="col">Prior</th><th scope="col">Likelihood*</th><th scope="col">Posterior</th></tr></thead><tbody>'+
          expected.rows.map(row=>'<tr><th scope="row">'+(row.model===0?'I':'II')+' · '+row.rate.toFixed(2)+'</th><td>'+n(row.expected)+'</td><td>'+n(row.mean)+'</td><td>'+pct(row.prior)+'</td><td>'+row.like.toPrecision(3)+'</td><td>'+pct(row.posterior)+'</td></tr>').join('')+
          '</tbody></table></div><p class="ink-aside">* Relative likelihood. For each candidate, the earlier slips tell us what offset to expect before scoring this one.</p></details>':''));
    }
    return '<p>Three readings from <strong>one simulated run</strong>. The first two use the same A sample after a B pulse at t = 5. The standard uses the same instrument.</p>'+
      '<div class="reading-slips" aria-label="Evidence slips">'+slips+'</div>'+work+finish(choices,draft.verdict,d.readings.length===3);
  }
  return {supports:day=>day===2||day===5,rate,posterior,audit,rateSteps,branchSteps,posteriorSteps};
})();
if(typeof module!=='undefined')module.exports=DeskSheets;
