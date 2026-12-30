\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ mobs-giant.fth: bank 17: giant spider and its web ball, damsel, ghost, and whoever the hero carries. As reference/creatures.js.
\ Before it come the first parts of mobs.fth and mobs-big.fth, and mobs-drop.fth.
\ The giant spider's box begins 16 below its origin. MYL is 16 more than its y while it steps, then the 4x4 cells reach all round it.
HEX
2C CONSTANT MJUMP      \ giant spider: least speed of its jump. Same place as MAX
31 CONSTANT MGO        \ pixels to go when it was hit hard; how it hurts

\ --- giant spider ---
CODE MLOWER \ MYL 16 further down
  clc
  lda MYL
  adc #16
  sta MYL
  bcc out
  inc MYH
out: rts
END-CODE
CODE MRAISE \ its place from MYL
  sec
  lda MYL
  sbc #16
  sta OYL,x
  lda MYH
  sbc #0
  sta OYH,x
  rts
END-CODE
CODE MGMOVE \ MMOVE; the cells reach 3 pixels to the right of it, so if it was hit and is faster: in pieces
  lda OVXH,x
  bmi l
  cmp #3
  bcs fast
plain: jmp MMOVE
l: cmp #$FD
  bcs plain
fast: lda OVXL,x
  pha
  lda OVXH,x
  pha
  ldy OVXL,x
  beq whole
  jsr MPIXELS
whole: sta MGO
  lda OVYL,x
  pha
  lda OVYH,x
  pha
  lda #0
  sta OVXL,x
  sta OVYL,x
  sta OVYH,x
piece: ldy #3
  lda MGO
  bmi neg
  cmp #4
  bcc rest
  sbc #3
  jmp go
neg: cmp #$FD
  bcs rest
  ldy #$FD
  adc #3               \ carry is clear
go: sta MGO
  tya
  sta OVXH,x
  jsr MMOVE
  lda MUNAL            \ the next piece: which blocks are near there
  beq piece
  jsr MNEAR
  jmp piece
rest: lda MGO
  sta OVXH,x
  pla
  sta OVYH,x
  pla
  sta OVYL,x
  jsr MMOVE
  pla
  sta OVXH,x
  pla
  sta OVXL,x
  rts
END-CODE
CODE MFASTFALL \ N clear when vy is greater than 2
  lda OVYL,x
  cmp #1
  lda OVYH,x
  bmi tested
  sbc #2
tested: rts
END-CODE
CODE MBLOODY \ X = the damsel or a giant spider that has met spikes: they get red, unless he has no blood. X stays, carry set. Patched by compiler/area-beasts.js
  sec
  rts
  .rep 5
  .byte 0
  .end
END-CODE
CODE MGMIDDLE \ carry set: solid at (x+16, y+24), or deadly 8 lower and faster than 2
  lda MFY
  and #8
  bne low
  lda MW0
  and #$02
  bne dead
  beq off
low: lda MW1
  and #$20
  bne dead
off: lda MNB
  beq speed
  lda #16
  ldy #8
  jsr MPOINT
  bcs dead
speed: jsr MFASTFALL
  bmi alive
  jsr MCORNER          \ X is kept in MSX; cell (c + 1, r + 1)
  ldy #86
  lda (MP),y
  tay
  lda MLETHAL,y
  beq alive
  lda OHP,x
  beq spiked
  bmi spiked
  sec
  ror OTIMERH,x        \ his ordinary death leaves loot but spikes take away the kill
spiked: jmp MBLOODY
alive: clc
  rts
dead: sec
  rts
END-CODE
CODE MGTOUCH \ touch() for both; Y = box, A = 1 if it hurts twice; needs MDIST. MAY = its middle, for the loot
  sta MGO
  tya
  asl a
  asl a
  asl a
  asl a
  sta MBOX
  jsr MOVERLAP
  bcc far
  lda MDXL             \ at most 16 from x + 16
  cmp #33
  bcs far
  lda H_STATE
  cmp #15
  beq air
  cmp #16
  bne side
