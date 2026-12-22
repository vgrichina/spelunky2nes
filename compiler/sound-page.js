'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { catalog } = require('./sound-catalog');
const { compileEffects, decodeEffect } = require('./sound');
const { renderEffect, waveform, wav } = require('./sound-render');
const { RATE, decodeAudio, describe } = require('./sound-analysis');

const dataUrl = (bytes, mime) => `data:${mime};base64,${bytes.toString('base64')}`;
function recording(file) {
  const x = decodeAudio(file);
  return { url: dataUrl(fs.readFileSync(file), file.endsWith('.ogg') ? 'audio/ogg' : 'audio/wav'),
    wave: waveform(x), metrics: describe(x) };
}
function synth(samples) {
  return { url: dataUrl(wav(samples, RATE), 'audio/wav'), wave: waveform(samples), metrics: describe(samples) };
}
function buildPage(gml, records, outputDir, filename, licenseFile = 'COPYING.txt', effectsDir = 'sounds') {
  const { bin, effects } = compileEffects(effectsDir);
  const rows = catalog(gml, records).map(r => ({ name: r.name, id: r.id, priority: effects[r.name].priority,
    frames: effects[r.name].frames, original: recording(path.join(records, r.file)),
    nes: synth(renderEffect(decodeEffect(bin, r.id))), refs: r.calls }));
  let songs = [];
  // The music worker supplies compiler/music.js:
  // decodeSong(Buffer) -> { frames, channels: [{ name }, ...], ... }
  // renderSong(song, rate, channelMask?) -> Float32Array at rate Hz, via player/apu.js.
  // Each mask bit selects one channel; omit the mask for the complete song.
  // Song files can arrive independently.
  const songNames = ['cave', 'title'].filter(name => fs.existsSync(path.join(outputDir, name + '.bin')));
  if (songNames.length) {
    const { renderSong, decodeSong } = require('./music');
    const metadataFile = path.join(outputDir, 'music.json');
    const metadata = fs.existsSync(metadataFile) ? JSON.parse(fs.readFileSync(metadataFile, 'utf8')) : {};
    songs = songNames.map(name => {
      const bytes = fs.readFileSync(path.join(outputDir, name + '.bin'));
      const song = decodeSong(bytes);
      const solos = song.channels.map((channel, i) => ({ name: channel.name, ...synth(renderSong(song, RATE, 1 << i)) }));
      return { name, title: metadata[name]?.title ?? name, bytes: bytes.length, frames: song.frames, original: recording(path.join(records, name + '.ogg')),
        nes: synth(renderSong(song, RATE)), solos };
    });
  }
  const data = JSON.stringify({ rows, songs, license: fs.readFileSync(licenseFile, 'utf8') }).replace(/</g, '\\u003c');
  fs.mkdirSync(path.dirname(filename), { recursive: true });
  fs.writeFileSync(filename, PAGE.replace('/*DATA*/', () => data));
  console.log(`${rows.length} effect comparisons; ${songs.length} song comparisons; ${(fs.statSync(filename).size / 1048576).toFixed(2)} MiB self-contained HTML`);
}

