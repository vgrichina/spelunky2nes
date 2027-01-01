#!/usr/bin/env node
'use strict';
// Build and check an isolated source snapshot; --head selects committed HEAD.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const { performance } = require('node:perf_hooks');

const root = path.resolve(__dirname, '..');
const checkDir = path.resolve(root, process.env.CHECK_LOG_DIR || 'build/check-all');
const workers = 4;
const node = process.execPath;
const command = (program, ...args) => ({ program, args: args.map(String) });
const js = (script, ...args) => command(node, script, ...args);
const sh = (script, ...args) => command('sh', script, ...args);
const env = (vars, cmd) => ({ ...cmd, env: vars });

// The check is separate from the reader, so regressions in decoding remain visible.
function verifyDump(cwd) {
  const { decodePng } = require(path.join(cwd, 'compiler/art-png.js'));
  const orig = path.join(cwd, 'build/orig'), dump = path.join(cwd, 'build/check-data/decoded');
  let total = 0;
  for (const dir of ['scripts', 'objects', 'sprites', 'backgrounds']) {
    const files = fs.readdirSync(path.join(orig, dir)).sort();
    assert.deepEqual(fs.readdirSync(path.join(dump, dir)).sort(), files, `${dir}: file names`);
    for (const name of files) {
      const a = fs.readFileSync(path.join(orig, dir, name)), b = fs.readFileSync(path.join(dump, dir, name));
      if (name.endsWith('.png')) {
        const x = decodePng(a), y = decodePng(b);
        assert.equal(x.w, y.w, name); assert.equal(x.h, y.h, name);
        assert(x.data.equals(y.data), `${dir}/${name}: different pixels`);
      } else assert(a.equals(b), `${dir}/${name}: different bytes`);
    }
    total += files.length;
    console.log(`${dir}: ${files.length} equal`);
  }
  assert(fs.readFileSync(path.join(orig, 'index.json')).equals(fs.readFileSync(path.join(dump, 'index.json'))));
  const tables = path.join(cwd, 'build/check-data');
  assert(fs.readFileSync(path.join(tables, 'orig-tables.json')).equals(fs.readFileSync(path.join(tables, 'decoded-tables.json'))));
  const reject = spawnSync(node, ['compiler/gm8.js', 'build/orig/index.json', 'build/check-data/rejected'], { cwd, timeout: 10000, encoding: 'utf8' });
  assert.equal(reject.status, 1); assert.match(reject.stderr, /Unsupported executable SHA-256/);
  assert(!fs.existsSync(path.join(tables, 'rejected')));
  console.log(`${total + 1} reference files equal; extracted tables equal; wrong hash refused`);
}
const SONGS = ['cave','title','lush','ice','temple','boss','credits','victory'];
function verifyPage(cwd) {
  const vm = require('node:vm');
  const html = fs.readFileSync(path.join(cwd, 'build/sound.html'), 'utf8');
  const script = html.match(/<script>([\s\S]*)<\/script>/)?.[1];
  assert(script, 'sound page script absent');
  new vm.Script(script);
  const data = JSON.parse(script.match(/const DATA=(.*);\n/)[1]);
  const effects = JSON.parse(fs.readFileSync(path.join(cwd, 'build/sound/effects-later.json'), 'utf8'));
  assert.equal(data.rows.length, Object.keys(effects).length);
  assert.equal(data.songs.length, SONGS.length);
  assert(html.includes('id="gain"') && html.includes('value="3"'));
  for (const r of [...data.rows, ...data.songs]) {
    for (const track of [r.original, r.nes, ...(r.solos ?? [])]) {
      assert(track.url.startsWith('data:audio/')); assert.equal(track.wave.length, 160);
    }
  }
  console.log(`${data.rows.length} effect pairs, ${data.songs.length} songs, ${data.songs.reduce((n,s)=>n+s.solos.length,0)} solos; gain slider and script syntax verified`);
}
// A snapshot has no .git. While mobs.sh still reads the committed engine
// with git show, use the same work-source substitution as game.sh.
function buildMobs(cwd) {
  const source=fs.readFileSync(path.join(cwd,'forth/mobs.sh'),'utf8');
  let script='forth/mobs.sh',args=['--work'];
  if(!source.includes('--work')&&source.includes('git show "HEAD:./forth/forth/')){
    const work=source.replace(/^cd .*$/m,'').replaceAll('git show "HEAD:./forth/forth/','cat "forth/forth/');
    assert(!work.split('\n').some(line=>!line.trimStart().startsWith('#')&&/\bgit\s|"HEAD:/.test(line)),'mobs.sh needs a work build');
    script='build/mobs/make-work.sh';args=[];
    fs.mkdirSync(path.join(cwd,'build/mobs'),{recursive:true});
    fs.writeFileSync(path.join(cwd,script),work);
  }
  const result=spawnSync('sh',[script,...args],{cwd,stdio:'inherit',timeout:60000});
  if(result.error)throw result.error;
  process.exit(result.status??1);
}
if (process.argv[2] === '--internal-dump') { verifyDump(process.cwd()); process.exit(0); }
if (process.argv[2] === '--internal-page') { verifyPage(process.cwd()); process.exit(0); }
if (process.argv[2] === '--internal-mobs-build') buildMobs(process.cwd());
if (process.argv[2] === '--internal-music-check') {
  const name=process.argv[3];
  assert(SONGS.includes(name),`unknown song ${name}`);
  const score=fs.readFileSync(`sounds/${name}.song`,'utf8');
  // music-check measures quarter beats, including songs with another beat size.
  const tempo=/^tempo\s+([\d.]+)/m.exec(score)?.[1]*(/^beat\s+(\d+)/m.exec(score)?.[1]??4)/4;
  assert(tempo,`missing tempo in sounds/${name}.song`);
  const result=spawnSync(node,['compiler/music-check.js',`build/sound/${name}.bin`,`build/game/sound/${name}.ogg`,String(tempo)],{stdio:'inherit',timeout:60000});
  if(result.error)throw result.error;
  process.exit(result.status??1);
}

const number = (text, re, group = 1) => {
  const m = [...text.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'))].at(-1);
  return m ? Number(m[group].replace(/,/g, '')) : undefined;
};
const maximum = (text, re) => {
  const values = [...text.matchAll(re)].map(m => Number(m[1]));
  return values.length ? Math.max(...values) : undefined;
};
const metric = (value, unit) => value === undefined ? null : { value, unit };
const m = (re, unit) => text => metric(number(text, re), unit);
function heroMetric(text) {
  // Each invocation ends with a JSON object; fixture, directed and generated
  // runs may all be present in the log. The generated/fixture worst must count.
  const values = [];
  for (const match of text.matchAll(/^\s*"max":\s*(\d+)\s*,?\s*$/gm)) values.push(Number(match[1]));
  for (const match of text.matchAll(/^\s*"cycles":\s*(\d+)\s*,?\s*$/gm)) values.push(Number(match[1]));
  return metric(values.length ? Math.max(...values) : undefined, 'cycles');
}
function stepMetric(text) {
  return metric(number(text, /measured pair including actual interrupts:\s*(\d+)/), 'cycles');
}
function gameMetric(text) {
  const differences=number(text,/(\d+) pixels differ/);
  return differences===undefined?metric(number(text,/late pictures in play \d+, 1 in (\d+)/),'steps per late picture'):metric(differences,'pixels differ');
}
function musicMetric(text) {
  const scores = [...text.matchAll(/^chroma\s+(\d+\.\d+)/gm)].map(a => Number(a[1]));
  return metric(scores.length ? Math.min(...scores) : undefined, 'min chroma');
}

function jobs(quick, cwd, mesen) {
  const all = [];
  const add = (name, commands, opts = {}) => all.push({ name, commands, deps: [], after: [], slots: 1, locks: [], requires: [], timeout: 45, ...opts });
  const verify = mode => js(__filename, `--internal-${mode}`);
  const buildLock = ['engine-build'];
  const orig = ['build/orig/index.json', 'build/orig/scripts', 'build/orig/objects', 'build/orig/sprites'];
  const exe = 'build/game/Spelunky.exe';
  const areas = ['jungle', 'ice', 'temple', 'olmec'];
  const areaArt = areas.map(area => `art-${area}`);
  add('gm8', [js('compiler/gm8.js', 'build/game/Spelunky.exe', 'build/check-data/decoded'),
    js('compiler/gml-tables.js','build/orig/scripts','build/check-data/orig-tables.json'),
    js('compiler/gml-tables.js','build/check-data/decoded/scripts','build/check-data/decoded-tables.json'), verify('dump')],
  { requires: [...orig, exe], metric: m(/(\d+) reference files equal/, 'files') });
  add('art', [js('compiler/art.js','build/orig','build/art/mines'),js('compiler/art-check.js','build/orig','build/art/mines'),js('compiler/art.js','build/orig','build/art/screens','screens')],
    { requires: orig, metric: m(/and (\d+) sprite frames exactly/, 'sprite frames'), timeout: 90 });
  for (const area of areas) {
    const out = `build/art/${area}`;
    add(`art-${area}`, [js('compiler/art.js','build/orig',out,area),js('compiler/art-area-check.js','build/orig',out,area)],
      { deps: ['art'], requires: orig, locks: ['art-build'], metric:m(/(\d+) source frames through both formats/,'frames'), timeout: 120 });
  }
  add('art-screens',[js('compiler/art-screen-check.js','build/orig','build/art/screens')],{deps:['art'],requires:orig,timeout:90,fullOnly:true});
  add('sound-build',[js('compiler/sound.js','sounds','build/sound'),js('compiler/music.js','build','sounds','build/sound')],
    { metric: m(/(\d+) effects;/,'effects') });
  add('boot-build',[sh('forth/build.sh')],{locks:buildLock});
  add('level-build',[sh('forth/level.sh')],{locks:buildLock});
  add('step-build',[sh('forth/step.sh')],{locks:buildLock});
  add('step-real-build',[sh('forth/step.sh','--real')],{locks:buildLock});
  add('step-large-build',[sh('forth/step.sh','--large')],{locks:buildLock,fullOnly:true});
  add('step-limit-build',[sh('forth/step.sh','--limit')],{locks:buildLock,fullOnly:true});
  add('hero-build',[sh('forth/hero.sh')]);
  add('gen-build',[sh('forth/gen.sh')],{deps:['art'],locks:['gen-build']});
  // --work is required for an index-only snapshot, which deliberately has no .git.
  add('game-build',[sh('forth/game.sh','--work')],
    {deps:['gen-build','sound-build','art','gen-areas-build',...areaArt],locks:['gen-build','gen-areas-build'],timeout:120});
  add('sound-rom',[sh('forth/sound.sh')],{deps:['sound-build']});
  add('windows',[sh('forth/window-test.sh'),js('player/test/windows.js')],{deps:['art'],locks:buildLock,metric:m(/pixels:\s*(\d+)/,'pixels'),timeout:90});
  add('items',[sh('forth/items.sh'),js('player/test/items.js')],{locks:buildLock,timeout:90,metric:m(/(\d+) motion steps/,'motion steps')});
  add('mobs-build',[verify('mobs-build')],{deps:['art'],locks:buildLock,timeout:70});
  add('stitch',[js('forth/stitch/test.js',500,1)],{timeout:300});
  add('mobs-rows',[js('player/test/mobs-rows.js')],{deps:['mobs-build'],requires:['build/mobs/mobs.nes','build/mobs/mobs-test.sym','build/mobs/hero-names.fth'],metric:m(/(\d+) places of the block/,'positions'),timeout:60});
  add('item-game',[sh('forth/item-game.sh'),env({H8_STEPS:'300',H8_OFFSET:'0'},js('player/test/item-game.js','--directed','--shop','--random',quick?2:8))],
    {deps:['art','mobs-build'],budgetKey:'items-worst',metric:m(/"itemOnlyWorst":(\d+)/,'item cycles'),timeout:120});
  add('mobs',[js('player/test/mobs.js',quick?10:100,1)],{deps:['mobs-build'],budgetKey:'creature',metric:m(/^\s*creature, all\s+(\d+)/m,'mean cycles'),timeout:quick?60:180});
  add('h7',[js('reference/hero-h7-test.js')],{deps:['art'],metric:m(/(\d+) H7 checks passed/,'checks')});
  add('light-build',[sh('forth/light.sh')],{deps:['art']});
  add('light',[js('player/test/light.js')],{deps:['light-build'],metric:text=>metric(maximum(text,/(?:all budget-2 strips|directed) worst (\d+) cycles/g),'cycles'),timeout:90});
  add('boot',[js('player/test/boot.js')],{deps:['boot-build'],metric:m(/([\d,]+) pixels match/,'pixels each')});
  add('level',[js('player/test/level.js')],{deps:['level-build'],metric:m(/late:\s*(\d+)/,'late frames')});
  add('level-slow',[js('player/test/level.js','--slow')],{deps:['level-build'],after:['level'],fullOnly:true,metric:m(/late:\s*(\d+)/,'late frames'),timeout:60});
  add('pads',[js('player/test/pads.js')],{deps:['level-build'],metric:m(/worst stable poll (\d+) cycles/,'cycles')});
  for(const variant of ['','-real','-large','-limit']){
    const name='step'+variant;
    add(name,[js('player/test/step.js',...(variant?['--'+variant.slice(1)]:[]))],{deps:[name+'-build'],fullOnly:variant==='-large'||variant==='-limit',metric:stepMetric,timeout:60});
  }
  add('ram',[...['ff','random'].flatMap(mode=>[env({RAM_INIT:mode},js('player/test/boot.js')),env({RAM_INIT:mode},js('player/test/pads.js')),env({RAM_INIT:mode},js('player/test/level.js')),env({RAM_INIT:mode},js('player/test/step.js'))])],
    {deps:['boot-build','level-build','step-build'],after:['boot','pads','level','level-slow','step'],fullOnly:true,timeout:100,metric:m(/normalLate:\s*(\d+)/,'late frames')});
  add('sound',[js('player/test/sound.js')],{deps:['sound-rom'],metric:text=>metric(maximum(text,/worst adjacent pair (\d+)/g),'cycles'),timeout:60});
  add('gen',[js('reference/gen-test.js',quick?30:500,quick?2:100)],{deps:['art'],metric:m(/port equals the original scripts, run as GML:\s*(\d+)\//,'GML comparisons'),timeout:quick?45:480});
  add('gen-stats',[js('reference/gen-stats.js',quick?100:10000,quick?1:2,quick?35:300)],{deps:['art'],slots:quick?1:2,metric:text=>{const n=number(text,/(\d+) runs of 4 levels/);return metric(n===undefined?undefined:4*n,'levels');},timeout:quick?45:330});
  add('gen-nes',[js('player/test/gen.js',quick?10:1000,quick?1:2)],{deps:['gen-build'],locks:['gen-build'],slots:quick?1:2,metric:m(/NES equals the reference:\s*(\d+)\//,'levels compared'),timeout:quick?45:420});
  add('gen-areas-build',[sh('forth/gen-areas.sh')],{deps:['art','sound-build',...areaArt],locks:['gen-areas-build'],timeout:120});
  add('olmec-thing-limit',[js('player/test/olmec-thing-limit.js')],
    {deps:['gen-areas-build'],after:['game-build','title-build'],timeout:15});
  for (const area of areas) add(`gen-areas-${area}`, [js('player/test/gen-areas.js',area,quick?4:60,1)],
    {deps:['gen-areas-build'],after:['game-build','title-build'],requires:['build/gen-areas/gen-areas.nes','build/gen-areas/gen-areas.sym'],metric:m(/NES equals the reference:\s*(\d+)\//,'levels compared'),timeout:quick?35:180});
  add('gen-areas-sound',[js('player/test/gen-areas-sound.js',quick?2:12,...(quick?[5,9,13,16]:Array.from({length:12},(_,i)=>i+5)))],
    {deps:['gen-areas-build'],after:['game-build','title-build'],requires:['build/gen-areas/gen-sound.nes','build/gen-areas/gen-sound.sym','build/gen-areas/sound-banks.json'],metric:m(/:\s*(\d+)\/\d+ levels and their sound/,'levels compared'),timeout:quick?35:240});
  add('area-mobs-build',[sh('forth/areas-mobs.sh')],{deps:['art',...areaArt],fullOnly:true,timeout:120,diagnostics:['build/area-mobs/mines.log']});
  add('area-mobs',[js('player/test/area-mobs.js',20)],{deps:['area-mobs-build'],requires:['build/area-mobs/area-mobs.nes','build/area-mobs/area-40.sym'],metric:m(/(\d+) values the same/,'values compared'),fullOnly:true,timeout:240});
  add('area-mobs-ice',[js('player/test/area-mobs.js',20,1,'ice')],{deps:['area-mobs-build'],requires:['build/area-mobs/area-mobs.nes','build/area-mobs/area-40.sym'],metric:m(/(\d+) values the same/,'values compared'),fullOnly:true,timeout:240});
  add('hero-reference',[js('reference/hero-test.js')],{metric:m(/Resyncs per 1000 steps:\s*([\d.]+)/,'resyncs/1000'),timeout:60});
  add('world',[js('reference/world-test.js')],{deps:['art'],metric:m(/(\d+) world checks passed/,'checks')});
  add('creatures',[js('reference/creatures-test.js')],{deps:['art'],metric:m(/(\d+) creature checks passed/,'checks')});
  const heroCommands=[js('player/test/hero.js','--math','--fixture',1),js('player/test/hero.js','--directed',0)];
  if(fs.existsSync(path.join(cwd,'forth/forth/hero-action-test.fth')))heroCommands.push(js('player/test/hero.js','--actions',0));
  heroCommands.push(js('player/test/hero.js',quick?1:20));
  add('hero',heroCommands,
    {deps:['hero-build','art'],metric:heroMetric,timeout:100});
  add('hero-gear',[js('player/test/hero.js','--gear',quick?3:20)],{deps:['hero-build','art'],metric:text=>metric(maximum(text,/^Gear .* peak (\d+)$/gm),'gear cycles'),timeout:quick?45:150});
  add('hero-page',[js('reference/hero-play.js'),js('reference/hero-play-test.js')],{deps:['art'],metric:m(/length:\s*(\d+)/,'replay steps')});
  add('gen-page',[js('reference/gen-page.js')],{deps:['art']});
  // Keep a ten-seed gameplay tour in quick mode and omit the second range.
  // A ten-seed tour supplies enough music events for the existing assertions.
  for(const [name,from] of [['game',0],['game-2',20]])
    add(name,[js('player/test/game.js',10,2,'-',from)],{deps:['game-build'],locks:['game-replay'],slots:2,fullOnly:name==='game-2',metric:gameMetric,timeout:quick?180:240});
  add('game-areas',[env({AREAS:'all'},js('player/test/game-areas.js',quick?4:22,2,'-',0))],
    {deps:['game-build'],after:['title-build'],requires:['build/mines.nes','build/areas/game/areas.nes','build/areas/game/area-bank.sym'],locks:['game-replay'],slots:2,metric:gameMetric,timeout:quick?120:480});
  add('title-build',[sh('forth/title.sh')],
    {deps:['game-build','gen-areas-build','sound-build',...areaArt],locks:['gen-areas-build'],timeout:120});
  add('title',[js('player/test/title.js',...(quick?['cold']:[]))],{deps:['title-build'],requires:['build/title/title.nes'],metric:m(/(\d+) comparisons/,'comparisons'),timeout:quick?40:300});
  add('title-ram',[js('player/test/title-ram.js',...(quick?[2,5,11]:[]))],{deps:['title-build'],requires:['build/title/title.nes','build/title/title.sym','build/title/game.sym'],metric:m(/(\d+) compared pixels/,'pixels'),timeout:90});
  add('between',[js('player/test/between.js',...(quick?['kinds']:[]))],{deps:['title-build'],requires:['build/title/title.nes','build/levels/game/items/item-types.fth'],metric:m(/(\d+) comparisons/,'comparisons'),timeout:quick?40:240});
  add('between-gen',[js('player/test/between-gen.js',...(quick?['jungle',3]:[]))],{deps:['title-build'],requires:['build/title/title.nes','build/levels/game/items/item-types.fth'],metric:m(/(\d+) levels under the room/,'levels'),timeout:quick?40:240});
  add('scores',[js('player/test/scores.js',...(quick?['cold']:[]))],{deps:['title-build'],requires:['build/title/title.nes'],metric:m(/(\d+) comparisons/,'comparisons'),timeout:quick?40:240});
  add('power',[js('player/test/power.js','build/mines.nes',quick?3:200,quick?9:1)],{deps:['game-build'],requires:['build/mines.nes','build/levels/game/game.sym'],metric:m(/\bpower:\s*(\d+)/,'starts'),timeout:quick?40:480});
  for (const name of ['ending','page-battery']) {
    const script=`player/test/${name}.js`;
    add(name,[js(script)],{deps:['title-build'],requires:['build/title/title.nes'],fullOnly:true,timeout:name==='ending'?360:60,optionalFile:script});
  }
  add('page-levels',[js('player/test/page-levels.js')],
    {deps:['game-build'],requires:['build/mines.html','build/title/game.sym','build/olmec-game/olmec-game.sym','build/levels/forth/gen.nes'],
      metric:m(/(\d+) level choices/,'level choices'),timeout:15});

  add('page-record',[js('player/test/page-record.js')],
    {deps:['game-build'],requires:['build/mines.html','build/mines.nes'],
      metric:m(/(\d+) refreshes gave equal NES state/,'identical refreshes'),timeout:30});

  add('page-download',[js('player/test/page-download.js')],
    {deps:['game-build'],requires:['build/mines.html','build/mines.nes'],
      metric:m(/(\d+) bytes saved/,'bytes'),timeout:30});

  add('page-cheats',[js('player/test/page-cheats.js')],
    {deps:['game-build'],requires:['build/mines.html','build/mines.nes','build/title/game.sym'],
      metric:m(/(\d+) starts with a thing/,'starts with a thing'),timeout:90});

  add('page-places',[js('player/test/page-levels.js','--places')],
    {deps:['game-build'],requires:['build/mines.html','build/title/game.sym','build/olmec-game/olmec-game.sym','build/levels/forth/gen.nes'],
      metric:m(/(\d+) named seed variants/,'seed variants'),timeout:60});

  add('gml-oracle',[js('reference/gml-oracle.js')],{requires:orig});
  for (const part of [1,2]) add(`hero-oracle-${part}`,[js('player/test/hero-oracle.js',`${part}/2`)],
    {deps:['gml-oracle'],metric:m(/PASS part [\d/]+, .* (\d+) steps/,'steps compared'),fullOnly:true,timeout:300});
  add('area-oracle',[js('reference/area-oracle.js')],{deps:['gml-oracle','art'],requires:[...orig,exe],timeout:60});
  add('front',[js('reference/front-test.js')],{deps:['area-oracle'],metric:m(/(\d+) comparisons/,'comparisons'),fullOnly:true,timeout:240});
  add('area-own',[js('reference/area-own-test.js')],{deps:['gml-oracle','art'],requires:orig,timeout:60,metric:m(/(\d+) checks/,'checks')});
  for (const area of areas) add(`area-oracle-${area}`,[js(`reference/area-${area}-test.js`)],
    {deps:['area-oracle',`art-${area}`],fullOnly:true,timeout:300,metric:m(/(\d+) steps equal/,'steps compared')});

  add('olmec-pack',[js('compiler/olmec-pack.js')],{deps:['art-olmec'],fullOnly:true,timeout:90});
  add('olmec-art',[js('player/test/olmec-art.js')],{deps:['olmec-pack'],fullOnly:true,timeout:180,diagnostics:['build/olmec/test/build.log']});
  add('olmec-fight-build',[sh('forth/olmec.sh')],{deps:['art','art-olmec'],timeout:120});
  const fightInputs=['build/olmec-fight/olmec-fight.nes','build/olmec-fight/overlay.sym','build/olmec-fight/olmec.sym'];
  const fight={deps:['olmec-fight-build'],requires:fightInputs,timeout:quick?60:180,metric:m(/(\d+) steps equal/,'steps')};
  add('olmec-fight',[js('player/test/olmec-fight.js',quick?3:20,1)],fight);
  add('olmec-fight-stress',[js('player/test/olmec-fight.js',quick?4:30,1000)],fight);
  add('olmec-fight-pictures',[js('player/test/olmec-fight.js','pictures',...(quick?[1,600]:[]))],
    {...fight,locks:['olmec-fight-pictures'],metric:m(quick?/"pictures":(\d+)/:/(\d+) pictures equal/,'pictures')});
  add('olmec-fight-faults',[js('player/test/olmec-fight.js','faults')],
    {...fight,locks:['olmec-fight-pictures'],timeout:600,fullOnly:true,metric:m(/(\d+) faults, 0 missed/,'faults found')});
  for (const name of ['olmec-draw','olmec-tall']) {
    add(`${name}-build`,[sh(`forth/${name}-test.sh`)],{fullOnly:true,timeout:60});
    for (const even of [false,true]) add(name+(even?'-even':''),[js(`player/test/${name}.js`,...(even?['--even']:[]))],
      {deps:[`${name}-build`],requires:[`build/engine/${name}/overlay.nes`],locks:[name],metric:m(/"(?:checkedPictures|pictures)":(\d+)/,'pictures'),fullOnly:true,timeout:180});
  }
  add('tall-room-build',[sh('forth/tall-room-test.sh')],{fullOnly:true,timeout:60});
  for (const short of [false,true]) for (const baseline of [false,true]) for (const atomic of [false,true]) {
    const flags=[...(short?['short']:[]),...(baseline?['baseline']:[]),...(atomic?['atomic']:[])];
    add(['tall-room',...flags].join('-'),[js('player/test/tall-room.js',...flags.map(f=>'--'+f))],
      {deps:['tall-room-build'],requires:[`build/engine/tall-room/${baseline?'baseline':'tall'}.nes`],locks:['tall-room'],metric:m(/"pictures":(\d+)/,'pictures'),fullOnly:true,timeout:90});
  }
  for (const rows of [34,38,42,55]) add(`large-light-${rows}`,[sh('forth/large-light-test.sh',rows),js('player/test/large-light.js',rows)],
    {fullOnly:true,timeout:90,metric:m(/(\d+) pictures,/,'pictures')});
  add('room-light-build',[sh('forth/room-light-test.sh')],{fullOnly:true,timeout:60});
  for (const [rows,baseline] of [[34,true],[34,false],[38,false],[42,false]])
    add(`room-light-${rows}`+(baseline?'-baseline':''),[js('player/test/room-light.js',rows,...(baseline?['--baseline']:[]))],
      {deps:['room-light-build'],requires:[`build/engine/room-light/${baseline?'legacy':'banked'}/light.nes`],locks:['room-light'],metric:m(/"pictures":(\d+)/,'pictures'),fullOnly:true,timeout:90});
  add('music-check',SONGS.map(name=>js(__filename,'--internal-music-check',name)),
    {deps:['sound-build'],requires:SONGS.flatMap(name=>[`sounds/${name}.song`,`build/game/sound/${name}.ogg`]),metric:musicMetric,timeout:120,fullOnly:true});
  add('sound-page',[js('compiler/sound-page.js','build/orig','build/game/sound','build/sound','build/sound.html','COPYING.txt','sounds',SONGS.join(',')),verify('page')],
    {deps:['sound-build'],fullOnly:true,metric:m(/(\d+) effect pairs/,'effect pairs'),timeout:100});

  const mesenCmd = (lua, rom, seconds = 120) => env({ROOT:cwd},command(mesen || 'Mesen','--testRunner',`player/test/${lua}.lua`,rom,
    `--timeout=${seconds}`,'--Debug.ScriptWindow.AllowIoOsAccess=true','--Debug.ScriptWindow.ScriptTimeout=30','--Nes.Port1.Type=NesController'));
  const external = { optional: !mesen, locks:['mesen'], timeout:130 };
  add('mesen-level',[mesenCmd('level','build/engine/forth/level.nes')],{...external,deps:['level-build'],metric:m(/(\d+) pictures/,'pictures')});
  add('mesen-step',[mesenCmd('step','build/engine/forth/step.nes')],{...external,deps:['step-build'],metric:m(/(\d+) atomic pictures/,'pictures')});
  add('mesen-gen',[js('player/test/gen-expect.js'),mesenCmd('gen','build/levels/forth/gen.nes')],{...external,deps:['gen-build'],locks:['mesen','gen-build'],metric:m(/(\d+) levels/,'levels')});
  add('mesen-game',[js('player/test/game.js','expect'),mesenCmd('game','build/mines.nes')],{...external,deps:['game-build','level-build'],metric:m(/(\d+) pictures/,'pictures')});
  for (const [name,seed] of [['jungle',1],['ice',2],['temple',3],['title',2],['between',3],['ending',4]]) {
    const area=['jungle','ice','temple'].includes(name), rom=area?'build/mines.nes':'build/title/title.nes';
    // Mesen testRunner can persist battery files by ROM basename. Each isolated
    // check gets a distinct byte-identical copy and its own save directory.
    const captured=`build/engine/replay-full-${name}-${seed}-${path.basename(cwd)}.nes`;
    const replay=mesenCmd('game-replay',captured,210);
    replay.env.REPLAY=`build/engine/replay-full-${name}-${seed}`;
    replay.args.push('--Nes.RandomizeCpuPpuAlignment','--Nes.RandomizeMapperPowerOnState','--Nes.RamPowerOnState=Random',
      '--doNotSaveSettings','--enableStdout','--Preferences.OverrideSaveDataFolder=true',`--Preferences.SaveDataFolder=${path.join(cwd,replay.env.REPLAY+'-save')}`);
    add(`mesen-replay-${name}`,[env({REPLAY_ROM:captured},js('player/test/game-replay.js',name,seed)),replay],
      {...external,deps:[area?'game-build':'title-build'],after:['title-build'],requires:[rom,'build/title/game.sym'],fullOnly:true,timeout:240,metric:m(/PASS: \d+ replay frames, (\d+) pictures/,'pictures')});
  }
  add('mesen-sound',[mesenCmd('sound','build/gen/forth/sound.nes',210)],{...external,deps:['sound'],timeout:240,metric:m(/max pair (\d+)/,'cycles')});
  if(fs.existsSync(path.join(cwd,'forth/integration.sh'))){
    const hasJs=fs.existsSync(path.join(cwd,'player/test/integration.js'));
    const hasLua=fs.existsSync(path.join(cwd,'player/test/integration.lua'));
    if(hasJs||hasLua)add('integration-build',[sh('forth/integration.sh')],{locks:buildLock});
    if(hasJs)add('integration',[js('player/test/integration.js')],{deps:['integration-build'],metric:m(/matched (\d+) pixels/,'pixels'),timeout:60});
    if(hasLua)add('mesen-integration',[mesenCmd('integration','build/engine/forth/integration.nes')],{...external,deps:['integration-build']});
  }
  return all;
}

function snapshot(copy, head) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spelunky-check-'));
  try {
    if (head) {
      const archive=path.join(dir,'source.tar');
      const revision=spawnSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8',timeout:10000});
      if(revision.error||revision.status!==0)throw Error(`git rev-parse HEAD failed: ${revision.error??revision.stderr.trim()}`);
      const commit=revision.stdout.trim();
      console.log(`HEAD snapshot ${commit}`);
      for (const [program,args] of [['git',['archive','--format=tar',`--output=${archive}`,commit]],['tar',['-xf',archive,'-C',dir]]]) {
        const result=spawnSync(program,args,{cwd:root,encoding:'utf8',timeout:15000});
        if(result.error||result.status!==0)throw Error(`${program} ${args[0]} failed: ${result.error??result.stderr.trim()}`);
      }
      fs.unlinkSync(archive);
    } else if (copy) {
      const result = spawnSync('git', ['checkout-index','--all',`--prefix=${dir}${path.sep}`], {cwd:root,encoding:'utf8',timeout:15000});
      if(result.error || result.status!==0) throw Error(`checkout-index failed: ${result.error ?? result.stderr.trim()}`);
    } else {
      const result = spawnSync('git',['ls-files','-z','--cached','--others','--exclude-standard'],{cwd:root,encoding:'utf8',timeout:15000,maxBuffer:16*1024*1024});
      if(result.error||result.status!==0)throw Error(`git ls-files failed: ${result.error??result.stderr.trim()}`);
      for(const relative of new Set(result.stdout.split('\0').filter(Boolean))){
        const src=path.join(root,relative),dst=path.join(dir,relative);
        let stat;
        try{stat=fs.lstatSync(src);}catch(error){if(error.code==='ENOENT')continue;throw error;}
        fs.mkdirSync(path.dirname(dst),{recursive:true});
        if(stat.isSymbolicLink())fs.symlinkSync(fs.readlinkSync(src),dst);
        else if(stat.isFile())fs.copyFileSync(src,dst);
        else throw Error(`Unsupported source entry ${relative}`);
      }
    }
    fs.mkdirSync(path.join(dir,'build'),{recursive:true});
    for(const name of ['orig','game']){
      const source=path.join(root,'build',name);
      fs.symlinkSync(source,path.join(dir,'build',name),'dir');
    }
    return dir;
  } catch(error){fs.rmSync(dir,{recursive:true,force:true});throw error;}
}

const children=new Set();
let interrupted=false;
function kill(child,signal){
  try{
    if(child.pid&&process.platform!=='win32')process.kill(-child.pid,signal);
    else child.kill(signal);
  }catch(error){if(error.code!=='ESRCH')throw error;}
}
function interrupt(){
  interrupted=true;
  for(const child of children)kill(child,'SIGTERM');
  setTimeout(()=>{for(const child of children)kill(child,'SIGKILL');},1500).unref();
}
function runCommand(cmd,cwd,fd,timeout){
  return new Promise(resolve=>{
    if(interrupted){resolve({exit:130,reason:'interrupted'});return;}
    if(timeout<=0){resolve({exit:124,reason:'time limit'});return;}
    const program=process.platform==='win32'?cmd.program:'nice';
    const args=process.platform==='win32'?cmd.args:['-n','10',cmd.program,...cmd.args];
    const child=spawn(program,args,{cwd,env:{...process.env,RAM_INIT:'',HERO_STEPS:'1800',HERO_OFFSET:'0',...cmd.env},stdio:['ignore',fd,fd],detached:process.platform!=='win32'});
    children.add(child);
    let timedOut=false,killer;
    const timer=setTimeout(()=>{timedOut=true;kill(child,'SIGTERM');killer=setTimeout(()=>kill(child,'SIGKILL'),1500);},timeout);
    child.once('error',error=>finish(127,error.message));
    child.once('close',(code,signal)=>finish(timedOut?124:(code??(interrupted?130:128)),timedOut?'time limit':signal??''));
    let finished=false;
    function finish(exit,reason){
      if(finished)return;finished=true;clearTimeout(timer);clearTimeout(killer);children.delete(child);
      resolve({exit,reason});
    }
  });
}
function logPath(job){return path.join(checkDir,`${job.name}.txt`);}
function skip(job,reason){
  fs.writeFileSync(logPath(job),`Skipped: ${reason}\n`);
  return {exit:'skipped',seconds:0,detail:reason};
}
function fail(job,reason){
  fs.writeFileSync(logPath(job),`FAIL: ${reason}\n`);
  return {exit:1,seconds:0,detail:reason};
}
async function runJob(job,cwd,budget,deadline){
  const missing=job.requires.filter(f=>!fs.existsSync(path.join(cwd,f)));
  if(missing.length)return fail(job,`missing input: ${missing.join(', ')}`);
  const start=performance.now(),fd=fs.openSync(logPath(job),'w');
  let result={exit:0,reason:''};
  try{
    for(const cmd of job.commands){
      fs.writeSync(fd,`$ ${[cmd.program,...cmd.args].map(a=>/\s/.test(a)?JSON.stringify(a):a).join(' ')}\n`);
      if(cmd.env)fs.writeSync(fd,`Environment: ${Object.keys(cmd.env).filter(k=>k!=='ROOT').map(k=>`${k}=${cmd.env[k]}`).join(' ')}\n`);
      result=await runCommand(cmd,cwd,fd,Math.min(start+job.timeout*1000,deadline)-performance.now());
      fs.writeSync(fd,`\nExit ${result.exit}${result.reason?` (${result.reason})`:''}\n`);
      if(result.exit!==0)break;
    }
    if(result.exit!==0)for(const file of job.diagnostics??[]){
      const source=path.join(cwd,file);
      if(fs.existsSync(source))fs.writeSync(fd,`\n--- ${file} ---\n${fs.readFileSync(source,'utf8')}\n`);
    }
  }finally{fs.closeSync(fd);}
  const text=fs.readFileSync(logPath(job),'utf8'),measured=job.metric?.(text),limit=budget[job.budgetKey??job.name];
  let detail=measured?`${measured.value.toLocaleString('en-US',{maximumFractionDigits:4})} ${measured.unit}`:result.reason||'—';
  if(result.exit!==0){
    const failureLog=text.slice(text.lastIndexOf('\n$ ')+1);
    const lines=failureLog.split('\n').map(line=>line.trim()).filter(Boolean);
    const error=lines.find(line=>/^(?:Error:|AssertionError|TypeError:|ReferenceError:|SyntaxError:|FAIL\b|fatal:|share \d+ ended)|ENOENT|No such file or directory/.test(line));
    const last=lines.filter(line=>!/^\$ |^Exit |^nice:|^Environment:/.test(line)).at(-1);
    detail=[result.reason,error||(!result.reason&&last)].filter(Boolean).join(' — ')||`failed (see ${job.name}.txt)`;
  }
  if(result.exit===0&&limit!==undefined){
    const failure=!measured||!Number.isFinite(measured.value)?'missing budget measurement':measured.value>limit?`budget exceeded: ${measured.value} > ${limit}`:'';
    if(failure){result.exit=1;detail+=` (${failure})`;fs.appendFileSync(logPath(job),`\nFAIL: ${failure}\n`);}
    else detail+=` / ${limit.toLocaleString('en-US')}`;
  }
  return {exit:result.exit,seconds:(performance.now()-start)/1000,detail};
}
async function schedule(all,selected,cwd,budget,quick,explicit,deadline){
  const wanted=all.filter(j=>selected.has(j.name)),status=new Map(),running=new Map();
  const picked=new Set(wanted.map(j=>j.name));
  const nameWidth=Math.max(4,...wanted.map(j=>j.name.length));
  console.log(`${'name'.padEnd(nameWidth)}  ${'exit'.padStart(7)}  ${'seconds'.padStart(7)}  measurement`);
  function record(j,r){
    status.set(j.name,r);
    console.log(`${j.name.padEnd(nameWidth)}  ${String(r.exit).padStart(7)}  ${r.seconds.toFixed(2).padStart(7)}  ${r.detail}`);
  }
  // game.sh rebuilds the generator files. Finish that build before either
  // generator consumer starts when the two builds are both requested.
  if(picked.has('game-build'))for(const j of wanted)if(['gen-nes','mesen-gen'].includes(j.name))j.after.push('game-build');
  for(const j of wanted){
    if(j.optional)record(j,skip(j,'MESEN not set'));
    else if(j.optionalFile&&!fs.existsSync(path.join(cwd,j.optionalFile)))record(j,skip(j,`${j.optionalFile} not present`));
    else if(quick&&j.fullOnly&&!explicit)record(j,skip(j,'full suite only'));
  }
  function ready(j){return j.deps.every(n=>status.has(n)&&status.get(n).exit===0)&&j.after.every(n=>!picked.has(n)||status.has(n));}
  while(status.size<wanted.length){
    for(const j of wanted){
      if(status.has(j.name)||running.has(j.name))continue;
      const bad=j.deps.find(n=>status.has(n)&&status.get(n).exit!==0);
      if(bad){
        const reason=`dependency ${bad} did not pass`;
        record(j,status.get(bad).exit==='skipped'?skip(j,reason):fail(j,reason));
      }else if(interrupted)record(j,skip(j,'interrupted'));
      else if(performance.now()>=deadline)record(j,skip(j,'quick time limit reached'));
    }
    let used=[...running.values()].reduce((sum,item)=>sum+item.job.slots,0);
    const locks=new Set([...running.values()].flatMap(r=>r.job.locks));
    for(const j of wanted){
      if(status.has(j.name)||running.has(j.name)||!ready(j)||used+j.slots>workers||j.locks.some(l=>locks.has(l)))continue;
      used+=j.slots;for(const l of j.locks)locks.add(l);
      const promise=runJob(j,cwd,budget,deadline).catch(error=>{
        fs.appendFileSync(logPath(j),`\nRunner error: ${error.message}\n`);
        return {exit:1,seconds:0,detail:error.message};
      }).then(result=>{record(j,result);running.delete(j.name);});
      running.set(j.name,{job:j,promise});
    }
    if(running.size)await Promise.race([...running.values()].map(r=>r.promise));
    else if(status.size<wanted.length){
      for(const j of wanted)if(!status.has(j.name)){
        record(j,fail(j,'unresolved dependency'));
      }
      break;
    }
  }
  return {wanted,status};
}
function showTable(wanted,status,seconds){
  const results=[...status.values()],passed=results.filter(r=>r.exit===0).length,skipped=results.filter(r=>r.exit==='skipped').length,failed=results.length-passed-skipped;
  console.log(`\n${passed} passed, ${failed} failed, ${skipped} skipped; ${seconds.toFixed(1)}s wall time. Logs: ${path.relative(root,checkDir)}/`);
  console.log(failed?`Failed:\n${wanted.filter(j=>![0,'skipped'].includes(status.get(j.name).exit)).map(j=>`  ${j.name}: ${status.get(j.name).detail}`).join('\n')}`:'Failed: none');
  return failed;
}
async function main(){
  const args=process.argv.slice(2),quick=args.includes('--quick'),copy=args.includes('--copy'),head=args.includes('--head'),names=args.filter(a=>!a.startsWith('--'));
  if(args.includes('--help')){console.log('Usage: node tools/check.js [--quick] [--copy | --head] [names...]\n--copy uses the Git index; --head uses committed HEAD.\nLogs: build/check-all/NAME.txt (CHECK_LOG_DIR overrides). MESEN enables external emulator checks.');return;}
  if(copy&&head)throw Error('Choose either --copy or --head');
  if(args.some(a=>a.startsWith('--')&&!['--quick','--copy','--head'].includes(a)))throw Error('Unknown option; use --help');
  const start=performance.now();fs.mkdirSync(checkDir,{recursive:true});
  process.on('SIGINT',interrupt);process.on('SIGTERM',interrupt);
  const cwd=snapshot(copy,head);
  try{
    const input=process.env.MESEN,mesen=input&&(input.includes(path.sep)?path.resolve(root,input):input);
    const all=jobs(quick,cwd,mesen),map=new Map(all.map(j=>[j.name,j]));
    const selected=new Set();
    function select(name){
      const j=map.get(name);if(!j)throw Error(`Unknown test ${name}. Available: ${all.map(j=>j.name).join(', ')}`);
      if(selected.has(name))return;selected.add(name);if(!j.optional&&(!j.optionalFile||fs.existsSync(path.join(cwd,j.optionalFile))))j.deps.forEach(select);
    }
    if(names.length)names.forEach(select);else all.forEach(j=>selected.add(j.name));
    const inCopy=path.join(cwd,'tools/budget.json'),budget=JSON.parse(fs.readFileSync(fs.existsSync(inCopy)?inCopy:path.join(root,'tools/budget.json'),'utf8'));
    // A snapshot from before E13 may still contain the retired mixed-ROM budget.
    delete budget['mixed-late'];
    for(const [name,value] of Object.entries(budget))if(!all.some(j=>(j.budgetKey??j.name)===name)||!Number.isInteger(value)||value<=0)throw Error(`Invalid budget for ${name}`);
    // Allow time for process-group termination, the summary and snapshot cleanup.
    const {wanted,status}=await schedule(all,selected,cwd,budget,quick,names.length>0,quick?start+285000:Infinity);
    const failures=showTable(wanted,status,(performance.now()-start)/1000);
    process.exitCode=interrupted?130:failures?1:0;
  }finally{fs.rmSync(cwd,{recursive:true,force:true});process.off('SIGINT',interrupt);process.off('SIGTERM',interrupt);}
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
