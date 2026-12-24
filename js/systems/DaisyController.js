import { GAME } from "../config/game.js";
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const scaleAt = y => Phaser.Math.Linear(.70,1.12,clamp((y-GAME.world.floorMinY)/(GAME.world.floorMaxY-GAME.world.floorMinY),0,1));
export class DaisyController {
  constructor(scene, variant) {
    this.scene=scene; this.variant=variant; this.stamina=1; this.jumpHeight=0; this.jumpVelocity=0; this.groundY=GAME.world.startY; this.velocity=new Phaser.Math.Vector2(); this.direction="se"; this.actionUntil=0; this.jumpCooldown=0; this.totalTravel=0;
    this.shadow=scene.add.ellipse(GAME.world.startX,this.groundY,76,17,0x18241a,.34);
    this.sprite=scene.add.sprite(GAME.world.startX,this.groundY,"daisy","run-se-0.png").setOrigin(.5,192/208);
  }
  update(input,delta,jumpPressed=false) {
    const dt=Math.min(delta,50)/1000, stats=this.variant.stats;
    const moving=input.lengthSq()>.015, speed=GAME.daisy.baseSpeed*stats.speed*(.82+.18*this.stamina);
    const target=input.clone().scale(speed);
    const accel=GAME.daisy.baseAcceleration*stats.acceleration;
    const change=target.subtract(this.velocity);
    if(change.length()>accel*dt) change.setLength(accel*dt);
    this.velocity.add(change);
    this.jumpCooldown=Math.max(0,this.jumpCooldown-dt);
    if(jumpPressed && !this.jumpCooldown && this.jumpHeight===0 && this.stamina>=.12){
      this.jumpVelocity=GAME.daisy.jumpVelocity; this.jumpCooldown=.42; this.stamina-=.12;
      if(moving) this.velocity.add(input.clone().scale(140));
    }
    if(this.jumpVelocity || this.jumpHeight){
      this.jumpHeight+=this.jumpVelocity*dt; this.jumpVelocity-=GAME.daisy.jumpGravity*dt;
      if(this.jumpHeight<=0){this.jumpHeight=0;this.jumpVelocity=0;}
    }
    const previousX=this.sprite.x,previousY=this.groundY;
    const depthScale=scaleAt(this.groundY);
    const next=this.scene.terrain.resolve(previousX,previousY,previousX+this.velocity.x*dt*depthScale,previousY+this.velocity.y*dt*depthScale);
    this.sprite.x=next.x;this.groundY=next.y;
    if(Math.abs(next.x-previousX)<.1)this.velocity.x=0;
    if(Math.abs(next.y-previousY)<.1)this.velocity.y=0;
    this.totalTravel+=Math.hypot(this.sprite.x-previousX,this.groundY-previousY);
    this.sprite.y=this.groundY-this.jumpHeight*.65;
    this.sprite.setDisplaySize(GAME.render.daisyWidth*depthScale,GAME.render.daisyHeight*depthScale);
    this.sprite.setDepth(100+this.groundY);
    this.shadow.setPosition(this.sprite.x,this.groundY+3).setDepth(99+this.groundY).setScale(depthScale*(1-this.jumpHeight/600),depthScale).setAlpha(.32-this.jumpHeight/850);
    this.stamina=clamp(this.stamina+(moving?-.035/stats.stamina:.22*stats.stamina)*dt,0,1);
    if(moving&&this.velocity.length()>25){
      const a=Math.atan2(this.velocity.y,this.velocity.x);
      this.direction=["e","se","s","sw","w","nw","n","ne"][(Math.round(a/(Math.PI/4))+8)%8];
    }
    const mirror={w:"e",nw:"ne",sw:"se"}, dir=mirror[this.direction]||this.direction;
    this.sprite.setFlipX(Boolean(mirror[this.direction]));
    if(this.jumpHeight>0){this.sprite.stop().setFrame(`run-${dir}-3.png`);}
    else if(this.scene.time.now<this.actionUntil){this.sprite.stop().setFrame(`run-${dir}-2.png`);}
    else if(this.velocity.length()<30){this.sprite.stop().setFrame(`run-${dir}-0.png`);}
    else {const state=this.velocity.length()>260?"sprint":this.velocity.length()>120?"run":"walk";this.sprite.play(`daisy-${state}-${dir}`,true);}
  }
  tryCatch(ball) {
    const d=ball.flightData;
    if(!ball.active||!d||d.caught)return null;
    // Require actual world-space movement after each throw, not joystick input or jumping in place.
    const travel=this.totalTravel-(d.launchTravel??this.totalTravel);
    if(travel<48)return null;
    const air=this.jumpHeight>20&&d.height>35;
    const assist=this.scene.cameras.main.height>this.scene.cameras.main.width?1.20:1;
    const s=scaleAt(this.groundY), rx=(air?76:58)*s*this.variant.stats.focus**.35*assist, ry=(air?55:40)*s*assist;
    const dx=ball.x-this.sprite.x, dy=d.baseY-this.groundY;
    const reachable=air?Math.abs(d.height-this.jumpHeight)<85:d.height<78;
    if(dx*dx/(rx*rx)+dy*dy/(ry*ry)>1||!reachable)return null;
    d.caught=true; const result={x:ball.x,y:ball.y,air};d.shadow.destroy();d.marker?.destroy();ball.destroy();this.actionUntil=this.scene.time.now+200;this.stamina=Math.min(1,this.stamina+.07);return result;
  }
}
