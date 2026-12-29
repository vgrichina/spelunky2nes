'use strict';
const { encodeFrameTable } = require('../../compiler/art-windows');

function colourPictures(file, pages, mapping, imported) {
  let metadata;
  try { metadata = JSON.parse(file('sprite-colour-fixups.json')); }
  catch (e) { if (e.code !== 'ENOENT') throw e; return { byFrame: new Map() }; }
  let dots;
  try { dots = file('colour-fixups.chr'); }
  catch (e) { if (e.code !== 'ENOENT') throw e; dots = Buffer.alloc(0); }
  const eyes = Buffer.alloc(1024);
  eyes[7] = 0x24;                 // pair 0: the eyes
  eyes[32 + 16 + 7] = 0x18;       // pair 1: the keeper's nose, in the lowest row
  const ready = [[], []];
  const byFrame = new Map();
  for (const [page, { frames }] of pages.entries()) for (let id = 0; id < frames[0]; id++) {
    const origin = mapping?.[page]?.colourOrigins?.[id] ?? page + ':' + id;
    const source = mapping?.[page]?.colourImports?.[id] ? imported : metadata;
    const offers = source.frames[origin];
    if (!offers?.length) continue;
    byFrame.set(page + ':' + id, offers.map(offer => {
      const resident = offer.window < 5;
      const list = ready[Number(resident)], frame = list.length;
      const pieces = resident ? [[offer.dy, offer.window ? 2 : 0, offer.palette, offer.dx]] :
        offer.parts.map(p => [p.dy, p.pair * 2, p.attr, p.dx]);
      list.push(Buffer.from([pieces.length, ...pieces.flat()]));
      return { page: pages.length + Number(resident) + 2 * Math.floor(frame / 255),
        frame: frame % 255, layer: resident ? 'resident eyes' : 'colour fix-up' };
    }));
  }
  for (let offset = 0; offset < Math.max(ready[0].length, ready[1].length); offset += 255) {
    ready.forEach((list, i) => {
      const frames = list.slice(offset, offset + 255);
      pages.push({ frames: encodeFrameTable(frames), banks: Array(frames.length).fill(0), pixels: i ? eyes : dots });
    });
  }
  return { byFrame, metadata };
}

function insertColours(picture, sprites, count, occupied, pictures, spriteRows) {
  if (picture.colours === false || !pictures.size || count >= 64) return { count };
  let start = picture.hudHeart ? 2 : 0, limit = 64, colourSlot;
  const queue = [];
  for (const owner of sprites) {
    start += owner.oamPieces;
    const offers = pictures.get(owner.page + ':' + owner.frame);
    if (offers && limit - 2 >= start) {
      limit -= 2;
      queue.push({ owner, offers, limit });
    }
  }
  for (const { owner, offers, limit } of queue.reverse()) {
    if (limit < count) continue;
    for (const offer of offers) {
      if (offer.layer === 'colour fix-up') {
        colourSlot ??= [7, 6, 5].find(slot => !occupied.has(slot));
        if (colourSlot === undefined) continue;
      }
      const overlay = { ...offer, x: owner.x, y: owner.y, flip: owner.flip };
      const size = spriteRows(picture, overlay).length;
      if (!size || count + size >= 64 || count + size > limit + 2) continue;
      count += size;
      sprites.splice(sprites.indexOf(owner), 0, { ...overlay, oamPieces: size });
    }
  }
  return { count, colourSlot };
}
module.exports = { colourPictures, insertColours };
