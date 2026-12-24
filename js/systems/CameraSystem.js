import { GAME } from "../config/game.js";
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export class CameraSystem {
  constructor(scene,target){
    this.scene=scene;this.target=target;const c=scene.cameras.main;
    c.setBounds(0,0,GAME.world.width,GAME.world.height);c.setZoom(this.getZoom());this.frame(1);
  }
  get portrait(){const c=this.scene.cameras.main;return c.height>c.width;}
  getZoom(){const c=this.scene.cameras.main;return this.portrait?clamp(c.height/740,.55,1.25):clamp(c.height/690,.50,1);}
  get center(){const c=this.scene.cameras.main;return {x:c.scrollX+c.width/2,y:c.scrollY+c.height/2};}
  safeView(pad=0){const c=this.scene.cameras.main,m=this.center;const hw=c.width/(2*c.zoom),hh=c.height/(2*c.zoom);
    const px=pad/c.zoom+Math.abs(Math.sin(c.rotation))*hh,py=pad/c.zoom+Math.abs(Math.sin(c.rotation))*hw;
    return {left:Math.max(20,m.x-hw+px),right:Math.min(GAME.world.width-20,m.x+hw-px),top:m.y-hh+py,bottom:m.y+hh-py};
  }
  screenPoint(x,y){const c=this.scene.cameras.main,m=this.center,a=c.rotation;const dx=(x-m.x)*c.zoom,dy=(y-m.y)*c.zoom;
    return {x:c.width/2+dx*Math.cos(a)-dy*Math.sin(a),y:c.height/2+dx*Math.sin(a)+dy*Math.cos(a)};
  }
  frame(a){
    const c=this.scene.cameras.main,d=this.target;const portrait=this.portrait;const zoom=this.getZoom();
    c.zoom+=(zoom-c.zoom)*a;const hw=c.width/(2*c.zoom),hh=c.height/(2*c.zoom);
    const vx=d.velocity.x, vy=d.velocity.y,lead=clamp(vx/440,-1,1)*(portrait?42:110);
    const balls=this.scene.balls?.getChildren()||[];
    const candidate=balls.filter(b=>b.active&&b.flightData&&!b.flightData.retiring).sort((a,b)=>Math.abs(a.x-d.sprite.x)-Math.abs(b.x-d.sprite.x))[0];
    let focusX=d.sprite.x+lead;
    if(candidate&&Math.abs(candidate.x-d.sprite.x)<hw*1.55)focusX+=clamp((candidate.x-d.sprite.x)*.23,-hw*.23,hw*.23);
    const centerX=clamp(focusX,Math.min(hw,GAME.world.width/2),Math.max(GAME.world.width-hw,GAME.world.width/2));
    // On portrait screens keep the action lower-middle, but above the thumb controls.
    const centerY=clamp(d.groundY-(portrait?hh*.34:hh*.27)+clamp(vy/440,-1,1)*18,Math.min(hh,GAME.world.height/2),Math.max(GAME.world.height-hh,GAME.world.height/2));
    c.scrollX+=(centerX-c.width/2-c.scrollX)*a;c.scrollY+=(centerY-c.height/2-c.scrollY)*a;
    const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const edge=Math.min(centerX-hw,GAME.world.width-centerX-hw);
    const bank=reduced?0:clamp(-vx/440,-1,1)*GAME.camera.bankRadians*clamp(edge/55,0,1);
    c.rotation+=(bank-c.rotation)*a*.65;
  }
  update(delta){this.frame(1-Math.exp(-6*Math.min(delta,50)/1000));}
}
