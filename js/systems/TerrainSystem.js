import { GAME } from "../config/game.js";
import { BACKYARD_TERRAIN } from "../config/backyardTerrain.js";
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const interpolate=(line,x)=>{
  if(x<=line[0][0])return line[0][1];
  for(let i=1;i<line.length;i++){const [bx,by]=line[i], [ax,ay]=line[i-1];if(x<=bx)return ay+(by-ay)*(x-ax)/(bx-ax);}
  return line[line.length-1][1];
};
export class TerrainSystem{
  constructor(park,world=GAME.world){
    this.world=world;this.enabled=park.id==="backyard";
    const cfg=BACKYARD_TERRAIN;
    this.scale=Math.max(world.width/cfg.sourceWidth,world.height/cfg.sourceHeight);
    this.ox=(world.width-cfg.sourceWidth*this.scale)/2;this.oy=(world.height-cfg.sourceHeight*this.scale)/2;
    this.props=this.enabled?cfg.props.map(p=>({id:p.id,x:this.ox+p.base[0]*this.scale,y:this.oy+p.base[1]*this.scale,rx:p.radius[0]*this.scale,ry:p.radius[1]*this.scale})): [];
  }
  boundsAt(x,pad=0){
    if(!this.enabled)return {min:this.world.floorMinY+pad,max:this.world.floorMaxY-pad};
    const sx=(x-this.ox)/this.scale;
    return {min:interpolate(BACKYARD_TERRAIN.backLine,sx)*this.scale+this.oy+pad,max:interpolate(BACKYARD_TERRAIN.frontLine,sx)*this.scale+this.oy-pad};
  }
  clampPoint(x,y,edge=22,pad=0){x=clamp(x,edge,this.world.width-edge);const b=this.boundsAt(x,pad);return {x,y:clamp(y,b.min,b.max)};}
  isBlocked(x,y,pad=0){return this.props.some(p=>((x-p.x)/(p.rx+pad))**2+((y-p.y)/(p.ry+pad*.55))**2<1);}
  resolve(x,y,nx,ny,edge=55,pad=5){
    const direct=this.clampPoint(nx,ny,edge,pad);
    if(!this.isBlocked(direct.x,direct.y,pad))return direct;
    const side=this.clampPoint(nx,y,edge,pad),vertical=this.clampPoint(x,ny,edge,pad);
    const valid=[side,vertical].filter(p=>!this.isBlocked(p.x,p.y,pad));
    if(valid.length)return valid.sort((a,b)=>Math.hypot(a.x-nx,a.y-ny)-Math.hypot(b.x-nx,b.y-ny))[0];
    return this.clampPoint(x,y,edge,pad);
  }
  landingPoint(x,y){
    const point=this.clampPoint(x,y,28,12);
    if(!this.isBlocked(point.x,point.y,16))return point;
    const candidates=[];
    for(const dx of [0,-35,35,-70,70])for(const dy of [-30,30,-60,60]){
      const p=this.clampPoint(point.x+dx,point.y+dy,28,12);
      if(!this.isBlocked(p.x,p.y,16))candidates.push(p);
    }
    return candidates.sort((a,b)=>Math.hypot(a.x-point.x,a.y-point.y)-Math.hypot(b.x-point.x,b.y-point.y))[0]||point;
  }
  debug(scene){
    const g=scene.add.graphics().setDepth(4000);
    g.lineStyle(3,0x91ff70,.9);
    for(const key of ["min","max"]){g.beginPath();for(let x=0;x<=this.world.width;x+=12){const y=this.boundsAt(x,5)[key];if(x===0)g.moveTo(x,y);else g.lineTo(x,y);}g.strokePath();}
    g.lineStyle(2,0xffbe58,.95);for(const p of this.props)g.strokeEllipse(p.x,p.y,p.rx*2,p.ry*2);
  }
}
