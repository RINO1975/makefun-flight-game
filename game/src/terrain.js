import * as THREE from 'three';
import { CONFIG } from './config.js';
import { lerp, smoothstep, mulberry32, createValueNoise } from './utils.js';
const noise=createValueNoise(CONFIG.seed);
const islands=[[-10,-440,1000,1120,150],[1160,160,470,510,138],[490,1160,430,350,100]];
export function heightAt(x,z) {
  let h=-32;
  for(const [cx,cz,rx,rz,peak] of islands) {
    const r=Math.hypot((x-cx)/rx,(z-cz)/rz);
    const ragged=(noise(x/180,z/180)-0.5)*0.13;
    h=Math.max(h, (1-smoothstep(0.12,1.05,r+ragged))*peak-22);
  }
  const d=Math.hypot(x-105,z+535);
  const cone=Math.max(0,1-d/650);
  h+=Math.pow(cone,1.4)*490;
  h-=120*(1-smoothstep(30,115,d));
  if(h>5) h+=(noise(x/95,z/95)-0.5)*22*smoothstep(5,65,h);
  const r=CONFIG.runway;
  const flat=(1-smoothstep(35,105,Math.abs(x-r.x)))*(1-smoothstep(r.length/2+18,r.length/2+130,Math.abs(z-r.z)));
  return lerp(h,r.y-0.15,flat);
}
function material(color, extra={}) { return new THREE.MeshStandardMaterial({color,roughness:0.9,...extra}); }
function addBox(group,w,h,d,x,y,z,mat) {
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); mesh.position.set(x,y,z); mesh.receiveShadow=true; group.add(mesh); return mesh;
}
export function buildTerrain(scene) {
  const land=new THREE.PlaneGeometry(CONFIG.worldSize,CONFIG.worldSize,CONFIG.terrainSegments,CONFIG.terrainSegments);
  land.rotateX(-Math.PI/2);
  const positions=land.attributes.position, colors=[];
  const sand=new THREE.Color(0xd8c89b), green=new THREE.Color(0x467a52), dark=new THREE.Color(0x284a43), stone=new THREE.Color(0x55504a);
  for(let i=0;i<positions.count;i++) {
    const x=positions.getX(i),z=positions.getZ(i),h=heightAt(x,z); positions.setY(i,h);
    const tint=noise(x/65,z/65), c=sand.clone();
    if(h>9)c.lerp(green,smoothstep(9,42,h));
    if(h>90)c.lerp(dark,smoothstep(90,340,h)*0.65);
    if(h>300)c.lerp(stone,smoothstep(300,480,h));
    c.multiplyScalar(0.88+tint*0.22); colors.push(c.r,c.g,c.b);
  }
  land.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));land.computeVertexNormals();
  const terrain=new THREE.Mesh(land,material(0xffffff,{vertexColors:true,flatShading:true})); terrain.receiveShadow=true; scene.add(terrain);
  const water=new THREE.ShaderMaterial({uniforms:{time:{value:0}},vertexShader:`varying vec3 world; uniform float time;
    void main(){vec3 p=position; p.y+=sin(p.x*.018+time*.7)*.35+cos(p.z*.022+time*.5)*.3;world=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec3 world;uniform float time;
    void main(){float coast=min(length((world.xz-vec2(-10.,-440.))/vec2(1040.,1150.)),min(length((world.xz-vec2(1160.,160.))/vec2(500.,540.)),length((world.xz-vec2(490.,1160.))/vec2(460.,380.))));
    vec3 color=mix(vec3(.12,.65,.64),vec3(.045,.29,.37),smoothstep(.92,1.9,coast));
    float waves=pow(.5+.5*sin(world.x*.085+sin(world.z*.04)+time),19.)*.08;
    float shimmer=pow(.5+.5*sin(world.x*.14+world.z*.035+time*.8),32.)*pow(.5+.5*cos(world.z*.16-time),12.);
    color+=waves+shimmer*.15; float haze=1.-exp(-length(world.xz)*.00012);color=mix(color,vec3(.60,.72,.70),haze*.65);gl_FragColor=vec4(color,1.);}`});
  const oceanGeo=new THREE.PlaneGeometry(16000,16000,100,100);oceanGeo.rotateX(-Math.PI/2);scene.add(new THREE.Mesh(oceanGeo,water));
  const windsock=buildAirfield(scene); plantPalms(scene);
  const atmosphere=buildAtmosphere(scene);
  return { update(time,dt) { water.uniforms.time.value=time;windsock.rotation.y=Math.sin(time*.7)*.08;atmosphere(time,dt); } };
}
function buildAirfield(scene) {
  const r=CONFIG.runway, group=new THREE.Group();scene.add(group);
  const asphalt=material(0x344247), paint=material(0xf6e8c5), verge=material(0x89936c);
  addBox(group,73,0.22,r.length+30,r.x,r.y-.21,r.z,verge);
  addBox(group,r.width,0.24,r.length,r.x,r.y-.12,r.z,asphalt);
  for(let z=r.z-r.length/2+45;z<r.z+r.length/2;z+=62) addBox(group,1.3,.035,28,r.x,r.y+.025,z,paint);
  for(const side of [-1,1]) {
    addBox(group,.65,.035,r.length-20,r.x+side*20,r.y+.025,r.z,paint);
    for(let z=r.z-r.length/2+10;z<=r.z+r.length/2;z+=37) {
      const lamp=new THREE.Mesh(new THREE.SphereGeometry(.85,6,4),new THREE.MeshBasicMaterial({color:0xffd888}));lamp.position.set(r.x+side*25,r.y+1,z);group.add(lamp);
    }
    for(const end of [-1,1])for(let i=0;i<4;i++)addBox(group,2.1,.04,25,r.x+side*(5+i*3.6),r.y+.025,r.z+end*(r.length/2-24),paint);
  }
  const numberCanvas=document.createElement('canvas');numberCanvas.width=128;numberCanvas.height=128;
  const numberContext=numberCanvas.getContext('2d');numberContext.fillStyle='#f6e8c5';numberContext.font='bold 83px monospace';numberContext.textAlign='center';numberContext.fillText('36',64,98);
  const number=new THREE.Mesh(new THREE.PlaneGeometry(16,20),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(numberCanvas),transparent:true,depthWrite:false}));number.rotation.x=-Math.PI/2;number.position.set(r.x,r.y+.055,r.z+r.length/2-62);group.add(number);
  const roof=material(0xb78363), wall=material(0xc4b89c);
  addBox(group,45,17,34,r.x-95,r.y+8.5,10,wall);addBox(group,49,2,38,r.x-95,r.y+18,10,roof);
  addBox(group,28,8,26,r.x-92,r.y+4,70,wall);
  addBox(group,2,30,2,r.x-58,r.y+15,135,paint);
  const sock=new THREE.Mesh(new THREE.ConeGeometry(2.6,15,10,1,true),material(0xf07949,{side:THREE.DoubleSide}));sock.rotation.z=-1.4;sock.position.set(r.x-51,r.y+28,135);group.add(sock);
  // A turquoise threshold rail draws the eye to home even in haze.
  for(let i=-4;i<=4;i++)addBox(group,1.5,.7,1.5,r.x+i*4.5,r.y+.6,r.z+r.length/2,new THREE.MeshBasicMaterial({color:0x81f3d8}));
  // Wind comes from the coast; movement stays tiny enough to read as a windsock.
  return sock;
}
function plantPalms(scene) {
  const rng=mulberry32(CONFIG.seed+2),spots=[];
  for(let i=0;i<1700;i++) {
    const x=(rng()-.5)*3400,z=(rng()-.5)*3400,h=heightAt(x,z),r=CONFIG.runway;
    if(h>10&&h<170&&!(Math.abs(x-r.x)<110&&Math.abs(z-r.z)<r.length/2+110))spots.push([x,h,z,7+rng()*7,rng()*6.28]);
    if(spots.length===300)break;
  }
  const trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.6,1,1,5),material(0x8a6d46),spots.length);
  const crowns=new THREE.InstancedMesh(new THREE.ConeGeometry(1,1,5),material(0x2e7251),spots.length*5);
  const dummy=new THREE.Object3D(); let k=0;
  spots.forEach(([x,y,z,h,a],i)=>{
    dummy.position.set(x,y+h/2,z);dummy.rotation.set(0,a,.08);dummy.scale.set(1,h,1);dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);
    for(let j=0;j<5;j++) {const t=a+j*Math.PI*2/5;dummy.position.set(x+Math.cos(t)*3,y+h-1,z+Math.sin(t)*3);dummy.rotation.set(Math.cos(t)*.55,t,Math.sin(t)*.55);dummy.scale.set(5.5,2.2,2.2);dummy.updateMatrix();crowns.setMatrixAt(k++,dummy.matrix);}
  });scene.add(trunks,crowns);
}
function buildAtmosphere(scene) {
  const sky=new THREE.Mesh(new THREE.SphereGeometry(9500,32,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{},vertexShader:`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 p;void main(){float t=clamp(normalize(p).y,0.,1.);vec3 c=mix(vec3(.94,.72,.50),vec3(.30,.61,.70),pow(t,.45));gl_FragColor=vec4(c,1.);}`}));scene.add(sky);
  const sun=new THREE.Mesh(new THREE.SphereGeometry(150,32,20),new THREE.MeshBasicMaterial({color:0xffdf9e,fog:false}));sun.position.set(-2200,820,-4000);scene.add(sun);
  const rng=mulberry32(CONFIG.seed+8), clouds=[];
  const puffGeo=new THREE.IcosahedronGeometry(1,2), cloudMat=material(0xffecd8,{flatShading:true});
  for(let i=0;i<25;i++) {
    const cloud=new THREE.Group();cloud.position.set((rng()-.5)*4900,570+rng()*400,(rng()-.5)*4900);
    for(let j=0;j<5;j++){const puff=new THREE.Mesh(puffGeo,cloudMat);puff.scale.set(40+rng()*55,20+rng()*28,30+rng()*42);puff.position.set(j*45,Math.sin(j*2)*12,0);cloud.add(puff);}scene.add(cloud);clouds.push(cloud);
  }
  const smoke=[];
  for(let i=0;i<10;i++) {
    const puff=new THREE.Mesh(puffGeo,new THREE.MeshStandardMaterial({color:0x958d80,transparent:true,opacity:.28-i*.017,depthWrite:false,flatShading:true}));scene.add(puff);smoke.push(puff);
  }
  return (t,dt)=>{
    clouds.forEach(c=>{c.position.x+=dt*2;if(c.position.x>3000)c.position.x=-3000;});
    smoke.forEach((p,i)=>{const u=(i/10+t*.022)%1;p.position.set(105+u*150, heightAt(105,-535)+35+u*340,-535+u*60);p.scale.setScalar(22+u*90);p.rotation.y=u*3;});
  };
}
