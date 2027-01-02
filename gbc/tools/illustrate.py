#!/usr/bin/env python3
"""illustrate.py: writes build/tracker.html, the tracker's source with pictures drawn from the source itself. Run with python3 -I in this folder."""
import re,html,base64
src=open('examples/tracker.fth').read()
V=['#8ce3ff','#85fb96','#ffb03a','#ff78c8']                    # the four voices, as on the screen
def data(name):
    m=re.search(r'^(?:BYTES|CELLS) '+name+r'\b(.*?)\bEND\b',src,re.M|re.S); t=re.sub(r'\\ .*','',m[1]); return [int(x[1:],16) if x[0]=='$' else int(x) for x in t.split()]
def svg(w,h,body,label): return f'<svg viewBox="0 0 {w} {h}" role="img" aria-label="{label}">{body}</svg>'
def fig(s,cap): return f'<figure>{s}<figcaption>{cap}</figcaption></figure>'
def text(x,y,s,c='#9fb3b8',a='start',z=11): return f'<text x="{x}" y="{y}" fill="{c}" text-anchor="{a}" font-size="{z}">{html.escape(s)}</text>'

def shapes():
    m=re.search(r'FRAME-MIDDLE\n((?:[.\d ]+\n){8})',src)[1].split('\n')[:8]; o=''
    for y,l in enumerate(m):
        a,b=l.split()
        for x,ch in enumerate(a+b+b+a[::-1]):
            o+=f'<rect x="{x*9+4}" y="{y*9+4}" width="8" height="8" fill="{"#ffdf5a" if ch!="." else "#16282d"}"/>'
    return svg(296,82,o,'the cursor frame made of four sprites')
def cell():
    o=''
    for v in range(4):
        for k,n in enumerate(('note','sound')):
            x=4+v*72+k*36; o+=f'<rect x="{x}" y="22" width="34" height="26" fill="{V[v]}" opacity="{1 if k==0 else .55}"/>'+text(x+17,39,n,'#0c1417','middle',10)
        o+=text(4+v*72,14,('pulse','pulse','wave','drums')[v],V[v])
    return svg(296,70,o+text(4,64,'8 bytes a step, 16 steps a pattern'),'eight bytes of a step')
