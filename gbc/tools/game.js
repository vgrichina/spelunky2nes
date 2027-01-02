'use strict';
// The game that is built, and that the live prompt compiles: the name in build/game, which build.sh and flash.sh write.
const fs = require('node:fs'), file = require('node:path').join(__dirname, '../build/game');
module.exports = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim() : 'pong';
