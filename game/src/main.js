import * as THREE from 'three';
import { CONFIG } from './config.js';
import { damp } from './utils.js';
import { buildTerrain } from './terrain.js';
import { buildAircraft } from './aircraft.js';
import { createFlightState, updateFlight } from './flight.js';
import { createRingCourse } from './rings.js';
import { createHUD } from './hud.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { applyScreenshotPose } from './shots.js';
const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0xb5c8bd,.00024);
const camera=new THREE.PerspectiveCamera(57,innerWidth/innerHeight,.6,14000);
let renderer;
try {renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}
catch {document.getElementById('loading').textContent='WebGL is unavailable. Open Nusa Sky Run in desktop Chrome with hardware acceleration.';throw new Error('WebGL renderer unavailable');}
renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;document.getElementById('view').appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xd6f2ed,0x5b6750,2.5));
const sun=new THREE.DirectionalLight(0xffd29a,3.2);sun.position.set(-700,1100,-1300);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-85;sun.shadow.camera.right=85;sun.shadow.camera.top=85;sun.shadow.camera.bottom=-85;sun.shadow.camera.near=100;sun.shadow.camera.far=3000;sun.shadow.normalBias=.035;sun.shadow.bias=-.00015;scene.add(sun,sun.target);
const terrain=buildTerrain(scene),aircraft=buildAircraft(scene),course=createRingCourse(scene),hud=createHUD(),audio=createAudio(),input=createInput(()=>audio.unlock());
let state=createFlightState(),mission={mode:'title',ring:0,elapsed:0,score:0,landingBonus:0,fuelBonus:0},farCamera=false,muted=false;
let pose=applyScreenshotPose(state,mission),worldTime=pose?38:0,previousFrame=0,noticeClock=0,engineOutAnnounced=false,lowFuelAnnounced=false;
const cameraAim=new THREE.Vector3(),desiredCamera=new THREE.Vector3(),lookAhead=new THREE.Vector3(),sunOffset=new THREE.Vector3(-700,1100,-1300);
const runwayTarget=new THREE.Vector3(CONFIG.runway.x,CONFIG.runway.y,CONFIG.runway.z+130);
function titlePose() {
  state.position.set(-420,CONFIG.runway.y+1.95,500);state.heading=Math.PI;state.pitch=0;state.roll=0;state.speed=0;
  camera.position.set(-449,29,553);cameraAim.set(-397,60,-120);camera.lookAt(cameraAim);
}
if(!pose)titlePose();else {camera.position.set(...pose.camera);cameraAim.set(...pose.look);camera.lookAt(cameraAim);}
hud.showScreen(mission.mode,mission);document.getElementById('loading').hidden=true;
function startSortie() {
  pose=null;worldTime=0;state=createFlightState();mission={mode:'playing',ring:0,elapsed:0,score:0,landingBonus:0,fuelBonus:0};engineOutAnnounced=false;lowFuelAnnounced=false;input.reset();
  camera.position.copy(state.position).add(new THREE.Vector3(0,13,CONFIG.cameraNear));cameraAim.copy(state.position).add(new THREE.Vector3(0,2,-35));camera.lookAt(cameraAim);
  hud.showScreen('playing',mission);document.getElementById('view').focus();hud.announce('THE ISLANDS ARE YOURS','Follow the gold gates. W / ↑ to climb. Bank to turn.',noticeClock,5);
}
function finishSortie(mode,reason) {
  mission.mode=mode;
  if(mode==='complete'){mission.landingBonus=500+Math.max(0,Math.round((240-mission.elapsed)*3));mission.fuelBonus=Math.round(state.fuel*10);mission.score=mission.ring*100+mission.landingBonus+mission.fuelBonus;audio.landed();}
  else {state.damage=100;audio.crash();}
  hud.showScreen(mode,mission,reason);
}
function processActions() {
  for(const action of input.takeActions()) {
    if(action==='start'&&mission.mode==='title')startSortie();
    if(action==='restart')startSortie();
    if(action==='pause'&&!pose&&['playing','paused'].includes(mission.mode)){mission.mode=mission.mode==='playing'?'paused':'playing';hud.showScreen(mission.mode,mission);}
    if(action==='blur'&&!pose&&mission.mode==='playing'){mission.mode='paused';hud.showScreen('paused',mission);}
    if(action==='camera')farCamera=!farCamera;
    if(action==='mute')muted=audio.toggleMute();
  }
}
function updateChaseCamera(dt) {
  const h=state.heading,d=farCamera?CONFIG.cameraFar:CONFIG.cameraNear;
  desiredCamera.set(state.position.x-Math.sin(h)*d,state.position.y+11+(farCamera?7:0),state.position.z+Math.cos(h)*d);
  const blend=1-Math.exp(-4.2*dt);camera.position.lerp(desiredCamera,blend);
  lookAhead.set(state.position.x+Math.sin(h)*40,state.position.y+3+state.pitch*20,state.position.z-Math.cos(h)*40);cameraAim.lerp(lookAhead,1-Math.exp(-5*dt));camera.lookAt(cameraAim);
  camera.fov=damp(camera.fov,farCamera?61:57,3,dt);camera.updateProjectionMatrix();
}
function simulateSortie(control,dt) {
  const previous=state.position.clone();mission.elapsed+=dt;
  const event=updateFlight(state,control,dt);
  if(course.crossed(mission.ring,previous,state.position)) {
    mission.ring++;mission.score+=100;state.fuel=Math.min(100,state.fuel+CONFIG.ringFuel);audio.chime();
    hud.announce(mission.ring===8?'ALL GATES CLEARED':'RING CLEARED',mission.ring===8?'Home is ahead. Idle throttle, wings level.':`+100 POINTS  /  +${CONFIG.ringFuel} FUEL`,noticeClock,3);
  }
  if(state.fuel>0)engineOutAnnounced=false;
  if(state.fuel>0&&state.fuel<22&&!lowFuelAnnounced){lowFuelAnnounced=true;hud.announce('LOW FUEL','Keep turns tidy. Save a reserve for the runway approach.',noticeClock,5);}
  if(state.fuel<=0&&!engineOutAnnounced){engineOutAnnounced=true;hud.announce('OUT OF FUEL','Keep 150 km/h. Glide to the coastal runway.',noticeClock,6);}
  if(event?.type==='crash')finishSortie('crashed',event.reason);
  else if(event?.type==='hard')hud.announce('HARD TOUCHDOWN',event.reason,noticeClock,4);
  else if(event?.type==='landed') {
    if(mission.ring===8)finishSortie('complete','A clean touchdown at Nusa Coast. The mail made it home.');
    else hud.announce('SAFE TOUCHDOWN','The circuit is unfinished. Throttle up, then pitch up to take off.',noticeClock,5);
  }
  if(state.grounded&&state.fuel<=0&&mission.ring<8&&state.speed<3)finishSortie('crashed','OUT OF FUEL — safely grounded, but the island circuit was unfinished.');
}
function frame(timestamp) {
  requestAnimationFrame(frame);
  const dt=Math.min(CONFIG.maxDelta,previousFrame?(timestamp-previousFrame)/1000:1/60);previousFrame=timestamp;noticeClock+=dt;
  processActions();const control=input.read();
  if(!pose&&mission.mode==='playing') {worldTime+=dt;simulateSortie(control,dt);updateChaseCamera(dt);}
  else if(!pose&&mission.mode==='title')worldTime+=dt;
    terrain.update(worldTime,!pose&&['title','playing'].includes(mission.mode)?dt:0);
  aircraft.update(state,pose?{roll:0,pitch:0}:control,!pose&&mission.mode!=='paused'?dt:0);course.update(mission.ring,worldTime);
  sun.target.position.copy(state.position);sun.position.copy(state.position).add(sunOffset);
  camera.updateMatrixWorld();
  const target=course.rings[mission.ring]?.center||runwayTarget;
  audio.update(state,mission.mode==='playing'&&!pose);hud.update(state,mission,target,camera,noticeClock,muted);renderer.render(scene,camera);
}
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
requestAnimationFrame(frame);
