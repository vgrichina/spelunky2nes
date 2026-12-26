#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { Machine, safeName } = require('./live-machine');

process.chdir(path.resolve(__dirname, '..'));
const directory = 'build/live';
const endpoint = name => path.join(directory, safeName(name) + '.sock');
const idleMs = 60 * 60 * 1000;
const maxRequest = 4096;

function request(name, line) {
  return new Promise((resolve, reject) => {
    const client = net.createConnection(endpoint(name));
    let output = '';
    client.setEncoding('utf8');
    client.on('connect', () => client.end(JSON.stringify(line) + '\n'));
    client.on('data', chunk => { output += chunk; });
    client.on('error', reject);
    client.once('end', () => {
      try {
        const answer = JSON.parse(output);
        if (answer.error) throw Error(answer.error);
        resolve(answer.output);
      } catch (error) { reject(error); }
    });
    client.setTimeout(10000, () => client.destroy(Error('live server timed out')));
  });
}

function serve(name) {
  const machine = new Machine(name);
  let active = Date.now();
  let closing = false;
  let notice;
  const server = net.createServer({ allowHalfOpen: true }, socket => {
    active = Date.now();
    socket.setEncoding('utf8');
    socket.setTimeout(3000, () => socket.destroy());
    socket.on('error', () => {});
    let input = '';
    socket.on('data', chunk => {
      input += chunk;
      if (input.length > maxRequest) socket.destroy();
    });
    socket.on('end', () => {
      try {
        const line = JSON.parse(input);
        if (typeof line !== 'string') throw Error('expected a command line');
        active = Date.now();
        const internal = line === '@ready' || line === '@stop';
        const result = internal ? (line === '@ready' ? 'ready' : 'stopped') : machine.execute(line);
        const output = internal ? result : [notice, result].filter(Boolean).join('\n');
        if (!internal) notice = undefined;
        socket.end(JSON.stringify({ output }));
        if (line === '@stop') close();
      } catch (error) { socket.end(JSON.stringify({ error: error.message })); }
    });
  });
  const timer = setInterval(() => {
    if (Date.now() - active >= idleMs) return close();
    if (machine.running) {
      try {
        const result = machine.tick();
        if (!machine.running) notice = result;
      }
      catch (error) { machine.running = false; console.error(error.message); }
    }
  }, 1000 / 30);
  function close() {
    if (closing) return;
    closing = true;
    clearInterval(timer);
    server.close();
  }
  server.on('error', error => { console.error(error.message); close(); process.exitCode = 1; });
  process.once('SIGTERM', close);
  process.once('SIGINT', close);
  process.umask(0o077);
  server.listen(endpoint(name));
}

async function start(name) {
  fs.mkdirSync(directory, { recursive: true });
  const socket = endpoint(name);
  const lock = socket + '.start';
  const handle = fs.openSync(lock, 'wx', 0o600);
  let log;
  try {
    try { await request(name, '@ready'); throw Error(`${name} is already running`); }
    catch (error) { if (!['ENOENT', 'ECONNREFUSED'].includes(error.code)) throw error; }
    if (fs.existsSync(socket)) {
      if (!fs.lstatSync(socket).isSocket()) throw Error(`${socket} is occupied`);
      fs.unlinkSync(socket);
    }
    log = fs.openSync(path.join(directory, name + '.log'), 'a', 0o600);
    const child = spawn(process.execPath, [__filename, '--serve', name], { detached: true, stdio: ['ignore', log, log] });
    let exited = false;
    child.on('exit', () => { exited = true; });
    child.on('error', () => { exited = true; });
    child.unref();
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline && !exited) {
      try { await request(name, '@ready'); return `started ${name}`; }
      catch (error) {
        if (!['ENOENT', 'ECONNREFUSED'].includes(error.code)) throw error;
        await new Promise(resolve => setTimeout(resolve, 40));
      }
    }
    child.kill('SIGTERM');
    throw Error(`server failed to start. See ${path.join(directory, name + '.log')}`);
  } finally {
    if (log !== undefined) fs.closeSync(log);
    fs.closeSync(handle);
    fs.unlinkSync(lock);
  }
}

async function main([command, ...args]) {
  if (command === '--serve') return serve(args[0]);
  if (command === 'start') return start(args[0] ?? 'mines');
  if (command === 'stop') return request(args[0] ?? 'mines', '@stop');
  if (command === 'list') {
    if (!fs.existsSync(directory)) return 'no live sessions';
    const names = fs.readdirSync(directory).filter(file => file.endsWith('.sock')).map(file => file.slice(0, -5));
    const probes = await Promise.allSettled(names.map(name => request(name, '@ready')));
    return names.filter((_, i) => probes[i].status === 'fulfilled').join('\n') || 'no live sessions';
  }
  if (!command || !args.length) throw Error('live.js start [NAME] | list | stop NAME | NAME COMMAND');
  return request(command, args.join(' '));
}

main(process.argv.slice(2)).then(output => { if (output) console.log(output); }).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
