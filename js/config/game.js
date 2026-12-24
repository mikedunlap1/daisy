export const GAME = {
  world: {
    width: 2592,
    height: 864,
    groundY: 610,
    floorMinY: 545,
    floorMaxY: 805,
    startX: 2450,
    startY: 678
  },
  viewport: {
    aspectRatio: 16 / 9,
    desktopMaxWidth: 1280,
    desktopMaxHeight: 720,
    frameGutter: 24
  },
  daisy: {
    baseSpeed: 440,
    baseAcceleration: 2100,
    turnDrag: 0.91,
    idleDrag: 0.9,
    sprintThreshold: 260,
    catchRadiusX: 46,
    catchRadiusY: 32,
    pounceRadiusX: 70,
    pounceRadiusY: 48,
    groundCatchMaxHeight: 68,
    pounceCatchMaxHeight: 190,
    catchFocusAdjustment: 4,
    staminaDrainMove: 0.045,
    staminaDrainSprint: 0.045,
    staminaRecovery: 0.22,
    lowStaminaSpeed: 0.74,
    tiredStopChancePerSecond: 0.04,
    tiredStopSeconds: 0.8,
    catchAnimationMs: 260,
    jumpVelocity: 470,
    jumpGravity: 1050,
    returnAnimationMs: 520,
    landingRecoveryMs: 140,
    idleSpeedThreshold: 35,
    runThreshold: 120,
    directionHysteresisDegrees: 14,
    idleSitDelaySeconds: 4
  },
  ball: {
    gravity: 1180,
    launchVelocityX: 560,
    launchVelocityY: -640,
    minLaunchVelocityX: 430,
    maxLaunchVelocityX: 720,
    minLaunchVelocityY: -760,
    maxLaunchVelocityY: -520,
    bounceDamping: 0.68,
    bounceHorizontalDamping: 0.9,
    rollDrag: 0.992,
    stopSpeed: 14,
    spinDecay: 0.982,
    lifeSeconds: 5.5
  },
  throws: {
    firstDelay: 650,
    waveDelay: 650,
    windupMs: 320,
    recycleAfter: 2.5,
    maxQuietMs: 3000,
    maxActiveBalls: 2,
    chuckitVisibleMs: 1100
  },
  levels: {
    roundSeconds: 45,
    ballsPerWave: 1,
    launchSpeedGrowth: 1.08,
    bounceChaosGrowth: 1.05,
    levelEveryCatches: 7
  },
  camera: {
    lerp: 0.085,
    bankRadians: 0.045,
    leadX: 170,
    leadY: 36,
    zoomFast: 1.0,
    zoomNormal: 1.04,
    startSide: "right"
  },
  controls: {
    touchStickRadius: 42,
    ignoreTopPixels: 92
  },
  render: {
    daisyWidth: 124,
    daisyHeight: 134,
    ballSize: 30,
    ballMinScale: 0.82,
    ballMaxScale: 1.08,
    ballHeightScale: 1050,
    ballImpactSquashX: 0.12,
    ballImpactSquashY: 0.18,
    ballImpactRecovery: 0.84,
    ballShadowWidth: 44,
    ballShadowHeight: 13
  },
  api: {
    webhookUrl: ""
  }
};