air: lda MDYL          \ higher than y + 16
  ldy MBOX
  bne hangs
  tay
  bmi stomp
  bpl side
hangs: sec
  sbc #16
  bpl side
stomp: jsr MSTOMP
  lda OHP,x
  sec
  sbc MT
  sta OHP,x
  beq dies
  bpl far
dies: lda #16
  sta MAX
  jmp MGIANTDIES
far: rts
side: lda MGO
  beq once
  lda H_INVINCIBLE
  ora H_INVINCIBLE+1
  bne far
  lda H_HP
  bne h
  dec H_HP+1
h: dec H_HP
once: jsr MHURT
  bcc far
  lda MGO              \ the spider throws him up if he is higher than its origin, 16 above the place used here
  beq far
  clc
  lda MDYL
  adc #16
  lda MDYH
  adc #0
  bpl far
  lda #$FA
  sta H_VY+1
  lda #0
  sta H_VY
  rts
END-CODE
CODE MGHOP \ towards the hero, up A + roll(4)
  sta MJUMP
  ldy #1
  lda MDXH             \ left of x + 16?
  bmi left
  bne right
  lda MDXL
  cmp #16
  bcs right
left: dey
right: tya
  sta OFACE,x
  lda #$80
  ldy #2
  jsr MSPEED
  jsr MROLL4
  clc
  adc MJUMP
  eor #$FF
  clc
  adc #1
  sta OVYH,x
  lda #0
  sta OVYL,x
  rts
END-CODE
CODE MSPITS \ until the next web: 100 + roll(901)
  lda #<901
  ldy #>901
  jsr MROLLW
  clc
  lda MR
  adc #100
  sta MSQUIRT
  lda MR+1
  adc #0
  sta MSQUIRT+1
  rts
END-CODE
CODE MWEBROLLS \ its first values: -MSGY:MSGX, MGO and MJUMP
  lda #0
  ldy #3
  jsr MROLLW           \ -(256 + roll(768))
  lda MR
  sta MSGX
  lda MR+1
  sta MSGY
  lda #3
  jsr MROLLN
  clc
  adc #1
  sta MGO
  jsr MROLL
  bmi right            \ roll(2): the top bit
  sec
  lda #0
  sbc MGO
  sta MGO
right: lda #81
  jsr MROLLN
  clc
  adc #20
  sta MJUMP
  rts
END-CODE
CODE MWEBMADE \ carry set: X = a slot for it, in the order
  lda #MT_WEBBALL
  jsr MALLOC
  bcc full
  lda #$0B
  sta OFL,x
  lda MJUMP
  sta MTIME,x
  lda MGO
  sta OVXH,x
  sec
  lda #0
  sbc MSGX
  sta OVYL,x
  lda #$FF
  sbc MSGY
  sta OVYH,x
  txa
  ldy MCOUNT
  sta MORDER,y
  inc MCOUNT
  sec
full: rts
END-CODE
CODE MWEBOUT \ a web ball flies from its middle
  stx MOWN
  jsr MWEBROLLS
  jsr MWEBMADE
  bcc full
  lda MXL
  clc
  adc #16
  sta OXL,x
  lda MXH
  adc #0
  sta OXH,x
  lda MYL
  sta OYL,x
  lda MYH
  sta OYH,x
full: ldx MOWN
  rts
END-CODE
CODE MGIANTSTEP
  jsr MLOWER
  lda #0
  jsr MLOAD
  jsr MGMOVE
  lda #77              \ 0.3
  jsr MFALL
  jsr MRAISE
  jsr MGMIDDLE
  bcc alive
  lda #16
  sta MAX
  lda #8
  sta MAY
  jmp MGIANTDIES
alive: lda MCR
  beq nr
  lda #0
  sta OVXL,x
  lda #1
  sta OVXH,x
