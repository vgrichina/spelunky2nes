'use strict';

const { image, blit } = require('./art-images');

// Positive angles turn clockwise in the image buffer.
const boneAngles = [-45, -90, 180, 45, 90];
function bonePictures(source) {
  return boneAngles.map(angle => {
    const result = image(8, 8), radians = angle * Math.PI / 180;
    const cos = Math.cos(radians), sin = Math.sin(radians);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const dx = x - 3.5, dy = y - 3.5;
      const sx = Math.floor(4 + dx * cos + dy * sin), sy = Math.floor(4 - dx * sin + dy * cos);
      if (sx >= 0 && sx < 8 && sy >= 0 && sy < 8) {
        const from = (sy * 8 + sx) * 4;
        source.data.copy(result.data, (y * 8 + x) * 4, from, from + 4);
      }
    }
    return result;
  });
}

// Five four-step pictures. The flame and its afterimages fit one 8x16 piece.
const flameRise = [0, 5, 9, 12, 13];
function flamePictures(src) {
  const flame = src.sprite('sFlame');
  const trail = phase => src.sprite('sFlameTrail', phase);
  return [
    blit(image(8, 16), flame, 0, 0),
    blit(blit(image(8, 16), trail(1), 0, 5), flame, 0, 0),
    blit(blit(blit(image(8, 16), trail(3), 0, 8), trail(1), 0, 4), flame, 0, 0),
    blit(blit(image(8, 16), trail(3), 0, 7), trail(1), 0, 2),
    blit(image(8, 16), trail(4), 0, 4),
  ];
}

// oFishBone.gml:16-38 preserves the upward angle for rightward movement
// with either vertical sign. Leftward falling bones turn nose-down.
function bonePose(vx, vy) {
  const x = Math.abs(vx), y = Math.abs(vy);
  if (!vx || !vy || y < (x >> 1)) return { tilt: vx < 0 ? 2 : -1, flip: false };
  const steep = +(y >> 1 >= x);
  return { tilt: steep + (vx < 0 && vy > 0 ? 3 : 0), flip: vx < 0 };
}

module.exports = { bonePictures, bonePose, flamePictures, flameRise };
