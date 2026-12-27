\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-vampire.fth: `vampire` in reference/area-jungle.js. Bank 43, behind area-more.fth.
\ MSTAT: 0 stands, 1 walks, 2 runs at him, 4 in the air, 5 leaps, 6 hangs, 7 flies, 98 stunned, 99 dead
HEX
CODE AREACH \ MAX, MAY = pixels between our picture and the point (his x - 8, his y - 8); carry set: 160 or more
  jsr ADX
  jsr ADY
  ldy APIC,x
  lda APX,y
  clc
  adc #8
  sta MT
  lda APW,y            \ width - 1
  clc
  adc #1
  sta MT2
  lda MDXL
  ldy MDXH
  jsr one
  bcs far
  sta MAX
  ldy APIC,x
  lda APY,y            \ upper edge - 7
  clc
  adc #15
  sta MT
  lda APH,y
  clc
  adc #1
  sta MT2
  lda MDYL
  ldy MDYH
  jsr one
  sta MAY
far: rts
one: sec
  sbc MT
  sta MC0
  tya
  sbc #0
  bmi neg
  bne big
  lda MC0
  sec
  sbc MT2
  bcc zero
  cmp #160
  rts
zero: lda #0
  clc
  rts
neg: cmp #$FF
  bne big
  sec
  lda #0
  sbc MC0
  beq big
  cmp #160
  rts
big: sec
  rts
END-CODE
CODE AWITHIN96 \ carry clear: nearer than 96
  jsr AREACH
  bcs far
  jsr MSQUARE
  cmp #$24
far: rts
END-CODE
CODE ABLEEDS \ carry set: the drop of blood that he draws lies on his picture. After AMEETS
  ldy APIC,x
  lda MDXL
  clc
  adc #1
  sec
  sbc APX,y
  bmi no
  sbc APW,y            \ carry is set
  cmp #6
  bcc row
  bpl no
row: lda MDYL
  sec
  sbc #6
  sec
  sbc APY,y
  bmi no
  sec
  sbc APH,y
  bmi yes
  cmp #6
  bcs no
yes: sec
  rts
no: clc
  rts
END-CODE
CODE AMINUS10 \ -10 for the time that he waits, at least 0
  lda MTIME,x
  sec
  sbc #10
  bcs ok
  lda #0
ok: sta MTIME,x
  rts
END-CODE
CODE AVRESTS \ stands for 20 + roll(31)
  lda #31
  jsr MROLLN
  clc
  adc #20
  sta MTIME,x
  lda #0
  sta MSTAT,x
  sta OVXL,x
  sta OVXH,x
  rts
END-CODE
CODE ADEATH \ dust, his skull and his cape
  jsr AENDS
  lda #20              \ oVampire.gml:302
  sta OLDNOISE
  lda #26
  ldy #8
  jsr AFX_AT
  lda #3
  jsr MROLLN
  eor #$FF
  sta MSGY             \ -1 .. -3
  jsr AROLL4
  sta MSGX
  jsr AROLL4
  sta MT
  lda MSGX
  sec
  sbc MT
  sta MSGX
  lda #MT_SKULL
  jsr ATHING
  bcc cape
  lda MSGX
  sta OVXH,x
  lda MSGY
  sta OVYH,x
  ldx AMINE
cape: lda #MT_CAPE
  jsr ATHING
  bcc out
  ldx AMINE
out: rts
END-CODE
CODE AFLIES \ towards him, twice as fast as MDIRECTION says, or up to the ceiling
  jsr AHALT
  lda ASWIM
  ora H_DEAD
  sta MJ
  beq hunts
  jmp home
hunts: jsr AREACH
  bcs home1
  jsr MSQUARE
  cmp #$64
  bcc hunt
home1: jmp home
hunt: sec              \ MSGX, MAX = his x - x - 8, and so in y; both below 256
  lda MDXL
  sbc #8
  sta MAX
  lda MDXH
  sbc #0
  sta MSGX
  bpl xp
  sec
  lda #0
  sbc MAX
  sta MAX
xp: sec
  lda MDYL
  sbc #8
  sta MAY
  lda MDYH
  sbc #0
  sta MSGY
  bpl yp
  sec
  lda #0
  sbc MAY
  sta MAY
yp: lda MAX
  ora MAY
  bne aims
  inc OVXH,x
  bne ways
aims: jsr MDIRECTION
ways: lda MSGX         \ a wall in the way: along it
  bmi wl
  lda MAX
  beq ceil
  lda MCR
  jmp w
