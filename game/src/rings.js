import * as THREE from 'three';
import { CONFIG, ROUTE } from './config.js';
export function createRingCourse(scene) {
  const rings=ROUTE.map((point,index)=>{
    const center=new THREE.Vector3(point.x,point.y,point.z);
    const before=index?ROUTE[index-1]:{x:-420,z:860};
    const normal=new THREE.Vector3(point.x-before.x,0,point.z-before.z).normalize();
    const group=new THREE.Group();group.position.copy(center);group.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),normal);
    const material=new THREE.MeshStandardMaterial({color:0xffc878,emissive:0xffaa42,emissiveIntensity:1.5,roughness:.38});
    const hoop=new THREE.Mesh(new THREE.TorusGeometry(CONFIG.ringRadius,1.6,8,72),material);group.add(hoop);
    const halo=new THREE.Mesh(new THREE.TorusGeometry(CONFIG.ringRadius,4,8,72),new THREE.MeshBasicMaterial({color:0xffc976,transparent:true,opacity:.1,depthWrite:false}));group.add(halo);
    for(let j=0;j<8;j++) {const tick=new THREE.Mesh(new THREE.BoxGeometry(1.3,6,1.8),new THREE.MeshBasicMaterial({color:0xfff1c4}));const a=j*Math.PI/4;tick.position.set(Math.sin(a)*CONFIG.ringRadius,Math.cos(a)*CONFIG.ringRadius,0);tick.rotation.z=-a;group.add(tick);}
    const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;const ctx=canvas.getContext('2d');
    ctx.fillStyle='#173f43';ctx.beginPath();ctx.arc(64,64,53,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#ffd18a';ctx.lineWidth=4;ctx.stroke();ctx.font='bold 68px monospace';ctx.fillStyle='#fff0c9';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(index+1),64,66);
    const label=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas),depthTest:false}));label.position.set(0,CONFIG.ringRadius+14,0);label.scale.set(19,19,1);group.add(label);scene.add(group);
    return {center,normal,group,hoop,halo,material};
  });
  const routePositions=[];ROUTE.forEach(p=>routePositions.push(p.x,p.y,p.z));
  const trail=new THREE.Line(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(routePositions,3)),new THREE.LineDashedMaterial({color:0xa8e7d4,transparent:true,opacity:.16,dashSize:10,gapSize:24}));trail.computeLineDistances();scene.add(trail);
  function update(current,time) {
    rings.forEach((r,i)=>{r.group.visible=i>=current;r.material.color.setHex(i===current?0xffc878:0x75c8bf);r.material.emissive.setHex(i===current?0xff9b2f:0x327568);r.material.emissiveIntensity=i===current?1.4+Math.sin(time*2)*.25:.3;r.halo.visible=i===current;r.group.scale.setScalar(i===current?1:0.92);});
  }
  // Intersect the swept movement segment, so a fast frame cannot skip a gate.
  function crossed(current,previous,position) {
    const r=rings[current];if(!r)return false;
    const a=previous.clone().sub(r.center).dot(r.normal),b=position.clone().sub(r.center).dot(r.normal);
    if(a>=0||b<0||b-a<1e-7)return false;
    const hit=previous.clone().lerp(position,-a/(b-a));return hit.distanceTo(r.center)<CONFIG.ringRadius-3;
  }
  return {rings,update,crossed};
}
