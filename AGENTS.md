# Daisy Game — development instructions

## Product priorities
- Design portrait-first for iPhone Safari, with desktop and landscape as secondary layouts. Never require rotating the phone to play. Respect safe areas, browser viewport changes, and touch target sizes.
- Keep production (`main`, `daisy-dog`) untouched during experiments; implement and test on `daisy-dev` first.
- Preserve Daisy's recognizable black-and-white directional sprite and the gritty, semi-realistic cartoon backyard aesthetic; improve assets rather than replacing them with generic placeholders.
- Prioritize responsive controls, satisfying ball physics, clear on-screen action, and replayability before additional features.
- Intelligent ball director: ensure a reachable ball is available, prevent long inactive periods, keep the launcher and landing cues visible, adapt throw placement and difficulty to the player's movement and performance.

## Proposed camera and input experiments
- Default to accessible touch steering and a pounce button; explore optional accelerometer/gyroscope steering with explicit permission, neutral-position calibration, dead zone, smoothing, sensitivity settings, and touch fallback.
- Prototype a smooth heading-aware follow camera with limited banking; preserve upright HUD and readable controls. Avoid disorienting camera rotation and keep Daisy plus the next catchable ball framed.
- A genuine 360-degree orbit requires a perspective-correct scene, not rotating the existing painted backyard image; evaluate a separate 3D prototype before committing to a renderer migration.
- These motion and camera ideas are experiments, not mandatory features until mobile playtesting validates them.

## Acceptance criteria
- Portrait gameplay on a real iPhone: no cropped launcher, no prolonged idle periods, no overlapping controls, no required motion permission, and stable movement across refresh rates.
- Test touch, rotation/resize, pause/resume, camera bounds, and ball catch/miss lifecycle before merging to production.

## Implementation guardrails
- Upgrade the existing Phaser 3 architecture in place. No engine or codebase rewrite without explicit approval.
- Selected camera approach: smooth follow with modest directional banking, upright DOM HUD, and portrait-first framing; do not attempt full 360-degree orbit with flat art.
- Motion steering is optional and off by default. Keep drag/tap and keyboard fallback.

- Throws must encourage pursuit: aim away from Daisy's current location and award a catch only after actual ground movement since launch. No camping for points.
- Use source-art silhouettes as depth-sorted occluders (mailbox first); avoid artificial rectangles or redrawing the original scene.
- One balanced Daisy on the start screen for now. Retain variant data for future modes.

- Terrain geometry lives in js/config/backyardTerrain.js, in original source-art coordinates. Use shared terrain queries for Daisy movement, ball bounces and throw landing targets. Respect the grass edge and object footprints; keep source-art foreground masks depth-sorted at their ground contact points. Append ?terrain=1 to show development geometry.

- Teach controls and verify tilt sensor access before starting. During play, use a compact upright HUD, top-corner pause/mute, a single tennis-ball pounce button, and a floating joystick only while dragging. Avoid recurring text instructions over the field; keep touch fallback available in tilt mode.