wl: lda MCL
w: beq ceil
  lda #0
  sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  ldy #1
  lda MSGY
  bpl w2
  ldy #$FF
w2: tya
  sta OVYH,x
ceil: lda MSGY
  bmi cu
  lda MAY
  beq wets
  lda MCB
  jmp c
cu: lda MCT
c: beq wets
  lda MDXH             \ and his x more than 8 from x
  beq dp
  lda MDXL
  cmp #$F8
  bcs wets
  bcc cg
dp: lda MDXL
  cmp #9
  bcc wets
cg: lda #0
  sta OVYL,x
  sta OVYH,x
  sta OVXL,x
  ldy #1
  lda MSGX
  bpl c2
  ldy #$FF
c2: tya
  sta OVXH,x
wets: lda AWET
  lsr a
  bcc twice
  lda OVYH,x           \ not down into water
  bmi in
  ora OVYL,x
  beq in
  lda #8
  ldy #16
  jsr wet
  bcc in
  lda #0
  sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  lda #$FF
  sta OVYH,x
in: lda #0             \ and out of it only up
  ldy #12
  jsr wet
  bcc twice
  lda MDYH
  bmi twice
  jsr AHALT
  beq faces
twice: asl OVXL,x
  rol OVXH,x
  asl OVYL,x
  rol OVYH,x
  jmp faces
home: lda #8
  ldy #$FF
  jsr ASOLID
  bcc rises
  lda #6
  sta MSTAT,x
  bne faces
rises: lda #1
  ldy MJ
  bne slow
  lda #2
slow: jsr AUPWARD
faces: lda MJ
  bne out
  lda #8
  jsr AFACES
  lda MCB
  bne lands
  lda AWET
  lsr a
  bcc out
  lda #0
  tay
  jsr wet
  bcc out
lands: lda #0
  sta MSTAT,x
out: rts
wet: jsr AKIND
  tay
  lda ALIQ,y
  lsr a
  rts
END-CODE
CODE ALOOKSAT \ OFACE towards him; nothing if his x is that of our middle. After ADX
  lda MDXH
  bne side
  lda MDXL
  cmp #8
  beq same
  bcs right
  lda #0
  beq set
side: bpl right
  lda #0
  beq set
right: lda #1
set: sta OFACE,x
same: rts
END-CODE
CODE AVAMPIRE_HERO
  lda MSTAT,x
  cmp #98
  bcs out
  jsr AMEETS
  bcc out
  lda MDXL             \ at most 8 from its middle
  bmi out
  cmp #17
  bcs out
  lda #5
  jsr ASTOMPED
  bcc side
  jsr ASTOMP_CREDIT
  lda MT
  jsr ALESS
  jsr ATHROWN
  lda #60
  sta MTIME,x
  rts
side: lda H_INVINCIBLE
  ora H_INVINCIBLE+1
  bne out
  jsr ABITE
  lda MDYH             \ from above he is thrown up too
  bpl drinks
  lda #0
  sta H_VY
  lda #$FA
  sta H_VY+1
drinks: jsr ABLEEDS
  bcc out
  inc OHP,x
out: rts
END-CODE
CODE AVAMPIRE_RESTORE
  jsr ASPLIT
  jsr APLACE
  jsr AVAMPIRE_HERO
  jmp AJOIN
END-CODE
CODE AVAMPIRE_OFFER
  jmp AVAMPIRE_RESTORE
  .rep 4
  .byte 0
  .end
END-CODE
CODE AVAMPIRE \ the creature in slot X. A = 0: done
  jsr ASPLIT
  cpx MHOLDS
  bne free
  jsr ACARRIED
  lda OHP,x            \ oVampire.gml:414-418
  beq corpse
  bmi corpse
  lda #9
  bne heldpic
corpse: lda #11
heldpic: sta APIC,x
  lda MSTAT,x
  cmp #98
  bne joins
  lda MTIME,x
  beq wakes
  dec MTIME,x
joins: jsr AJOIN
  lda #0
  rts
wakes: lda OHP,x
  beq joins
  bmi joins
  lda #0
  sta APIC,x
  sta MSTAT,x
  sta MQX
  sta MQX+1
  jsr MLOSE
  jmp joins
free: jsr ATURN
  bne usual
  lda MSTAT,x          \ who hangs far from him waits; its counting twice changes nothing
  cmp #6
  beq joins
