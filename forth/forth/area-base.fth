\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-base.fth: what all creatures of levels 5-16 share, the same as reference/area-jungle.js up to "frogs and zombies".
\ It stands in every bank of theirs behind the first part of mobs.fth (random numbers, pixels, looking at the map), which
\ forth/areas-mobs.sh cuts out, and behind the tables of compiler/area-mobs.js.
\ Not as in the mines: sideways a body looks only below the 5th line of its box, but touches a wall with all of it; spikes
\ are asked before the move; the hero's box is that of his picture, and a creature's too; in water a body falls slower.
HEX
\ Between steps: 7F38-7F7F of PRG-RAM bank 0, build/fauna/RAM.md
7FD6 CONSTANT AUNMARKED \ OLDEPOCH of game-base.fth: changed, WOKEN of game-mobs.fth looks at the next step's start for creatures without a mark
7F38 CONSTANT AWET     \ what the level has: bit 0 water, bit 1 lava. Without them nobody looks for them
7F6C CONSTANT ABODY    \ slot of the moving body during AREA_BODIES, FF outside: then a blow is a thing's
7210 CONSTANT AP0      \ what the words for others are given, 6 bytes, as MP0 .. MP5
7F39 CONSTANT ASWIM    \ set by the hero's code: not 0, he swims. Then he stomps nobody
7DFE CONSTANT MOBVY    \ game-base.fth: the high byte of his vy before the creatures. One who throws him without a sound writes the new one here
7DFC CONSTANT OLDNOISE \ game-base.fth, played by STEP-RESULT
\ OEXTRA: number of the picture's box. OFRAME and OANIM are the pictures' own, nothing here reads them
OEXTRA CONSTANT APIC
\ Ice: two bytes for each slot, where the jungle has its traps and their list (TCOL, ALIST in area-cells.fth)
66E8 CONSTANT AYA      \ yeti: bits 0-3 steps of its pictures, bits 4-7 steps until a blow is felt again
67BC CONSTANT AYB      \ yeti: bit 0 has been thrown, its box is lower; bit 1 has touched the floor since; bits 4-6 steps until its next look
\ zero page, only within one creature's step
33 CONSTANT AGRAV      \ gravity of this step
34 CONSTANT AHERO      \ which box the hero has
35 CONSTANT AMINE      \ this slot, while another one is filled
F4 CONSTANT ALEAST     \ how far AMOVE goes in one piece to the left and up: MNEAR lists no blocks farther away. AMOST, ADROP: compiler/area-mobs.js
F9 CONSTANT IT_FROGBOMB \ a thing for the items' code: goes off when OTIMERL, counted down each step, is 0

05F4 CONSTANT FX_ORIGIN \ shared with game-particles.fth, only for the duration of the call
MAX CONSTANT AREA_MAX
CODE AFX_BRIDGE \ compiler/area-beasts.js replaces this in the game ROM. The creature test has no particles.
  rts
  .rep 14
  .byte 0
  .end
END-CODE
CODE AFX_AT \ A = particle, Y = offset down, X = actor slot. Patched by compiler/area-beasts.js.
  rts
  .rep 12
  .byte 0
  .end
END-CODE

CODE AKIND \ A, Y = offsets of a pixel from the origin, up to 32: A = kind of its cell. X stays
  clc
  adc MXL
  sta MCOL
  lda MXH
  adc #0
  sty MT
  tay
  lda MCOL
  lsr a
  lsr a
  lsr a
  lsr a
  ora MSIXTEEN,y
  sta MCOL
  lda MT
  clc
  adc MYL
  sta MROW
  lda MYH
  adc #0
  tay
  lda MROW
  lsr a
  lsr a
  lsr a
  lsr a
  ora MSIXTEEN,y
  tay
  lda MROWLO,y         \ this is the cell to the left in the row above
  sta MP
  lda MROWHI,y
  sta MP+1
  lda MCOL
  clc
  adc #43
  tay
  lda (MP),y
  rts
