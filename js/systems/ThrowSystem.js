import { GAME } from "../config/game.js";
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export class ThrowSystem {
  constructor(scene,ballSystem){
    this.scene=scene;this.ballSystem=ballSystem;this.nextThrowAt=0;this.pending=null;this.lastThrow=0;
    this.launcher=document.querySelector("#throw-launcher");this.callout=document.querySelector("#throw-callout");
    scene.events.once("shutdown",()=>this.hide());
  }
  reset(now){this.nextThrowAt=now+450;this.lastThrow=now;this.pending=null;this.hide();}
  hide(){this.launcher?.classList.remove("ready","swing");this.callout?.classList.remove("is-active");}
  update(now,activeCount,level){
    const scene=this.scene, d=scene.daisy, view=scene.cameraSystem.safeView(30), cfg=GAME.throws;
    const active=scene.balls.getChildren().filter(b=>b.active&&b.flightData);
    const useful=active.filter(b=>{
      const f=b.flightData, inside=b.x>=view.left-25&&b.x<=view.right+25;
      const near=Math.hypot(b.x-d.sprite.x,f.baseY-d.groundY)<Math.max(100,(view.right-view.left)*.67);
      const moving=!f.roll||Math.hypot(f.vx,f.groundVy)>50;
      return inside&&near&&(moving||f.age<2.8);
    });
    for(const b of active){
      const f=b.flightData;
      if(!useful.includes(b)&&f.age>cfg.recycleAfter){this.ballSystem.retire(b);}
    }
    if(this.pending){
      this.launcher?.classList.add("ready");
      this.placeLauncher(this.plan(level,this.pending.side,this.pending.seed));
      if(now>=this.pending.at){const plan=this.plan(level,this.pending.side,this.pending.seed);this.release(plan);this.pending=null;this.lastThrow=now;this.nextThrowAt=now+cfg.waveDelay;}
      return;
    }
    if(now<this.nextThrowAt)return;
    const remaining=active.filter(b=>b.active);
    const cap=level>=3?3:2;
    if(remaining.length>=cap){if(!useful.length){this.ballSystem.retire(remaining.sort((a,b)=>b.flightData.age-a.flightData.age)[0]);}else return;}
    if(useful.length&&now-this.lastThrow<Math.max(1600,2500-level*170))return;
    if(useful.length>=Math.min(cap,level>=3?2:1)&&now-this.lastThrow<cfg.maxQuietMs)return;
    const side=d.sprite.x<(view.left+view.right)/2?"right":"left";
    this.pending={side,at:now+cfg.windupMs,seed:[Math.random()*2-1,Math.random()*2-1,Math.random()*2-1]};this.placeLauncher(this.plan(level,side,this.pending.seed));
    this.launcher?.classList.remove("swing");this.launcher?.classList.add("ready");
    if(this.callout){this.callout.textContent=side==="left"?"BALL INCOMING  ‹":"BALL INCOMING  ›";this.callout.classList.add("is-active");}
  }
  plan(level,side,seed=[0,0,0]){
    const d=this.scene.daisy, camera=this.scene.cameraSystem, view=camera.safeView(48);
    const l=Math.min(view.left,view.right),r=Math.max(view.left,view.right);
    const x=side==="left"?l:r;
    const easy=d.stamina<.35||this.scene.scoreSystem.streak===0;
    const spread=(easy?46:75)+Math.min(75,(level-1)*14);
    const travel=clamp((r-l)*.30,44,135);
    const leadX=clamp(d.velocity.x*.24,-travel,travel), leadY=clamp(d.velocity.y*.20,-42,42);
    // Target a visible, reachable point slightly ahead of the player, not a distant random lane.
    const offset=seed[0]*spread;
    const targetX=clamp(d.sprite.x+leadX+offset,Math.min(l+16,r),Math.max(r-16,l));
    const targetY=clamp(d.groundY+leadY+seed[1]*38,GAME.world.floorMinY+12,GAME.world.floorMaxY-32);
    const y=clamp(targetY+seed[2]*45,GAME.world.floorMinY+10,GAME.world.floorMaxY-30);
    const vz=easy?560:Math.min(700,600+level*14),t=2*vz/GAME.ball.gravity;
    return {side,x,y,vx:(targetX-x)/t,vy:-vz,groundVy:(targetY-y)/t,landingX:targetX,landingY:targetY};
  }
  placeLauncher(p){
    const c=this.scene.cameraSystem.screenPoint(p.x,p.y-24), el=this.launcher;
    if(!el)return;const cam=this.scene.cameras.main;
    el.style.left=clamp(c.x,38,cam.width-38)+"px";
    el.style.top=clamp(c.y,105,cam.height-125)+"px";
    el.dataset.side=p.side;
  }
  release(p){
    this.placeLauncher(p);this.launcher?.classList.remove("ready");this.launcher?.classList.add("swing");
    this.callout?.classList.remove("is-active");
    this.ballSystem.launch(p);
    this.scene.time.delayedCall(500,()=>{if(!this.pending)this.launcher?.classList.remove("swing");});
  }
}
