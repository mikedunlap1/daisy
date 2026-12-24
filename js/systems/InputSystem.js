import { GAME } from "../config/game.js";

export class InputSystem {
  constructor() {
    this.vector = new Phaser.Math.Vector2(0, 0);
    this.keys = null;
    this.jumpKey = null;
    this.keyState = new Set();
    this.touchJumpQueued = false;
    this.keyboardJumpQueued = false;
    this.pointerId = null;
    this.tapTarget = null;
    this.touchDragged = false;
    this.origin = { x: 0, y: 0 };
    this.nub = document.querySelector(".touch-stick__nub");
    this.stick = document.querySelector("#touch-stick");
  }

  attach(scene) {
    this.scene = scene;
    this.motion = {enabled:false,neutral:null,x:0,y:0,last:0,started:0,source:null,lastOrientation:0,requesting:false};
    this.motionButton=document.querySelector('#motion-toggle');
    this.onMotionClick=()=>this.toggleMotion();
    this.motionButton?.addEventListener('click',this.onMotionClick);
    this.motionButton?.classList.toggle('is-active',Boolean(window.DeviceOrientationEvent||window.DeviceMotionEvent)&&window.matchMedia('(pointer: coarse)').matches);
    this.onOrientation=(e)=>this.readMotion(e);
    this.onDeviceMotion=(e)=>this.readGravity(e);
    this.keys = scene.input.keyboard.addKeys({
      up: "UP",
      down: "DOWN",
      left: "LEFT",
      right: "RIGHT",
      w: "W",
      a: "A",
      s: "S",
      d: "D"
    });
    this.jumpKey = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    scene.input.keyboard.addCapture(Phaser.Input.Keyboard.KeyCodes.SPACE);
    scene.input.keyboard.addCapture([
      Phaser.Input.Keyboard.KeyCodes.UP,
      Phaser.Input.Keyboard.KeyCodes.DOWN,
      Phaser.Input.Keyboard.KeyCodes.LEFT,
      Phaser.Input.Keyboard.KeyCodes.RIGHT
    ]);
    scene.input.keyboard.enabled = true;

    const canvas = scene.game.canvas;
    canvas.tabIndex = 0;
    this.onCanvasPointerDown = () => canvas.focus();
    canvas.addEventListener("pointerdown", this.onCanvasPointerDown);
    canvas.focus({ preventScroll: true });

    this.onKeyDown = (event) => {
      if (this.shouldIgnoreKey(event)) return;
      const key = this.normalizeKey(event);
      if (this.isMovementKey(key) || key === " ") event.preventDefault();
      this.keyState.add(key);
      if (key === " " && !event.repeat) this.keyboardJumpQueued = true;
    };

    this.onKeyUp = (event) => {
      this.keyState.delete(this.normalizeKey(event));
    };

    window.addEventListener("keydown", this.onKeyDown, { passive: false });
    window.addEventListener("keyup", this.onKeyUp);
    this.onWindowBlur = () => {this.keyState.clear();this.resetTouch();this.resetMotion();};
    window.addEventListener("blur", this.onWindowBlur);

    this.onPointerDown = (pointer) => {
      if (pointer.event?.pointerType === "mouse") return;
      if (pointer.y < GAME.controls.ignoreTopPixels) return;
      pointer.event?.preventDefault?.();
      if (this.pointerId !== null) return;
      this.pointerId = pointer.id;
      this.origin = { x: pointer.x, y: pointer.y };
      this.touchDragged = false;
      this.tapTarget = scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.stick?.classList.add("is-active");
      this.stick?.classList.add('engaged');
    };

    this.onPointerMove = (pointer) => {
      if (pointer.id !== this.pointerId) return;
      pointer.event?.preventDefault?.();
      const radius = GAME.controls.touchStickRadius;
      const dx = Phaser.Math.Clamp(pointer.x - this.origin.x, -radius, radius);
      const dy = Phaser.Math.Clamp(pointer.y - this.origin.y, -radius, radius);
      if (Math.abs(dx) + Math.abs(dy) > 10) {
        this.touchDragged = true;
        this.tapTarget = null;
      }
      this.vector.set(dx / radius, dy / radius);
      if (this.vector.length() > 1) this.vector.normalize();
      this.nub?.style.setProperty("transform", `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`);
    };

    this.onPointerUp = (pointer) => {
      if (pointer.id !== this.pointerId) return;
      pointer.event?.preventDefault?.();
      this.resetTouch({ preserveTapTarget: !this.touchDragged });
    };

    this.pounceButton = document.querySelector("#pounce-toggle");
    this.onPounce = (event) => { event.preventDefault(); event.stopPropagation(); this.touchJumpQueued = true; };
    this.pounceButton?.addEventListener("pointerdown", this.onPounce);
    scene.input.on("pointerdown", this.onPointerDown);
    scene.input.on("pointermove", this.onPointerMove);
    scene.input.on("pointerup", this.onPointerUp);
    scene.input.on("pointerupoutside", this.onPointerUp);
    scene.input.on("gameout", () => this.resetTouch());
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());

  }

  resetTouch({ preserveTapTarget = false } = {}) {
      this.pointerId = null;
      this.vector.set(0, 0);
      if (!preserveTapTarget) this.tapTarget = null;
      this.nub?.style.setProperty("transform", "translate(-50%, -50%)");
      this.stick?.classList.remove("is-active","engaged");
  }

  destroy() {
    if (!this.scene) return;
    this.pounceButton?.removeEventListener("pointerdown", this.onPounce);
    this.motionButton?.removeEventListener('click',this.onMotionClick);
    this.motionButton?.classList.remove('is-active');
    if(this.motionButton)this.motionButton.textContent='Tilt: off';
    window.removeEventListener('deviceorientation',this.onOrientation);
    window.removeEventListener('devicemotion',this.onDeviceMotion);
    this.scene.input.off("pointerdown", this.onPointerDown);
    this.scene.input.off("pointermove", this.onPointerMove);
    this.scene.input.off("pointerup", this.onPointerUp);
    this.scene.input.off("pointerupoutside", this.onPointerUp);
    this.resetTouch();
    this.scene.game.canvas.removeEventListener("pointerdown", this.onCanvasPointerDown);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onWindowBlur);
    this.keyState.clear();
    this.scene = null;
  }

  getVector() {
    if (!this.keys) return this.vector.clone();
    this.updateMotionStatus();
    const left = this.keys.left.isDown || this.keys.a.isDown || this.keyState.has("arrowleft") || this.keyState.has("a");
    const right = this.keys.right.isDown || this.keys.d.isDown || this.keyState.has("arrowright") || this.keyState.has("d");
    const up = this.keys.up.isDown || this.keys.w.isDown || this.keyState.has("arrowup") || this.keyState.has("w");
    const down = this.keys.down.isDown || this.keys.s.isDown || this.keyState.has("arrowdown") || this.keyState.has("s");
    const x = (left ? -1 : 0) + (right ? 1 : 0);
    const y = (up ? -1 : 0) + (down ? 1 : 0);
    const keyboard = new Phaser.Math.Vector2(x, y);
    if (keyboard.lengthSq() > 0) return this.screenToWorld(keyboard.normalize());
    if(this.touchDragged&&this.pointerId!==null)return this.screenToWorld(this.vector.clone());
    if (this.tapTarget && this.scene?.daisy?.sprite) {
      const daisy = this.scene.daisy.sprite;
      const direction = new Phaser.Math.Vector2(this.tapTarget.x - daisy.x, this.tapTarget.y - this.scene.daisy.groundY);
      if (direction.length() < 38) {
        this.tapTarget = null;
      } else {
        return direction.normalize();
      }
    }
    if(this.motion?.enabled && performance.now()-this.motion.last<650)return this.screenToWorld(new Phaser.Math.Vector2(this.motion.x,this.motion.y));
    return this.screenToWorld(this.vector.clone());
  }
  screenToWorld(v){return v.rotate(-(this.scene?.cameras.main.rotation||0));}
  resetMotion(){if(!this.motion)return;const m=this.motion;m.neutral=null;m.x=0;m.y=0;m.last=0;m.source=null;m.lastOrientation=0;m.started=performance.now();}
  updateMotionStatus(){
    const m=this.motion,b=this.motionButton;if(!m?.enabled||!b)return;
    const now=performance.now();
    const status=now-m.last<650&&m.last>0?(Math.hypot(m.x,m.y)>.12?"Tilt: steering":"Tilt: ready"):(now-m.started>1800?"Tilt: no data":"Tilt: calibrating");
    if(b.textContent!==status)b.textContent=status;
  }
  async toggleMotion(){
    const m=this.motion,button=this.motionButton;if(!m||!button||m.requesting)return;
    if(m.enabled){m.enabled=false;window.removeEventListener('deviceorientation',this.onOrientation);window.removeEventListener('devicemotion',this.onDeviceMotion);this.resetMotion();button.textContent='Tilt: off';return;}
    m.requesting=true;button.textContent='Tilt: requesting';
    try{
      const apis=[window.DeviceOrientationEvent,window.DeviceMotionEvent].filter(Boolean);
      if(!apis.length)throw Error('unavailable');
      // Invoke permission APIs inside the original tap gesture, before any await.
      const requests=apis.map(api=>{try{return typeof api.requestPermission==='function'?Promise.resolve(api.requestPermission()):Promise.resolve('granted');}catch(e){return Promise.reject(e);}});
      const results=await Promise.allSettled(requests);
      if(!results.some(r=>r.status==='fulfilled'&&r.value==='granted'))throw Error('denied');
      if(!this.scene)return;
      this.resetTouch();this.resetMotion();m.enabled=true;
      window.addEventListener('deviceorientation',this.onOrientation);
      window.addEventListener('devicemotion',this.onDeviceMotion);
      button.textContent='Tilt: calibrating';
    }catch(e){button.textContent='Tilt: blocked';}finally{m.requesting=false;}
  }
  readMotion(e){
    const m=this.motion;if(!m?.enabled||!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return;
    m.lastOrientation=performance.now();
    this.applyMotion(e.beta,e.gamma,'orientation');
  }
  readGravity(e){
    const m=this.motion,g=e.accelerationIncludingGravity;
    if(!m?.enabled||!g||performance.now()-m.lastOrientation<650&&m.lastOrientation>0)return;
    if(![g.x,g.y,g.z].every(Number.isFinite))return;
    const beta=Math.atan2(-g.y,Math.hypot(g.x,g.z))*180/Math.PI;
    const gamma=Math.atan2(g.x,Math.hypot(g.y,g.z))*180/Math.PI;
    this.applyMotion(beta,gamma,'gravity');
  }
  applyMotion(beta,gamma,source){
    const m=this.motion,angle=screen.orientation?.angle??window.orientation??0;
    if(!m.neutral||m.neutral.angle!==angle||m.source!==source){m.neutral={beta,gamma,angle};m.source=source;m.x=0;m.y=0;}
    const diff=(a,b)=>((a-b+540)%360)-180;
    const axis=n=>Math.sign(n)*Math.min(1,Math.max(0,(Math.abs(n)-2)/12));
    const raw=new Phaser.Math.Vector2(axis(diff(gamma,m.neutral.gamma)),axis(diff(beta,m.neutral.beta))).rotate(-angle*Math.PI/180);
    if(raw.length()>1)raw.normalize();
    m.x+=(raw.x-m.x)*.36;m.y+=(raw.y-m.y)*.36;m.last=performance.now();
  }

  consumeJump() {
    const pressed = (this.jumpKey && Phaser.Input.Keyboard.JustDown(this.jumpKey)) || this.keyboardJumpQueued || this.touchJumpQueued;
    this.keyboardJumpQueued = false;
    this.touchJumpQueued = false;
    return Boolean(pressed);
  }

  shouldIgnoreKey(event) {
    const tag = event.target?.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || event.target?.isContentEditable;
  }

  normalizeKey(event) {
    if (event.code === "Space" || event.key === " " || event.key === "Spacebar") return " ";
    return String(event.key || "").toLowerCase();
  }

  isMovementKey(key) {
    return key === "arrowup" || key === "arrowdown" || key === "arrowleft" || key === "arrowright" || key === "w" || key === "a" || key === "s" || key === "d";
  }
}
