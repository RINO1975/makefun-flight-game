// Renderer-free checks: run with Node 22.18+. This is not a browser play-test.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readGameTree, sourceImports, htmlFacts, importMapOf, resolveGamePath } from './vendor/makefun-game.ts';
const root=fileURLToPath(new URL('.',import.meta.url));
registerHooks({resolve(specifier,context,next){return next(specifier==='three'?new URL('./game/vendor/three.module.min.js',import.meta.url).href:specifier,context);}});
const THREE=await import('./game/vendor/three.module.min.js');
const {createFlightState,updateFlight,isOverRunway}=await import('./game/src/flight.js');
const {CONFIG,ROUTE}=await import('./game/src/config.js');
const {heightAt,buildTerrain}=await import('./game/src/terrain.js');
const {buildAircraft}=await import('./game/src/aircraft.js');
const {createRingCourse}=await import('./game/src/rings.js');
const {applyScreenshotPose}=await import('./game/src/shots.js');
const {createHUD}=await import('./game/src/hud.js');
const {createInput}=await import('./game/src/input.js');
const {mulberry32,createValueNoise,angleDelta,headingTo,clamp}=await import('./game/src/utils.js');
let passed=0;
const neutral={roll:0,pitch:0,throttle:0};
function check(name,test){test();passed++;console.log(`PASS ${name}`);}
const canvasContext={fillText(){},beginPath(){},arc(){},fill(){},stroke(){},fillRect(){}};
globalThis.document={createElement(){return {width:0,height:0,getContext(){return canvasContext;}};}};
const scene=new THREE.Scene(),world=buildTerrain(scene),aircraft=buildAircraft(scene),course=createRingCourse(scene);
check('seeded world is reproducible',()=>{
  assert.equal(mulberry32(1)(),mulberry32(1)());
  assert.equal(createValueNoise(3)(-2.3,9.4),createValueNoise(3)(-2.3,9.4));
  for(const [x,z] of [[105,-535],[1160,160],[490,1160]])assert.ok(heightAt(x,z)>40);
  assert.ok(heightAt(-2000,2000)<0);
});
check('runway elevation and landing boundary',()=>{
  for(const z of [-100,0,250,600])assert.ok(Math.abs(heightAt(-420,z)-17.85)<.01);
  assert.ok(isOverRunway(new THREE.Vector3(-420,20,500)));
  assert.ok(!isOverRunway(new THREE.Vector3(-450,20,500)));
});
check('ring centres clear terrain and crossing direction is enforced',()=>{
  ROUTE.forEach(p=>assert.ok(p.y-Math.max(0,heightAt(p.x,p.z))>CONFIG.ringRadius+2));
  course.rings.forEach((r,i)=>{
    const a=r.center.clone().addScaledVector(r.normal,-100),b=r.center.clone().addScaledVector(r.normal,100);
    assert.ok(course.crossed(i,a,b));assert.ok(!course.crossed(i,b,a));
    a.y+=60;b.y+=60;assert.ok(!course.crossed(i,a,b));
  });
  assert.ok(!course.crossed(8,new THREE.Vector3(),new THREE.Vector3()));
});
check('bank turns heading and throttle stays bounded',()=>{
  const s=createFlightState();s.position.set(-1800,700,0);
  for(let i=0;i<60;i++)updateFlight(s,{roll:1,pitch:0,throttle:1},1/60);
  assert.ok(s.heading>0);
  for(let i=0;i<600;i++)updateFlight(s,{...neutral,throttle:1},1/60);
  assert.equal(s.throttle,1);assert.ok(s.speed>75);
});
check('stall lowers the nose and sinks',()=>{
  const s=createFlightState();s.position.set(-1800,600,0);s.speed=15;s.throttle=0;
  updateFlight(s,neutral,.04);assert.ok(s.stall&&s.verticalSpeed<0&&s.pitch<0);
});
check('empty tank gives an unpowered glide',()=>{
  const s=createFlightState();s.position.set(-1800,600,0);s.fuel=0;
  for(let i=0;i<60;i++)updateFlight(s,{...neutral,throttle:1},1/60);
  assert.equal(s.throttle,0);assert.equal(s.fuel,0);assert.ok(s.speed>29&&s.position.y<600);
});
function touchdown(speed,pitch,roll=0,fuel=100){
  const s=createFlightState();s.position.set(-420,19.951,400);Object.assign(s,{speed,pitch,roll,throttle:.2,fuel});
  return {s,event:updateFlight(s,{...neutral,roll:roll/CONFIG.maxBank},1/60)};
}
check('soft aligned runway landing',()=>{
  const {s,event}=touchdown(36,-.03);assert.equal(event?.type,'landed');assert.ok(s.grounded);assert.equal(s.damage,0);
});
check('hard touchdown damages and bounces',()=>{
  const {s,event}=touchdown(51,-.04);assert.equal(event?.type,'hard');assert.ok(s.damage>0&&!s.grounded);
});
check('fast, steep and misaligned impacts crash',()=>{
  assert.equal(touchdown(80,-.15).event?.type,'crash');assert.equal(touchdown(45,-.4).event?.type,'crash');
  const s=createFlightState();s.position.set(-420,19.94,400);s.heading=Math.PI/2;s.speed=35;s.pitch=-.05;
  assert.equal(updateFlight(s,neutral,.016)?.type,'crash');
});
check('empty tank can still land safely',()=>{assert.equal(touchdown(40,-.01,0,0).event?.type,'landed');});
check('sea and terrain impacts report their cause',()=>{
  const s=createFlightState();s.position.set(-1900,1.96,0);s.pitch=-.1;s.fuel=0;
  assert.match(updateFlight(s,neutral,.04).reason,/OUT OF FUEL/);
  const t=createFlightState();t.position.set(105,heightAt(105,-535)-10,-535);t.pitch=-.1;
  assert.match(updateFlight(t,neutral,.04).reason,/TERRAIN/);
});
check('rollout stops at idle and cannot float over the verge',()=>{
  const s=createFlightState();Object.assign(s,{grounded:true,speed:15,throttle:0});s.position.set(-420,19.95,400);
  for(let i=0;i<60;i++)assert.equal(updateFlight(s,neutral,1/60),null);assert.ok(s.speed<8);
  s.position.x=-449;assert.match(updateFlight(s,neutral,.016).reason,/EXCURSION/);
});
check('geometry and scene transforms remain finite',()=>{
  aircraft.update(createFlightState(),neutral,.016);
  assert.ok(Math.abs(new THREE.Box3().setFromObject(aircraft.object,true).min.y-(113-1.95))<.02,'gear matches physics clearance');
  world.update(38,.016);course.update(3,38);scene.updateMatrixWorld(true);
  scene.traverse(o=>{assert.ok(o.matrix.elements.every(Number.isFinite));if(o.geometry?.attributes.position)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));});
});
check('normal controls can clear all eight gates and land without damage',()=>{
  const s=createFlightState();let ring=0,landed=false,time=0;
  for(let frame=0;frame<200*60;frame++){
    let controls;
    if(ring<8){
      const target=ROUTE[ring],distance=Math.hypot(target.x-s.position.x,target.z-s.position.z);
      const error=angleDelta(s.heading,headingTo(s.position,target));
      const desiredPitch=clamp((target.y-s.position.y)/Math.max(distance,70),-.28,.28);
      controls={roll:clamp(error*2.8-s.roll*.35,-1,1),pitch:clamp((desiredPitch-s.pitch)*4,-1,1),throttle:0};
    }else{
      const desiredHeight=19.8+Math.max(0,s.position.z-620)*.08;
      const vertical=clamp((desiredHeight-s.position.y)*.6,-4,-.7),sink=Math.max(0,.3-s.throttle)*5;
      const desiredPitch=Math.asin((vertical+sink)/s.speed),target={x:-420,z:100};
      controls={roll:clamp(angleDelta(s.heading,headingTo(s.position,target))*2.8-s.roll*.35,-1,1),pitch:clamp((desiredPitch-s.pitch)*4,-1,1),throttle:clamp((.24-s.throttle)*6,-1,1)};
    }
    const before=s.position.clone(),event=updateFlight(s,controls,1/60);time+=1/60;
    if(course.crossed(ring,before,s.position)){ring++;s.fuel=Math.min(100,s.fuel+CONFIG.ringFuel);}
    assert.notEqual(event?.type,'crash');
    if(event?.type==='landed'){landed=true;break;}
  }
  assert.equal(ring,8);assert.ok(landed);assert.equal(s.damage,0);assert.ok(s.fuel>20&&s.fuel<50);
  console.log(`  circuit ${time.toFixed(2)} seconds, ${s.fuel.toFixed(2)}% fuel, ${s.damage} damage`);
});
check('capture poses are deterministic with plane and target in view',()=>{
  for(const name of ['cover','rings','landing','vista','title']){
    globalThis.location={search:`?shot=${name}&seed=1`};
    const s=createFlightState(),mission={},pose=applyScreenshotPose(s,mission),again=createFlightState(),other={};
    assert.deepEqual(applyScreenshotPose(again,other),pose);assert.deepEqual(again,s);assert.deepEqual(other,mission);
    const camera=new THREE.PerspectiveCamera(57,1280/720,.6,14000);camera.position.set(...pose.camera);camera.lookAt(new THREE.Vector3(...pose.look));camera.updateMatrixWorld();
    const plane=s.position.clone().project(camera),p=ROUTE[mission.ring]||{x:-420,y:18,z:380},target=new THREE.Vector3(p.x,p.y,p.z).project(camera);
    assert.ok(Math.abs(plane.x)<.85&&Math.abs(plane.y)<.5,`${name}: aircraft framing`);
    assert.ok(Math.abs(target.x)<.95&&Math.abs(target.y)<.85,`${name}: target framing`);
  }
});
check('HUD updates instruments, warning, score and terminal screens',()=>{
  const elements=new Map(),context=new Proxy({}, {get(target,key){return target[key]||(()=>{});}});
  document.getElementById=id=>{if(!elements.has(id))elements.set(id,{style:{},classList:{toggle(){}},getContext:()=>context});return elements.get(id);};
  document.createElement=()=>({getContext:()=>context});document.body={classList:{toggle(){}}};
  const hud=createHUD(),s=createFlightState(),mission={ring:7,mode:'playing',elapsed:122,score:700};
  const camera=new THREE.PerspectiveCamera();camera.position.set(-420,125,900);camera.lookAt(s.position);camera.updateMatrixWorld();
  hud.update(s,mission,course.rings[7].center,camera,1,false);assert.equal(elements.get('ring').textContent,'08 / 08');assert.equal(elements.get('timer').textContent,'02:02');assert.equal(elements.get('speed').textContent,238);
  s.fuel=0;hud.update(s,mission,course.rings[7].center,camera,2,true);assert.match(elements.get('status').textContent,/ENGINE OUT/);
  hud.showScreen('complete',mission,'Safe arrival');assert.equal(elements.get('result-title').textContent,'LANDED');
});
check('keyboard input works without a pointer and actions are one-shot',()=>{
  const listeners={};let gestures=0;globalThis.window={addEventListener(name,fn){listeners[name]=fn;}};
  const input=createInput(()=>gestures++),event=code=>({code,repeat:false,preventDefault(){}});
  listeners.keydown(event('KeyW'));listeners.keydown(event('KeyD'));listeners.keydown(event('ShiftLeft'));
  assert.deepEqual(input.read(),{roll:1,pitch:1,throttle:1});listeners.keydown(event('KeyP'));assert.deepEqual(input.takeActions(),['pause']);assert.deepEqual(input.takeActions(),[]);
  listeners.blur();assert.deepEqual(input.read(),neutral);assert.deepEqual(input.takeActions(),['blur']);assert.equal(gestures,4);
});
const caps={game_max_files:993,game_max_bytes:50331648,game_path_max_bytes:1000};
const tree=readGameTree(join(root,'game'),caps),files=new Set(tree.files.map(f=>f.path));
check('game tree and index fit the gate caps',()=>{assert.ok(statSync(join(root,'game/index.html')).size<1048576);assert.ok(tree.files.filter(f=>f.cls==='source').reduce((n,f)=>n+f.bytes,0)<102400);});
check('protected make.fun library is byte exact',()=>{assert.equal(createHash('sha256').update(readFileSync(join(root,'vendor/makefun-game.ts'))).digest('hex'),'dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129');});
check('all reachable module and HTML references resolve locally',()=>{
  const html=htmlFacts(readFileSync(join(root,'game/index.html'),'utf8')),mapping=importMapOf(html);assert.equal(mapping.error,null);assert.deepEqual(mapping.map.imports,{three:'./vendor/three.module.min.js'});
  const reachable=new Set();
  function resolveReference(ref,from){
    if(ref.startsWith('data:'))return null;
    assert.ok(!/^(?:[a-z]+:|\/\/)/i.test(ref),`external reference ${ref}`);
    const path=resolveGamePath(ref,from);assert.ok(path&&files.has(path),`missing reference ${ref} in ${from}`);return path;
  }
  function visit(path){
    if(!path||reachable.has(path))return;reachable.add(path);
    const code=readFileSync(join(root,'game',path),'utf8');
    for(let ref of sourceImports(code)){
      if(!ref.startsWith('./')&&!ref.startsWith('../')){assert.equal(ref,'three');ref=mapping.map.imports.three;visit(resolveReference(ref,'index.html'));}
      else visit(resolveReference(ref,path));
    }
  }
  html.scripts.forEach(s=>{if(s.src)visit(resolveReference(s.src,'index.html'));});
  html.links.forEach(l=>resolveReference(l.href,'index.html'));html.resources.forEach(r=>resolveReference(r.src,'index.html'));
  assert.equal(reachable.size,12);
  for(const f of tree.files.filter(f=>f.cls==='source'))assert.ok(!/https?:\/\/|\bfetch\s*\(|\beval\s*\(|new\s+Function\b|process\.env|\bimport\s*\(/.test(readFileSync(join(root,'game',f.path),'utf8')),f.path);
});
console.log(`\n${passed} checks passed. ${tree.count} game entries; ${tree.totalBytes} total bytes.`);
console.log('References checked by local resolution and the official import scanner; this is not the sealed AST gate.');
console.log('NOT VERIFIED: WebGL rendering, shader compilation, audio output, real browser controls, or screenshots.');