const PAGE = String.raw`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NES sound review</title>
<style>
:root{color-scheme:dark;--bg:#13191d;--panel:#1c252a;--border:#344148;--text:#edf1ec;--muted:#a4b0b3;--gold:#f3bc65;--blue:#83cbd5}
*{box-sizing:border-box}body{margin:0;font:15px/1.5 system-ui,sans-serif;background:var(--bg);color:var(--text)}main{max-width:1160px;margin:auto;padding:32px 24px 70px}h1{font-size:clamp(28px,5vw,44px);letter-spacing:-.045em;line-height:1.07;margin:12px 0}h2{font-size:21px;margin:30px 0 12px}h3{font-size:17px;margin:0 0 4px;text-transform:capitalize}.rights{margin:0;font-size:12px;color:var(--muted)}.intro{max-width:740px;color:var(--muted)}.controls{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:24px 0 12px}input,button{font:inherit}input[type=search]{background:var(--panel);color:var(--text);border:1px solid var(--border);padding:10px 14px;border-radius:8px;min-width:220px;flex:1}button{color:var(--text);background:#2b3b40;border:1px solid #496068;border-radius:7px;padding:7px 12px;cursor:pointer;white-space:nowrap}button:hover,button:focus-visible{border-color:var(--gold);outline:none}button.playing{background:var(--gold);color:#202019;border-color:var(--gold)}.row{display:grid;grid-template-columns:minmax(130px,1fr) minmax(0,1.45fr) minmax(0,1.45fr);gap:18px;align-items:center;border:1px solid var(--border);background:var(--panel);border-radius:12px;padding:16px;margin:8px 0}.track{min-width:0}.trackhead{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px}.label{font-size:12px;color:var(--muted);font-weight:700}.original .label{color:var(--blue)}.nes .label{color:var(--gold)}canvas{width:100%;height:48px;display:block;background:#11171a;border-radius:5px}.numbers{font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums;margin-top:5px}.chip{font-size:11px;color:var(--muted)}.solos{display:flex;gap:6px;flex-wrap:wrap;margin-top:9px}.solos button{font-size:12px;padding:5px 8px}details{margin-top:8px;color:var(--muted);font-size:12px}summary{cursor:pointer}details pre{white-space:pre-wrap;overflow-wrap:anywhere}#count{color:var(--muted);font-size:13px}.credit{border-top:1px solid var(--border);margin-top:30px;padding-top:16px}.empty{color:var(--muted)}@media(max-width:690px){main{padding:24px 14px}.row{grid-template-columns:1fr 1fr;gap:12px}.info{grid-column:1/-1}.trackhead{flex-wrap:wrap}.controls input{min-width:160px}}
[hidden]{display:none!important}
</style></head><body><main>
<p class="rights">Based on Spelunky, © 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial NES mod. Not for sale.</p>
<h1>Sound review</h1><p class="intro">Compare the supplied recordings with NES versions rendered by the project's APU emulator. Playback is at its native level. The waveforms share the same amplitude scale within each row.</p>
<div class="controls"><input type="search" id="filter" placeholder="Find an effect" aria-label="Filter effects"><button id="stop">Stop playback</button><span id="count" aria-live="polite"></span></div>
<section id="music"><h2>Music</h2><p class="intro">Original recordings by George Buzinkai and Jonathan Perry. Select any channel to hear it alone.</p><div id="songs"></div><p id="music-empty" class="empty">Song comparisons will appear when the NES song binaries are built.</p></section>
<h2>Effects</h2><div id="effects"></div><p id="empty" class="empty" hidden>No matching effects.</p>
<footer class="credit"><details><summary>Spelunky User License</summary><pre id="licence"></pre></details></footer>
</main><script>
const DATA=/*DATA*/;
const $=id=>document.getElementById(id);let current=null,button=null;
function stop(){if(current){current.pause();current=null}if(button){button.classList.remove('playing');button.setAttribute('aria-pressed','false');button=null}}
function play(track,b){if(button===b){stop();return}stop();current=new Audio(track.url);button=b;b.classList.add('playing');b.setAttribute('aria-pressed','true');const audio=current;audio.addEventListener('ended',()=>{if(current===audio)stop()});audio.addEventListener('error',()=>{if(current===audio){stop();b.title='Playback unavailable in this browser'}});audio.play().catch(()=>{if(current===audio)stop()})}
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function playButton(track,label,name){const b=el('button','',label);b.setAttribute('aria-label',name);b.setAttribute('aria-pressed','false');b.addEventListener('click',()=>play(track,b));return b}
function draw(c,points,color,peak){const ctx=c.getContext('2d'),w=c.width,h=c.height;ctx.clearRect(0,0,w,h);ctx.strokeStyle='#344148';ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke();ctx.strokeStyle=color;ctx.beginPath();for(let i=0;i<points.length;i++){const x=(i+0.5)*w/points.length;ctx.moveTo(x,h/2-points[i][1]/peak*h*.44);ctx.lineTo(x,h/2-points[i][0]/peak*h*.44)}ctx.stroke()}
function trackView(track,label,type,name,peak){const t=el('div','track '+type),head=el('div','trackhead');head.append(el('span','label',label),playButton(track,'Play',name+' '+label));const c=el('canvas');c.width=320;c.height=76;c.setAttribute('aria-label',label+' waveform');t.append(head,c);draw(c,track.wave,type==='original'?'#83cbd5':'#f3bc65',peak);const m=track.metrics;t.append(el('div','numbers',m.seconds.toFixed(2)+' s · RMS '+m.rms.toFixed(3)+' · peak '+m.peak.toFixed(3)));return t}
function rowView(r,music){const row=el('article','row'),info=el('div','info');info.append(el('h3','',r.title||r.name),el('div','chip',music?r.bytes+' bytes · '+r.frames+' frames':'ID '+r.id+' · priority '+r.priority+' · '+r.frames+' frames'));if(r.refs?.length){const d=el('details');d.append(el('summary','',r.refs.length+' GML call sites'),el('pre','',r.refs.map(x=>x.source+':'+x.line).join('\n')));info.append(d)}const peak=Math.max(.001,r.original.metrics.peak,r.nes.metrics.peak);const original=trackView(r.original,'Recording','original',r.name,peak),nes=trackView(r.nes,'NES version','nes',r.name,peak);if(music){const solo=el('div','solos');for(const s of r.solos)solo.append(playButton(s,s.name,r.name+' solo '+s.name));nes.append(solo)}row.append(info,original,nes);return row}
const list=DATA.rows.map(r=>({name:r.name,node:rowView(r,false)}));$('effects').append(...list.map(r=>r.node));function filter(){const q=$('filter').value.trim().toLowerCase();let n=0;for(const r of list){r.node.hidden=!r.name.includes(q);if(!r.node.hidden)n++}$('count').textContent=n+' of '+list.length+' effects';$('empty').hidden=n!==0}if(DATA.songs.length){$('music-empty').hidden=true;$('songs').append(...DATA.songs.map(r=>rowView(r,true)))}$('licence').textContent=DATA.license;$('filter').addEventListener('input',filter);$('stop').addEventListener('click',stop);filter();
</script></body></html>`;
if (require.main === module) {
  const [gml, records, outputDir, filename, license, effectsDir] = process.argv.slice(2);
  if (!gml || !records || !outputDir || !filename) throw Error('Usage: node compiler/sound-page.js <GML dump> <recordings dir> <sound output dir> <page.html> [license] [effects dir]');
  buildPage(gml, records, outputDir, filename, license, effectsDir);
}
module.exports = { buildPage, recording, synth };
