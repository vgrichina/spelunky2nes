// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
'use strict';

const outlines = new Set(['000000', '120a08', '131313', '261410']);
const hair = new Set(['ff9519', 'fff568', 'fcff21', 'c87a2c']);
const skin = new Set(['ffd8b5', 'e3a688', 'f69679', 'ffffff']);
const red = new Set(['400000', '800000', '800080', 'c00000', 'ff4040', 'ff0000']);
const colour = (image, i) => image.data.subarray(i * 4, i * 4 + 3).toString('hex');
const around = ({w,h}, i) => [
  i % w ? i - 1 : -1, i % w < w - 1 ? i + 1 : -1,
  i >= w ? i - w : -1, i < w * (h - 1) ? i + w : -1
];

function damselOutline(image) {
  const {w, h, data} = image;
  const outside = new Uint8Array(w * h), queue = [];
  const enter = i => {
    if (i >= 0 && !outside[i] && data[i * 4 + 3] < 128) {
      outside[i] = 1;
      queue.push(i);
    }
  };
  for (let i = 0; i < outside.length; i++) if (around(image, i).includes(-1)) enter(i);
  for (let j = 0; j < queue.length; j++) around(image, queue[j]).forEach(enter);

  const rim = new Set(), inside = new Set();
  for (let i = 0; i < outside.length; i++) if (data[i * 4 + 3] >= 128 && outlines.has(colour(image, i))) {
    (around(image, i).some(n => n < 0 || outside[n]) ? rim : inside).add(i);
  }
  return {rim, inside};
}

function hairNear(image, at) {
  let ring = [at];
  const visited = new Set(ring);
  for (let d = 0; d < 4; d++) {
    ring = ring.flatMap(i => around(image, i)).filter(i => {
      if (i < 0 || visited.has(i)) return false;
      visited.add(i);
      return true;
    });
    let yellow = 0, pale = 0;
    for (const i of ring) if (image.data[4 * i + 3] >= 128) {
      const rgb = colour(image, i);
      yellow += hair.has(rgb);
      pale += skin.has(rgb);
    }
    if (yellow || pale) return yellow > pale;
  }
  return false;
}

function damselEyes(image, inside = damselOutline(image).inside) {
  const {w, h} = image;
  for (let y = 0; y < h - 3; y++) {
    for (let x = 1; x < w - 4; x++) {
      const left = y * w + x, right = left + 3;
      if (inside.has(left) && inside.has(right) &&
          skin.has(colour(image, left + 1)) && skin.has(colour(image, right - 1))) {
        return [left, right];
      }
    }
  }
  return [];
}

// Every hero pattern bank reserves one 8×16 pair. This mask covers the two
// visible eyes in one OAM entry and leaves the dress and lips in the body.
const DAMSEL_EYE_PATTERN = Buffer.alloc(128);
DAMSEL_EYE_PATTERN[7 * 8 + 2] = DAMSEL_EYE_PATTERN[7 * 8 + 5] = 1;

function damselBody(image, pixels) {
  const {rim, inside} = damselOutline(image);
  const eyes = new Set(damselEyes(image, inside));
  for (let i = 0; i < pixels.length; i++) {
    if (rim.has(i) || image.data[4 * i + 3] < 128) {
      pixels[i] = 0;
      continue;
    }
    const rgb = colour(image, i);
    if (eyes.has(i)) pixels[i] = 2;
    else if (inside.has(i)) pixels[i] = hairNear(image, i) ? 2 : 3;
    else if (red.has(rgb)) pixels[i] = 1;
    else if (hair.has(rgb)) pixels[i] = 2;
    else if (skin.has(rgb) || !pixels[i]) pixels[i] = 3;
  }
}

module.exports = {colour, damselOutline, damselEyes, damselBody, hairNear, DAMSEL_EYE_PATTERN};