nr: lda MCL
  beq nl
  lda #0
  sta OVXL,x
  lda #$FF
  sta OVXH,x
nl: jsr MDIST
  lda MCT              \ between floor and ceiling: it crawls
  beq open
  lda MCB
  beq open
  lda MSTAT,x
  cmp #3
  beq open
  lda #3
  sta MSTAT,x
  ldy #1
  lda MDXH
  bmi left
  bne face
  lda MDXL
  cmp #16
  bcs face
left: dey
face: tya
  sta OFACE,x
  lda #0
  ldy #1
  jsr MSPEED
open: lda MSQUIRT
  ora MSQUIRT+1
  beq state
  lda MSQUIRT
  bne d
  dec MSQUIRT+1
d: dec MSQUIRT
state: lda MSTAT,x
  beq idle
  cmp #1
  beq bounces
  cmp #2
  beq recovers
  cmp #3
  beq crawls
  dec MTIME,x          \ 5: spits when the time has come
  beq spit
  bpl top1
spit: lda MSQUIRT
  ora MSQUIRT+1
  bne top1
  jsr MWEBOUT
  jsr MSPITS
  lda #0
  sta MSTAT,x
top1: jmp top
idle: jsr MROLL        \ 5 + roll(16)
  lsr a
  lsr a
  lsr a
  lsr a
  clc
  adc #5
  sta MTIME,x
  ldy #2
  lda MSQUIRT
  ora MSQUIRT+1
  bne s
  ldy #5
s: tya
  sta MSTAT,x
  bne top1
recovers: lda MCB
  beq count
  lda #0
  sta OVXL,x
  sta OVXH,x
count: dec MTIME,x
  bne top1
  lda #1
  sta MSTAT,x
  lda MCB
  beq top1
  lda #2
  jsr MGHOP
  jmp top
bounces: ldy #0
  jsr MGAPS
  bcs lost
  lda #120
  jsr MWITHIN
  bcs hunts
lost: lda #0
  sta MSTAT,x
  beq top1
hunts: lda MCB
  beq top1
  lda #3
  jsr MGHOP
  jsr MROLL4
  bne top1
  sta MSTAT,x
  sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  sta OVYH,x
  beq top1
crawls: lda MCT
  beq stands
  lda MCB
  beq stands
  ldy #$FF
  lda MCR
  bne turn
  lda MCL
  beq top
  ldy #1
turn: tya
  sta OVXH,x
  lda #0
  sta OVXL,x
  beq top
stands: lda #0
  sta MSTAT,x
top: lda MCT
  beq touch
  lda #0
  sta OVYL,x
  lda #1
  sta OVYH,x
touch: lda #8
  sta MAY
  lda #1
  ldy #0
  jmp MGTOUCH
END-CODE
CODE MGIANTHANGS \ until the hero is under it, or it was hurt. Then the same slot becomes a giant spider, made last
  lda #0
  jsr MLOAD
  lda MFY              \ inside something at (x+16, y+8)
  and #8
  bne low
  lda MW0
  and #$02
  bne dies
  beq in
low: lda MW1
  and #$20
  bne dies
in: lda MNB
  beq free
  lda #16
  ldy #8
  jsr MPOINT
  bcc free
dies: lda #16
  sta MAX
  lda #24
  sta MAY
  jmp MGIANTDIES
free: lda OHP,x
  cmp #10
  bcc drops
  lda MW0              \ the cell above
  and #$40
  bne hero
  lda MNB
  beq drops
  lda #0
  ldy #$F0
  jsr MPOINT
  bcc drops
hero: jsr MDIST
  lda MDXH             \ x + 9 .. x + 23
  bne stays
  lda MDXL
  sec
  sbc #9
  cmp #15
  bcs stays
  lda MDYH
  bne stays
  lda MDYL
  beq stays
  ldy #3
  jsr MGAPS
  bcs stays
  lda #90
  jsr MWITHIN
  bcs drops
stays: lda #24
  sta MAY
  lda #0
  ldy #3
  jmp MGTOUCH