usual: ldy AREC
  lda AR2,y
  lsr a
  lda #0
  bcc high
  lda #16
high: jsr MLOAD
  lda #51
  jsr ACOMMON
  lda MSTAT,x
  cmp #98
  bne g1
  lda #154              \ stunned he falls as in air
  sta AGRAV
g1: jsr AMOVE
  lda MSTAT,x
  cmp #6
  beq inair
  cmp #7
  beq inair
  lda AGRAV
  jsr MFALL
inair: lda MSTAT,x
  cmp #98
  bcc awake
  lda #8
  ldy #12
  jsr ASOLID
  bcs wall
  lda MSTAT,x
  cmp #99
  beq floor
  jmp stunned
awake: jsr ACRUSHED
  bcc floor
wall: lda #$FF         \ no more than smoke: nobody gets this kill
  sta OFRAME,x
  jsr AENDS
  lda #20              \ oVampire.gml:73,82
  sta OLDNOISE
  lda #28
  ldy #8
  jsr AFX_AT
  lda #0
  rts
floor: lda MCB
  beq lives
  lda #0
  sta OVYL,x
  sta OVYH,x
lives: lda OHP,x
  beq dies
  bmi dies
  ldy MSTAT,x
  cpy #99
  beq dies
  lda jl,y
  sta MP
  lda jh,y
  sta MP+1
  jmp (MP)
dies: jsr ADEATH
  lda #0
  rts
jl: .byte <stands <walks <runs <dies <rec <leaps <hangs <flies
jh: .byte >stands >walks >runs >dies >rec >leaps >hangs >flies

stands: ldy AREC
  lda AR2,y
  and #$FD
  sta AR2,y
  lda MCB
  beq st2
  lda #$FF             \ a wall beside its head: it jumps
  ldy #0
  jsr ASOLID
  bcs jumps
  lda #16
  ldy #0
  jsr ASOLID
  bcc st2
jumps: lda #6
  jsr AUPWARD
  lda #1
  jsr AFORWARD
  jsr AMINUS10
st2: lda OVYH,x
  bpl st3
  lda MCT
  beq st3
  lda #0
  sta OVYL,x
  sta OVYH,x
st3: lda MTIME,x
  beq st4
  lda MCB
  beq st4
  dec MTIME,x
st4: lda MTIME,x
  bne st5
  jsr MROLL
  asl a
  lda #0
  rol a
  sta OFACE,x
  lda #1
  sta MSTAT,x
st5: jsr AWITHIN96
  bcs st6
  jsr ALOOKSAT
  lda #2
  sta MSTAT,x
st6: jmp over

walks: lda MCL
  ora MCR
  beq wa1
  jsr AFLIP
wa1: lda MCB
  beq wa4
  lda #100
  jsr MROLLN
  cmp #0
  beq wa3
  lda #1
  jsr AFORWARD         \ 1.5
  lda #128
  sta OVXL,x
  lda #16
  ldy OFACE,x
  bne wa2
  dec OVXH,x           \ FE80
  lda #$FF
wa2: ldy #16
  jsr ASOLID
  bcs wa4
  lda #0
  sta OVYL,x
  sta OVYH,x
wa3: jsr AVRESTS
wa4: jsr AWITHIN96
  bcs wa5
  lda #2
  sta MSTAT,x
wa5: jmp over

runs: lda #17          \ a wall 4 before its box
  ldy OFACE,x
  bne ru1
  lda #$FE
ru1: sta MJ
  ldy #15
  jsr ASOLID
  bcs ru2
  lda MJ
  ldy MBOX
  beq ru0
  ldy #6
ru0: jsr ASOLID
  bcc ru3
ru2: lda MCT
  beq ru5
  jsr AFLIP
  jmp ru6
ru3: lda #8
  ldy OFACE,x
  bne ru4
  lda #$F8
ru4: ldy #16
  jsr ASOLID
  bcs ru6
ru5: lda #5
  sta MSTAT,x
ru6: jsr ADX           \ he is above, less than 32 beside: it flies
  lda MDXL
  clc
  adc #31
  tay
  lda MDXH
  adc #0
  bne ru7
  cpy #63
  bcs ru7
  jsr ADY
  lda MDYH
  bmi ru8
  bne ru7
  lda MDYL
  cmp #8
  bcs ru7
ru8: lda AWET
  lsr a
  bcc ru9
  lda #8
  jsr ASWIMS
  bcs ru7
ru9: lda #7
  sta MSTAT,x
ru7: lda #4
  jsr AFORWARD
  jmp over

