import * as THREE from 'three';
import { CONFIG } from './config.js';
export function buildAircraft(scene) {
  const plane=new THREE.Group(), surfaces={}, c=CONFIG.colors;
  const mats={cream:new THREE.MeshStandardMaterial({color:c.ivory,roughness:.57,metalness:.12}),red:new THREE.MeshStandardMaterial({color:c.coral,roughness:.48}),dark:new THREE.MeshStandardMaterial({color:c.ink,roughness:.5}),glass:new THREE.MeshPhysicalMaterial({color:0x80c9d0,metalness:.25,roughness:.15,transparent:true,opacity:.76}),metal:new THREE.MeshStandardMaterial({color:0x9da8a3,metalness:.7,roughness:.4})};
  function mesh(geo,mat,x,y,z,parent=plane) {const m=new THREE.Mesh(geo,mats[mat]);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;}
  function box(w,h,d,mat,x,y,z,parent){return mesh(new THREE.BoxGeometry(w,h,d),mat,x,y,z,parent);}
  const hull=mesh(new THREE.CylinderGeometry(.67,1.05,8.8,12),'cream',0,0,.8);hull.rotation.x=Math.PI/2;
  const nose=mesh(new THREE.ConeGeometry(1.03,2,12),'red',0,0,-4.6);nose.rotation.x=-Math.PI/2;
  box(.09,.14,8,'red',-.87,.05,.3);box(.09,.14,8,'red',.87,.05,.3);
  mesh(new THREE.SphereGeometry(1,16,10),'glass',0,.87,-.65).scale.set(.82,.81,1.72);
  box(.095,.1,3,'cream',0,1.45,-.55);
  box(14,.24,2.15,'cream',0,.16,-.55);
  for(const side of [-1,1]) {
    box(1.15,.27,2.18,'red',side*6.45,.16,-.55);
    box(5.4,.025,.27,'red',side*3.4,.3,-.9);
    const aileron=new THREE.Group();aileron.position.set(side*4.3,.16,.44);plane.add(aileron);box(3.2,.12,.42,'red',0,0,.16,aileron);surfaces[side===1?'right':'left']=aileron;
    const strut=box(.1,1,4,'metal',side*2.15,-.36,-.2);strut.rotation.z=side*.37;strut.rotation.x=.22;
    const leg=box(.17,1.4,.18,'metal',side*1.65,-1.05,-1.1);leg.rotation.z=side*.3;
    const tire=mesh(new THREE.CylinderGeometry(.48,.48,.32,12),'dark',side*1.85,-1.47,-1.1);tire.rotation.z=Math.PI/2;
    const hub=mesh(new THREE.CylinderGeometry(.19,.19,.35,10),'metal',side*1.85,-1.47,-1.1);hub.rotation.z=Math.PI/2;
  }
  box(4.3,.17,1.3,'cream',0,.25,4.25);
  const elevator=new THREE.Group();elevator.position.set(0,.25,4.7);plane.add(elevator);box(4.2,.12,.38,'red',0,0,.16,elevator);surfaces.elevator=elevator;
  const fin=box(.19,1.85,1.65,'red',0,1.03,4.13);fin.rotation.x=-.18;
  box(.22,.13,1.6,'cream',0,1.75,4.06);
  box(.12,.9,.14,'metal',0,-1.17,4);
  const tailwheel=mesh(new THREE.CylinderGeometry(.24,.24,.18,10),'dark',0,-1.7,4);tailwheel.rotation.z=Math.PI/2;
  const propeller=new THREE.Group();propeller.position.set(0,0,-5.64);plane.add(propeller);
  box(.17,3.5,.12,'dark',0,0,0,propeller);box(3.5,.17,.12,'dark',0,0,0,propeller);
  mesh(new THREE.SphereGeometry(.25,10,8),'metal',0,0,-.08,propeller);
  // The translucent disc reads as motion even when a capture pose is frozen.
  const disc=new THREE.Mesh(new THREE.CircleGeometry(1.79,32),new THREE.MeshBasicMaterial({color:0xe2f4e6,side:THREE.DoubleSide,transparent:true,opacity:.1,depthWrite:false}));propeller.add(disc);
  const navGeo=new THREE.SphereGeometry(.13,8,6);
  for(const side of [-1,1]){const light=new THREE.Mesh(navGeo,new THREE.MeshBasicMaterial({color:side<0?0xff5445:0x65ffc4}));light.position.set(side*7,.3,-.65);plane.add(light);}
  // Small wing emblems identify this airframe without external textures.
  for(const side of [-1,1]){const badge=mesh(new THREE.CylinderGeometry(.53,.53,.03,16),'dark',side*4.6,.31,-.5);box(.12,.04,.67,'cream',side*4.6,.34,-.5);badge.castShadow=false;}
  scene.add(plane);
  return { object:plane, update(state,input,dt) {
    plane.position.copy(state.position);plane.rotation.set(state.pitch,-state.heading,-state.roll,'YXZ');
    // Local nose points down -Z, so positive pitch raises it.
    propeller.rotation.z+=dt*(25+state.throttle*85);disc.material.opacity=state.fuel>0?.12:.035;plane.visible=true;
    surfaces.left.rotation.x=-input.roll*.3;surfaces.right.rotation.x=input.roll*.3;surfaces.elevator.rotation.x=-input.pitch*.35;
  }};
}
