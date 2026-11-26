import * as THREE from 'three';
import { CONFIG, ROUTE } from './config.js';
import { heightAt } from './terrain.js';
import { clamp, angleDelta, headingTo, formatTime } from './utils.js';
const $=id=>document.getElementById(id);
export function createHUD() {
  const ids=['speed','altitude','heading','fuel','throttle','damage','ring','timer','score','objective','target-distance','target-bearing','clearance','status','message','message-detail','fuel-fill','throttle-fill','damage-fill','compass-track','horizon-world','horizon-roll','waypoint','waypoint-label'];
  const el=Object.fromEntries(ids.map(id=>[id,$(id)]));let messageUntil=0,lastMapTime=-1;
  const projection=new THREE.Vector3(),cameraForward=new THREE.Vector3();
  const map=$('map'),ctx=map.getContext('2d'),base=document.createElement('canvas');base.width=base.height=200;const bg=base.getContext('2d');
  for(let y=0;y<100;y++)for(let x=0;x<100;x++){
    const h=heightAt((x/100-.5)*3900,(y/100-.5)*3900);
    bg.fillStyle=h<0?'#123e47':h<12?'#a9a981':h<220?'#3d7161':'#778579';bg.fillRect(x*2,y*2,2,2);
  }
  bg.strokeStyle='#85beb5';bg.globalAlpha=.14;for(let i=0;i<=200;i+=40){bg.beginPath();bg.moveTo(i,0);bg.lineTo(i,200);bg.moveTo(0,i);bg.lineTo(200,i);bg.stroke();}bg.globalAlpha=1;
  function drawNavigation(s,mission) {
    ctx.clearRect(0,0,200,200);ctx.drawImage(base,0,0);const point=p=>[(p.x/3900+.5)*200,(p.z/3900+.5)*200];
    ctx.strokeStyle='#a8d9c0';ctx.globalAlpha=.5;ctx.setLineDash([2,4]);ctx.beginPath();ROUTE.forEach((p,i)=>{const [x,y]=point(p);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);});ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;
    ROUTE.forEach((p,i)=>{const [x,y]=point(p);ctx.fillStyle=i<mission.ring?'#73b29b':i===mission.ring?'#ffcf85':'#b8cbc0';ctx.beginPath();ctx.arc(x,y,i===mission.ring?4:2,0,6.283);ctx.fill();});
    const r=CONFIG.runway,[rx,ry]=point(r);ctx.fillStyle='#e8ead0';ctx.fillRect(rx-1,ry-20,2,40);
    const [x,y]=point(s.position);ctx.save();ctx.translate(x,y);ctx.rotate(s.heading);ctx.strokeStyle='#fff5d3';ctx.fillStyle='#ffb46f';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(4,5);ctx.lineTo(0,3);ctx.lineTo(-4,5);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
  }
  function announce(title,detail='',now=0,duration=3) {el.message.textContent=title;el['message-detail'].textContent=detail;messageUntil=now+duration;}
  function showScreen(mode,mission,reason='') {
    $('title-screen').hidden=mode!=='title';$('pause-screen').hidden=mode!=='paused';$('result-screen').hidden=!['complete','crashed'].includes(mode);
    document.body.classList.toggle('title-mode',mode==='title');
    if(mode==='complete'||mode==='crashed') {
      $('result-eyebrow').textContent=mode==='complete'?'SORTIE COMPLETE / NUSA AIR SERVICE':'SORTIE ENDED / CENDRAWASIH-7';
      $('result-title').textContent=mode==='complete'?'LANDED':'CRASHED';$('result-reason').textContent=reason;
      $('breakdown').hidden=mode!=='complete';$('result-rings').textContent=mission.ring*100;$('result-landing').textContent=mission.landingBonus||0;$('result-fuel').textContent=mission.fuelBonus||0;$('result-total').textContent=mission.score;
    }
  }
  function update(s,mission,target,camera,now,muted) {
    const hdg=((s.heading*180/Math.PI)%360+360)%360;
    el.speed.textContent=Math.round(s.speed*3.6);el.altitude.textContent=Math.round(s.position.y);el.heading.textContent=String(Math.round(hdg)%360).padStart(3,'0');
    for(const [name,value] of [['fuel',s.fuel],['throttle',s.throttle*100],['damage',s.damage]]){el[name].textContent=Math.round(value);el[`${name}-fill`].style.width=`${clamp(value,0,100)}%`;}
    el.ring.textContent=mission.ring<8?`${String(mission.ring+1).padStart(2,'0')} / 08`:'08 / 08';el.timer.textContent=formatTime(mission.elapsed);el.score.textContent=String(mission.score).padStart(4,'0');
    const landing=mission.ring===8;
    el.objective.textContent=landing?'LAND · NUSA COAST / RUNWAY 36':ROUTE[mission.ring].name.toUpperCase();
    const distance=Math.hypot(target.x-s.position.x,target.z-s.position.z);
    el['target-distance'].textContent=distance>999?`${(distance/1000).toFixed(2)} km`:`${Math.round(distance)} m`;
    const delta=angleDelta(s.heading,headingTo(s.position,target))*180/Math.PI;
    el['target-bearing'].textContent=`${Math.abs(delta)<6?'↑ AHEAD':delta>0?'↱ RIGHT':'↰ LEFT'} ${Math.round(Math.abs(delta))}°`;
    el.clearance.textContent=`RAD ${Math.max(0,Math.round(s.position.y-Math.max(0,heightAt(s.position.x,s.position.z))))} M`;
    const warning=s.fuel<=0?'ENGINE OUT · GLIDE':s.stall?'STALL · LOWER NOSE':s.fuel<22?'LOW FUEL':s.damage>60?'AIRFRAME CAUTION':s.grounded?'ON THE RUNWAY':'FLIGHT SYSTEMS NORMAL';
    el.status.textContent=warning;el.status.classList.toggle('warn',s.stall||s.fuel<22||s.damage>60);$('mute-label').textContent=muted?'M · MUTED':'M · SOUND ON';
    el['compass-track'].style.transform=`translateX(${-hdg*2}px)`;
    el['horizon-roll'].style.transform=`rotate(${-s.roll*180/Math.PI}deg)`;el['horizon-world'].style.transform=`translateY(${s.pitch*100}px)`;
    $('flash-message').classList.toggle('visible',now<messageUntil);
    const inFront=projection.copy(target).sub(camera.position).dot(camera.getWorldDirection(cameraForward))>0;
    const projected=projection.copy(target).project(camera);
    el.waypoint.style.display=mission.mode==='playing'&&inFront&&Math.abs(projected.x)<.88&&Math.abs(projected.y)<.65?'block':'none';
    el.waypoint.style.left=`${(projected.x*.5+.5)*100}%`;el.waypoint.style.top=`${(-projected.y*.5+.5)*100}%`;el['waypoint-label'].textContent=landing?'RWY 36':`GATE ${mission.ring+1}`;
    if(now-lastMapTime>.1){drawNavigation(s,mission);lastMapTime=now;}
  }
  return {announce,showScreen,update};
}
