'use strict';

// One NES sprite per picture, centred at the point that emitted it.
// Each row contains palette indices. The lower eight rows are transparent.
const SPRITE = 'sCaveParticles';
const pictures = [
  [3, '00000000 01000000 00000000 00022000 00222100 00022010 00000000 00000000'],
  [3, '00000000 00000000 00000000 00020000 00021000 00000000 00000000 00000000'],
  [1, '00000000 00000100 00002200 00023300 00232000 00210000 01000000 00000000'],
  [1, '00000000 00000000 02200000 01333200 00012220 00000110 00000000 00000000'],
  [1, '00000000 00000000 00000000 10000001 01011010 00133100 01311310 00000000'],
  [1, '00000000 10000001 00000000 01000010 00100100 10011001 00133100 00000000'],
  [1, '00000000 00000000 00000000 10000001 00000000 00100100 01000010 00000000'],
];
const FX = { dustLeft: 14, dustRight: 15, bloodLeft: 16, bloodRight: 17, leaf: 18, leafSmall: 19, splash: 20, spark: 21, exhaust: 22, bloodSpark: 23, bubble: 24, drip: 25, boneLeft: 26, boneRight: 27, smoke: 28, giftRight: 29, giftLeft: 30, ice: 31 };
// Kind 31 uses bits 5-7 for the four ice effects, the Jungle fire-frog flame, a magma trail and rope fire.
const ICE_FX = ['sFlameTrail', 'sBurn', 'sLaserExplode', 'sPsychicCreate'];
const life = [16, 16, 16, 16, 24, 24, 12, 6, 6, 6, 12, 8, 16, 16, 16, 16, 16, 13, 23, 10, 15, require('./jungle-pictures').flameRise.length * 4, 13, 12]; // kind 14 on, then the kind 31 variants
const bloodUp = [0, 3, 5, 5, 3, 0, 0, 0];
const SCENE_FX = { leaf: 32, drip: 33, burn: 34, flame: 35 };
const sceneLife = [15, 8, 23, 9];
const sceneSpread = [6, -5, 4, 0];

module.exports = { SPRITE, pictures, FX, ICE_FX, life, bloodUp, SCENE_FX, sceneLife, sceneSpread };
