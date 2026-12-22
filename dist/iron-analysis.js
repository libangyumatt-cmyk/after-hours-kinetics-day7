'use strict';
// Read-only notebook. Inputs are displayed instrument readings and the
// published-in-app recipe, never the simulation's hidden sample composition.
const IronAnalysis=(()=>{
  const Fe=typeof module==='undefined'?IronLab:require('./iron-lab.js');
  const finite=Number.isFinite;
  const rounded=(x,d)=>finite(x)?Number(x.toFixed(d)):null;
  const fmt=(x,d=3)=>finite(x)?x.toFixed(d):'—';
  const mean=a=>a.reduce((sum,x)=>sum+x,0)/a.length;
  const stock=1000*.963/(428.06*.050);
  const shortlist=[
    {Li:6.94,Na:22.990,K:39.098,Rb:85.468,Ag:107.87,Cs:132.91},
    {Mg:24.305,Ca:40.078,Mn:54.938,Co:58.933,Ni:58.693,Cu:63.546,Zn:65.38,Sr:87.62,Cd:112.41,Ba:137.33},
    {Al:26.982,Sc:44.956,Cr:51.996,Fe:55.845,Ga:69.723,Y:88.906,In:114.82,La:138.91}
  ];
  const names={
    Li:'Lithium',Na:'Sodium',K:'Potassium',Rb:'Rubidium',Ag:'Silver',Cs:'Cesium',
    Mg:'Magnesium',Ca:'Calcium',Mn:'Manganese',Co:'Cobalt',Ni:'Nickel',Cu:'Copper',Zn:'Zinc',Sr:'Strontium',Cd:'Cadmium',Ba:'Barium',
    Al:'Aluminum',Sc:'Scandium',Cr:'Chromium',Fe:'Iron',Ga:'Gallium',Y:'Yttrium',In:'Indium',La:'Lanthanum'
  };
  // Compare mass per unit charge across valences. The relaxed screen
  // supports discussion only, never a pass, stamp or quantitative result.
  function rankIons(eq){
    return shortlist.flatMap((ions,i)=>Object.entries(ions).map(([symbol,m])=>{
      const expected=m/(i+1);
      const label=names[symbol]+' ('+symbol+['⁺','²⁺','³⁺'][i]+')';
      return {symbol,label,name:names[symbol],expected,error:Math.abs(eq/expected-1)};
    })).sort((a,b)=>a.error-b.error);
  }
  function candidates(eq){
    return shortlist.map((ions,i)=>{
      const mass=eq*(i+1);
      return {z:i+1,mass,matches:Object.keys(ions).filter(k=>Math.abs(mass/ions[k]-1)<=.015)};
    });
  }
  function fit(points){
    const x=mean(points.map(p=>p.c)),y=mean(points.map(p=>p.a));
    const xx=mean(points.map(p=>(p.c-x)**2)),yy=mean(points.map(p=>(p.a-y)**2));
    if(!xx||!yy)return null;
    const m=mean(points.map(p=>(p.c-x)*(p.a-y)))/xx,b=y-m*x;
    const errors=points.map(p=>Math.abs(p.a-m*p.c-b));
    const r2=1-mean(errors.map(e=>e*e))/yy;
    const eps=mean(points.map(p=>p.e));
    const sd=Math.sqrt(points.reduce((sum,p)=>sum+(p.e-eps)**2,0)/(points.length-1));
    return {m,b,r2,eps,sd,good:m>0&&r2>=.995&&Math.max(...errors)<=.015};
  }
  function analyse(r){
    const {standards,unknown:u}=Fe.series(r),w=r.weights,labels=Fe.assignments({...r,readings:standards});
    const optical=Fe.opticalMass(r,u);
    const notes=[],needed=[],d={notes,needed,points:[],optical,mass:rounded(optical?.mass,4)};
    // Use one measured maximum throughout, not a different peak for each sample.
    const reference=standards.find(p=>labels.get(p)?.name==='S5');
    const nm=d.nm=reference?.wavelength;
    const absorbance=p=>finite(nm)?rounded(p?.points?.find(([x])=>x===nm)?.[1]??(p?.wavelength===nm?p.value:null),3):null;
    const all=[...standards,...(u?[u]:[])];
    const versions=new Set([r.version,...all.map(p=>p.version),...(finite(w.dry)?[w.version]:[])].map(v=>v??1));
    const legacy=versions.has(1),mixed=versions.size>1||(!legacy&&!versions.has(Fe.version));
    if(mixed)needed.push('A single sample model. Legacy and current measurements cannot be combined.');
    else if(legacy)notes.push('Legacy model. Optical and drying parameters were independent. Any match is only a numerical resemblance.');
    if(optical?.legacy)notes.push('The recorded transfer replaces an unavailable B03 net reading for this estimate.');
    if(all.some(p=>!finite(p.blank?.a)||Fe.issues(p).includes('Blank')))
      notes.push('Blank absent, mismatched or absorbing. A baseline offset can bias the unknown.');
    if(all.some(p=>p.alcohol||p.mixed||!p.prep?.clear||!p.prep?.weighed))
      notes.push('Sample preparation is mixed, incomplete or unverified.');
    for(const row of standards){
      const tag=labels.get(row),a=absorbance(row);
      if(!tag||!finite(a))continue;
      const c=stock*tag.portion/10000;
      d.points.push({name:tag.name,q:tag.portion,c,a,e:a*1000/c});
    }
    d.points.sort((a,b)=>a.c-b.c);
    const stocks=new Set(standards.map(p=>p.prep.stock.batch));
    const missing=['S1','S2','S3','S4','S5'].filter(name=>![...labels.values()].some(label=>label.name===name));
    if(missing.length)needed.push('Distinct standard scans for '+missing.join(', ')+'.');
    else if(stocks.size!==1||stocks.has(undefined))needed.push('A single recorded stock shared by S1–S5.');
    else if(d.points.length!==5)needed.push('All five absorbances at the S5 peak wavelength.');
    else{
      const f=d.fit=fit(d.points);
      if(!(f?.m>0&&f.r2>=.90))needed.push('A positive calibration with a usable trend (R² ≥ 0.90 for a rough comparison).');
      else if(!f.good)notes.push('Scattered calibration. The estimate is qualitative only.');
      if(u){
        const a=d.a=absorbance(u);
        if(!finite(a))needed.push('Unknown absorbance at the S5 peak.');
        else if(f?.m>0){
          const c=(a-f.b)/f.m;
          const signals=d.points.map(p=>p.a);
          const outside=c<d.points[0].c||c>d.points[4].c||a<Math.min(...signals)||a>Math.max(...signals);
          if(!(c>0&&a>0))needed.push('A positive unknown signal above the fitted baseline.');
          else if(f.r2>=.90)d.estimate=c;
          if(outside)notes.unshift('Outside the calibration range. Extrapolated ranking only, no quantitative result.');
          else if(f.good&&d.estimate){
            d.c=c;d.moles=c*.050/1000;
            if(d.mass>0)d.complex=100*d.moles*Fe.complexMass/d.mass;
          }
        }
      }
    }
    if(!u)needed.push('Unknown spectrum.');
    else if(!(d.mass>0))needed.push('Net B03 mass of the optical portion. No nominal mass substituted.');
    const g=d.gross=[w.empty,w.loaded,w.dry].map(x=>rounded(x,4));
    if(g.every(finite)){
      const [empty,loaded,dry]=g;
      if(loaded>empty&&loaded>=dry&&dry>empty)d.water=100*(loaded-dry)/(loaded-empty);
      else needed.push('Consistent vial readings. The recorded gross masses are physically incompatible.');
      const early=Fe.early(w);
      if(early.oven)notes.push('Early oven removal. Retained water lowers apparent loss.');
      if(early.cooler)notes.push('Warm weighing. Cooling incomplete, no thermal correction applied.');
      if(!finite(w.exposure?.oven)||!finite(w.exposure?.cooler))notes.push('Exposure history incomplete.');
    }else needed.push('Vial weighings not yet recorded · '+['empty','with solid','final'].filter((_,i)=>!finite(g[i])).join(', ')+'.');
    const result=Fe.result(r);
    if(result){
      // Use preparation evidence solely to qualify the inference,
      // never to back-calculate an ideal concentration or manufacture a fit.
      const mismatch=standards.some(p=>{
        const {stock,portion}=p.prep;
        return !(Math.abs(stock.grams-.963)<=.001&&Math.abs(stock.ml-50)<=.2&&
          Math.abs(portion-labels.get(p)?.portion)<=2);
      });
      if(!result.pass||mismatch)notes.push('Check Comparison. The method or assumed recipe may not describe this run.');
    }
    if(!needed.length&&d.estimate&&d.mass>0&&finite(d.water)){
      // Never feed a rough estimate back into the plotted projection,
      // measured composition, calibration, or experiment assessment.
      const n=d.estimate*.050/1000;
      const remaining=d.mass*(1-d.water/100)-n*Fe.complexMass;
      if(!(remaining>0))needed.push('A positive counterion mass. The measured fractions leave none.');
      else{
        d.equivalent=remaining/(3*n);
        if(finite(d.complex)&&!legacy)d.rest=100*remaining/d.mass;
        d.candidates=candidates(d.equivalent);
        const sorted=rankIons(d.equivalent);
        const matches=d.candidates.flatMap(p=>p.matches);
        if(matches.length>1)notes.push('Several candidates fit the same charge balance. Identity unresolved.');
        if(!matches.length)notes.push('Outside the ±1.5% comparison band.');
        if(sorted[0].error<=.08){
          d.lead=sorted[0];
          if(sorted[1].error-sorted[0].error<.005)d.alternative=sorted[1];
          if(!notes.length&&!d.alternative)d.match=d.lead.symbol;
        }else notes.push('Even the nearest listed ion differs by more than 8%.');
      }
    }
    return d;
  }
  function graph(d){
    const {m,b}=d.fit;
    const high=d.points.at(-1).c*1.07;
    const values=[0,b,b+m*high,...d.points.map(p=>p.a)];
    const lo=Math.min(...values),hi=Math.max(...values);
    const x=n=>40+252*n/high,y=n=>146-128*(n-lo)/(hi-lo);
    const ticks=[0,1,2,3,4].map(i=>{
      const a=lo+(hi-lo)*i/4,c=high*i/4;
      return '<text x="36" y="'+(y(a)+4)+'" text-anchor="end">'+fmt(a,2)+'</text><text x="'+x(c)+'" y="162" text-anchor="middle">'+fmt(c,1)+'</text>';
    }).join('');
    const projection=d.c?'<path stroke="#865338" stroke-dasharray="4 3" fill="none" d="M40 '+y(d.a)+' H'+x(d.c)+' V146"/><circle cx="'+x(d.c)+'" cy="'+y(d.a)+'" r="5" stroke="#865338" fill="none"/>':'';
    return '<figure><figcaption>Standards · free-intercept fit</figcaption><svg viewBox="0 0 310 187" role="img" aria-label="Five standard absorbances versus planned concentration'+(d.c?', dashed projection of the unknown to '+fmt(d.c)+' millimolar':'')+'">'+
      '<text x="4" y="12">AU</text><text x="136" y="181">C (mM)</text><path d="M40 18 V146 H292" stroke="#796d7d" fill="none"/>'+ticks+
      '<path d="M40 '+y(b)+' L292 '+y(b+m*high)+'" stroke="#754984" stroke-width="1.7"/>'+
      d.points.map(p=>'<circle r="3.8" fill="#286c66" cx="'+x(p.c)+'" cy="'+y(p.a)+'"/>').join('')+projection+'</svg></figure>';
  }
  function resultLine(d){
    const box=(heading,body)=>'<section class="fe-ion"><b>'+heading+'</b><p>'+body+'</p></section>';
    if(d.needed.length)return box('Counterion unresolved','Missing or incompatible inputs · '+d.needed.join(' '));
    if(!d.lead)return box('No plausible counterion match','Estimated '+fmt(d.equivalent,2)+' g per mol of charge. Even the closest ion on the list falls outside the rough comparison band.');
    const lead=d.lead;
    const reason=d.alternative?'Nearly tied with '+d.alternative.label+'. ':'';
    const caution=d.match?'Closest match among the listed ions.':reason+d.notes.slice(0,2).join(' ');
    return box((d.match?'Most likely counterion':'Tentative best match')+' · '+lead.label,
      'Per mole of charge · '+fmt(d.equivalent,2)+' g inferred vs '+fmt(lead.expected,2)+' g for '+lead.name.toLowerCase()+'. '+caution);
  }
  function page(r){
    const d=analyse(r),f=d.fit,p=d.points[0],g=d.gross;
    let html='<h3>Iron salt · Analysis</h3>'+resultLine(d)+'<p>Simulated · Latest reading per preparation. Concentrations assume the planned volumes and stock mass in Method. B03 masses and VIS readings use instrument precision.</p>';
    html+='<div class="vis-spread"><div><h4>Calibration inputs</h4><p>Stock · 0.9630 g ÷ 428.06 g/mol in 50.00 mL = '+fmt(stock,2)+' mM. Each aliquot is diluted to 10.00 mL.</p>';
    if(p){
      html+='<table class="fe-table"><thead><tr><th>ID</th><th>µL</th><th>mM</th><th>AU</th><th>cm</th><th>ε app</th></tr></thead><tbody>'+
        d.points.map(t=>'<tr><th>'+t.name+'</th><td>'+t.q+'</td><td>'+fmt(t.c)+'</td><td>'+fmt(t.a)+'</td><td>1</td><td>'+fmt(t.e,1)+'</td></tr>').join('')+'</tbody></table>'+
        '<p>S5 maximum · '+d.nm+' nm for every reading. '+p.name+' concentration = '+fmt(stock,2)+' × '+p.q+'/10,000 = '+fmt(p.c)+' mM.</p>'+
        '<p>Apparent ε = A/(ℓC). For '+p.name+', '+fmt(p.a)+' ÷ (1 cm × '+fmt(p.c/1000,6)+' M) = '+fmt(p.e,1)+' L mol⁻¹ cm⁻¹.</p>';
    }
    if(f)html+='<p>Mean '+fmt(f.eps,1)+' · sample SD '+fmt(f.sd,1)+' (n = 5, divisor 4). Slope × 1000/ℓ = '+fmt(f.m*1000,1)+' L mol⁻¹ cm⁻¹. Unlike individual ratios, the slope allows a baseline offset.</p>';
    html+='</div><div>';
    if(f)html+=graph(d)+'<p><b>A = '+fmt(f.m,5)+' C '+(f.b<0?'−':'+')+' '+fmt(Math.abs(f.b),5)+'</b> · R² '+(f.r2>.99999&&f.r2<1?'&gt; 0.99999':fmt(f.r2,5))+'. A in AU, C in mM. Least squares on standards alone, '+fmt(p.c)+'–'+fmt(d.points[4].c)+' mM.</p>'+
      '<p>The '+(Math.abs(f.b)<.0005?'near-zero':f.b>0?'positive':'negative')+' intercept '+(Math.abs(f.b)<.0005?'is within rounding scale.':f.b>0?'could reflect extra absorption in samples.':'could reflect excess subtraction by the blank.')+' Dilution and reading errors can also shift it.</p>';
    html+='<h4>Sample 01 · Optical solution</h4><p>'+(d.optical?.label||'B03 net')+' · '+(d.mass?fmt(d.mass,4)+' g':'Not recorded')+' · planned final volume 50.00 mL.</p>';
    if(d.c)html+='<p>Dashed projection · '+fmt(d.a)+' AU → ≈ '+fmt(d.c,2)+' mM. By substitution, C = ('+fmt(d.a)+' − ('+fmt(f.b,5)+')) / '+fmt(f.m,5)+' = '+fmt(d.c)+' mM.</p>'+
      '<p>'+fmt(d.c)+' mmol/L × 0.05000 L = '+fmt(d.moles*1000,5)+' mmol = '+fmt(d.moles,8)+' mol of [Fe(C₂O₄)₃]³⁻.</p>';
    if(d.complex)html+='<p>Complex · '+fmt(d.moles,8)+' mol × '+Fe.complexMass.toFixed(3)+' g/mol ÷ '+fmt(d.mass,4)+' g × 100 = <b>'+fmt(d.complex,2)+'%</b>.</p>';
    html+='</div></div><h4>Sample 01 · Water by mass loss</h4>';
    if(finite(d.water))html+='<p>Apparent water · ('+fmt(g[1],4)+' − '+fmt(g[2],4)+') / ('+fmt(g[1],4)+' − '+fmt(g[0],4)+') × 100 = <b>'+fmt(d.water,2)+'%</b>. Gross masses in g. Assumes only water was lost from a representative second portion.</p>';
    if(d.rest)html+='<h4>Charge balance</h4><p>Counterion by difference · 100 − '+fmt(d.complex,2)+' − '+fmt(d.water,2)+' ≈ '+fmt(d.rest,2)+'%. Assuming one complex and no other components, '+fmt(d.mass,4)+' g × '+fmt(d.rest/100,5)+' / (3 × '+fmt(d.moles,8)+' mol) = '+fmt(d.equivalent,2)+' g per mol of positive charge.</p>';
    if(d.notes.length)html+='<h4>Interpretation limited</h4><ul>'+d.notes.map(n=>'<li>'+n+'</li>').join('')+'</ul>';
    if(d.candidates)html+='<p>Multiply by the ion charge to estimate atomic mass. '+d.candidates.map(t=>'+'+t.z+' → '+fmt(t.mass,2)).join(' · ')+' g/mol.</p>'+
      '<details><summary>Compare possible monatomic ions</summary><p>Ranked by relative difference in mass per charge. The illustrative match band is ±1.5%. A tentative lead may differ by up to 8%. These are screening choices, not identification tests.</p>'+
      d.candidates.map(t=>'<p>+'+t.z+' · '+Object.entries(shortlist[t.z-1]).map(([k,v])=>k+' '+fmt(v,2)).join(', ')+'</p>').join('')+
      (d.match?'<p><b>'+d.match+'</b> is consistent within this list. Other ions or mixtures cannot be excluded.</p>':'')+'</details>';
    return html+'<p>Screen for interpretation only · positive slope, R² ≥ 0.995, maximum residual ≤ 0.015 AU and an unknown inside both measured ranges. These checks cannot detect every systematic error.</p>';
  }
  return {analyse,page,candidates,graph};
})();
if(typeof module!=='undefined')module.exports=IronAnalysis;
