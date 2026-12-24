import { GAME } from "../config/game.js";
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export class BallPhysicsSystem {
  constructor(scene,group){this.scene=scene;this.group=group;}
  launch({x,y,vx,vy,groundVy=0,landingX,landingY}){
    const shadow=this.scene.add.ellipse(x,y,32,10,0x17251a,.35);
    const marker=this.scene.add.ellipse(landingX??x,landingY??y,44,19,0xe4ff86,.15).setStrokeStyle(2,0xf1ffbc,.9);
    const ball=this.scene.physics.add.sprite(x,y,"tennis-ball"); this.group.add(ball);ball.body.enable=false;
    ball.flightData={height:0,zVelocity:-vy,vx,groundVy,baseY:y,age:0,bounces:0,caught:false,shadow,marker,roll:false};
    ball.setDisplaySize(GAME.render.ballSize,GAME.render.ballSize);return ball;
  }
  retire(ball){
    if(!ball?.active||!ball.flightData)return;
    const d=ball.flightData;d.shadow?.destroy();d.marker?.destroy();ball.destroy();
  }
  update(delta,park){
    const dt=Math.min(delta,50)/1000;
    for(const ball of [...this.group.getChildren()]){
      const d=ball.flightData;if(!d||!ball.active)continue;
      d.age+=dt;const oldX=ball.x,oldY=d.baseY;ball.x+=d.vx*dt;d.baseY+=d.groundVy*dt;
      if(ball.x<22||ball.x>GAME.world.width-22){ball.x=clamp(ball.x,22,GAME.world.width-22);d.vx*=-.72;}
      const terrain=this.scene.terrain,bounds=terrain.boundsAt(ball.x,4);
      if(d.baseY<bounds.min||d.baseY>bounds.max){d.baseY=clamp(d.baseY,bounds.min,bounds.max);d.groundVy*=-.65;}
      if((d.roll||d.height<18)&&terrain.isBlocked(ball.x,d.baseY,3)){
        const point=terrain.resolve(oldX,oldY,ball.x,d.baseY,22,3);
        if(Math.abs(point.x-ball.x)>.1)d.vx*=-.72;
        if(Math.abs(point.y-d.baseY)>.1)d.groundVy*=-.72;
        ball.x=point.x;d.baseY=point.y;
      }
      if(!d.roll){d.height+=d.zVelocity*dt;d.zVelocity-=GAME.ball.gravity*dt;
        if(d.height<=0){d.height=0;d.zVelocity=Math.abs(d.zVelocity)*GAME.ball.bounceDamping;d.vx*=.84;d.groundVy*=.84;d.bounces++;
          if(d.bounces===1){d.marker?.destroy();d.marker=null;}
          if(d.zVelocity<100){d.zVelocity=0;d.roll=true;}
        }
      } else {const drag=Math.exp(-1.75*dt/Math.max(.5,park.groundFriction));d.vx*=drag;d.groundVy*=drag;}
      const scale=Phaser.Math.Linear(.7,1.12,clamp((d.baseY-GAME.world.floorMinY)/(GAME.world.floorMaxY-GAME.world.floorMinY),0,1));
      ball.y=d.baseY-d.height*.65;ball.setDisplaySize(GAME.render.ballSize*scale,GAME.render.ballSize*scale);
      ball.setDepth(101+d.baseY);ball.rotation+=d.vx*dt*.022;
      d.shadow.setPosition(ball.x,d.baseY+3).setDepth(99+d.baseY).setScale(scale*(1-clamp(d.height/550,0,.65)),scale).setAlpha(clamp(.36-d.height/800,.1,.36));
      if(d.marker){d.marker.setDepth(98+(d.marker.y)).setAlpha(.45+.22*Math.sin(d.age*8));}
      if(d.age>GAME.ball.lifeSeconds-2)ball.setAlpha(.65+.35*Math.sin(d.age*12)**2);
      if(d.age>GAME.ball.lifeSeconds){this.scene.scoreSystem?.miss();this.retire(ball);}
    }
  }
}