drops: jsr MSPITS
  lda #10
  sta MHITG
  lda #MT_GIANT
  sta OTYPE,x
  lda #$0A
  sta OFL,x
  sta OSTATUS,x
  lda #$FF
  sta OSOURCE,x
  lda #1
  sta OFACE,x
  lda #0
  sta MSTAT,x
  sta MTIME,x
  sta OVXL,x           \ what a bullet gave it is lost
  sta OVXH,x
  sta OVYL,x
  sta OVYH,x
  lda #2
  sta MFATE
  rts
END-CODE

\ --- web ball ---
CODE MWEBFLIES
  lda #$20
  jsr MLOAD
  jsr MMOVE
  lda #51
  jsr MFALL
  lda OVYH,x           \ at most 6
  bmi slow
  cmp #6
  bcc slow
  lda #6
  sta OVYH,x
  lda #0
  sta OVYL,x
slow: lda MCL
  ora MCR
  ora MCT
  ora MCB
  bne lands
  dec MTIME,x
  beq lands
  rts
lands: inc MFATE
  lda MW0              \ in a wall there is no web
  and #$04
  bne out
  lda #0
  tay
  jsr MPOINT
  bcs out
  jsr MCORNER
  clc                  \ the cell itself, not that at its upper left
  lda MP
  adc #43
  sta MP
  bcc c
  inc MP+1
c: ldy #0
  lda (MP),y
  cmp #K_WEB
  beq out
  lda #K_WEB
  sta (MP),y
  lda MP+1             \ no look: LOOK is $910 further on; far down in level 16 it is not, and CHANGE-CELL does without this
  cmp #$66
  bcs deep
  pha
  lda MP
  clc
  adc #$10
  sta MP
  pla
  adc #$09
  sta MP+1
  lda #0
  sta (MP),y
deep: inc H_DIRTY
  inc $064A            \ GRID_EPOCH
  bne e
  inc $064B
e: ldy MWEBS
  cpy #2
  bcs out
  lda MCOL
  sta MWEBCOL,y
  lda MROW
  sta MWEBROW,y
  inc MWEBS
out: rts
END-CODE

\ --- damsel: her origin is her middle ---
7F8E CONSTANT KILLS     \ per-kind tally, as in game-base.fth
7DFC CONSTANT OLDNOISE
CODE MINWEB \ carry set: a web touches the box (x-4, y-6, 8, 14)
  stx MSX
  jsr MCELL
  lda MROW             \ rows of y - 6 and y + 7
  sta MR0
  sta MR1
  lda MYL
  and #15
  cmp #6
  bcs r0
  dec MR0
r0: cmp #9
  bcc r1
  inc MR1
r1: lda MCOL           \ columns of x - 4 and x + 3; 43 on from what MROWLO gives
  clc
  adc #43
  sta MC0
  sta MC1
  lda MXL
  and #15
  cmp #4
  bcs c0
  dec MC0
c0: cmp #13
  bcc row
  inc MC1
row: ldy MR0
  lda MROWLO,y
  sta MP
  lda MROWHI,y
  sta MP+1
  ldy MC0
  lda (MP),y
  cmp #K_WEB
  beq yes
  ldy MC1
  lda (MP),y
  cmp #K_WEB
  beq yes
  lda MR0
  inc MR0
  cmp MR1
  bne row
  clc
yes: ldx MSX           \ carry is set if equal
  rts
END-CODE
67FD CONSTANT MEXIT2     \ as EXIT2_C of game-beasts.fth: column and row of the second way out, + 2: 2 = the open door of the black market
CODE MATEXIT2 \ carry set: she is in the cell of the black market's open door. X stays
  lda AREA_NUMBER
  cmp #1
  bne no
  lda MEXIT2+2
  cmp #2
  bne no
  lda MXH
  sta MT
  lda MXL
  ldy MEXIT2
  jsr same
  bne no
  lda MYH
  sta MT
  lda MYL
  ldy MEXIT2+1
  jsr same             \ the carry is set if equal
  bne no
  rts