END-CODE
CODE ASWIMS \ carry set: the middle of the picture is in water. A = its offset, 8 or 16, for x and y
  tay
  jsr AKIND
  tay
  lda ALIQ,y
  lsr a
  rts
END-CODE
CODE AWIDER \ A = gravity, Y = where the middle of the picture is: lava, spikes, water. AGRAV = that of this step; before the move
  sty AHERO
  sta AGRAV
  lda AWET
  and #2
  beq spikes
  lda AHERO            \ a hawkman has already read this cell when looking for lava above
  bmi known
  ldy #14
  jsr AKIND
  tay
lava: lda ALIQ,y
  bmi burns            \ below its surface
  and #2
  beq spikes
  lda MYL              \ the surface begins one line lower
  clc
  adc #14
  and #15
  beq spikes
burns: lda #26
  bne still
spikes: lda OVYH,x     \ faster than 2, and more than two lines deep in the cell under it
  bmi water
  cmp #2
  bcc water
  bne fast
  lda OVYL,x
  beq water
fast: lda MYL
  and #15
  cmp #3
  bcc water
  lda #8
  ldy #16
  jsr AKIND
  tay
  lda MLETHAL,y
  beq water
  jsr AFX_AT           \ A = 16, the flag of spikes, no particle: FX_BLOODY, they get red
  lda OHP,x
  beq speared
  bmi speared
  lda #51
  bne still
speared: lda #51
  bne stops
still: pha             \ it dies, and nobody gets this kill: game-beasts.fth
  lda #0
  sta OHP,x
  lda #$FF
  sta OFRAME,x
  lda OSTATUS,x        \ one that is stunned dies later, and has other pictures till then
  ora #$40
  sta OSTATUS,x
  pla
stops: sta OVYL,x
  lda #0
  sta OVYH,x
  sta OVXL,x
  sta OVXH,x
  sta AGRAV
  rts
water: lda AWET
  lsr a
  bcc dry
  lda AGRAV
  cmp #51
  beq dry
  lda AHERO
  jsr ASWIMS
  bcc dry
  lda #51
  sta AGRAV
dry: rts
known: and #$7F
  sta AHERO
  ldy MC1
  jmp lava
END-CODE
CODE ACOMMON \ A = gravity, for a picture 16 wide
  ldy #8
  jmp AWIDER
END-CODE

\ --- move: x, then y, then what the whole box touches. MMOVE of mobs.fth, but its rows for x are fewer ---
CODE ABESIDE \ MB from the rows that stop it sideways
  ldy MFY
  lda MW0
  and AMB0,y
  sta MB
  lda MW1
  and AMB1,y
  ora MB
  sta MB
  rts
END-CODE
CODE AMOVE \ a long way in pieces, see MMOVE
  lda #0
  sta MREST
  ldy OVXL,x
  bne partx
  lda OVXH,x
  bne gox
none: jmp xdone
clipx: jsr MCLIPX
  bne gox2
  beq none
partx: lda OVXH,x
  jsr MPIXELS
  beq none
gox: ldy MNB
  bne clipx
gox2: cmp #0
  bmi left
  cmp #AMOST+1
  bcs cutx
  sta MD
  jsr ABESIDE
  ldy MFX
  lda MB
  and MRM,y
  bne xdone
  lda MDR,y
  cmp MD
  bcs right
  lda MB
  and MRN,y
  beq right
  lda MDR,y
  sta MD
right: lda MXL
  clc
  adc MD
  sta MXL
  sta OXL,x
  bcc r1
  inc MXH
  inc OXH,x
r1: and #15
  ora MBOX
  sta MFX
  cpy MFX
  bcc xdone
  jsr MLOOKR
  jmp xdone
cutx: jsr cut
  jmp gox2
morex: jsr more
  jmp gox