def waves():
    w=data('WAVES'); o=''
    for i,n in enumerate(('triangle','saw','organ','hollow')):
        s=[x for b in w[i*16:i*16+16] for x in (b>>4,b&15)]; X=4+(i%2)*148; Y=4+(i//2)*84
        o+=f'<rect x="{X}" y="{Y}" width="140" height="62" fill="#16282d"/>'+''.join(f'<rect x="{X+6+j*4}" y="{Y+58-a*3.5}" width="3.4" height="{a*3.5+1}" fill="{V[2]}"/>' for j,a in enumerate(s))+text(X,Y+76,f'{i} {n}')
    return svg(296,168,o,'the four waves')
def pulses():
    p=data('PULSES'); names='lead pluck major minor bell pad thin echo'.split(); o=''
    for i,n in enumerate(names):
        d,e,a,b,t=p[i*5:i*5+5]; X=4+(i%4)*73; Y=4+(i//4)*86; vol=e>>4; up=e&8; pace=e&7; pts=[]
        for f in range(61):
            k=int(f*64/60/pace) if pace else 0; q=min(15,vol+k) if up else max(0,vol-k); pts.append(f'{X+4+f},{Y+46-q*2.6:.1f}')
        o+=f'<rect x="{X}" y="{Y}" width="68" height="50" fill="#16282d"/><polyline points="{" ".join(pts)}" fill="none" stroke="{V[i%2]}" stroke-width="2"/>'
        o+=text(X,Y+62,f'{i} {n}','#dfe9e6')+text(X,Y+75,f'+{a} +{b}' if a else ('trembles' if t else f'width {("12%","25%","50%","75%")[d>>6]}'),z=10)
    return svg(296,172,o,'loudness of the eight pulse sounds over one second')
def drums():
    d=data('DRUMS'); o=''
    for i,n in enumerate('kick snare hat open tom crash'.split()):
        e=d[i*3]; v=e>>4; p=e&7; Y=6+i*19; w=v*p/64*150
        o+=text(4,Y+11,n,'#dfe9e6')+f'<path d="M62 {Y+14} L62 {Y+14-v*.9:.1f} L{62+w:.1f} {Y+14} Z" fill="{V[3]}"/>'+text(292,Y+11,f'{v*p/64*1000:.0f} ms',a='end',z=10)
    return svg(296,124,o,'how long each drum rings')
def notes():
    P=data('PERIODS'); o=f'<line x1="4" y1="100" x2="292" y2="100" stroke="#3b555c"/>'
    pts=' '.join(f'{4+i*288/83:.1f},{100-(p/2048)*88:.1f}' for i,p in enumerate(P)); o+=f'<polyline points="{pts}" fill="none" stroke="{V[0]}" stroke-width="2"/>'
    for k in range(7): o+=text(4+k*12*288/83,114,f'C{k+2}',z=10)
    return svg(296,120,o+text(292,96,'number for the chip, up to 2048',a='end',z=10),'the period table')
def chord():
    o=''; 
    for i in range(15):
        k=(0,4,7)[i%3]; o+=f'<rect x="{4+i*19.2:.1f}" y="{52-k*6}" width="18" height="9" fill="{V[1]}"/>'
    return svg(296,82,o+text(4,76,'a quarter of a second: C E G, C E G'),'three notes in turn')
def loop():
    o='';x=4
    for n,t,c in (('MUSIC',65,V[2]),('BUTTONS',15,V[0]),('FRAME',16,'#ffdf5a'),('rest',14,'#5d777e')):
        w=t*288/137; o+=f'<rect x="{x:.1f}" y="20" width="{w-2:.1f}" height="24" fill="{c}"/>'+text(x+2,14 if n!='FRAME' else 58,n,c,z=10); x+=w
    o+=f'<rect x="4" y="20" width="288" height="24" fill="none" stroke="#dfe9e6"/>'+text(292,58,'1/60 second',a='end',z=10)
    return svg(296,66,o,'what fills one picture')
def buttons():
    o='<path d="M44 20h22v22h22v22H66v22H44V64H22V42h22z" fill="#3b555c"/>'+f'<circle cx="196" cy="62" r="17" fill="{V[3]}"/><circle cx="244" cy="42" r="17" fill="{V[3]}"/>'+text(196,66,'B','#0c1417','middle',14)+text(244,46,'A','#0c1417','middle',14)
    o+='<rect x="100" y="92" width="36" height="10" rx="5" fill="#5d777e"/><rect x="146" y="92" width="36" height="10" rx="5" fill="#5d777e"/>'+text(118,116,'SELECT',a='middle',z=9)+text(164,116,'START',a='middle',z=9)
    o+=text(55,108,'move',a='middle')+text(244,76,'put',a='middle')+text(196,96,'take',a='middle')
    return svg(296,122,o,'what the buttons do')
def roll():
    G={}
    for m in re.finditer(r'S" ([^"]{32})" (\d) (\d) PART-OF',src): G[int(m[2]),int(m[3])]=m[1]
    o='';W=1120;H=250
    semi=dict(C=0,D=2,E=4,F=5,G=7,A=9,B=11)
    for p in range(4):
        X=6+p*278; o+=f'<rect x="{X}" y="4" width="272" height="212" fill="#16282d"/>'+text(X,236,'pattern %d and %d'%(p,p+4),'#dfe9e6',z=13)
        for v in range(4):
            s=G.get((p+4,0) if v==0 else (p,v))
            for i in range(16):
                c=s[i*2:i*2+2]
                if c[0]=='.': continue
                if v==3: y=196-'KSHOTC'.index(c[0])*4; h=4
                else: y=170-((int(c[1])-2)*12+semi[c[0].upper()])*3.1; h=6
                o+=f'<rect x="{X+4+i*16.6:.1f}" y="{y:.1f}" width="15" height="{h}" fill="{V[v]}"/>'
    return svg(W,H,o,'the first song as a piano roll')

shot='data:image/png;base64,'+base64.b64encode(open('build/shot.png','rb').read()).decode()
NOTES={
 'start':fig(f'<img class="shot" src="{shot}" alt="the tracker on the Chromatic">','Filmed from the Chromatic over USB. Each colour is a voice; the white line is the step that plays.')+fig(shapes(),'The cursor: two shapes, four sprites. The last is the first one mirrored.'),
 'the song':fig(cell(),'<code>CELL-AT</code> finds the place of a note: step times 8, voice times 2, and where the pattern begins.'),
 'sounds':fig(notes(),'<code>PERIODS</code>: the chip wants a number for each pitch, and high notes crowd together.')+fig(pulses(),'<code>PULSES</code>: loudness over the first second, and what else each sound does.')+fig(waves(),'<code>WAVES</code>: 32 levels that the third voice repeats.')+fig(drums(),'<code>DRUMS</code>: noise that fades. The grain changes after two pictures.'),
 'the voices':'<p><code>STRIKE</code> begins a note. The small <code>CODE</code> words above it are assembler, because they run dozens of times in every picture.</p>',
 'what happens':fig(chord(),'<code>CHORD</code>: one voice plays three notes so fast that they sound together.'),
 'playing':'<p>A step lasts <code>TEMPO</code> pictures. At 6, four steps make a beat and that gives about 150 beats a minute.</p>',
 'writing on':'<p>The music comes first: after a change of pattern, <code>SHOW-MORE</code> draws only one step in a picture, and none while notes begin.</p>',
 'colours':'<p class="chips">'+''.join(f'<i style="background:{c}"></i>' for c in V)+'</p><p>Every place on the screen has one of eight pairs of paper and ink. <code>TINT</code> changes a whole line at once, which is how the playing step lights up.</p>',
 'buttons':fig(buttons(),'With A, B or SELECT held, the cross does something else. The Mac types through the same buttons, so <code>FROM-MAC?</code> has to tell it from fingers.'),
 'changing':'<p>Every change is written, drawn and heard at once.</p>',
 'a first song':'<p>The song is text too. Two letters are one step: <code>A4</code> is a note, <code>..</code> is nothing, <code>K</code> is a kick.</p>',
 'all of it':fig(loop(),'The endless loop, once for every picture, as measured on the device. When notes begin or a pattern is drawn it takes longer, and <code>KEEP-TIME</code> runs <code>MUSIC</code> once for every picture that went by.'),
}
known=set(re.findall(r'^(?::|CODE|VARIABLE|BYTES|CELLS)\s+(\S+)',src,re.M))|set(re.findall(r'VARIABLE (\S+)|CONSTANT (\S+)',src) and [a or b for a,b in re.findall(r'VARIABLE (\S+)|CONSTANT (\S+)',src)])
CONTROL=set('IF ELSE THEN BEGIN WHILE REPEAT UNTIL AGAIN FOR NEXT EXIT EXECUTE'.split())
def code(s):
    out=[];asm=False
    for l in s.split('\n'):
        m=re.match(r'^(.*?)((?:^|\s)\\(?:\s.*)?)$',l); body,com=(m[1],m[2]) if m else (l,'')
        if asm and l!='END-CODE': out.append(f'<span class="a">{html.escape(body)}</span><span class="c">{html.escape(com)}</span>'); continue
        asm=l.startswith('CODE ')
        r='';prev=''
        for t in re.findall(r'S" [^"]*"|\( [^)]*\)|\s+|\S+',body):
            e=html.escape(t)
            if t.isspace(): r+=t; continue
            if t.startswith('S" '): r+=f'<span class="s">{e}</span>'
            elif t.startswith('( '): r+=f'<span class="c">{e}</span>'
            elif prev in(':','CODE','VARIABLE','CONSTANT','BYTES','CELLS','SHAPE'): r+=f'<b id="w-{e}">{e}</b>'
            elif t in CONTROL: r+=f'<span class="k">{e}</span>'
            elif t in known: r+=f'<a href="#w-{e}">{e}</a>'
            elif re.fullmatch(r'-?\d+|\$[\dA-F]+',t): r+=f'<span class="n">{e}</span>'
            else: r+=e
            prev=t
        out.append(r+f'<span class="c">{html.escape(com)}</span>')
    return '\n'.join(out)
parts=re.split(r'^\\ --- (.*?) ---$',src,flags=re.M); secs=[('start',parts[0])]+list(zip(parts[1::2],parts[2::2]))
# what happens to a note has no line of its own in the source
fix=[]
for t,s in secs:
    k=s.find('\\ what happens to a note')
    if k>0: fix+=[(t,s[:k]),('what happens to a note while it sounds',s[s.index('\n',k)+1:])]
    else: fix.append((t,s))
body='';toc=''
for i,(t,s) in enumerate(fix):
    note=next((v for k,v in NOTES.items() if t.startswith(k)),''); head='Tracker, in Forth' if t=='start' else (t[0].upper()+t[1:]).split('. ')[0]
    extra=fig(roll(),'The song that the strings below spell out: lead, chords, bass and drums. Patterns 0 to 3 have no lead yet.').replace('<figure>','<figure class="wide">') if t.startswith('a first song') else ''
    tag='h1' if t=='start' else 'h2'; lead='<p class="lead">A small music maker for the Game Boy Color, on a ModRetro Chromatic. This is its whole source; the pictures are drawn from the numbers in it. Click a word to see where it is defined.</p>' if t=='start' else ''
    if t!='start': toc+=f'<a href="#s{i}">{html.escape(head.split(":")[0].split(",")[0])}</a>'
    body+=f'<section id="s{i}"><header><{tag}>{html.escape(head)}</{tag}>{lead}{"@TOC@" if t=="start" else ""}</header>{extra}<div class="row"><pre>{code(s.strip(chr(10)))}</pre><aside>{note}</aside></div></section>'
page=f'''<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tracker, in Forth</title><style>
:root{{color-scheme:dark;--bg:#0c1417;--ink:#dfe9e6;--dim:#8fa5aa;--line:#22383e}}
*{{box-sizing:border-box}}html{{scroll-padding-top:20px}}body{{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 ui-rounded,"SF Pro Rounded",system-ui,sans-serif}}
section{{max-width:1240px;margin:0 auto;padding:40px 24px 8px}}section+section{{border-top:1px solid var(--line)}}
h1{{font-size:44px;line-height:1.1;margin:0 0 12px;letter-spacing:-.01em}}h2{{font-size:25px;margin:0 0 16px;text-wrap:balance}}.lead{{font-size:18px;max-width:62ch;margin:0 0 18px;color:#c4d3d2}}
nav{{display:flex;flex-wrap:wrap;gap:6px 18px;margin-bottom:26px}}nav a{{color:{V[0]}}}
.row{{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:36px;align-items:start}}aside{{position:sticky;top:20px}}aside p{{color:#c4d3d2;margin:0 0 14px}}
pre{{margin:0 0 24px;white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.6 ui-monospace,"SF Mono",Menlo,monospace;color:#c9d8d6}}code{{font:.9em ui-monospace,Menlo,monospace;color:#fff}}
pre b{{color:#ffdf5a;font-weight:600}}pre a{{color:inherit;text-decoration:none}}pre a:hover,pre a:focus{{color:#fff;text-decoration:underline}}b:target{{background:#ffdf5a;color:#0c1417}}
.c{{color:#7f979d}}.k{{color:{V[3]}}}.s{{color:{V[1]}}}.n{{color:{V[2]}}}.a{{color:{V[0]}}}
figure{{margin:0 0 24px}}svg{{display:block;width:100%;height:auto;font-family:ui-monospace,Menlo,monospace}}figcaption{{color:var(--dim);font-size:13.5px;line-height:1.45;margin-top:8px}}.wide{{overflow-x:auto}}.wide svg{{min-width:760px}}
.shot{{width:320px;max-width:100%;image-rendering:pixelated;display:block}}.chips{{display:flex;gap:6px}}.chips i{{width:44px;height:22px}}
@media(max-width:900px){{.row{{display:flex;flex-direction:column-reverse;align-items:stretch;gap:8px}}aside{{position:static}}figure{{max-width:420px}}.wide{{max-width:none}}}}
</style><body>{body.replace("@TOC@","<nav>"+toc+"</nav>")}</body></html>'''
open('build/tracker.html','w').write(page); print(len(page)//1024,'KB,',len(fix),'parts')