no: clc
  rts
same: lsr MT
  ror a
  .rep 3
  lsr MT
  ror a
  .end
  sta MT
  cpy MT
  rts
END-CODE
CODE MATEXIT \ carry set: she is at the exit, from 8 before its middle to 7 after it: oDamsel.gml, collision_point
  sec
  lda MXL
  sbc MEXITX
  tay
  lda MXH
  sbc MEXITX+1
  jsr near
  bcc no
  lda MYL              \ carry is set
  sbc MEXITY
  tay
  lda MYH
  sbc MEXITY+1
near: sta MT           \ carry set: from -8 to 7. A = high byte, Y = low byte
  tya
  clc
  adc #8
  tay
  lda MT
  adc #0
  bne far
  cpy #16
  bcs far
  sec
no: rts
far: clc
  rts
END-CODE
CODE MLADY_SPEAR \ the game linker installs the area call
  clc
  rts
END-CODE
CODE MDAMSEL
  lda MSTAT,x
  cmp #4
  bne here
  dec MTIME,x          \ leaves
  bne out
  inc MFATE
out: rts
here: lda #$10
  jsr MLOAD
  jsr MMOVE
  lda #154
  jsr MFALL
  lda MW0              \ solid at her middle, or deadly 6 lower and faster than 2
  and #$04
  bne crushed
  lda MNB
  beq speed
  lda #0
  tay
  jsr MPOINT
  bcs crushed
speed: jsr MFASTFALL
  bmi alive
deadly: jsr MCORNER
  ldy #43
  lda MYL
  and #15
  cmp #10
  bcc r
  ldy #85
r: lda (MP),y
  tay
  lda MLETHAL,y
  beq alive
  jsr MBLOODY
  lda OTIMERH,x        \ spikes are a lifetime loss in Classic, without a kill on the tally
  ora #$80
  sta OTIMERH,x
  lda #99
  sta MSTAT,x
  lda OHP,x
  bmi out2
  lda #0
  sta OHP,x
  rts
crushed: lda OHP,x      \ a living damsel inside a solid counts and is removed
  beq remove
  bmi remove
  jsr tally
remove: lda #21
  sta OLDNOISE
  inc MFATE
  rts
alive: lda MSTAT,x
  cmp #98
  bcc lives
  jsr MLADY_SPEAR
  bcs landing
  jmp MSTUNNED
lives: cmp #2
  bne free
  jsr MLADY_SPEAR
  bcs landing
  bcc thrown
free:
  lda OHP,x            \ a dead one hit once more would walk, but not leave
  beq stays
  bmi stays
  jsr MATEXIT
  bcs leaves
  jsr MATEXIT2
  bcs second
stays: jsr MLADY_SPEAR  \ the exit takes precedence over spears, oDamsel.gml 57-83
  bcs landing
  jsr MFASTFALL
  bmi state
falls: lda #2
  sta MSTAT,x
  lda #120
  sta MTIME,x
thrown: jsr MBOUNCE
landing: lda MCB
  bne counts
  jsr MINWEB
  bcc out2
counts: lda OHP,x      \ a dead one stays where she comes down
  beq lies
  bmi lies
  dec MTIME,x
  bne out2
  lda #1
  sta MSTAT,x
  bne rests
lies: lda #99
  sta MSTAT,x
  lda OTIMERH,x        \ spikes or lava already marked the body
  bmi out2
  lda OFL,x
  asl a                \ test bit 6, then recover the flags before setting it
  bmi out2
  ror a
  ora #$40             \ count the landing before another hit can change the pose
  sta OFL,x
tally: ldy KILLS+6
  iny
  beq out2
  sty KILLS+6
out2: rts
second: ldy #0          \ the middle of that cell
  lda MEXIT2
  jsr middle
  sta OXL,x
  tya
  sta OXH,x
  ldy #0
  lda MEXIT2+1
  jsr middle
  sta OYL,x
  tya
  sta OYH,x
  jmp gone