left: cmp #ALEAST
  bcc cutx
  eor #$FF
  clc
  adc #1
  sta MD
  jsr ABESIDE
  ldy MFX
  lda MB
  and MLM,y
  bne xdone
  lda MDL,y
  cmp MD
  bcs left2
  lda MB
  and MLN,y
  beq left2
  lda MDL,y
  sta MD
left2: lda MXL
  sec
  sbc MD
  sta MXL
  sta OXL,x
  bcs l1
  dec MXH
  dec OXH,x
l1: and #15
  ora MBOX
  sta MFX
  cpy MFX
  bcs xdone
  jsr MLOOKL
xdone: lda MREST
  bne morex
  ldy MFX
  lda MW0
  and MCM,y
  sta MV0
  lda MW1
  and MCM,y
  sta MV1
  lda OVYH,x
  bpl under
  jmp up
near: jmp ydone
under: ora OVYL,x
  beq near
under2: ldy MFY        \ on the floor already: nothing to work out
  lda MV0
  and MRD0,y
  bne near
  lda MV1
  and MRD1,y
  bne near
  lda MREST
  bne morey
  lda OVYH,x
  ldy OVYL,x
  beq god
  jsr MPIXELS
  beq near
god: ldy MNB
  beq god2
  jsr MCLIPY
  beq near
god2: cmp #ADROP+1
  bcs cutd
  sta MD
  ldy MFY
  lda MDD,y
  cmp MD
  bcs down
  lda MV1
  and MRE,y
  beq down
  lda MDD,y
  sta MD
down: lda MYL
  clc
  adc MD
  sta MYL
  sta OYL,x
  bcc d1
  inc MYH
  inc OYH,x
d1: and #15
  ora MBOX
  sta MFY
  cpy MFY
  bcc moved
  jsr MLOOKD
  jmp crossy
cutd: sbc #ADROP       \ carry is set
  sta MREST
  lda #ADROP
  bne god2
cutu: jsr cut
  jmp gou2
morey: jsr more
  bmi gou
  jmp god
up: ldy MFY
  lda MV0
  and MRU0,y
  bne ydone
  lda MV1
  and MRU1,y
  bne ydone
  lda MREST
  bne morey
  lda OVYH,x
  ldy OVYL,x
  beq gou
  jsr MPIXELS
  beq ydone
gou: ldy MNB
  beq gou2
  jsr MCLIPY
  beq ydone
gou2: cmp #ALEAST
  bcc cutu
  eor #$FF
  clc
  adc #1
  sta MD
  ldy MFY
  lda MDU,y
  cmp MD
  bcs up2
  lda MV0
  and MRV,y
  beq up2
  lda MDU,y
  sta MD
up2: lda MYL
  sec
  sbc MD
  sta MYL
  sta OYL,x
  bcs u1
  dec MYH
  dec OYH,x
u1: and #15
  ora MBOX
  sta MFY
  cpy MFY
  bcs moved
  jsr MLOOKU
crossy: ldy MFX
  lda MW0
  and MCM,y
  sta MV0
  lda MW1
  and MCM,y
  sta MV1
moved: lda MREST
  beq ydone
  lda OVYH,x
  bmi up
  jmp under2
ydone: ldy MFY
  lda MW0
  and MRB0,y
  sta MB
  lda MW1
  and MRB1,y
  ora MB
  sta MB
  lda MV0
  and MRU0,y
  sta MCT
  lda MV1
  and MRU1,y
  ora MCT
  sta MCT
  lda MV0
  and MRD0,y
  sta MCB
  lda MV1
  and MRD1,y
  ora MCB
  sta MCB
  ldy MFX
  lda MB
  and MLM,y
  sta MCL
  lda MB
  and MRM,y
  sta MCR
  lda MNB
  bne lean
  rts
lean: jmp MLEAN
cut: cmp #$80          \ A = pixels to go, signed -> a piece of it, MREST = what is left
  bcs neg
  sbc #AMOST-1         \ carry is clear
  ldy #AMOST
  bne set
