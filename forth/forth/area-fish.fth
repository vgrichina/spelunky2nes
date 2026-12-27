\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-fish.fth: `fish` and `jaws` in reference/area-jungle.js: piranha, dead fish, mega mouth. Bank 44, behind area-more.fth.
\ MSTAT of all: 0 swims about, 1 at him, 2 waits. 3: a piranha at a caveman or shopkeeper, the mega mouth turns
HEX
7F6D CONSTANT ADIRX    \ where the mega mouth swims, 8.8; there is only one in a level
7F6F CONSTANT ADIRY
7F71 CONSTANT ALOOKED  \ low byte of the time when a piranha looked last whether one of the mines' people swims
7F72 CONSTANT AFOOD    \ what it saw: not 0, one does
FC CONSTANT IT_BONE
CODE ACELL \ AKIND for offsets of -16 .. 16
  pha
  sec
  lda MXL
  sbc #16
  sta MXL
  bcs x1
  dec MXH
x1: sec
  lda MYL
  sbc #16
  sta MYL
  bcs y1
  dec MYH
y1: tya
  clc
  adc #16
  tay
  pla
  clc
  adc #16
  jsr AKIND
  pha
  clc
  lda MXL
  adc #16
  sta MXL
  bcc x2
  inc MXH
x2: clc
  lda MYL
  adc #16
  sta MYL
  bcc y2
  inc MYH
y2: pla
  tay
  rts
END-CODE
CODE AWATERY \ carry set: water at A, Y
  jsr ACELL
  lda ALIQ,y
  lsr a
  rts
END-CODE
CODE AAIM \ MSGX, MAX and MSGY, MAY = MDX - A, MDY - Y: sign and size. Carry set: 256 or more in one
  sta MT
  sty MT2
  sec
  lda MDXL
  sbc MT
  sta MAX
  lda MDXH
  sbc #0
  sta MSGX
  bpl xp
  sec
  lda #0
  sbc MAX
  sta MAX
  lda #0
  sbc MSGX
xp: sta MC0
  sec
  lda MDYL
  sbc MT2
  sta MAY
  lda MDYH
  sbc #0
  sta MSGY
  bpl yp
  sec
  lda #0
  sbc MAY
  sta MAY
  lda #0
  sbc MSGY
yp: sta MC1
  ora MC0
  cmp #1
  rts
END-CODE
CODE ATOWARDS \ speed 1 that way. Farther than 175: with half of it, and half of that
  lda MC0
  ora MC1
  bne half
  lda MAX
  cmp #176
  bcs half
  lda MAY
  cmp #176
  bcc near
half: lsr MC0
  ror MAX
  lsr MC1
  ror MAY
  jmp ATOWARDS
near: lda MAX
  ora MAY
  beq same
  jmp MDIRECTION
same: jsr AHALT        \ on the spot: to the right
  inc OVXH,x
  rts
END-CODE
CODE AAHEAD \ A, Y = the next pixel that way, -1 .. 1
  lda OVYL,x
  asl a
  lda OVYH,x
  adc #0
  tay
  lda OVXL,x
  asl a
  lda OVXH,x
  adc #0
  rts
END-CODE
CODE ASWIMTO \ one pixel along AAIM's way, if there is water; carry set: it did
  jsr ATOWARDS
  lda OVXH,x
  asl a
  lda #1
  bcc f
  lda #0
f: sta OFACE,x
  jsr AAHEAD
  jsr AWATERY
  bcc no
  jsr AMOVE
  jsr AHALT
  sec
  rts
no: jsr AHALT
  clc
  rts
END-CODE
CODE AWAITS \ stops for 20 + roll(21)
  lda #21
  jsr MROLLN
  clc
  adc #20
  sta MTIME,x
  lda #2
  sta MSTAT,x
  rts
END-CODE
CODE ASWIMSON \ one pixel to the side it looks to, or it turns
  lda #10
  ldy OFACE,x
  bne r
  lda #$FE
r: ldy #0
  pha
  jsr AWATERY
  pla
  bcc turn
  ldy #0
  jsr ASOLID
  bcs turn
  lda #1
  jsr AFORWARD
  jsr AMOVE
  jmp AHALT