rec: lda MCL
  ldy OFACE,x
  beq re1
  lda MCR
re1: cmp #0
  beq re2
  jsr AFLIP
  sec
  lda #0
  sbc OVXL,x
  sta OVXL,x
  lda #0
  sbc OVXH,x
  sta OVXH,x
  jmp over
re2: lda MCB
  beq re3
  jsr AHALT
  sta MSTAT,x
  lda #61
  jsr MROLLN
  clc
  adc #40
  sta MTIME,x
  jmp over
re3: lda AWET
  lsr a
  bcc re4
  lda #8
  jsr ASWIMS
  bcs re6
re4: lda #100
  jsr MROLLN
  cmp #0
  beq re5
  lda AWET
  lsr a
  bcc re6
  lda #8
  ldy #24
  jsr AKIND
  tay
  lda ALIQ,y
  lsr a
  bcc re6
re5: lda #7
  sta MSTAT,x
re6: jmp over

leaps: lda MCB
  beq le1
  jsr AROLL4
  clc
  adc #3
  jsr AUPWARD
  jmp over
le1: lda #4
  sta MSTAT,x
  jmp over

hangs: jsr AHALT
  lda H_DEAD
  ora ASWIM
  bne ha9
  lda #8
  ldy #$FF
  jsr ASOLID
  bcc ha1
  jsr ADY              \ he is more than 16 below, nearer than 90
  lda MDYH
  bmi ha9
  bne ha0
  lda MDYL
  cmp #17
  bcc ha9
ha0: jsr AREACH
  bcs ha9
  jsr MSQUARE
  cmp #$1F
  bcc ha1
  bne ha9
  lda MT
  cmp #$A4
  bcs ha9
ha1: lda #7
  sta MSTAT,x
  lda OLDNOISE
  bne ha9
  lda #17              \ oVampire.gml:317, only when it drops from a hang
  sta OLDNOISE
ha9: jmp over

flies: jsr AFLIES
  jmp over

stunned: sta MFLY
  ldy AREC
  lda MCB
  beq air
  lda AR2,y
  ora #2
  sta AR2,y
  lda MTIME,x
  beq up
  dec MTIME,x
  jmp tumbles
up: lda OHP,x
  beq tumbles
  bmi tumbles
  lda #0
  sta MSTAT,x
  jmp over
air: lda OVXL,x
  ora OVXH,x
  bne ai1
  lda OHP,x
  beq ai1
  bmi ai1
  lda #4
  bne pic
ai1: lda AR2,y
  and #2
  beq ai2
  lda OVYH,x
  asl a
  lda #5
  bcs pic
  lda #6
  bne pic
ai2: lda OVXL,x
  ora OVXH,x
  beq ai3
  lda #7
  bne pic
ai3: lda #8
pic: sta APIC,x
tumbles: jsr ATUMBLE
  lda OVXL,x
  ora OVXH,x
  ora OVYL,x
  ora OVYH,x
  bne tu1
  lda OHP,x
  beq tu0
  bpl tu1
tu0: inc MSTAT,x
tu1: jsr APLACE

over: jsr slows
  ldy MSTAT,x
  cpy #98
  bcs all              \ no touch
  lda pics,y
  bpl setpic
  lda OVXL,x
  ora OVXH,x
  beq setpic
  lda #1
setpic: sta APIC,x
  jsr AMEETS
  bcc all
  lda MDXL
  cmp #17
  bcs all
  jsr AJOIN
  jsr AVAMPIRE_OFFER
  lda #0
  rts
all: jsr AJOIN
  lda #0
  rts
pics: .byte 128 128 128 0 10 128 2 3
slows: lda OVXL,x      \ 0.1 slower, and below 0.5 nothing
  ora OVXH,x
  beq still
  lda OVXH,x
  bmi left
  sec
  lda OVXL,x
  sbc #26
  sta OVXL,x
  tay
  lda OVXH,x
  sbc #0
  sta OVXH,x
  bmi sl0              \ it was 1 .. 25
  bne still
  cpy #128
  bcs still
sl0: lda #0
  sta OVXL,x
  sta OVXH,x
still: rts
left: clc
  lda OVXL,x
  adc #26
  sta OVXL,x
  tay
  lda OVXH,x
  adc #0
  sta OVXH,x
  cmp #$FF
  bne lt1
  cpy #129
  bcc still
  bcs sl0
lt1: bpl sl0
  rts
END-CODE
DECIMAL