neg: sbc #ALEAST
  ldy #ALEAST
set: sta MREST
  tya
  rts
more: lda MUNAL        \ the next piece: which blocks are near there
  beq m
  jsr MNEAR
m: ldy #0
  lda MREST            \ its flags stay
  sty MREST
  rts
END-CODE

CODE ACRUSHED \ MCRUSHED, after AMOVE: carry set, something solid at (x+8, y+8). That point lies in every box of this file
  ldy MFX
  lda MB
  and MCM,y
  ora MNB
  bne ask
  clc
  rts
ask: jmp MCRUSHED
END-CODE

\ --- the hero ---
CODE ADX \ MDXL, MDXH = his x - ours
  sec
  lda H_X
  sbc MXL
  sta MDXL
  lda H_X+1
  sbc MXH
  sta MDXH
  rts
END-CODE
CODE ADY
  sec
  lda H_Y
  sbc MYL
  sta MDYL
  lda H_Y+1
  sbc MYH
  sta MDYH
  rts
END-CODE
CODE AHEROBOX \ Y, AHERO = his box, see compiler/area-mobs.js
  ldy #2
  lda H_STUN
  bne is
  lda H_STATE
  cmp #12              \ ducks
  bne other
  lda H_VX+1           \ at a speed of 3 or more he is drawn running
  cmp #3
  bcc is
  cmp #$FD
  bcc runs
  bne is
  lda H_VX
  bne is
runs: dey
  bne is
other: dey
  cmp #10              \ stands
  beq up
  cmp #13              \ looks up
  bne is
up: dey
is: sty AHERO
  rts
END-CODE
CODE AGAPS \ MAX, MAY = pixels between the two pictures' boxes, 0 if they overlap, 1 side by side. Carry set: 64 or more for sure
  jsr ADX
  lda MDXL
  clc
  adc #96
  tay
  lda MDXH
  adc #0
  bne far
  cpy #192
  bcs far
  jsr ADY
  lda MDYL
  clc
  adc #96
  tay
  lda MDYH
  adc #0
  bne far
  cpy #192
  bcs far
  jsr AHEROBOX
  lda MDXL             \ his right edge - our left one: below 0 he is to the left
  clc
  adc AHR,y
  ldy APIC,x
  sec
  sbc APX,y
  bmi left
  sec
  sbc APW,y            \ our width and his, less 2: above 0 he is to the right
  ldy AHERO
  sec
  sbc AHW,y
  bpl setx
  lda #0
  beq setx
left: eor #$FF
  clc
  adc #1
setx: sta MAX
  ldy APIC,x
  lda MDYL             \ the same in y; the 7 of his lowest line is in APY
  sec
  sbc APY,y
  bmi above
  sec
  sbc APH,y
  ldy AHERO
  sec
  sbc AHH,y
  bpl sety
  lda #0
  beq sety
above: eor #$FF
  clc
  adc #1
sety: sta MAY
  clc
  rts
far: sec
  rts
END-CODE
CODE ACLOSER \ A = square of a distance / 256: carry clear if there are fewer pixels between the two pictures. 16 is 64 pixels, 9 is 48
  sta MC0
  jsr AGAPS
  bcs far
  jsr MSQUARE
  cmp MC0
far: rts
END-CODE
CODE AMEETS \ carry set, the pictures overlap and his x is at most 12 from our middle
  sec                  \ most are far away: that is seen here, and MDXL .. MDYH are made only for the others
  lda H_X
  sbc MXL
  sta MDXL
  tay
  lda H_X+1
  sbc MXH
  sta MDXH
  beq right
  cmp #$FF
  bne no
  cpy #$FC
  bcc no
  bcs row
right: cpy #21
  bcs no
