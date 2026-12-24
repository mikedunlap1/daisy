import { GAME } from "../config/game.js";
export class CameraSystem {
  constructor(scene,target){this.scene=scene;this.target=target;const cam=scene.cameras.main;cam.setBounds(0,0,GAME.world.width,GAME.world.height);cam.setZoom(this.getZoom());cam.centerOn(target.sprite.x,target.groundY-120);}
  getZoom(){const c=this.scene.cameras.main;return Math.max(.58,Math.min(1,c.height/690));}
  update(delta){
    const c=this.scene.cameras.main, d=this.target, a=1-Math.exp(-7*Math.min(delta,50)/1000);
    c.zoom=Phaser.Math.Linear(c.zoom,this.getZoom(),a);
    const lead=Phaser.Math.Clamp(d.velocity.x/440,-1,1)*115;
    c.scrollX=Phaser.Math.Linear(c.scrollX,d.sprite.x+lead-c.width/2,a);
    c.scrollY=Phaser.Math.Linear(c.scrollY,d.groundY-110-c.height/2,a);
  }
}
