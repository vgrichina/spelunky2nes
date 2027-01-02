# repl.py [LINE...]: a Forth prompt for the running game; with lines given, runs those and ends. See README.md.
import array, json, math, os, re, serial, subprocess, sys, threading, time
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
W, H, NAME = 160, 144, 'Chromatic - Player 01'
GAP = 0.003                                                   # between two presses
FONT = open('src/font.chr', 'rb').read()
GLYPH = {FONT[c * 16:c * 16 + 8]: chr(c) for c in range(126, 31, -1)}
HIGH = [(n & 1) << 3 | (n & 2) << 1 | (n & 4) >> 1 | (n & 8) >> 3 for n in range(16)]   # 4 bits as A B SELECT START

class Screen:                                                 # the newest picture of the Chromatic's own USB video
    def __init__(self):
        self.picture, self.count = None, 0
        self.p = subprocess.Popen(['ffmpeg', '-loglevel', 'quiet', '-f', 'avfoundation', '-pixel_format', 'nv12', '-framerate', '60', '-i', NAME + ':none',
            '-vf', 'scale=160:144:flags=neighbor', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], stdin=subprocess.DEVNULL, stdout=subprocess.PIPE)
        threading.Thread(target=self.run, daemon=True).start()
        t = time.time()
        while self.count < 3:
            if time.time() - t > 8 or self.p.poll() is not None: raise SystemExit('no picture from the Chromatic: is it on, and is its video used by another program?')
            time.sleep(0.02)
    def run(self):
        while len(b := self.p.stdout.read(W * H)) == W * H: self.picture = b; self.count += 1
    def text(self, row, col, n):
        b, s = self.picture, ''
        for c in range(col, col + n):
            g = bytes(sum((b[(row * 8 + y) * W + c * 8 + x] > 150) << 7 - x for x in range(8)) for y in range(8))
            s += GLYPH.get(g, '\0')
        return s
    def after(self, n):                                       # n pictures from now
        t, c = time.time(), self.count
        while self.count < c + n and time.time() - t < 1: time.sleep(0.005)

