'use strict';
const PigmentBook=(()=>{
  function plot(series,led){
    const colors=['#424797','#b3801e','#1a786b','#8c426c','#713931','#394935'];
    const last=[...new Map(series.filter(e=>!!e.led===led).map(e=>[e.label==='Standard'?'S'+(e.level+1):e.label,e])).entries()];
    if(!last.length)return '';
    return '<h4>'+(led?'Emission · 100 ms':'Absorption')+'</h4><svg class="clock-plot" viewBox="0 0 310 145" role="img" aria-label="Latest spectra">'+
      '<path d="M34 8V120H303" fill="none" stroke="#857a88"/><g font-size="11" fill="#53415f"><text x="0" y="15">'+(led?'1200':'2 AU')+'</text><text x="25" y="135">380</text><text x="119" y="135">Wavelength / nm</text><text x="280" y="135">750</text></g>'+
      last.map(([,e],i)=>'<polyline fill="none" stroke="'+colors[i%6]+'" stroke-width="1.8" points="'+e.points.map(([x,y])=>[34+(x-380)*.72,120-Math.max(0,y)*(led?.09:54)].join(',')).join(' ')+'"/>').join('')+'</svg>'+
      last.map(([k],i)=>'<b style="color:'+colors[i%6]+'">'+k+' </b>').join('');
  }
  function readings(r){
    const last=r.spectra.findLast(e=>e.led&&e.label==='Extract');
    const ppm=Pigments.curve(r);
    const stock=r.spectra.findLast(e=>e.label==='Standard'&&!e.led&&e.level===0);
    const series=Pigments.levels.map((c,i)=>r.spectra.findLast(e=>e.label==='Standard'&&e.level===i&&e.led));
    const calibration=series.every(e=>e&&e.led===series[0].led&&e.matched&&!e.saturated)?
      '<h4>Serial dilution · '+series[0].led+' nm excitation</h4><svg class="clock-plot" viewBox="0 0 310 145" role="img" aria-label="Emission at 676 nm versus nominal standard concentration">'+
      '<path d="M34 8V120H303" fill="none" stroke="#857a88"/><g font-size="11" fill="#48334a"><text x="0" y="15">a.u.</text><text x="23" y="135">0</text><text x="125" y="135">Plan / ppm</text><text x="294" y="135">6</text></g>'+
      series.map((e,i)=>'<circle cx="'+(34+44*Pigments.levels[i])+'" cy="'+(120-100*e.intensity/Math.max(...series.map(x=>x.intensity),1))+'" r="4" fill="#18685a"/>').join('')+'</svg>':'';
    return '<h3>Leaf pigments</h3><p>Simulated · Latest curves per solution. Ex is the incident LED. Peak is an observed wavelength. The intensity column compares emission at 676 nm.</p>'+
      plot(r.spectra,false)+(stock?'<p>Stock · A(405) '+Math.min(2,stock.a405).toFixed(3)+' · A(500) '+Math.min(2,stock.a500).toFixed(3)+' AU</p>':'')+plot(r.spectra,true)+calibration+
      '<table class="fe-table"><tr><th>Cell</th><th>Ex</th><th>Peak / nm</th><th>AU or a.u.</th></tr>'+
      r.spectra.map(e=>'<tr><td>'+(e.label==='Standard'?'S'+(e.level+1):e.label)+'</td><td>'+(e.led||'Abs')+'</td><td>'+e.nm+'</td><td>'+(e.saturated?'≥ ':'')+(e.led?e.intensity.toFixed(1):e.value.toFixed(3))+'</td></tr>').join('')+'</table>'+
      (last?'<p>'+(ppm==null?'No interpolation · Check blanks, LED, serial standards and detector range.':'Chl a equivalent in the cell · '+ppm.toFixed(2)+' ppm, interpolated at 676 nm. Other pigments can bias the estimate.')+'</p>':'')+
      '<h4>Mass on balance</h4><p>'+(r.weighings.map(g=>g.toFixed(4)+' g').join(' · ')||'—')+'</p>'+
      r.plates.map(p=>'<h4>Silica · '+p.spots+' applications</h4><p>Front from origin '+(p.mark?(p.mark-1).toFixed(2)+' cm':'not recorded')+'</p>'+
        p.bands.map(b=>'<p><b style="border-left:8px solid '+b.color+'"> '+b.name+'</b> · '+b.cm.toFixed(2)+' cm'+(p.mark>1?' · Rf '+(b.cm/(p.mark-1)).toFixed(2):'')+'</p>').join('')).join('')+
      '<p style="white-space:pre-wrap;overflow-wrap:anywhere">'+r.notes.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</p>';
  }
  const comparison=r=>'<h3>Preparation comparison</h3><p>Illustrative bands · ±6% for standards and ±0.5 mL for extraction. Red circles refer to recorded preparation differences.</p><table class="fe-table"><tr><th>Step</th><th>Plan</th><th>Observed</th></tr>'+
    Pigments.comparison(r).map(e=>'<tr><td>'+(e.bad?'<span class="clock-miss">Check '+e.name+'</span>':e.name)+'</td><td>'+e.goal+'</td><td>'+e.actual+'</td></tr>').join('')+'</table>';
  return {readings,comparison};
})();
