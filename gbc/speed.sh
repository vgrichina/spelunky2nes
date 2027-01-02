#!/bin/sh
# speed.sh: films the running game and prints where the ball is in each picture; at full speed it moves 2 dots.
cd "$(dirname "$0")"
sh watch.sh 3 build/s.mkv 2>/dev/null; ffmpeg -loglevel error -y -i build/s.mkv -vf "select='lt(n\,120)',scale=160:144:flags=neighbor" -fps_mode passthrough -f rawvideo -pix_fmt rgb24 build/s.rgb </dev/null
python3 -I -c "
b=open('build/s.rgb','rb').read(); F=160*144*3; xs=[]
for f in range(len(b)//F):
    p=b[f*F:(f+1)*F]; c=[x for y in range(17,136) for x in range(21,136) if min(p[(y*160+x)*3:(y*160+x)*3+3])>225]
    xs.append(round(sum(c)/len(c)) if c else None)
print('ball x per picture:',xs[:60])"