BEAT = 48000 * 32 / 32768                                     # samples per beat: the modem in forth/live.fth counts the Game Boy's own clock
WAVES = [[(math.cos(w * i), math.sin(w * i)) for i in range(40)] for f in (4096, 6242, 8738, 10923) for w in [2 * math.pi * f / 48000]]
class Sound:                                                  # the Chromatic's own USB sound, and nothing else: see tools/sound.swift
    def __init__(self):
        if not os.path.exists('build/sound') or os.path.getmtime('build/sound') < os.path.getmtime('tools/sound.swift'):
            subprocess.run(['swiftc', '-O', 'tools/sound.swift', '-o', 'build/sound'], check=True, stderr=subprocess.DEVNULL)
        self.data, self.at = array.array('h'), 0
        self.p = subprocess.Popen(['build/sound'], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        threading.Thread(target=self.run, daemon=True).start()
        t = time.time()
        while len(self.data) < 9600:
            if time.time() - t > 8 or self.p.poll() is not None: raise SystemExit('no sound from the Chromatic: is it on?')
            time.sleep(0.02)
    def run(self):
        while b := self.p.stdout.read(960): self.data.frombytes(b[:len(b) & ~3])
    def skip(self): self.at = len(self.data) // 2             # only what comes from now on
    def power(self, side, note, at):
        d, j, c, s = self.data, int(at) * 2 + side, 0, 0
        for x, y in WAVES[note]: c += d[j] * x; s += d[j] * y; j += 2
        return c * c + s * s
    def note(self, side, at): return max(range(4), key=lambda n: self.power(side, n, at))
    def pure(self, side, note, at):                           # this note, and hardly anything else
        j = int(at) * 2 + side; x = self.data[j:j + 80:2]
        steps = [b - a for a, b in zip(x, x[1:])]             # from one sample to the next, so that a slow drift does not count
        w = 2 - 2 * math.cos(2 * math.pi * (4096, 6242, 8738, 10923)[note] / 48000)
        return self.power(side, note, at) * w > 4 * sum(v * v for v in steps) > 4 * 40 * 200 ** 2 * w and self.note(side, at) == note
    def signal(self, seconds):                                # (state, lines run, answer), or None when the time is over
        end = time.time() + seconds
        while time.time() < end:
            if len(self.data) // 2 < self.at + 200: time.sleep(0.005); continue
            at = self.at; self.at += 12
            if max(map(abs, self.data[at * 2:at * 2 + 80])) < 300: self.at += 20; continue
            if at < 48 * 3 or not all(self.pure(s, 3, at) and self.pure(s, 0, at - BEAT) and self.pure(s, 0, at - 2 * BEAT) for s in (0, 1)): continue
            start = max(range(at - 30, at + 50), key=lambda a: sum(self.power(s, 3, a) for s in (0, 1)))
            got, k = [], 1
            while len(got) < 3 or len(got) < got[2] + 4:
                if got and got[0] > 3 or len(got) > 2 and got[2] > 64: break      # not a message
                a = start + k * BEAT
                while len(self.data) // 2 < a + 2 * BEAT + 50:
                    if time.time() > end + 1: return None
                    time.sleep(0.003)
                got.append(sum(self.note(s, a + b * BEAT) << 6 - 4 * b - 2 * s for b in (0, 1) for s in (0, 1))); k += 2
            if got[0] < 4 and len(got) > 3 and len(got) == got[2] + 4 and sum(got[:-1]) + 90 & 255 == got[-1]: self.at = int(start + k * BEAT); return got[0], got[1], ''.join(map(chr, got[3:-1]))
            self.broken = getattr(self, 'broken', 0) + 1
        return None

def presses(address, data):
    body = [address & 255, address >> 8, len(data), *data]; body.append(sum(body) & 255)
    out, turn = [0x1E], 0
    for b in body:
        for n in (b >> 4, b & 15): out.append(HIGH[n] | (0x20, 0x40)[turn]); turn ^= 1
    return out
def window(queue):                                            # one opening of the port: about 2 s in which the firmware listens
    s = serial.Serial(); s.port = os.environ.get('PORT', '/dev/cu.usbmodem0123456783'); s.baudrate = 115200; s.timeout = 0; s.dtr = s.rts = False; s.open()
    seen, t = b'', time.time()
    while b'mcu>' not in seen and time.time() - t < 4: seen += s.read(4096); time.sleep(0.002)
    t = time.time(); sent = 0
    def press(v, wait=GAP): s.write(b'poke %x\r' % v); s.flush(); time.sleep(wait); s.read(4096)
    for m in queue:
        p = presses(*m)
        if sent and time.time() - t + len(p) * (GAP + 0.0015) + 0.13 > 1.9: break
        press(p[0], 0.07)      # longer than a slow step of the game
        for v in p[1:]: press(v)
        press(0, 0.04); sent += 1
    press(0); time.sleep(0.02); s.close(); return sent

session = []                                                  # definitions typed here; they are not in the source
class Link:
    def __init__(self, way):
        self.screen, self.sound, self.runs, self.way = None, Sound(), 0, None
        for _ in range(4):
            if r := self.ask([]): break
        else: raise SystemExit('the game does not answer: switch the Chromatic off and on, or write the cartridge with flash.sh')
        self.runs = r[1]
        if self.runs == 0 and os.path.exists('build/live.json'):
            os.remove('build/live.json'); print('(the game has started again: back to what is on the cartridge)')
        self.use(way)
    def counted(self, parts):                                 # the change of the table (address 1) says how many parts must be there before it
        return [[a, [(self.fresh + i) % 256, *d[1:]]] if a == 1 else [a, d] for i, (a, d) in enumerate(parts)]
    def ask(self, parts):                                     # sends these parts; then the game says how many it has got
        self.sound.skip(); window(self.counted(parts) + [[0, [0, 0, 0, 1, 0]]]); end = time.time() + 1.2
        while r := self.sound.signal(end - time.time()):
            if r[0] == 3: self.fresh = ord(r[2]); return r
    def use(self, way):                                       # 'video' or 'sound'
        if way == 'video' and not self.screen: self.screen = Screen()
        self.way = way
    def done(self, seconds):                                  # waits: 'lost', 'busy' (it runs, but has not ended) or the answer
        want, state = (self.runs + 1) % 256, 'lost'
        if self.way == 'sound':
            end = time.time() + 1.5
            while (left := end - time.time()) > 0:
                r = self.sound.signal(left)
                if not r: break
                if r[0] == 2: state = 'busy'; end = time.time() + seconds
                elif r[0] == 1 and r[1] == want: return r[2]
                elif r[0] == 0: return 'lost'
            return state
        t = time.time(); limit = 1.0
        while time.time() - t < limit:
            c = self.screen.text(17, 19, 1)
            if c == '*' and state == 'lost': state, limit = 'busy', time.time() - t + seconds
            if c == str(want % 10):
                self.screen.after(3); s = self.screen.text(17, 0, 19); return '' if '\0' in s else s.rstrip()
            self.screen.after(1)
        return state
    def close(self):
        for x in (self.screen, self.sound):
            if x: x.p.terminate()

def do(line, link):
    t = time.time(); line = line.strip()
    if line in ('sound', 'video'): link.use(line); print('answers now come back as ' + line); return True
    defines = re.match(r'(:|VARIABLE|BYTES|CELLS|\S+\s+CONSTANT)\s', line)
    r = subprocess.run(['node', 'tools/patch.js', ' ' if defines or not line else line, '\n'.join(session + [line] if defines else session)], capture_output=True, text=True)
    if r.returncode: print('! the compiler failed:', r.stderr.strip()[-300:]); return False
    plan = json.loads(r.stdout)
    if 'error' in plan: print('!', plan['error']); return False
    *parts, (_, word) = plan['messages']
    if len(parts) > 16: print('! this change is %d bytes long: sh flash.sh is faster' % sum(len(d) for _, d in parts)); return False
    fits = lambda some: sum(len(m[1]) * 2 * (GAP + 0.0015) + 0.16 for m in some) < 1.5
    lost = row = 0; said = 'lost'; most = 99                  # row: losses one after another
    while row < 6 and said == 'lost':
        if fits(parts):
            link.sound.skip(); window(link.counted(parts) + [[0, [*word, (link.fresh + len(parts)) % 256, link.way == 'sound', link.runs]]])
            said = link.done(15)
            if said == 'lost': lost += 1; row += 1; link.ask([])
        else:
            n = next(n for n in range(min(len(parts), most), 0, -1) if n == 1 or fits(parts[:n])); before = link.fresh
            if link.ask(parts[:n]) and (link.fresh - before) % 256 == n: parts = parts[n:]; row = 0; most = n + 1
            else: lost += 1; row += 1; most = max(1, n // 2)     # fewer at a time, as one lost part means all of them again
    if said in ('lost', 'busy'):
        print('! ' + ('the line arrived, but it does not end' if said == 'busy' else 'no answer') + ': switch the Chromatic off and on'); return False
    link.runs = (link.runs + 1) % 256; link.fresh = 0
    os.replace('build/next.json', 'build/live.json')
    if defines: session.append(line)
    if plan['changed']: print('(new: %s; %d of 25600 bytes for live changes in use)' % (' '.join(plan['changed']), plan['taken']))
    print((said + '  ' if said else '') + 'ok  %.1f s%s' % (time.time() - t, ', %d lost on the way' % lost if lost else '')); return True

if __name__ == '__main__':
    words = sys.argv[1:]; way = 'video'
    if words and words[0] in ('--sound', '--video'): way = words.pop(0)[2:]
    link = Link(way); good = True
    try:
        if words: good = all([do(l, link) for l in words])
        else:
            import readline
            tty = sys.stdin.isatty()
            if tty: print('Forth on the Chromatic. An empty line sends what changed in the source; "sound" and "video" choose the way back. Ctrl-D ends.')
            while True:
                try: line = input('> ' if tty else '')
                except EOFError: break
                if not tty: print('>', line)
                do(line, link)
    except KeyboardInterrupt: pass
    finally: link.close()
    sys.exit(0 if good else 1)
