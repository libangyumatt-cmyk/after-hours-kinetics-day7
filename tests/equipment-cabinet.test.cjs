const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const catalog=require('../dist/cabinet-catalog.js');
const read=name=>fs.readFileSync(require.resolve('../dist/'+name),'utf8');

test('every cabinet slot has a unique model and complete equipment notes',()=>{
  const module=read('equipment-cabinet.js');
  const ids=catalog.flatMap(s=>s.items.map(x=>x.id));
  assert.equal(new Set(ids).size,24);
  assert.ok(catalog.every(s=>s.items.length===6));
  for(const item of catalog.flatMap(s=>s.items)){
    assert.match(module,new RegExp('^  '+item.id+'\\(g\\)\\{','m'));
    for(const text of [item.name,item.what,item.use,item.note])assert.ok(text.trim().length>3);
  }
});
test('Day 00 is launched from the calendar only and its item note has no camera mode',()=>{
  const html=read('index.html'),guide=read('equipment-cabinet.js'),room=read('scene.js'),lab=read('lab.js');
  assert.match(html,/id="guide-sticky"[^>]*aria-controls="equipment-cabinet"/);
  assert.match(html,/<aside id="equipment-cabinet"[^>]* hidden/);
  assert.doesNotMatch(html,/id="(cabinet-scene|guide-plaque|glassware-plaque)"/);
  assert.match(guide,/if\(viewport.dataset.scene!=='calendar'\)return/);
  assert.match(guide,/stage\.addEventListener\('click',tap\)/);
  assert.match(guide,/ray\.intersectObjects/);
  assert.doesNotMatch(guide,/new T\.(WebGLRenderer|PerspectiveCamera)|\.travel\(/);
  assert.match(room,/cabinet\.add\(glassMount\)/);
  assert.match(room,/storage\.cases\.add\(guideMount\)/);
  assert.match(room,/finally\{for\(const node of tutorialMask\)node\.visible=true;/);
  assert.match(lab,/next==='orientation'&&\(inFree\|\|view!=='calendar'\)/);
});

test('the close-up moves only a centered copy and returns the shelf model',()=>{
  const guide=read('equipment-cabinet.js'), room=read('scene.js');
  assert.match(guide,/const figure=row\.model\.clone\(true\)/);
  assert.match(guide,/bridge\.world\.add\(root\);row\.model\.visible=false/);
  assert.match(guide,/preview\.root\.removeFromParent\(\);\s*preview\.row\.model\.visible=true/);
  assert.match(guide,/if\(p<1\)bridge\.frame\(\)/);
  assert.doesNotMatch(guide,/new T\.(?:PerspectiveCamera|WebGLRenderer)|cam\.(?:lookAt|translateZ)|cam\.position\.(?:set|copy)/);
  assert.match(room,/current\.view==='orientation'\)window\.afterHoursEquipmentGuide\?\.inspectFrame/);
});

test('only the UV wand and magnetic stirrer use smaller close-up sizes',()=>{
  const guide=read('equipment-cabinet.js');
  assert.match(guide,/const closeupScale=Object\.freeze\(\{uv:\[\.42,\.66\],stirrer:\[\.43,\.69\]\}\)/);
  assert.match(guide,/scale:size\*\(closeupScale\[preview\.row\.data\.id\]\?\.\[narrow\?1:0\]\?\?1\)/);
});
