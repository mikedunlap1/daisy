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
    const side=d.sprite.x-view.left>view.right-d.sprite.x?"left":"right";
    this.pending={side,at:now+cfg.windupMs,seed:[Math.random()*2-1,Math.random()*2-1,Math.random()*2-1]};this.placeLauncher(this.plan(level,side,this.pending.seed));
    this.launcher?.classList.remove("swing");this.launcher?.classList.add("ready");
    if(this.callout){this.callout.textContent="CHASE THE LANDING RING";this.callout.classList.add("is-active");}
  }
  plan(level,side,seed=[0,0,0]){
    const d=this.scene.daisy, camera=this.scene.cameraSystem, view=camera.safeView(48);
    const l=Math.min(view.left,view.right),r=Math.max(view.left,view.right);
    const easy=d.stamina<.35||this.scene.scoreSystem.streak===0;
    const gap=(easy?105:130)+Math.min(35,(level-1)*9);
    const minX=l+12,maxX=Math.max(minX,r-12), terrain=this.scene.terrain;
    // Prefer a throw on the same side as its landing point, away from Daisy.
    // The reachable target must require pursuit even when the player is idle.
    const positions=[];
    for(const sign of [-1,1]){
      for(const ySign of [-1,1]){
        const tx=clamp(d.sprite.x+sign*(gap+seed[0]*18),minX,maxX);
        const landing=terrain.landingPoint(tx,d.groundY+ySign*(65+seed[1]*22));
        const ty=landing.y;
        if(landing.x<minX||landing.x>maxX)continue;
        const distance=Math.hypot(landing.x-d.sprite.x,ty-d.groundY);
        const forward=(landing.x-d.sprite.x)*d.velocity.x+(ty-d.groundY)*d.velocity.y;
        const preferred=sign===(side==="left"?-1:1)?12:0;
        positions.push({tx:landing.x,ty,sign,distance,rank:distance+preferred+clamp(forward/2500,-24,24)+seed[2]*ySign*8});
      }
    }
    const eligible=positions.filter(p=>p.distance>=95);
    const p=(eligible.length?eligible:positions).sort((a,b)=>b.rank-a.rank)[0]||{tx:clamp(d.sprite.x,minX,maxX),ty:terrain.landingPoint(clamp(d.sprite.x,minX,maxX),d.groundY).y,sign:side==="left"?-1:1};
    const targetX=p.tx,targetY=p.ty,actualSide=p.sign<0?"left":"right";
    const x=actualSide==="left"?l:r;
    const y=terrain.clampPoint(x,targetY+seed[2]*22,22,8).y;
    const vz=easy?560:Math.min(700,600+level*14),t=2*vz/GAME.ball.gravity;
    return {side:actualSide,x,y,vx:(targetX-x)/t,vy:-vz,groundVy:(targetY-y)/t,landingX:targetX,landingY:targetY};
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