middle: sty MT
  .rep 4
  asl a
  rol MT
  .end
  ora #8
  ldy MT
  rts
leaves: lda MEXITX
  sta OXL,x
  lda MEXITX+1
  sta OXH,x
  lda MEXITY
  sta OYL,x
  lda MEXITY+1
  sta OYH,x
gone: lda #0
  sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  sta OVYH,x
  lda #4
  sta MSTAT,x
  lda #16
  sta MTIME,x
  inc MRESCUED
  rts
state: lda MSTAT,x
  beq waits
  cmp #1
  beq runs
  cmp #3
  beq yells
  lda #0               \ 5, 6: in a shop, looks at him
  sta OVXL,x
  sta OVXH,x
  jsr MDIST
  ldy #1
  lda MDXH
  bpl f
  dey
f: tya
  sta OFACE,x
  lda MSTAT,x
  cmp #6
  bne rests
  dec MTIME,x
  bne rests
  dec MSTAT,x
  bne rests
waits: lda MTIME,x     \ 0 after she was stunned
  beq calls
  dec MTIME,x
  bne rests
calls: lda #3
  sta MSTAT,x
  lda #12
  sta MTIME,x
  bne rests
yells: dec MTIME,x
  bne rests
  lda #0
  sta MSTAT,x
  lda #200
  sta MTIME,x
  bne rests
runs: jsr MTURN
  lda #$80
  ldy #1
  jsr MSPEED
rests: jmp MLANDS
END-CODE

\ --- ghost ---
CODE MGREEDY \ large gems that it touches become diamonds
  stx MOWN
  ldx #63
loop: lda OTYPE,x
  cmp #MT_EMERALD
  bcc next
  cmp #MT_RUBY+1
  bcc gem
  cmp #MT_RUBY2
  beq gem
  cmp #MT_EMERALD2
  beq gem
  cmp #MT_SAPPHIRE2
  bne next
gem: sec               \ its middle: 1 to 15 right of the ghost's origin, 3 above to 19 below
  lda OXL,x
  sbc MXL
  tay
  lda OXH,x
  sbc MXH
  bne next
  dey
  cpy #15
  bcs next
  sec
  lda OYL,x
  sbc MYL
  tay
  lda OYH,x
  sbc MYH
  sta MT
  tya
  clc
  adc #3
  tay
  lda MT
  adc #0
  bne next
  cpy #23
  bcs next
  lda MGEMWAY+1        \ the items' code does it: out of the background, and a new thing in its order
  beq alone
  jsr way
  jmp next
way: jmp (MGEMWAY)     \ X stays, the bank comes back
alone: lda #0
  sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  sta OVYH,x
  lda #MT_DIAMOND
  sta OTYPE,x
  lda #1
  sta OFL,x
next: dex
  bpl loop
  ldx MOWN
  lda MGEMWAY+1
  bne way              \ the game also checks the ghost slot for sleeping gems
  rts
END-CODE
7FD4 CONSTANT MG_BLINK  \ BLINK in game-base.fth: bit 7 hides a hero the ghost killed
CODE MGHOST_HIT \ the ghost has touched the hero
  lda H_INVINCIBLE
  ora H_INVINCIBLE+1
  bne out
  sta MSTAT,x          \ his end: 99 lives, stunned for 100
  sta H_VX
  sta H_VX+1
  sta H_VY
  sta H_VY+1
  sta H_STIMER+1
  sta H_STUN+1
  sta MQX
  sec
  lda H_HP
  sbc #99
  sta H_HP
  lda H_HP+1
  sbc #0
  sta H_HP+1
  bmi dead
  ora H_HP
  bne survives         \ he had 100 or more
dead: lda #1
  sta H_DEAD
  lda #$80
  sta MG_BLINK
