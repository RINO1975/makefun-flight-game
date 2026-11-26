import { CONFIG } from './config.js';
// Poses are paused tableaux of the live scene, not separate artwork.
export function applyScreenshotPose(state,mission) {
  const name=new URLSearchParams(location.search).get('shot');
  const poses={
    cover:{p:[-390,100,1380],heading:.025,pitch:-.025,roll:.18,speed:57,ring:7,time:128,fuel:47,camera:[-380,112,1450],look:[-420,55,980]},
    rings:{p:[1051,108,724],heading:-3.005,pitch:.015,roll:-.48,speed:67,ring:5,time:98,fuel:56,camera:[1098,123,635],look:[1010,105,900]},
    landing:{p:[-420,25.5,660],heading:0,pitch:.045,roll:0,speed:36,ring:8,time:147,fuel:39,camera:[-390,36,719],look:[-424,20,330]},
    vista:{p:[-830,560,740],heading:.38,pitch:.035,roll:-.16,speed:71,ring:3,time:65,fuel:72,camera:[-900,595,820],look:[60,275,-570]},
    title:{p:[-420,CONFIG.runway.y+1.95,500],heading:Math.PI,pitch:0,roll:0,speed:0,ring:0,time:0,fuel:100,camera:[-449,29,553],look:[-397,60,-120]},
  };
  const pose=poses[name];if(!pose)return null;
  state.position.set(...pose.p);Object.assign(state,{heading:pose.heading,pitch:pose.pitch,roll:pose.roll,speed:pose.speed,throttle:name==='landing'?.12:name==='title'?0:.56,fuel:pose.fuel});
  mission.ring=pose.ring;mission.elapsed=pose.time;mission.score=pose.ring*100;mission.mode=name==='title'?'title':'playing';
  return {...pose,name};
}