turn: jmp AFLIP
END-CODE
CODE ATHEM \ MXL .. MYH from slot Y, and is its middle in water? Carry set: yes. A, Y lost
  lda OXL,y
  sta MXL
  lda OXH,y
  sta MXH
  lda OYL,y
  sta MYL
  lda OYH,y
  sta MYH
  lda #8
  jmp ASWIMS
END-CODE
CODE AFOODS \ A = not 0: a caveman or a shopkeeper swims. Asked by the first piranha of a step for all
  lda H_TIME
  cmp ALOOKED
  beq known
  sta ALOOKED
  lda #0
  sta AFOOD
  sta MJ
loop: ldy MJ
  cpy MCOUNT
  bcs all
  lda MORDER,y
  inc MJ
  tay
  lda OTYPE,y
  cmp #MT_CAVEMAN
  beq ask
  cmp #MT_SHOPKEEPER
  bne loop
ask: jsr ATHEM
  bcc loop
  inc AFOOD
all: jsr APLACE
known: lda AFOOD
  rts
END-CODE
CODE ASQUARE \ MR0, MR1, MI + (A + 256 * Y) squared; Y at most 3
  sta $5205
  sta $5206
  pha
  clc
  lda $5205
  adc MR0
  sta MR0
  lda $5206
  adc MR1
  sta MR1
  lda squares,y
  adc MI
  sta MI
  pla
  sta $5205
  tya
  asl a
  sta $5206
  clc
  lda $5205
  adc MR1
  sta MR1
  lda $5206
  adc MI
  sta MI
  rts
squares: .byte 0 1 4 9
END-CODE
CODE AQUARRY \ MQX = slot of its quarry, carry set. The nearest caveman if he lives, else the nearest shopkeeper if he does
  jsr AFOODS
  bne some
  clc
  rts
some: lda #MT_CAVEMAN
  jsr kind
  bcs out
  lda #MT_SHOPKEEPER
kind: sta MD
  lda #$FF
  sta MQX
  sta MDXL             \ the least so far
  sta MDXH
  sta MDYL
  stx MSGX             \ ours; the search itself is quick, as there may be ten who search
  ldy #0
loop: cpy MCOUNT
  bcs all
seek: ldx MORDER,y
  lda OTYPE,x
  cmp MD
  beq one
  iny
  cpy MCOUNT
  bcc seek
all: ldx MSGX
  jmp found
one: iny
  sty MJ
  txa
  tay
  ldx MSGX
  sty MDYH
  lda #0
  sta MR0
  sta MR1
  sta MI
  sec
  lda OXL,y
  sbc OXL,x
  sta MT
  lda OXH,y
  sbc OXH,x
  jsr size
  ldy MDYH
  sec
  lda OYL,y
  sbc OYL,x
  sta MT
  lda OYH,y
  sbc OYH,x
  jsr size
  lda MR0
  cmp MDXL
  lda MR1
  sbc MDXH
  lda MI
  sbc MDYL
  bcs more
  lda MR0
  sta MDXL
  lda MR1
  sta MDXH
  lda MI
  sta MDYL
  lda MDYH
  sta MQX
more: ldy MJ
  bne loop
found: ldy MQX
  bmi no
  lda OHP,y
  beq no
  bmi no
  sec
out: rts
no: clc
  rts
size: bpl p
  eor #$FF
  tay
  sec
  lda #0
  sbc MT
  bne sq
  iny
  bne sq
p: tay
  lda MT
sq: jmp ASQUARE
END-CODE
CODE AEATEN \ A step at its quarry MQX: AAIM to four pixels beside its place
  ldy MQX
  sec
  lda OXL,y
  sbc MXL
  sta MDXL
  lda OXH,y
  sbc MXH
  sta MDXH
  sec
  lda OYL,y
  sbc MYL
  sta MDYL
  lda OYH,y
  sbc MYH
  sta MDYH
                       \ p + 4 - ours
  clc
  lda MDXL
  adc #4
  sta MDXL
  bcc x1
  inc MDXH
x1: clc
  lda MDYL
  adc #4
  sta MDYL
  bcc y1
  inc MDYH
y1: lda #0
  tay
  jmp AAIM
