'use strict';
const BayesExample=(()=>{
  const observed=.620, predictions=[.600,.500];
  const curve=(reading,prediction,sd)=>Math.exp(-.5*((reading-prediction)/sd)**2);
  function calculate(sd){
    const z=predictions.map(mu=>(observed-mu)/sd);
    const likelihood=predictions.map(mu=>curve(observed,mu,sd));
    return {z,likelihood,posterior:likelihood[0]/(likelihood[0]+likelihood[1])};
  }
  return {observed,predictions,curve,calculate};
})();
if(typeof module!=='undefined')module.exports=BayesExample;
if(typeof document!=='undefined')(()=>{
  const B=BayesExample, el=id=>document.getElementById(id), choice=el('example-sigma');
  const write=(id,value)=>{el(id).textContent=value;};
  const n=x=>x.toFixed(3);
  const min=.10,max=1.00;
  const plotX=x=>24+(x-min)*318/(max-min),plotY=h=>116-h*89;
  function render(){
    const sd=Number(choice.value), c=B.calculate(sd);
    write('worked-distance','I: (0.620 − 0.600) / '+n(sd)+' = '+c.z[0].toFixed(2)+'; II: (0.620 − 0.500) / '+n(sd)+' = '+c.z[1].toFixed(2)+'.');
    write('worked-likelihood','The relative height is '+n(c.likelihood[0])+' for I and '+n(c.likelihood[1])+' for II. These compare the likelihoods; they are not model probabilities.');
    write('worked-posterior','I: '+n(c.likelihood[0])+' / ('+n(c.likelihood[0])+' + '+n(c.likelihood[1])+') ≈ '+(100*c.posterior).toFixed(1)+'%.');
    const x=plotX(B.observed);
    el('reading-line').setAttribute('x1',x);el('reading-line').setAttribute('x2',x);
    el('reading-tag').setAttribute('x',x);
    for(const [i,key] of ['i','ii'].entries()){
      const coords=Array.from({length:121},(_,j)=>{
        const m=min+(max-min)*j/120;
        return (j===0?'M':'L')+plotX(m).toFixed(2)+' '+plotY(B.curve(m,B.predictions[i],sd)).toFixed(2);
      });
      el('bell-'+key).setAttribute('d',coords.join(' '));
      el('sample-'+key).setAttribute('cx',x);
      el('sample-'+key).setAttribute('cy',plotY(c.likelihood[i]));
    }
  }
  choice.addEventListener('change',render);
  render();
})();
