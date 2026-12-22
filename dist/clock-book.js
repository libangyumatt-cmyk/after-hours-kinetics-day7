'use strict';
const ClockBook=(()=>{
  const inks=['#6b4c96','#a74a24','#12695b'];
  function chart(scans){
    const recent=['Initial','Iodine','Reduced'].map(label=>scans.findLast(e=>e.label===label&&e.led===405));
    if(!recent.some(Boolean))return '';
    return '<svg class="clock-plot" viewBox="0 0 310 154" role="img" aria-label="Latest 405 nm emission spectra by stage">'+
      '<path d="M29 8V130H303" fill="none" stroke="#786d84"/><g font-size="11" fill="#48334a"><text x="1" y="14">1.2k</text><text x="5" y="67">a.u.</text><text x="16" y="130">0</text><text x="21" y="146">420</text><text x="130" y="146">Emission / nm</text><text x="280" y="146">670</text></g>'+
      recent.map((e,i)=>e?'<polyline fill="none" stroke="'+inks[i]+'" stroke-width="2" stroke-dasharray="'+['none','4 3','8 4'][i]+'" points="'+e.points.map(([x,y])=>[29+(x-420)*1.08,130-y/10].join(',')).join(' ')+'"/>':'').join('')+'</svg>'+
      recent.map((e,i)=>e?'<span style="color:'+inks[i]+'">'+e.label+' '+['—','··','– –'][i]+' </span>':'').join('');
  }
  function readings(r){
    const list=r.records.map(e=>'<li>'+e.part+' · '+e.label+(e.interval?' · between '+e.interval.map(t=>t.toFixed(1)).join(' and ')+' s':e.seconds?' · '+e.seconds.toFixed(1)+' s':'')+(e.uv?e.uv===1?' · long UV':' · short UV':'')+'</li>').join('');
    return '<h3>Clock Reaction</h3><p>Simulated · Cycle periods and induction intervals in lab seconds. Timing begins on mixing.</p><ul>'+list+'</ul>'+
      '<h4>Emission · DI blanks '+r.blanks.length+'</h4>'+chart(r.spectra)+
      '<table class="fe-table"><thead><tr><th>Stage</th><th>Ex / nm</th><th>Peak / nm</th><th>a.u.</th></tr></thead><tbody>'+
      r.spectra.map(e=>'<tr><td>'+e.label+'</td><td>'+e.led+'</td><td>'+(e.height?452:'—')+'</td><td>'+e.height+'</td></tr>').join('')+'</tbody></table>'+
      '<h4>Net weighings</h4>'+r.weighings.map(e=>e.name+' · '+(1000*e.g).toFixed(1)+' mg').join('<br>')+
      (r.notes?'<h4>Observations</h4><p style="white-space:pre-wrap;overflow-wrap:anywhere">'+r.notes.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</p>':'');
  }
  function comparison(r){
    return '<h3>Preparation comparison</h3><p>Simulated batch snapshots. Circles mark quantities outside the illustrated bands. C compares dissolved ascorbic acid, from least to most, for the last three trials.</p>'+
      '<table class="fe-table"><thead><tr><th>Step</th><th>Target ± band</th><th>Actual</th></tr></thead><tbody>'+
      ClockLab.comparison(r).map(e=>'<tr><td>'+(e.outside?'<span class="clock-miss">Check '+e.part+'</span>':e.part)+'<br>'+e.name+'</td><td>'+ +e.target.toFixed(3)+' ± '+e.tolerance+'</td><td>'+ +e.value.toFixed(3)+' '+e.unit+'</td></tr>').join('')+'</tbody></table><p>Model interpretation · The starch signal tracks iodine species. These quench the detergent brightener. Vitamin C delays their return, allowing a longer bright interval.</p>';
  }
  return {readings,comparison,chart};
})();
