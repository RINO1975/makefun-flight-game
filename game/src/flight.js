import * as THREE from 'three';
import { CONFIG } from './config.js';
import { heightAt } from './terrain.js';
import { clamp, damp, angleDelta, wrapAngle } from './utils.js';
export function createFlightState() {
  return { position:new THREE.Vector3(-420,113,860), heading:0,pitch:0,roll:0,speed:66,throttle:.64,fuel:100,damage:0,verticalSpeed:0,grounded:false,stall:false };
}
export function isOverRunway(position) {
  const r=CONFIG.runway;return Math.abs(position.x-r.x)<r.width/2-2&&Math.abs(position.z-r.z)<r.length/2-7;
}
export function updateFlight(state,input,dt) {
  const s=state, c=CONFIG;
  s.throttle=s.fuel<=0?0:clamp(s.throttle+input.throttle*dt*.3,0,1);
  s.fuel=Math.max(0,s.fuel-dt*(.1+c.fuelDrain*s.throttle));
  s.roll=damp(s.roll,input.roll*c.maxBank,4.2,dt);
  s.pitch=clamp(s.pitch+input.pitch*c.pitchRate*dt,-c.maxPitch,c.maxPitch);
  if(Math.abs(input.pitch)<.04)s.pitch=damp(s.pitch,s.fuel>0?0:-.055,.24,dt);
  if(s.grounded) {
    s.speed=damp(s.speed,s.throttle*90, .75,dt);s.roll=damp(s.roll,0,7,dt);
    s.pitch=clamp(s.pitch,-.025,.18);
    if(s.speed>38&&s.pitch>.06) {s.grounded=false;s.position.y+=.4;}
  } else {
    const target=s.fuel>0?12+s.throttle*88:43;
    s.speed=clamp(damp(s.speed,target,.35,dt)-Math.sin(s.pitch)*dt*8,10,c.maxSpeed);
  }
  const authority=clamp(s.speed/40,.25,1);
  s.heading+=s.roll*s.speed*.0088*authority*dt*(s.grounded?.25:1);
  s.heading=wrapAngle(s.heading);
  s.stall=!s.grounded&&s.speed<c.stallSpeed;
  if(s.stall)s.pitch=damp(s.pitch,-.32,1.5,dt);
  const sink=s.stall?9+(c.stallSpeed-s.speed)*.35:(s.fuel<=0?2.8:Math.max(0,.3-s.throttle)*5);
  s.verticalSpeed=s.grounded?0:Math.sin(s.pitch)*s.speed-sink;
  const horizontal=s.speed*Math.cos(s.pitch);
  s.position.x+=Math.sin(s.heading)*horizontal*dt;s.position.z-=Math.cos(s.heading)*horizontal*dt;s.position.y+=s.verticalSpeed*dt;
  const runway=isOverRunway(s.position), surface=runway?c.runway.y:Math.max(0,heightAt(s.position.x,s.position.z));
  // A rolling aircraft must stay on pavement, even while the verge is lower.
  if(s.grounded&&!runway)return {type:'crash',reason:'RUNWAY EXCURSION — keep between the edge lights.'};
  // Gear clearance is measured from the fuselage origin, including on rollout.
  if(s.position.y<=surface+1.95) {
    s.position.y=surface+1.95;
    if(s.grounded)return null;
    if(surface<=.1){s.damage=100;return {type:'crash',reason:s.fuel<=0?'OUT OF FUEL — ditched in the sea.':'DITCHED — the sea is no runway.'};}
    if(!runway)return {type:'crash',reason:'TERRAIN IMPACT — climb above the island ridges.'};
    const aligned=Math.min(Math.abs(angleDelta(s.heading,0)),Math.abs(angleDelta(s.heading,Math.PI)))<.26;
    if(s.speed>60||s.verticalSpeed<-c.hardDescent||Math.abs(s.roll)>.48||!aligned) {s.damage=100;return {type:'crash',reason:'HARD IMPACT — align, slow down and level your wings.'};}
    if(s.speed>c.landingSpeed||s.verticalSpeed<-c.safeDescent||Math.abs(s.roll)>.18||Math.abs(s.pitch)>.18) {
      s.damage=clamp(s.damage+28+Math.max(0,-s.verticalSpeed-c.safeDescent)*7,0,100);
      if(s.damage>=100)return {type:'crash',reason:'AIRFRAME LOST — repeated hard touchdowns.'};
      s.position.y+=1.2;s.pitch=.09;s.speed*=.83;return {type:'hard',reason:'HARD TOUCHDOWN · +DAMAGE · go around or settle gently'};
    }
    s.grounded=true;s.pitch=0;s.roll=0;return {type:'landed'};
  }
  if(s.position.y>1400)s.pitch=Math.min(s.pitch,-.08);
  if(Math.abs(s.position.x)>c.maxWorldRadius||Math.abs(s.position.z)>c.maxWorldRadius)return {type:'crash',reason:'LOST AT SEA — stay with the island circuit.'};
  return null;
}
