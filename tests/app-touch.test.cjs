const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const dist=path.join(__dirname,'../dist');
const read=file=>fs.readFileSync(path.join(dist,file),'utf8');

test('room and all embedded worksheets share scrollable app gestures and editable fields',()=>{
  const pages=fs.readdirSync(path.join(dist,'terminal')).filter(file=>file.endsWith('.html')).map(file=>'terminal/'+file);
  for(const file of ['index.html',...pages]){
    const html=read(file);
    assert.match(html,/<meta name="viewport"[^>]*maximum-scale=1,user-scalable=no/);
    for(const type of ['css','js']){
      const src=html.match(new RegExp('(?:src|href)="([^"]*app-touch\\.'+type+')'))[1];
      assert.equal(path.join(path.dirname(file),src),'app-touch.'+type);
    }
  }
  const css=read('app-touch.css');
  assert.match(css,/touch-action: pan-x pan-y/);
  assert.match(css,/user-select: none/);
  assert.match(css,/textarea, \[contenteditable\][^{]+\{[^}]*user-select: text;[^}]*-webkit-touch-callout: default/);
  assert.match(css,/font-size: max\(16px, 1rem\)/);
});

test('zoom fallback leaves single touches, clicks, drags and text editing alone',()=>{
  const listeners=new Map();
  require('node:vm').runInNewContext(read('app-touch.js'),{document:{
    addEventListener:(type,fn)=>listeners.set(type,fn)
  }});
  assert.deepEqual([...listeners.keys()],['gesturestart','gesturechange','dblclick']);
  function blocked(type,editing=false,cancelable=true){
    let prevented=false;
    listeners.get(type)({cancelable,target:{closest:()=>editing},preventDefault(){prevented=true;}});
    return prevented;
  }
  assert.equal(blocked('gesturestart'),true);
  assert.equal(blocked('gesturechange'),true);
  assert.equal(blocked('dblclick'),true);
  assert.equal(blocked('dblclick',true),false);
  assert.equal(blocked('gesturechange',false,false),false);
});
