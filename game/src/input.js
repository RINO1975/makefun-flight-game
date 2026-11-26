import { clamp } from './utils.js';
export function createInput(onGesture) {
  const keys=new Set(),actions=[];let mouseX=0,mouseY=0,lastMouse=-10000;
  const blocked=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ControlLeft','ControlRight','ShiftLeft','ShiftRight'];
  window.addEventListener('keydown',e=>{
    if(blocked.includes(e.code)||['KeyW','KeyA','KeyS','KeyD'].includes(e.code))e.preventDefault();onGesture();keys.add(e.code);
    if(!e.repeat){const action={Enter:'start',KeyR:'restart',KeyP:'pause',KeyC:'camera',KeyM:'mute'}[e.code];if(action)actions.push(action);}
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>{keys.clear();mouseX=mouseY=0;actions.push('blur');});
  window.addEventListener('pointermove',e=>{mouseX=clamp((e.clientX/innerWidth-.5)*2,-1,1);mouseY=clamp((.5-e.clientY/innerHeight)*2,-1,1);lastMouse=performance.now();});
  window.addEventListener('pointerleave',()=>{mouseX=mouseY=0;});
  window.addEventListener('pointerdown',e=>{onGesture();if(e.button===0)actions.push('start');});
  return { read() {
    const has=(...codes)=>codes.some(c=>keys.has(c));
    const keyboardRoll=Number(has('ArrowRight','KeyD'))-Number(has('ArrowLeft','KeyA'));
    const keyboardPitch=Number(has('ArrowUp','KeyW'))-Number(has('ArrowDown','KeyS'));
    // Let the mouse rest without leaving a permanent banking command behind.
    const influence=clamp(1-(performance.now()-lastMouse)/1800,0,1)*.24;
    return {roll:clamp(keyboardRoll+(keyboardRoll?0:mouseX*influence),-1,1),pitch:clamp(keyboardPitch+(keyboardPitch?0:mouseY*influence),-1,1),throttle:Number(has('ShiftLeft','ShiftRight'))-Number(has('ControlLeft','ControlRight'))};
  },takeActions(){return actions.splice(0);},reset(){keys.clear();mouseX=mouseY=0;lastMouse=-10000;} };
}