survives: lda #100
  sta H_STIMER
  lda #1
  sta H_STUN
  lda #30
  sta H_INVINCIBLE
  lda #70              \ sGhostDisappear: 14 pictures of 5 steps
  sta MTIME,x
  lda #$FC
  sta MQX+1
  jmp MLOSE
out: rts
END-CODE
CODE MGHOST
  lda #$0B             \ awake wherever it is: it moves, and traps see that
  sta OFL,x
  lda MSTAT,x
  bne hunts
  dec MTIME,x          \ has caught him, fades
  bne out0
  inc MFATE
out0: rts
hunts: sec             \ MC0, MC1 = |hero's x - x - 8|, MSGX its sign; MR0, MR1, MSGY the same for y
  lda H_X
  sbc MXL
  tay
  lda H_X+1
  sbc MXH
  sta MSGX
  tya
  sec
  sbc #8
  sta MC0
  lda MSGX
  sbc #0
  sta MSGX
  sta MC1
  bpl vert
  sec
  lda #0
  sbc MC0
  sta MC0
  lda #0
  sbc MC1
  sta MC1
vert: sec
  lda H_Y
  sbc MYL
  tay
  lda H_Y+1
  sbc MYH
  sta MSGY
  tya
  sec
  sbc #8
  sta MR0
  lda MSGY
  sbc #0
  sta MSGY
  sta MR1
  bpl which
  sec
  lda #0
  sbc MR0
  sta MR0
  lda #0
  sbc MR1
  sta MR1
which: lda #0
  sta MGO
  ldy #0
  sec                  \ the larger one to MC0, MC1
  lda MC0
  sbc MR0
  sta MT
  lda MC1
  sbc MR1
  bcc swap
  ora MT
  bne divide
  lda MC0
  ora MC1
  beq still
  ldy #16              \ equal
  bne have
still: sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  sta OVYH,x
  jmp moved
swap: inc MGO
  lda MC0
  ldy MR0
  sta MR0
  sty MC0
  lda MC1
  ldy MR1
  sta MR1
  sty MC1
divide: ldy #8
  lda #0
  sta MT
bit: asl MR0
  rol MR1
  sec
  lda MR0
  sbc MC0
  sta MT2
  lda MR1
  sbc MC1
  bcc less
  sta MR1
  lda MT2
  sta MR0
less: rol MT
  dey
  bne bit
  ldy MT
  lda MOCT,y
  tay
have: lda MGO
  bne steep
  lda MUXL,y
  sta OVXL,x
  lda MUXH,y
  sta OVXH,x
  lda MUYL,y
  sta OVYL,x
  lda MUYH,y
  sta OVYH,x
  jmp signs
steep: lda MUYL,y
  sta OVXL,x
  lda MUYH,y
  sta OVXH,x
  lda MUXL,y
  sta OVYL,x
  lda MUXH,y
  sta OVYH,x
signs: bit MSGX
  bpl sy
  sec
  lda #0
  sbc OVXL,x
  sta OVXL,x
  lda #0
  sbc OVXH,x
  sta OVXH,x
sy: bit MSGY
  bpl moves
  sec
  lda #0
  sbc OVYL,x
  sta OVYL,x
  lda #0
  sbc OVYH,x
  sta OVYH,x
moves: ldy #0
  lda OVXH,x
  bpl px
  dey
px: clc
  lda MRESTX
  adc OVXL,x
  sta MRESTX
  lda MXL
  adc OVXH,x
  sta MXL
  sta OXL,x
  tya
  adc MXH
  sta MXH
  sta OXH,x
  ldy #0
  lda OVYH,x
  bpl py
  dey
py: clc
  lda MRESTY
  adc OVYL,x
  sta MRESTY
  lda MYL
  adc OVYH,x
  sta MYL
  sta OYL,x
  tya
  adc MYH
  sta MYH
  sta OYH,x
moved: jsr MDIST
  ldy #1
  lda MDXH
  bmi left
  bne face
  lda MDXL
  cmp #8
  bcs face
