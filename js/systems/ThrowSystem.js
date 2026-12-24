import { GAME } from "../config/game.js";
export class ThrowSystem {
  constructor(scene,ballSystem){this.scene=scene;this.ballSystem=ballSystem;this.nextThrowAt=0;this.chuckit=scene.add.image(-80,0,"chuckit").setDepth(2000).setScale(.55).setAlpha(0);}
  reset(now){this.nextThrowAt=now+900;}
  update(now,activeCount,level){if(now<this.nextThrowAt||activeCount>=Math.min(3,1+Math.floor(level/2)))return;this.throwBall(level);this.nextThrowAt=now+Math.max(950,2100-level*140);}
  throwBall(level){
    const cam=this.scene.cameras.main, view=cam.worldView, d=this.scene.daisy;
    const left=Math.max(25,view.left+38), right=Math.min(GAME.world.width-25,view.right-38);
    const side=d.sprite.x<(left+right)/2?"right":"left", x=side==="left"?left:right;
    const y=Phaser.Math.Clamp(d.groundY+Phaser.Math.Between(-75,75),GAME.world.floorMinY,GAME.world.floorMaxY);
    const spread=Math.min(200,65+level*25);
    const targetX=Phaser.Math.Clamp(d.sprite.x+Phaser.Math.Between(-spread,spread),left,right);
    const targetY=Phaser.Math.Clamp(d.groundY+Phaser.Math.Between(-60,60),GAME.world.floorMinY+8,GAME.world.floorMaxY-8);
    const vz=Phaser.Math.Between(590,740), t=2*vz/GAME.ball.gravity;
    this.ballSystem.launch({x,y,vx:(targetX-x)/t,vy:-vz,groundVy:(targetY-y)/t,landingX:targetX,landingY:targetY});
    this.scene.tweens.killTweensOf(this.chuckit);this.chuckit.setPosition(x,y-110).setFlipX(side==="right").setAlpha(.95).setRotation(side==="left"?-.8:.8);
    this.scene.tweens.add({targets:this.chuckit,rotation:0,alpha:0,duration:650,ease:"Cubic.easeOut"});
  }
}
