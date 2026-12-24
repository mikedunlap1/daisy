// Request permissions in a tap handler, then verify that actual sensor data arrives.
export function readSample(event,source){
  if(source==="orientation"){
    if(!Number.isFinite(event.beta)||!Number.isFinite(event.gamma))return null;
    return {beta:event.beta,gamma:event.gamma,source};
  }
  const g=event.accelerationIncludingGravity;
  if(!g||![g.x,g.y,g.z].every(Number.isFinite)||Math.hypot(g.x,g.y,g.z)<2)return null;
  return {beta:Math.atan2(-g.y,Math.hypot(g.x,g.z))*180/Math.PI,gamma:Math.atan2(g.x,Math.hypot(g.y,g.z))*180/Math.PI,source};
}
export function orientationAngle(){return screen.orientation?.angle??window.orientation??0;}
export async function requestMotion(){
  const apis=[window.DeviceOrientationEvent,window.DeviceMotionEvent].filter(Boolean);
  if(!apis.length)return false;
  const requests=apis.map(api=>{try{return typeof api.requestPermission==="function"?Promise.resolve(api.requestPermission()):Promise.resolve("granted");}catch(e){return Promise.reject(e);}});
  const results=await Promise.allSettled(requests);
  return results.some(r=>r.status==="fulfilled"&&r.value==="granted");
}
export function watchMotion(onSample){
  let lastOrientation=-Infinity;
  const orientation=e=>{const sample=readSample(e,"orientation");if(sample){lastOrientation=performance.now();onSample({...sample,angle:orientationAngle()});}};
  const motion=e=>{if(performance.now()-lastOrientation<450)return;const sample=readSample(e,"gravity");if(sample)onSample({...sample,angle:orientationAngle()});};
  window.addEventListener("deviceorientation",orientation);
  window.addEventListener("devicemotion",motion);
  return ()=>{window.removeEventListener("deviceorientation",orientation);window.removeEventListener("devicemotion",motion);};
}
