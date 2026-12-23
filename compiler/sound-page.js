'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { catalog, allNames } = require('./sound-catalog');
const { compileEffects, decodeEffect } = require('./sound');
const { renderEffect, renderMusicTick, waveform, wav } = require('./sound-render');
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
function buildPage(gml, records, outputDir, filename, licenseFile = 'COPYING.txt', effectsDir = 'sounds', wanted = 'cave,title') {
  const { bin, effects } = compileEffects(effectsDir, allNames);
  const rows = catalog(gml, records).map(r => ({ name: r.name, id: r.id, priority: effects[r.name].priority,
    frames: effects[r.name].frames, original: recording(path.join(records, r.file)),
    nes: synth(renderEffect(decodeEffect(bin, r.id))), refs: r.calls }));
  let songs = [];
  // Render supplied song binaries using the same staggered tick and drum
  // reference as the cartridge. Song files can arrive independently.
  const songNames = wanted.split(',').filter(name => fs.existsSync(path.join(outputDir, name + '.bin')));
  if (songNames.length) {
    const metadataFile = path.join(outputDir, 'music.json');
    const metadata = fs.existsSync(metadataFile) ? JSON.parse(fs.readFileSync(metadataFile, 'utf8')) : {};
    songs = songNames.map(name => {
      const bytes = fs.readFileSync(path.join(outputDir, name + '.bin'));
      const channels = ['MMC5 pulse 1','MMC5 pulse 2','Triangle','Pulse 2'];
      if (bytes[1] & 128) channels.push('Drums');
      // Each channel alone for the first two songs only, to keep the page small.
      const solos = (['cave', 'title'].includes(name) ? channels : []).map((channel, i) => ({ name: channel, ...synth(renderMusicTick(bytes, RATE, 1 << i)) }));
      return { name, title: metadata[name]?.title ?? name, bytes: bytes.length, frames: bytes.readUInt16LE(2), original: recording(path.join(records, name + '.ogg')),
        nes: synth(renderMusicTick(bytes, RATE)), solos };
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
.gain{display:flex;align-items:center;gap:8px;white-space:nowrap;color:var(--gold);font-size:14px}.gain input{accent-color:var(--gold);width:112px}.gain output{min-width:3em;font-variant-numeric:tabular-nums}
</style></head><body><main>
<p class="rights">Based on Spelunky, © 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial NES mod. Not for sale.</p>
<h1>Sound review</h1><p class="intro">Compare the supplied recordings with NES versions rendered by the project's APU emulator. Adjust the common NES playback gain to compare loudness. The waveforms share the same amplitude scale within each row.</p>
<div class="controls"><input type="search" id="filter" placeholder="Find an effect" aria-label="Filter effects"><label class="gain">NES gain <input id="gain" type="range" min="0.5" max="5" step="0.1" value="3" aria-label="NES playback gain"><output id="gain-value" for="gain">3.0×</output></label><button id="stop">Stop playback</button><span id="count" aria-live="polite"></span></div>
<section id="music"><h2>Music</h2><p class="intro">Original recordings by George Buzinkai and Jonathan Perry. Select any channel to hear it alone.</p><div id="songs"></div><p id="music-empty" class="empty">Song comparisons will appear when the NES song binaries are built.</p></section>
<h2>Effects</h2><div id="effects"></div><p id="empty" class="empty" hidden>No matching effects.</p>
<footer class="credit"><details><summary>Spelunky User License</summary><pre id="licence"></pre></details></footer>
</main><script>
const DATA=/*DATA*/;
const $=id=>document.getElementById(id);let current=null,button=null,audioContext=null,source=null,gainNode=null,gain=3,currentNES=false;const plots=[];
function stop(){if(current){current.pause();current=null}if(source){source.disconnect();source=null}if(gainNode){gainNode.disconnect();gainNode=null}if(button){button.classList.remove('playing');button.setAttribute('aria-pressed','false');button=null}currentNES=false}
function play(track,b,isNES){if(button===b){stop();return}stop();current=new Audio(track.url);currentNES=isNES;button=b;b.classList.add('playing');b.setAttribute('aria-pressed','true');const audio=current;if(isNES){const Context=window.AudioContext||window.webkitAudioContext;if(Context){try{audioContext ||= new Context();source=audioContext.createMediaElementSource(audio);gainNode=audioContext.createGain();gainNode.gain.value=gain;source.connect(gainNode);gainNode.connect(audioContext.destination);audioContext.resume().catch(()=>{});}catch(e){b.title='NES gain unavailable in this browser';audio.volume=Math.min(1,gain);}}else{audio.volume=Math.min(1,gain);b.title='NES gain above 1× requires Web Audio';}}audio.addEventListener('ended',()=>{if(current===audio)stop()});audio.addEventListener('error',()=>{if(current===audio){stop();b.title='Playback unavailable in this browser'}});audio.play().catch(()=>{if(current===audio)stop()})}
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function playButton(track,label,name,isNES){const b=el('button','',label);b.setAttribute('aria-label',name);b.setAttribute('aria-pressed','false');b.addEventListener('click',()=>play(track,b,isNES));return b}
function draw(c,points,color,peak,amplify){const ctx=c.getContext('2d'),w=c.width,h=c.height;ctx.clearRect(0,0,w,h);ctx.strokeStyle='#344148';ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke();ctx.strokeStyle=color;ctx.beginPath();for(let i=0;i<points.length;i++){const x=(i+0.5)*w/points.length;ctx.moveTo(x,h/2-points[i][1]*amplify/peak*h*.44);ctx.lineTo(x,h/2-points[i][0]*amplify/peak*h*.44)}ctx.stroke()}
function trackView(track,label,type,name){const node=el('div','track '+type),head=el('div','trackhead');head.append(el('span','label',label),playButton(track,'Play',name+' '+label,type==='nes'));const canvas=el('canvas');canvas.width=320;canvas.height=76;canvas.setAttribute('aria-label',label+' waveform');const numbers=el('div','numbers');node.append(head,canvas,numbers);return {node,canvas,numbers,track}}
function redraw(p){const peak=Math.max(.001,p.original.track.metrics.peak,p.nes.track.metrics.peak*gain);for(const [view,amount,color] of [[p.original,1,'#83cbd5'],[p.nes,gain,'#f3bc65']]){draw(view.canvas,view.track.wave,color,peak,amount);const m=view.track.metrics;view.numbers.textContent=m.seconds.toFixed(2)+' s · RMS '+(m.rms*amount).toFixed(3)+' · peak '+(m.peak*amount).toFixed(3);}}
function changeGain(){gain=Number($('gain').value);$('gain-value').textContent=gain.toFixed(1)+'×';if(gainNode)gainNode.gain.value=gain;else if(current&&currentNES)current.volume=Math.min(1,gain);for(const p of plots)redraw(p);}
function rowView(r,music){const row=el('article','row'),info=el('div','info');info.append(el('h3','',r.title||r.name),el('div','chip',music?r.bytes+' bytes · '+r.frames+' frames':'ID '+r.id+' · priority '+r.priority+' · '+r.frames+' frames'));if(r.refs?.length){const d=el('details');d.append(el('summary','',r.refs.length+' GML call sites'),el('pre','',r.refs.map(x=>x.source+':'+x.line).join('\n')));info.append(d)}const original=trackView(r.original,'Recording','original',r.name),nes=trackView(r.nes,'NES version','nes',r.name);if(music){const solo=el('div','solos');for(const s of r.solos)solo.append(playButton(s,s.name,r.name+' solo '+s.name,true));nes.node.append(solo)}const p={original,nes};plots.push(p);redraw(p);row.append(info,original.node,nes.node);return row}
const list=DATA.rows.map(r=>({name:r.name,node:rowView(r,false)}));$('effects').append(...list.map(r=>r.node));function filter(){const q=$('filter').value.trim().toLowerCase();let n=0;for(const r of list){r.node.hidden=!r.name.includes(q);if(!r.node.hidden)n++}$('count').textContent=n+' of '+list.length+' effects';$('empty').hidden=n!==0}if(DATA.songs.length){$('music-empty').hidden=true;$('songs').append(...DATA.songs.map(r=>rowView(r,true)))}$('licence').textContent=DATA.license;$('filter').addEventListener('input',filter);$('gain').addEventListener('input',changeGain);$('stop').addEventListener('click',stop);filter();
</script></body></html>`;
if (require.main === module) {
  const [gml, records, outputDir, filename, license, effectsDir, songs] = process.argv.slice(2);
  if (!gml || !records || !outputDir || !filename) throw Error('Usage: node compiler/sound-page.js <GML dump> <recordings dir> <sound output dir> <page.html> [license] [effects dir] [songs, as cave,title]');
  buildPage(gml, records, outputDir, filename, license, effectsDir, songs);
}
module.exports = { buildPage, recording, synth };