row: jsr ADY
  lda MDYL
  clc
  adc #48
  tay
  lda MDYH
  adc #0
  bne no
  cpy #96
  bcs no
  jsr AHEROBOX
  lda MDXL
  clc
  adc AHR,y
  ldy APIC,x
  sec
  sbc APX,y
  sta MT
  lda APW,y
  ldy AHERO
  clc
  adc AHW,y            \ their sum less 2
  cmp MT               \ 0 <= MT <= that
  bcc no
  ldy APIC,x
  lda MDYL
  sec
  sbc APY,y
  sta MT
  lda APH,y
  ldy AHERO
  clc
  adc AHH,y
  cmp MT
  rts
no: clc
  rts
END-CODE
CODE ALESS \ OHP - A, A = 0 .. 255, not below -128
  sta MT
  tay
  bmi much
  lda OHP,x
  sec
  sbc MT
  bvc ok
  bvs least
much: lda OHP,x        \ a fall so long that no level has it; 255 is the most that MSTOMP can say
  bmi least
  sec
  sbc MT
  bmi ok
least: lda #$80
ok: sta OHP,x
  rts
END-CODE
CODE ABITE \ he loses a life and is thrown 6 to the side; after MDIST
  lda #30
  sta H_INVINCIBLE
  lda #0
  sta H_INVINCIBLE+1
  sta H_VX
  lda #6
  bit MDXH
  bpl vx
  lda #$FA
vx: sta H_VX+1
  lda H_HP+1
  bmi out
  ora H_HP
  beq out              \ dead already
  dec H_HP
  bne out
  lda #1
  sta H_DEAD
out: rts
END-CODE
CODE ATOUCH \ plainTouch: he lands on it, or is bitten
  jsr AMEETS
  bcc out
  lda H_DEAD
  ora ASWIM
  bne side
  lda H_STATE
  cmp #15
  beq air
  cmp #16
  bne side
air: lda MDYL          \ less than 8 below our origin
  bmi stomp
  cmp #8
  bcs side
stomp: jsr MSTOMP
  lda MT
  jmp ALESS
side: lda H_INVINCIBLE
  ora H_INVINCIBLE+1
  bne out
  jmp ABITE
out: rts
END-CODE

\ --- other slots ---
CODE ATHING \ A = type: a thing of 8 x 8 at (x+8, y+8), without speed: X = its slot, AMINE = ours; carry clear: there is no room, X = ours
  stx AMINE
  sta MJ
  ldx #63
loop: ldy OTYPE,x
  beq found
  dex
  bpl loop
  ldx AMINE
  clc
  rts
found: ldy #4           \ 24 fields, 64 apart: six in each round, and X comes back to itself
  clc
zero: lda #0
  .rep 6
  sta OTYPE+I*256,x
  .end
  txa
  adc #64
  tax
  dey
  bne zero
  lda MJ
  sta OTYPE,x
  lda #1
  sta OFL,x
  sta OHP,x
  sta OFACE,x
  lda #2
  sta OSTATUS,x
  lda #$FF
  sta OSOURCE,x
  lda #8
  sta OWIDTH,x
  sta OHEIGHT,x
  clc
  adc MXL
  sta OXL,x
  lda MXH
  adc #0
  sta OXH,x
  lda #8
  clc
  adc MYL
  sta OYL,x
  lda MYH
  adc #0
  sta OYH,x
  sec
  rts
END-CODE
CODE ABLAST \ an explosion 8 right of and below MXL, MYL: the items' code takes it in and begins it in its next step
  lda #$E9
  jsr ATHING
  bcc no
  lda #1
  sta OEXTRA,x         \ it shakes from now on
  lda #5
  cmp $7F23            \ SHAKE_COUNT
  bcc no
  sta $7F23
no: rts
END-CODE
CODE AROLL4 \ A = 0 .. 3
  jsr MROLL
  asl a
  rol a
  rol a
  and #3
  rts
END-CODE
DECIMAL