END-CODE
CODE AFISH \ the piranha or dead fish in slot X. A = 0: done
  jsr ATURN
  pha
  lsr a
  bcs now              \ 1: as usual
  lda MSTAT,x
  lsr a
  bcs now              \ on a hunt
  pla
  bne two
  rts
two: pha
now: lda #0
  jsr MLOAD
  pla
  cmp #2
  bne once
  lda MSTAT,x          \ two steps in one
  beq swims
  cmp #2
  bne once
  lda MTIME,x
  cmp #2
  bcc once
  dec MTIME,x
  bne once
swims: jsr ASWIMSON
once: lda OHP,x
  beq dies
  bpl lives
dies: inc MFATE
  lda #0
  rts
lives: lda #0
  sta AHERO            \ not 0: he swims nearer than 90
  lda ASWIM
  beq noprey
  jsr ADX
  jsr ADY
  lda OTYPE,x
  cmp #AT_PIRANHA
  beq m4
  lda #0
  beq m
m4: lda #4
m: tay
  jsr AAIM
  bcs noprey
  lda MAX
  cmp #90
  bcs noprey
  lda MAY
  cmp #90
  bcs noprey
  jsr MSQUARE
  cmp #$1F
  bcc prey
  bne noprey
  lda MT
  cmp #$A4
  bcs noprey
prey: inc AHERO
noprey: lda MSTAT,x
  beq idle
  cmp #2
  bcc attack
  beq waits
  jmp enemy
waits: lda MTIME,x
  beq goes
  dec MTIME,x
  jmp ends
goes: sta MSTAT,x
  jsr MROLL
  asl a
  lda #0               \ upper half: left
  rol a
  eor #1
  sta OFACE,x
  jmp ends
attack: lda AHERO
  beq gives
  lda H_DEAD
  bne gives
  jsr ASWIMTO
  jmp ends
gives: jsr AWAITS
  jmp ends
idle: jsr ASWIMSON
  lda AHERO
  beq id2
  lda OTYPE,x
  cmp #AT_DEADFISH
  beq id1
  lda H_DEAD
  bne id2
id1: lda #1
  sta MSTAT,x
id2: lda OTYPE,x
  cmp #AT_PIRANHA
  bne ends
  jsr AQUARRY
  bcc ends
  ldy MQX
  jsr ATHEM
  jsr back
  bcc ends
  lda #3
  sta MSTAT,x
  lda #0
  sta MTIME,x
  jmp ends
enemy: lda MTIME,x     \ steps until it may bite again
  beq e0
  dec MTIME,x
e0: jsr AQUARRY
  bcc gives
  ldy MQX
  jsr ATHEM
  jsr back
  bcc gives
  lda MTIME,x
  sta AHERO
  jsr AEATEN
  lda MQX              \ AMOVE keeps the rest of a long way there
  pha
  jsr ASWIMTO
  pla
  sta MQX
  bcs e1
  jsr AWAITS
e1: jsr AEATEN         \ from its new place
  bcs ends
  lda MAX
  cmp #4
  bcs ends
  lda MAY
  cmp #4
  bcs ends
  jsr MSQUARE
  lda MT
  cmp #16
  bcs ends
  ldy MQX
  lda #2
  sta MSTAT,y
  lda AHERO
  bne ends
  lda OHP,y
  sec
  sbc #1
  sta OHP,y
  beq bitten
  bpl alive
bitten: lda OTYPE,y      \ a caveman dies here and now; the shopkeeper's own code sees that he is dead
  cmp #MT_CAVEMAN
  bne alive
  lda #99
  sta MSTAT,y
alive:
  lda MSTAT,x
  cmp #3
  bne ends
  lda #10
  sta MTIME,x
ends: lda #4
  tay
  jsr AKIND
  tay
  lda ALIQ,y
  lsr a
  bcs wet
  lda #IT_BONE         \ on the dry
  jsr ALOOT
  ldx AMINE
  lda #$FF             \ nobody's kill: GB_NOBODY of game-beasts.fth
  sta OFRAME,x
  lda #32              \ taken away: no death, no blood
  sta OANIM,x
  inc MFATE
  lda #0
  rts
wet: jsr ATOUCH
  lda #0
  rts
