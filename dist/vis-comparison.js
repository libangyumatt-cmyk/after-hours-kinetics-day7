'use strict';
// A notebook view only. Comparison markers never participate in assessment.
const VisComparison=(()=>{
  const V=typeof module==='undefined'?VisCore:require('./vis-core.js');
  const nominal=V.spectrum({blank:true,blankC:0,inserted:true,cell:{dissolved:.005,volume:100000}});
  const finite=Number.isFinite;
  function compare(points){
    const readings=new Map();
    for(const p of Array.isArray(points)?points:[]){
      if(Array.isArray(p)&&finite(p[0])&&finite(p[1]))readings.set(p[0],p[1]);
    }
    const data=[];
    let maximum=null;
    for(const {nm,value:reference} of nominal.points){
      const value=readings.get(nm);
      if(value===undefined)continue;
      const d={nm,value,reference,delta:Math.abs(value-reference)};
      data.push(d);
      if(!maximum||d.delta>maximum.delta)maximum=d;
    }
    return {data,maximum};
  }
  const fmt=n=>Number(n.toFixed(3));
  function plot({data,maximum}){
    const values=data.map(p=>p.value);
    const low=Math.floor(Math.min(0,...values)*2)/2,high=Math.ceil(Math.max(1,...values)*2)/2;
    const x=n=>42+(n-380)*.91,y=v=>154-132*(v-low)/(high-low);
    const xy=p=>x(p.nm).toFixed(2)+' '+y(p.value).toFixed(2);
    function path(series){
      return series.map((p,i)=>(i&&series[i-1].nm+1===p.nm?'L':'M')+xy(p)).join('');
    }
    const magnitude=maximum&&maximum.delta>0&&maximum.delta<.001?'&lt;0.001':maximum?.delta.toFixed(3);
    const headline=maximum?'Max |ΔA| '+magnitude+' AU at '+maximum.nm+' nm':'Scan trace not recorded';
    return '<figure><figcaption>'+(maximum?'<span>This scan</span>':'')+'<span class="vis-ref">Simulated reference</span></figcaption>'+
      '<svg role="img" aria-label="Absorbance from 380 to 700 nm. '+headline+'" viewBox="0 0 352 199">'+
      '<text x="4" y="13">A (AU)</text>'+
      [low,(low+high)/2,high].map(v=>'<path d="M42 '+y(v)+'h292" stroke="#907c844d"/><text text-anchor="end" x="36" y="'+(y(v)+4)+'">'+fmt(v)+'</text>').join('')+
      '<path d="M42 22V154H334" stroke="#897485" fill="none"/>'+
      [380,460,540,620,700].map(n=>'<text x="'+x(n)+'" y="171" text-anchor="middle">'+n+'</text>').join('')+
      '<text x="188" y="193" text-anchor="middle">Wavelength (nm)</text>'+
      '<g fill="none" stroke-width="2.5"><path stroke="#644181" d="'+path(data)+'"/>'+
      '<path stroke="#286c66" stroke-dasharray="6 4" d="'+path(nominal.points)+'"/>'+
      '</g></svg><p class="vis-difference">'+headline+'</p>'+
      '</figure>';
  }
  function page(result){
    const s=result.scan,comparison=compare(s?.points);
    // Older files saved a peak height but no wavelength series or film data.
    // Never reconstruct a supposed observation from the nominal band shape.
    const grams=s?s.grams:result.grams,ml=s?s.ml:result.ml;
    const missing='Not recorded';
    const row=(name,value,reason='')=>'<div'+(reason?' class="vis-deviation"':'')+'><dt>'+name+'</dt><dd>'+value+'</dd>'+
      (reason?'<dd class="vis-reason">'+reason+'</dd>':'')+'</div>';
    // Evaluate only recorded operations. Neither a grade nor a difference
    // between curves identifies which preparation step varied.
    const blank=s?.blank,film=s?.film,checks=V.preparationChecks(grams,ml);
    const weighed=finite(grams)&&grams>0,filled=finite(ml)&&ml>0;
    const blankNotes=[];
    // An unmatched solvent is rejected before a blank is saved. An accepted
    // blank can still have the wrong volume or measurable curcumin carryover.
    if(finite(blank?.ul)&&blank.ul!==V.blankUl)blankNotes.push('Target '+V.blankUl+' µL');
    if(finite(blank?.baseline)&&fmt(blank.baseline)>0)blankNotes.push('Curcumin present in blank');
    const wet=s?.rinses===0&&finite(film?.ul)&&fmt(film.ul)>0;
    return '<h3>Absorbance comparison</h3><div class="vis-spread">'+plot(comparison)+
      '<aside><h4>Preparation steps</h4><dl>'+
      (!comparison.maximum&&finite(result.absorbance)?row('Saved peak',result.absorbance.toFixed(3)+' AU'):'')+
      row('Weighing',weighed?(grams*1000).toFixed(1)+' mg':missing,weighed&&!checks.mass?'Target 5.0 ± 0.5 mg':'')+
      row('Final volume',filled?ml.toFixed(3)+' mL':missing,filled&&!checks.volume?'Target 100.00 ± 0.20 mL':'')+
      row('Blank',finite(blank?.ul)?'50% ethanol · '+fmt(blank.ul)+' µL':missing,blankNotes.join(' · '))+
      (finite(blank?.baseline)?row('Blank curcumin',fmt(blank.baseline)+' mg/L'):'')+
      row('Sample rinses',Number.isInteger(s?.rinses)?s.rinses:missing,wet?fmt(film.ul)+' µL of film carried over without a rinse':'')+
      row('Cuvette film',finite(film?.ul)?fmt(film.ul)+' µL':missing)+
      (finite(film?.grams)?row('Curcumin in film',fmt(film.grams*1e6)+' µg'):'')+
      '</dl><p>Simulated reference · 5.0 mg in 100.00 mL of 50% ethanol, with a clean solvent blank.</p></aside></div>';
  }
  return {compare,page};
})();
if(typeof module!=='undefined')module.exports=VisComparison;
