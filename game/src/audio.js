import { mulberry32 } from './utils.js';
export function createAudio() {
  let context,master,engine,engineGain,windGain,muted=false;
  async function unlock() {
    try {
      if(!context) {
        context=new AudioContext();master=context.createGain();master.gain.value=muted?0:.23;master.connect(context.destination);
        engine=context.createOscillator();engine.type='sawtooth';engine.frequency.value=63;
        const filter=context.createBiquadFilter();filter.type='lowpass';filter.frequency.value=270;
        engineGain=context.createGain();engineGain.gain.value=0;engine.connect(filter).connect(engineGain).connect(master);engine.start();
        const buffer=context.createBuffer(1,context.sampleRate*2,context.sampleRate),data=buffer.getChannelData(0),rng=mulberry32(71);
        for(let i=0;i<data.length;i++)data[i]=rng()*2-1;
        const wind=context.createBufferSource();wind.buffer=buffer;wind.loop=true;
        const windFilter=context.createBiquadFilter();windFilter.type='lowpass';windFilter.frequency.value=650;
        windGain=context.createGain();windGain.gain.value=0;wind.connect(windFilter).connect(windGain).connect(master);wind.start();
      }
      if(context.state==='suspended')await context.resume();
    }catch { /* Flying remains possible if the browser has no audio device. */ }
  }
  function tone(frequency,start,length,type='sine',volume=.4) {
    if(!context||!master||context.state!=='running')return;const t=context.currentTime+start,osc=context.createOscillator(),gain=context.createGain();osc.type=type;osc.frequency.setValueAtTime(frequency,t);gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(volume,t+.012);gain.gain.exponentialRampToValueAtTime(.001,t+length);osc.connect(gain).connect(master);osc.start(t);osc.stop(t+length+.02);
  }
  return {unlock,toggleMute(){muted=!muted;if(master)master.gain.value=muted?0:.23;return muted;},
    update(s,active){if(!context||!engine)return;const t=context.currentTime;engine.frequency.setTargetAtTime(42+s.throttle*70+Math.sin(t*37)*1.3,t,.12);engineGain.gain.setTargetAtTime(active&&s.fuel>0?.13+s.throttle*.13:0,t,.15);windGain.gain.setTargetAtTime(active?s.speed/280:0,t,.2);},
    chime(){[660,880,1320].forEach((f,i)=>tone(f,i*.09,.45));},
    landed(){[523,659,784,1046].forEach((f,i)=>tone(f,i*.12,.5));},
    crash(){tone(63,0,.8,'triangle',.9);tone(39,.05,1.3,'sawtooth',.5);},
  };
}