back: php              \ our own place again
  jsr APLACE
  plp
  rts
END-CODE

\ --- the mega mouth. Its body is too wide for the 16 cells of the others: it asks the map itself ---
CODE ARECT \ carry set: something solid in the MAX x MAY pixels at A, Y from the origin, -128 .. 127
  stx MSX
  ldx #0
  cmp #0
  bpl r1
  dex
r1: clc
  adc MXL
  sta MC0
  txa
  adc MXH
  sta MC1
  bmi edge
  ldx #0
  tya
  bpl r2
  dex
r2: clc
  adc MYL
  sta MR0
  txa
  adc MYH
  sta MR1
  bpl in
edge: jmp yes
in: ldx MC1
  lda MC0
  lsr a
  lsr a
  lsr a
  lsr a
  ora MSIXTEEN,x
  sta MCOL
  lda MC0
  and #15
  sec
  adc MAX
  sec
  sbc #2
  lsr a
  lsr a
  lsr a
  lsr a
  sta MI
  ldx MR1
  lda MR0
  lsr a
  lsr a
  lsr a
  lsr a
  ora MSIXTEEN,x
  sta MROW
  lda MR0
  and #15
  sec
  adc MAY
  sec
  sbc #2
  lsr a
  lsr a
  lsr a
  lsr a
  sta MJ
row: ldy MROW
  lda MROWLO,y
  sta MP
  lda MROWHI,y
  sta MP+1
  lda MCOL
  clc
  adc #43
  tay
  lda MI
  sta MT
cell: lda (MP),y
  tax
  lda MSOLID,x
  bne yes
  iny
  dec MT
  bpl cell
  inc MROW
  dec MJ
  bpl row
  ldy H_BLOCKCOUNT
  beq no
block: tya
  asl a
  asl a
  tax
  sec
  lda H_BLOCKS-4,x
  sbc MC0
  sta MT
  lda H_BLOCKS-3,x
  sbc MC1
  sta MT2
  clc
  lda MT
  adc #15
  sta MT
  lda MT2
  adc #0
  bne next
  clc
  lda MAX
  adc #14
  cmp MT
  bcc next
  sec
  lda H_BLOCKS-2,x
  sbc MR0
  sta MT
  lda H_BLOCKS-1,x
  sbc MR1
  sta MT2
  clc
  lda MT
  adc #15
  sta MT
  lda MT2
  adc #0
  bne next
  clc
  lda MAY
  adc #14
  cmp MT
  bcs yes
next: dey
  bne block
no: ldx MSX
  clc
  rts
yes: ldx MSX
  sec
  rts
END-CODE
CODE AFREE \ carry clear: water at A, Y (-16 .. 32), and nothing solid
  sta MSGX
  sty MSGY
  jsr AWATERY
  bcc solid
  lda #1
  sta MAX
  sta MAY
  lda MSGX
  ldy MSGY
  jmp ARECT
solid: sec
  rts
END-CODE
CODE AROOM \ carry clear: 33 x 33 pixels free beside its mouth. A = -32 or 16
  ldy #33
  sty MAX
  sty MAY
  ldy #0
  jmp ARECT
END-CODE
CODE AJAWBOX \ A = left offset, MAX = width, Y stays. AR2 low bits: right, expanded.
  sty MT
  ldy AREC
  lda AR2,y
  and #3
  tay
  lda widths,y
  sta MAX
  lda starts,y
  ldy MT
  rts
widths: .byte 48 48 64 64
starts: .byte 0 $D0 0 $D0
END-CODE
CODE ASWAM \ move() with its box, pixel by pixel; the speed is 0 afterwards
  lda OVXH,x
  ldy OVXL,x
  bne fx
  cmp #0
  beq ty
  bne gx
fx: jsr MPIXELS
  beq ty
gx: sta AMINE
lx: lda #27
  sta MAY
  jsr AJAWBOX          \ the column before or behind its body
  bit AMINE
  bmi l
  clc
  adc MAX
  jmp r
l: sec
  sbc #1
r: ldy #1
  sty MAX
  ldy #5
  jsr ARECT
  bcs ty
  bit AMINE
  bmi left
  inc MXL
  bne x1
  inc MXH
