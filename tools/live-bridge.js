'use strict';

// The game image has a 32-byte boot header. Reserve the bridge immediately after it.
module.exports = { origin: 0x8020, bytes: 11 };