left: dey
face: tya
  sta OFACE,x
  jsr MGREEDY
  lda #$40
  sta MBOX
  jsr MOVERLAP
  bcc out
  jmp MGHOST_HIT
out: rts
END-CODE

\ --- carried ---
CODE MCARRIED \ caveman, shopkeeper or damsel in the hero's hands. They come to: then he lets go
  lda H_STATE
  cmp #12              \ he ducks, slower than 2: 2 lower
  bne up
  lda H_VX+1
  cmp #2
  bcc low
  cmp #$FF
  beq low
  cmp #$FE
  bne up
  lda H_VX
  bne low
up: lda #0
  beq high
low: lda #2
high: ldy OTYPE,x
  cpy #MT_DAMSEL
  beq y2
  sec
  sbc #12
y2: sta MT
  ldy #0
  cmp #0
  bpl y3
  dey
y3: clc
  adc H_Y
  sta OYL,x
  tya
  adc H_Y+1
  sta OYH,x
  ldy OTYPE,x
  lda H_FACE+1
  bmi left
  lda #4
  cpy #MT_DAMSEL
  beq wide
  lda #$FC
  bne wide
left: lda #$FC
  cpy #MT_DAMSEL
  beq wide
  lda #$F4
wide: ldy #0
  cmp #0
  bpl x2
  dey
x2: clc
  adc H_X
  sta OXL,x
  tya
  adc H_X+1
  sta OXH,x
  lda OSTATUS,x
  ora #2
  sta OSTATUS,x
  lda #0
  sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  sta OVYH,x
  lda MSTAT,x
  cmp #98
  bne out
  lda OHP,x
  beq out
  bmi out
  dec MTIME,x
  bne out
  lda #0
  ldy OTYPE,x
  cpy #MT_SHOPKEEPER
  bne s
  lda #2
s: sta MSTAT,x
  lda #0
  sta MQX
  sta MQX+1
  jmp MLOSE
out: jmp MLADY_SPEAR
END-CODE
CODE MOBS_MAKE \ for the items' code: A = type, MP0 .. MP3 = place: X = slot of the new creature, FF if there is none
  pha
  ldy #3
r: lda MRANDOM,y
  sta MRX,y
  dey
  bpl r
  pla
  cmp #MT_WEBBALL
  bne other
  jsr MWEBROLLS
  jsr MWEBMADE
  bcs place
none: ldx #$FF
  bne out
other: jsr MALLOC
  bcc none
  lda #$0B
  sta OFL,x
  txa
  ldy MCOUNT
  sta MORDER,y
  inc MCOUNT
  ldy OTYPE,x
  cpy #MT_SNAKE
  bne n1
  lda #$80
  sta OVXL,x
  lda #2
  sta OVXH,x
n1: cpy #MT_GHOST
  bne n2
  lda #0
  sta MRESTX
  sta MRESTY
  lda #1
  sta MSTAT,x
n2: cpy #MT_SKELETON
  bne place
  lda #20
  sta MTIME,x
place: lda MP0
  sta OXL,x
  lda MP1
  sta OXH,x
  lda MP2
  sta OYL,x
  lda MP3
  sta OYH,x
out: ldy #3
w: lda MRX,y
  sta MRANDOM,y
  dey
  bpl w
  rts
END-CODE
CODE MOBS_ONE \ the creature in slot X. A = 0: done
  jsr one
  lda #0
  rts
one: cpx MHOLDS
  bne n0
  jmp MCARRIED
n0: lda OTYPE,x
  cmp #MT_DAMSEL
  bne n1
  jmp MDAMSEL
n1: cmp #MT_GIANT
  bne n2
  jmp MGIANTSTEP
n2: cmp #MT_GIANTHANG
  bne n3
  jmp MGIANTHANGS
n3: cmp #MT_WEBBALL
  bne n4
  jmp MWEBFLIES
n4: jmp MGHOST
END-CODE
DECIMAL