x1: dec AMINE
  bne lx
  beq ty
left: lda MXL
  bne x2
  dec MXH
x2: dec MXL
  inc AMINE
  bne lx
ty: lda OVYH,x
  ldy OVYL,x
  bne fy
  cmp #0
  beq over
  bne gy
fy: jsr MPIXELS
  beq over
gy: sta AMINE
ly: lda #1
  sta MAY
  ldy #32
  bit AMINE
  bpl d
  ldy #$FF
d: jsr AJAWBOX
  jsr ARECT
  bcs over
  bit AMINE
  bmi up
  inc MYL
  bne y1
  inc MYH
y1: dec AMINE
  bne ly
  beq over
up: lda MYL
  bne y2
  dec MYH
y2: dec MYL
  inc AMINE
  bne ly
over: lda MXL
  sta OXL,x
  lda MXH
  sta OXH,x
  lda MYL
  sta OYL,x
  lda MYH
  sta OYH,x
  jmp AHALT
END-CODE
CODE AJAWS \ the mega mouth in slot X. A = 0: done
  jsr ASPLIT
  lda #8               \ out of the water it dies slowly
  ldy #16
  jsr AKIND
  tay
  lda ALIQ,y
  lsr a
  bcs wet
  lda OHP,x
  cmp #$80
  beq wet
  dec OHP,x
wet: lda OHP,x
  beq dies
  bpl lives
dies: jmp ends
lives: lda #0
  sta OVYL,x
  sta OVYH,x
  ldy ASWIM            \ AHERO: he swims and lives
  beq p
  ldy H_DEAD
  bne p
  lda #1
p: sta AHERO
  lda MSTAT,x
  beq idle
  cmp #2
  bcc attack
  beq waits
  jmp body             \ it turns: only the pictures go on
waits: lda MTIME,x
  beq goes
  dec MTIME,x
  jmp body
goes: jsr back
  jmp body
attack: lda AHERO
  bne hunts
  jsr back
  jmp body
hunts: jmp hunt
idle: lda ADIRX+1
  bmi left
  lda #18
  ldy #16
  jsr AFREE
  bcs edger
  lda #2
  sta OVXH,x
  bne swim
edger: lda #$E0
  jsr AROOM
  bcs rests
  jsr toleft
  jmp rests
left: lda #$FE
  ldy #16
  jsr AFREE
  bcs edgel
  lda #$FE
  sta OVXH,x
swim: lda #0
  sta OVXL,x
  jsr ASWAM
  jmp rests
edgel: lda #16
  jsr AROOM
  bcs rests
  jsr toright
rests: lda #0
  sta OVXL,x
  sta OVXH,x
  lda #1              \ it sinks to the ground
  sta MAY
  jsr APLACE
  jsr AJAWBOX
  ldy #33
  jsr ARECT
  bcs sunk
  inc OYL,x
  bne sunk
  inc OYH,x
sunk: jsr APLACE
  lda AHERO
  beq b9
  lda #1
  sta MSTAT,x
b9: jmp body
hunt: jsr ADX
  jsr ADY
  lda APIC,x
  cmp #AP_JAWS+2
  bcs aimed            \ while it turns it keeps its way
  lda OVXL,x           \ a blow's speed: nothing uses it, but it stays
  pha
  lda OVXH,x
  pha
  lda #8
  ldy #24
  jsr AAIM
  jsr ATOWARDS
way: lda OVXL,x
  sta ADIRX
  lda OVXH,x
  sta ADIRX+1
  lda OVYL,x
  sta ADIRY
  lda OVYH,x
  sta ADIRY+1
  pla
  sta OVXH,x
  pla
  sta OVXL,x
  lda #0
  sta OVYL,x
  sta OVYH,x
aimed: lda MDXH        \ his x < x + 8
  bmi isleft
  bne isright
  lda MDXL
  cmp #8
  bcs isright
isleft: lda APIC,x
  cmp #AP_JAWS+1
  bne ahead
  lda #$E0
  jsr AROOM
  bcs ahead
  jsr toleft
  jmp body
isright: lda APIC,x
  cmp #AP_JAWS
  bne ahead
  lda #1
  sta MAX
  sta MAY
  lda #$FE
  ldy #16
  jsr ARECT
  bcs ahead
  jsr toright
  jmp body
