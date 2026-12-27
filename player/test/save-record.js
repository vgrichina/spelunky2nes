'use strict';
// Version 2 battery record for cartridge fixtures.
function record(generation = 1, payload = Buffer.alloc(19)) {
  const bytes = Buffer.alloc(25);
  bytes.set([0xa5, 2]);
  bytes.writeUInt16LE(generation, 2);
  bytes.set(payload, 4);
  let crc = 0xffff;
  for (const value of bytes.subarray(1, 23)) {
    crc ^= value << 8;
    for (let bit = 0; bit < 8; bit++) crc = (crc & 0x8000 ? crc << 1 ^ 0x1021 : crc << 1) & 0xffff;
  }
  bytes.writeUInt16LE(crc, 23);
  return bytes;
}

module.exports = { record };
