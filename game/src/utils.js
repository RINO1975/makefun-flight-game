export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => { const t = clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
export const wrapAngle = angle => ((angle % (Math.PI*2)) + Math.PI*2) % (Math.PI*2);
export const angleDelta = (a, b) => Math.atan2(Math.sin(b-a), Math.cos(b-a));
export const damp = (a, b, rate, dt) => lerp(a,b,1-Math.exp(-rate*dt));
export const headingTo = (a, b) => Math.atan2(b.x-a.x, -(b.z-a.z));
export function mulberry32(seed) {
  return () => { let t = seed += 0x6D2B79F5; t = Math.imul(t ^ t>>>15, t|1); t ^= t + Math.imul(t ^ t>>>7, t|61); return ((t ^ t>>>14)>>>0)/4294967296; };
}
// Hash integer lattice corners, then ease both axes: no mutable RNG state in heightAt.
export function createValueNoise(seed) {
  function lattice(x,z) {
    let n = Math.imul(x,374761393) ^ Math.imul(z,668265263) ^ seed;
    n = Math.imul(n ^ n>>>13,1274126177); return ((n ^ n>>>16)>>>0)/4294967295;
  }
  return (x,z) => {
    const ix=Math.floor(x), iz=Math.floor(z), sx=x-ix, sz=z-iz;
    const u=sx*sx*(3-2*sx), v=sz*sz*(3-2*sz);
    return lerp(lerp(lattice(ix,iz),lattice(ix+1,iz),u),lerp(lattice(ix,iz+1),lattice(ix+1,iz+1),u),v);
  };
}
export function formatTime(seconds) {
  const t=Math.floor(seconds); return `${String(Math.floor(t/60)).padStart(2,'0')}:${String(t%60).padStart(2,'0')}`;
}