ahead: lda ADIRY
  asl a
  lda ADIRY+1
  adc #0
  tay
  lda ADIRX
  asl a
  lda ADIRX+1
  adc #0
  jsr AFREE
  bcs body
  lda ADIRX            \ three times that
  asl a
  sta MT
  lda ADIRX+1
  rol a
  sta MT2
  clc
  lda MT
  adc ADIRX
  sta OVXL,x
  lda MT2
  adc ADIRX+1
  sta OVXH,x
  lda ADIRY
  asl a
  sta MT
  lda ADIRY+1
  rol a
  sta MT2
  clc
  lda MT
  adc ADIRY
  sta OVYL,x
  lda MT2
  adc ADIRY+1
  sta OVYH,x
  jsr ASWAM
body: ldy AREC         \ where its body is follows the picture, but not while it turns
  lda APIC,x
  cmp #AP_JAWS+2
  bcs faces
  sbc #AP_JAWS-1       \ carry is clear
  sta MT
  lda AR2,y
  and #$FE
  ora MT
  ora #2               \ oJaws.gml expands the box after the step's movement
  sta AR2,y
faces: lda ADIRX+1
  asl a
  lda #1
  bcc f1
  lda #0
f1: sta OFACE,x
  jsr ATOUCH
  ldy AREC             \ six pictures, two steps each
  lda AR0,y
  clc
  adc #1
  cmp #12
  bcc anim
  lda #0
  sta AR0,y
  lda APIC,x
  cmp #AP_JAWS+2
  bcc joins
  beq toside
  clc                  \ turned to the right: its mouth is at the other end
  lda OXL,x
  adc #48
  sta OXL,x
  bcc t1
  inc OXH,x
t1: lda #AP_JAWS+1
  bne turned
toside: lda #AP_JAWS
turned: sta APIC,x
  lda #2
  sta MSTAT,x
  lda #40
  sta MTIME,x
joins: jsr AJOIN
  lda #0
  rts
anim: sta AR0,y
  jmp joins
back: lda #0           \ straight on, to the side it looked to
  sta MSTAT,x
  sta ADIRY
  sta ADIRY+1
  sta ADIRX
  lda ADIRX+1
  bmi b1
  lda #1
  bne b2
b1: lda #$FF
b2: sta ADIRX+1
  rts
toleft: sec
  lda OXL,x
  sbc #48
  sta OXL,x
  sta MXL
  bcs tl
  dec OXH,x
  dec MXH
tl: lda #$FF
  ldy #AP_JAWS+2
  bne turns
toright: lda #1
  ldy #AP_JAWS+3
turns: sta ADIRX+1
  tya
  sta APIC,x
  lda #3
  sta MSTAT,x
  lda #0
  sta ADIRX
  sta ADIRY
  sta ADIRY+1
  ldy AREC
  sta AR0,y
  rts
ends: lda #32         \ oJaws.gml:56-59, bones. Its blood: GB_SPILL
  ldy #16
  jsr AFX_AT
  jsr AENDS            \ four crates
  lda #4
  sta AGRAV
crate: jsr AROLL4
  sta MSGX
  jsr AROLL4
  sta MT
  sec
  lda MSGX
  sbc MT
  sta MSGX
  jsr MROLL
  asl a
  lda #$FF
  bcc c1
  lda #$FE
c1: sta MSGY
  lda #MT_CRATE
  jsr ATHING
  bcc full
  lda MSGX
  sta OVXH,x
  lda MSGY
  sta OVYH,x
  clc                  \ 8 more
  lda OXL,x
  adc #8
  sta OXL,x
  bcc c2
  inc OXH,x
c2: clc
  lda OYL,x
  adc #8
  sta OYL,x
  bcc c3
  inc OYH,x
c3: ldx AMINE
full: dec AGRAV
  bne crate
  lda #0
  rts
END-CODE
CODE ASWIMMERS \ the creature in slot X. A = 0: done
  lda OTYPE,x
  cmp #AT_JAWS
  beq big
  jmp AFISH
big: jmp AJAWS
END-CODE
DECIMAL
