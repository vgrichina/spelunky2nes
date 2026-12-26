\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ olmec.fth: Olmec himself, level 16, the same step for step as reference/area-olmec.js. PRG bank 88, behind the tables of
\ compiler/olmec-logic.js. He is drawn by olmec-draw.fth; the words for the game are in olmec-call.fth.
\ His state lies in PRG-RAM bank 2, $1900-$1BFF, behind the map of 55 rows. While this code runs that bank is at A000, so the
\ map's KIND plane is at A000 and his state at B900. The zero page 00-3B is used within one call only.
\ To all others he is the last 16 of H_BLOCKS, 4 x 4 blocks of 16 pixels.
HEX
\ --- between the steps
B900 CONSTANT OLX      \ his left upper corner
B902 CONSTANT OLY
B904 CONSTANT OLVX     \ 8.8
B906 CONSTANT OLVY
B908 CONSTANT OLSTATE  \ status of the reference, FE = -2, FF = -1
B909 CONSTANT OLCOUNT
B90A CONSTANT OLPULL
B90B CONSTANT OLWAIT   \ his clock: steps to go, and what comes then
B90C CONSTANT OLNEXT
B90D CONSTANT OLTOGGLE
B90E CONSTANT OLSLAMMED
B90F CONSTANT OLCARRIES
B910 CONSTANT OLPIC    \ 0 stone .. 3 free
B911 CONSTANT OLFLAGS  \ bit 0 all asleep, 1 the hero is crushed, 2 he lives, 3 start the boss song, 4 he has just died
                       \ bit 6 cavemen hold the first kneeling picture, 7 worshippers still kneel
B912 CONSTANT OLMOVED  \ not 0: H_BLOCKS has changed since the last OLMEC-PUSH
B913 CONSTANT OLVIEW   \ x of the view while all are asleep; y is 400
B915 CONSTANT OLKX     \ what whole pixels left of the hero's ride, signed, 1/256
B917 CONSTANT OLKY
B919 CONSTANT OLLIES   \ was the hero stunned when the creatures' turn began?
B91A CONSTANT OLSHAKE  \ steps to shake the screen
B91B CONSTANT OLSLAMS  \ how many wait, then x, y of each
B91C CONSTANT OLSLAMX  \ 4 x 2
B924 CONSTANT OLSLAMY  \ 4 x 2
B92C CONSTANT OLNOISES \ how many, then their numbers
B92D CONSTANT OLNOISE  \ 8
B935 CONSTANT OLBALLS  \ how many
B936 CONSTANT OLBXL    \ 8 each
B93E CONSTANT OLBXH
B946 CONSTANT OLBXF
B94E CONSTANT OLBYL
B956 CONSTANT OLBYH
B95E CONSTANT OLBYF
B966 CONSTANT OLBVXL
B96E CONSTANT OLBVXH
B976 CONSTANT OLBVYL
B97E CONSTANT OLBVYH
B986 CONSTANT OLMAKE   \ address: a creature comes, A = type, 7210 .. 7213 = x, y: CREATURE_MAKE
B988 CONSTANT OLGOLD   \ address: a wall with gold broke, A = 0 small, 1 big, 7210, 7211 = column, row. 0: nobody cares
B98A CONSTANT OLWAKE   \ address: X = slot of one who kneels, A = what he becomes: hawkman (thrown and stunned) or caveman (walks right)
B98C CONSTANT OLLHEAD  \ ring of 64 cells to draw: next, how many
B98D CONSTANT OLLCOUNT
B98E CONSTANT OLSEEN   \ what was drawn last: x (even), y, picture
B993 CONSTANT OLTURN   \ steps, for the balls' pictures
B994 CONSTANT OLLOST   \ balls that found no place; a test looks at it
B995 CONSTANT OLSP       \ kept over calls into other banks: the data stack
B996 CONSTANT OLI        \ and a loop: ball read, written, to go
B997 CONSTANT OLJ
B998 CONSTANT OLN
B999 CONSTANT OLSTANDS   \ LOW of the last step
B99A CONSTANT OLCUT      \ not 0: cells of the map have changed in this call
B99B CONSTANT OLMIRROR   \ the game keeps its collision and item map in bank 0 too
B99C CONSTANT OLFX_BIRTH \ 8 steps of first trail emission, one per yellow ball
B9A4 CONSTANT OLFX_FLASH \ flash steps left, then the remembered center
B9A5 CONSTANT OLFX_FLASH_X
B9A7 CONSTANT OLFX_FLASH_Y
B9A9 CONSTANT OLFX_COUNT \ trails alive
BAC0 CONSTANT OLFX_TTL   \ five arrays of 12 here to BAFB
BACC CONSTANT OLFX_XL
BAD8 CONSTANT OLFX_XH
BAE4 CONSTANT OLFX_YL
BAF0 CONSTANT OLFX_YH
B9C0 CONSTANT OLNEARS  \ 64: 4 * number of the push blocks near by
BA00 CONSTANT OLLC     \ 64 each: column, row, look
BA40 CONSTANT OLLR
BA80 CONSTANT OLLL
\ --- within one call
0 CONSTANT QX          \ a box: corner, width - 1, height - 1
2 CONSTANT QY
4 CONSTANT QW
5 CONSTANT QH
6 CONSTANT QC0
7 CONSTANT QC1
8 CONSTANT QR0
9 CONSTANT QR1
A CONSTANT QP
C CONSTANT T0
D CONSTANT T1
E CONSTANT T2
F CONSTANT T3
10 CONSTANT SELF       \ not 0: he counts as a wall too
11 CONSTANT NB         \ how many are in OLNEARS
12 CONSTANT DX
13 CONSTANT DY
14 CONSTANT AXX
15 CONSTANT AYY
16 CONSTANT RL         \ the hero's box - his corner
17 CONSTANT RT
18 CONSTANT HN         \ the hero's width, height
19 CONSTANT HTALL
1A CONSTANT OVER       \ not 0: the hero's box and his share a column
1B CONSTANT AHEAD      \ 1: before the hero's step, which counts H_TIME up
1C CONSTANT OLR        \ random number
1E CONSTANT LOW        \ not 0: he stands
1F CONSTANT BN         \ a ball
20 CONSTANT GX         \ G, H: his distance to the hero, 16 bits, and the fraction
22 CONSTANT GXF
23 CONSTANT GY
25 CONSTANT GYF
26 CONSTANT CC         \ a cell
27 CONSTANT CR
28 CONSTANT CN
29 CONSTANT CC1
2A CONSTANT CR1
2B CONSTANT CC0
2C CONSTANT SN
2D CONSTANT BX         \ a ball's whole pixel
2F CONSTANT BY
31 CONSTANT WHO
32 CONSTANT OLFREE     \ 1: nothing touches him but the floor
70DA CONSTANT OLRX     \ the random numbers of play, MRANDOM
70DC CONSTANT OLRW
7030 CONSTANT OLORDER  \ MORDER, MCOUNT
70D8 CONSTANT OLOCOUNT
7210 CONSTANT OA0
7211 CONSTANT OA1
7212 CONSTANT OA2
7213 CONSTANT OA3
7214 CONSTANT OA4
7215 CONSTANT OA5

\ --- random numbers, CONTRACTS.md
CODE OLROLL \ A, OLR = 16 bits. X, Y stay
  lda OLRX+1
  lsr a
  lda OLRX
  ror a
  eor OLRX+1
  sta OLRX+1
  ror a
  eor OLRX
  sta OLRX
  eor OLRX+1
  sta OLRX+1
  clc
  lda OLRW
  adc #$87
  sta OLRW
  lda OLRW+1
  adc #$64
  sta OLRW+1
  clc
  lda OLRX
  adc OLRW
  sta OLR
  lda OLRX+1
  adc OLRW+1
  sta OLR+1
  rts
END-CODE
CODE OLROLLN \ A = n: A = 0 .. n-1. Y stays
  pha
  jsr OLROLL
  pla
  sta $5205
  tax
  lda OLR
  sta $5206
  lda $5206
  sta OLR
  stx $5205
  lda OLR+1
  sta $5206
  clc
  lda $5205
  adc OLR
  lda $5206
  adc #0
  rts
END-CODE
CODE OLROLL2 \ carry = 0 or 1
  jsr OLROLL
  asl a
  rts
END-CODE

\ --- whole pixels of a speed
CODE OLPIXELS \ A, Y = high, low: A = pixels in this step, signed, flags set
  cmp #0
  bmi minus
  jsr go
  jmp out
minus: sta T0
  tya
  eor #$FF
  clc
  adc #1
  tay
  lda T0
  eor #$FF
  adc #0
  jsr go
  eor #$FF
  clc
  adc #1
out: cmp #0
  rts
go: sta T0
  cpy #0
  beq whole
  lda OLCLASS,y
  tay
  lda H_TIME
  clc
  adc AHEAD
  and OLCMASK,y
  bne whole
  ldx OLCODD,y
  bmi more
  jsr phase
  bne whole
  ldx OLCODD2,y
  bmi more
  jsr phase
  bne whole
more: inc T0
whole: lda T0
  rts
phase: lda AHEAD
  beq now
  lda H_PHASES,x       \ it will be 0
  cmp OLODDM,x
  rts
now: lda H_PHASES,x
  rts
END-CODE

\ --- walls
CODE OLCELL \ A, Y = low, high: A = the cell, FF outside
  cpy #4
  bcs outside
  lsr a
  lsr a
  lsr a
  lsr a
  ora OLSIXTEEN,y
  rts
outside: lda #$FF
  rts
END-CODE
CODE OLHIT \ A = 1: something solid in the box QX, QY, QW, QH: cells, push blocks of OLNEARS, he himself if SELF. All registers
  lda QX
  ldy QX+1
  jsr OLCELL
  cmp #42
  bcs solid
  sta QC0
  clc
  lda QX
  adc QW
  tax
  lda QX+1
  adc #0
  tay
  txa
  jsr OLCELL
  cmp #42
  bcs solid
  sta QC1
  lda QY
  ldy QY+1
  jsr OLCELL
  cmp #55
  bcs solid
  sta QR0
  clc
  lda QY
  adc QH
  tax
  lda QY+1
  adc #0
  tay
  txa
  jsr OLCELL
  cmp #55
  bcs solid
  sta QR1
  ldx QR0
row: stx T2
  lda OLROWL,x
  sta QP
  lda OLROWH,x
  sta QP+1
  ldy QC0
cell: lda (QP),y
  tax
  lda OLSOLID,x
  bne solid
  cpy QC1
  beq next
  iny
  bne cell
next: ldx T2
  cpx QR1
  beq blocks
  inx
  bne row
solid: lda #1
  rts
blocks: ldx NB
  beq himself
block: ldy OLNEARS-1,x
  sec                  \ -16 < its corner - ours < our size
  lda H_BLOCKS,y
  sbc QX
  sta T0
  lda H_BLOCKS+1,y
  sbc QX+1
  sta T1
  lda T0
  clc
  adc #15
  sta T0
  lda T1
  adc #0
  bne nextb
  lda QW
  clc
  adc #15
  cmp T0
  bcc nextb
  sec
  lda H_BLOCKS+2,y
  sbc QY
  sta T0
  lda H_BLOCKS+3,y
  sbc QY+1
  sta T1
  lda T0
  clc
  adc #15
  sta T0
  lda T1
  adc #0
  bne nextb
  lda QH
  clc
  adc #15
  cmp T0
  bcs solid
nextb: dex
  bne block
himself: lda SELF
  beq free
  sec
  lda OLX
  sbc QX
  sta T0
  lda OLX+1
  sbc QX+1
  sta T1
  lda T0
  clc
  adc #63
  sta T0
  lda T1
  adc #0
  bne free
  lda QW
  clc
  adc #63
  cmp T0
  bcc free
  sec
  lda OLY
  sbc QY
  sta T0
  lda OLY+1
  sbc QY+1
  sta T1
  lda T0
  clc
  adc #63
  sta T0
  lda T1
  adc #0
  bne free
  lda QH
  clc
  adc #63
  cmp T0
  bcc free
  lda #1
  rts
free: lda #0
  rts
END-CODE
CODE OLOTHERS \ A = how many blocks are not his
  lda OLFLAGS
  and #4
  beq all
  lda H_BLOCKCOUNT
  sec
  sbc #16
  rts
all: lda H_BLOCKCOUNT
  rts
END-CODE
CODE OLNEAR \ QX, QY = a place, A = pixels before it, Y = pixels in all, up and left as down and right: OLNEARS, NB = the push blocks whose corner is there
  sta T2
  sty T3
  sec
  lda QX
  sbc T2
  sta QP
  lda QX+1
  sbc #0
  sta QP+1
  sec
  lda QY
  sbc T2
  sta T0
  lda QY+1
  sbc #0
  sta T1
  lda #0
  sta NB
  jsr OLOTHERS
  tax
  beq done
  asl a
  asl a
  tay                  \ from the last one down
loop: dey
  dey
  dey
  dey
  sec
  lda H_BLOCKS,y
  sbc QP
  sta QC0
  lda H_BLOCKS+1,y
  sbc QP+1
  bne next
  lda QC0
  cmp T3
  bcs next
  sec
  lda H_BLOCKS+2,y
  sbc T0
  sta QC0
  lda H_BLOCKS+3,y
  sbc T1
  bne next
  lda QC0
  cmp T3
  bcs next
  tya
  stx T2
  ldx NB
  sta OLNEARS,x
  inc NB
  ldx T2
next: dex
  bne loop
done: rts
END-CODE
CODE OLNEARME \ those near him, A and Y as OLNEAR
  tax
  .rep 4
  lda OLX+I
  sta QX+I
  .end
  txa
  jmp OLNEAR
END-CODE
CODE OLALLNEAR \ all of them
  jsr OLOTHERS
  sta NB
  tax
  beq done
  asl a
  asl a
  sec
loop: sbc #4
  dex
  sta OLNEARS,x
  bne loop
done: rts
END-CODE
CODE OL_HERO_DIRTY
  lda #1
  sta H_DIRTY
  sta H_NEAR_DIRTY
  sta H_COL_DIRTY
  lda #0
  sta H_WIN_SAFE
  rts
END-CODE
CODE OLMAPNEW \ the map or the list of blocks has changed
  lda #1
  sta MDIRTY
  jmp OL_HERO_DIRTY
END-CODE
CODE OL_BODY_DIRTY \ only the last sixteen block records moved
  lda MDIRTY
  bne done
  lda #$40
  sta MDIRTY
done: rts
END-CODE
CODE OL_HERO_AXIS \ signed body origin minus the hero's cached origin: carry if all four blocks miss
  cmp #0
  beq right
  cmp #$FF
  bne far
  lda T0
  cmp #128
  bcc far
  clc
  rts
right: lda T0
  cmp #81
  rts
far: sec
  rts
END-CODE
CODE OL_BODY_NEAR_HERO \ keep the hero's cache if neither rectangle can appear in his nearby list
  lda H_NEAR_DIRTY
  bne dirty
  .rep 2
  lda H_BLOCKS+I*2,y
  sec
  sbc H_NEAR_X+I*2
  sta T0
  lda H_BLOCKS+1+I*2,y
  sbc H_NEAR_X+1+I*2
  jsr OL_HERO_AXIS
  bcs again
  .end
  bcc dirty
again:
  .rep 2
  lda OLX+I*2
  sec
  sbc H_NEAR_X+I*2
  sta T0
  lda OLX+1+I*2
  sbc H_NEAR_X+1+I*2
  jsr OL_HERO_AXIS
  bcs out
  .end
dirty: jmp OL_HERO_DIRTY
out: rts
END-CODE
CODE OLBODYX \ the next column: 16 more
  clc
  lda H_BLOCKS,y
  adc #16
  .rep 4
  sta H_BLOCKS+4+I*16,y
  .end
  lda H_BLOCKS+1,y
  adc #0
  .rep 4
  sta H_BLOCKS+5+I*16,y
  .end
  iny
  iny
  iny
  iny
  rts
END-CODE
CODE OLBODYY \ the next row
  clc
  lda H_BLOCKS+2,y
  adc #16
  .rep 4
  sta H_BLOCKS+18+I*4,y
  .end
  lda H_BLOCKS+3,y
  adc #0
  .rep 4
  sta H_BLOCKS+19+I*4,y
  .end
  tya
  clc
  adc #16
  tay
  rts
END-CODE
CODE OL_BODY_ROWS \ Preserve the initialized columns during a vertical move.
  lda OLY
  .rep 4
  sta H_BLOCKS+2+I*4,y
  .end
  lda OLY+1
  .rep 4
  sta H_BLOCKS+3+I*4,y
  .end
  jsr OLBODYY
  jsr OLBODYY
  jsr OLBODYY
  lda #1
  sta OLMOVED
  jmp OL_BODY_DIRTY
END-CODE
CODE OL_BODY_WRITE \ Y = first block. Build both axes at entry or after a horizontal move.
  jsr OL_BODY_NEAR_HERO
  lda OLX
  .rep 4
  sta H_BLOCKS+I*16,y
  .end
  lda OLX+1
  .rep 4
  sta H_BLOCKS+1+I*16,y
  .end
  jsr OLBODYX
  jsr OLBODYX
  jsr OLBODYX
  tya
  sec
  sbc #12
  tay
  jmp OL_BODY_ROWS
END-CODE
CODE OLBODY \ his 16 initialized blocks, if he is not where they are
  lda H_BLOCKCOUNT
  asl a
  asl a
  sec
  sbc #64
  tay
  lda OLX
  cmp H_BLOCKS,y
  bne columns
  lda OLX+1
  cmp H_BLOCKS+1,y
  bne columns
  lda OLY
  cmp H_BLOCKS+2,y
  bne rows
  lda OLY+1
  cmp H_BLOCKS+3,y
  beq done
rows: jsr OL_BODY_NEAR_HERO
  jmp OL_BODY_ROWS
columns: jmp OL_BODY_WRITE
done: rts
END-CODE

\ --- small helps
CODE OLADDX \ A = signed: added to his x
  tay
  bpl plus
  dec OLX+1
plus: clc
  adc OLX
  sta OLX
  bcc done
  inc OLX+1
done: rts
END-CODE
CODE OLADDY
  tay
  bpl plus
  dec OLY+1
plus: clc
  adc OLY
  sta OLY
  bcc done
  inc OLY+1
done: rts
END-CODE
CODE OLHX \ A = signed: added to the hero's x
  tay
  bpl plus
  dec H_X+1
plus: clc
  adc H_X
  sta H_X
  bcc done
  inc H_X+1
done: rts
END-CODE
CODE OLHY
  tay
  bpl plus
  dec H_Y+1
plus: clc
  adc H_Y
  sta H_Y
  bcc done
  inc H_Y+1
done: rts
END-CODE
CODE OLSOUND \ A = an effect's number. X, Y stay
  sta T0
  sty T1
  ldy OLNOISES
  cpy #8
  bcs full
  lda T0
  sta OLNOISE,y
  inc OLNOISES
full: ldy T1
  rts
END-CODE
CODE OLSHAKES \ A = steps: scrShake.gml, the longer one counts
  cmp OLSHAKE
  bcc done
  sta OLSHAKE
done: rts
END-CODE
CODE OLSIGN \ A = -1, 0, 1 as A's sign
  cmp #0
  beq done
  bmi minus
  lda #1
  rts
minus: lda #$FF
done: rts
END-CODE
CODE OLABS
  cmp #0
  bpl done
  eor #$FF
  clc
  adc #1
done: rts
END-CODE

\ --- before the hero's step: he moves through walls, takes the hero with him or pushes him, and stops if that one cannot go
CODE OLQX \ A = signed, QX = the hero's left edge + A. The same for y
  sta T1
  jsr edge
  jmp add
edge: sec
  lda H_X
  sbc H_HALF
  sta QX
  lda H_X+1
  sbc #0
  sta QX+1
  rts
add: lda T1
  bpl plus
  dec QX+1
plus: clc
  adc QX
  sta QX
  bcc done
  inc QX+1
done: rts
END-CODE
CODE OLQY
  sta T1
  sec
  lda H_Y
  sbc H_TOP
  sta QY
  lda H_Y+1
  sbc #0
  sta QY+1
  lda T1
  bpl plus
  dec QY+1
plus: clc
  adc QY
  sta QY
  bcc done
  inc QY+1
done: rts
END-CODE
CODE OLWALL \ is there a wall beside the hero, in the direction of DX?
  lda DX
  bmi left
  lda HN
  jmp go
left: lda #$FF
go: jsr OLQX
  lda #0
  sta QW
  jsr OLQY
  ldx HTALL
  dex
  stx QH
  jmp OLHIT
END-CODE
CODE OLFLOOR \ A = signed: is there a wall in the line A below the top of the hero's box?
  jsr OLQY
  lda #0
  sta QH
  jsr OLQX
  ldx HN
  dex
  stx QW
  jmp OLHIT
END-CODE
CODE OLSTILL \ X = 0 or 2: less than 0.1 is nothing
  lda OLVX+1,x
  beq plus
  cmp #$FF
  bne moves
  lda OLVX,x
  cmp #231
  bcs zero
moves: rts
plus: lda OLVX,x
  cmp #26
  bcs moves
zero: lda #0
  sta OLVX,x
  sta OLVX+1,x
  rts
END-CODE
CODE OLSPAN \ X = 0 or 2, A = size of the hero's box in it, T2 = how far he goes: carry set, they are near enough to look; A = corner - his
  sta T0
  sec
  lda QX,x
  sbc OLX,x
  sta T1
  lda QX+1,x
  sbc OLX+1,x
  sta T3
  lda T0               \ 0 <= distance + size + far + 1 < size + 2 * far + 67
  clc
  adc T2
  adc #1
  adc T1
  sta QP
  lda T3
  adc #0
  bne no
  lda T0
  clc
  adc T2
  adc T2
  adc #66
  cmp QP
  bcc no
  lda T1
  sec
  rts
no: clc
  rts
END-CODE
CODE OLPUSH
  stx $36
  lda OLFLAGS
  and #4
  bne is
  ldx $36
  rts
is: lda #1
  sta AHEAD
  sta SELF
  ldx #0
  jsr OLSTILL
  ldx #2
  jsr OLSTILL
  lda OLVX+1
  ldy OLVX
  jsr OLPIXELS
  sta DX
  jsr OLABS
  sta AXX
  lda OLVY+1
  ldy OLVY
  jsr OLPIXELS
  sta DY
  jsr OLABS
  sta AYY
  ora AXX
  bne moves
  ldx $36
  rts
moves: lda H_HALF
  asl a
  sta HN
  lda H_TOP
  clc
  adc #8
  sta HTALL
  lda #0
  jsr OLQX
  lda #0
  jsr OLQY
  lda AXX
  sta T2
  ldx #0
  lda HN
  jsr OLSPAN
  bcc far
  sta RL
  lda AYY
  sta T2
  ldx #2
  lda HTALL
  jsr OLSPAN
  bcc far
  sta RT
  lda AXX               \ A vertical move cannot touch the hero without a shared column.
  bne pushed
  jsr across
  bcs far
pushed: lda #48
  ldy #176
  jsr OLNEARME
  jsr xmoves
  jsr ymoves
  jmp ends
far: lda DX
  jsr OLADDX
  lda DY
  jsr OLADDY
ends: jsr OLBODY
  ldx $36
  rts
across: clc            \ carry clear: they share a column
  lda RL
  adc HN
  sec
  sbc #1
  sta T0
  lda HN
  clc
  adc #62
  cmp T0
  bcs share
  sec
  rts
share: clc
  rts
xmoves: lda AXX
  bne xgo
  rts
xgo: jsr across
  bcs beside
  lda RT               \ the line under his feet is one of ours
  clc
  adc HTALL
  cmp #64
  bcs beside
  jsr OLWALL
  bne stays
  beq goes
beside: lda DX
  bmi left
  ldx RL
  dex
  txa
  jmp near
left: lda RL
  clc
  adc HN
near: cmp #64
  bcs stays
  lda RT
  clc
  adc HTALL
  sec
  sbc #1
  sta T0
  lda HTALL
  clc
  adc #62
  cmp T0
  bcc stays
  jsr OLWALL
  beq goes
  rts                  \ he cannot go, and so Olmec stops
goes: lda DX
  jsr OLSIGN
  jsr OLHX
  jmp both
stays: lda DX
  jsr OLSIGN
  eor #$FF
  sec
  adc RL
  sta RL
both: lda DX
  jsr OLSIGN
  jsr OLADDX
  dec AXX
  jmp xmoves
ymoves: jsr across
  lda #0
  rol a
  eor #1
  sta OVER             \ this does not change any more
yloop: lda AYY
  bne ygo
  rts
ygo: lda DY
  bmi up
  lda OVER
  beq hangs
  lda RT
  clc
  adc HTALL
  clc
  adc #1
  cmp #64
  bcs under
  lda #5               \ he rides on him
  jsr OLADDY
  lda HTALL
  jsr OLFLOOR
  pha
  lda #$FB
  jsr OLADDY
  pla
  bne hangs
  lda #1
  jsr OLHY
  jmp down
under: ldx RT
  dex
  cpx #64
  bcs hangs
  lda HTALL
  jsr OLFLOOR
  beq pressed
  rts
pressed: lda #1
  jsr OLHY
  jmp down
hangs: dec RT
down: lda #1
  jsr OLADDY
  dec AYY
  jmp yloop
up: lda OVER
  beq rises
  lda RT
  clc
  adc HTALL
  cmp #64
  bcs lifted
  lda #$FF
  jsr OLFLOOR
  beq lifts
  rts
lifts: lda #$FF
  jsr OLHY
  dec RT
lifted: ldx RT
  dex
  cpx #64
  bcs rises
  lda H_JTIME
  cmp #10
  bcs rises
  lda #10
  sta H_JTIME
  lda #0
  sta H_VY
  lda #$FE
  sta H_VY+1
rises: inc RT
  lda #$FF
  jsr OLADDY
  dec AYY
  jmp yloop
END-CODE

\ --- the engine's index of the blocks, collide.fth: the same as BLOCKS_REBUILD would make, but his 16 at once
CODE OLINDEX
  lda #0
  sta OFFGRID_COUNT
  sta DYN_GRID_VALID
  .rep 8
  sta OFFGRID_BITS+I
  .end
  .rep 16
  sta DYN_GRID+I
  .end
  lda H_BLOCKCOUNT
  sta SOLIDS_COUNT
  jsr OLOTHERS
  sta T3
  ldx #0
  cpx T3
  beq his
loop: txa
  asl a
  asl a
  tay
  lda H_BLOCKS,y
  ora H_BLOCKS+2,y
  and #15
  beq even
  sty T0
  inc OFFGRID_COUNT
  txa
  and #7
  tay
  lda OLBITS,y
  sta T1
  txa
  .rep 3
  lsr a
  .end
  tay
  lda OFFGRID_BITS,y
  ora T1
  sta OFFGRID_BITS,y
  ldy T0
even: lda H_BLOCKS+3,y \ row = y / 64, column = x / 128
  cmp #4
  bcs far
  sta T1
  lda H_BLOCKS+2,y
  asl a
  rol T1
  asl a
  rol T1
  lda H_BLOCKS+1,y
  cmp #4
  bcs far
  sta T2
  lda H_BLOCKS,y
  asl a
  lda T2
  rol a
  tay
  lda OLBITS,y
  ldy T1
  ora DYN_GRID,y
  sta DYN_GRID,y
  inx
  cpx T3
  bne loop
his: lda OLFLAGS
  and #4
  bne lives
  lda T3
  cmp #12              \ too few for the grid
  bcc far
  bcs good
lives: lda OLX
  ora OLY
  and #15
  beq bins
  lda OFFGRID_COUNT
  clc
  adc #16
  sta OFFGRID_COUNT
  lda T3               \ 16 bits in a row
  and #7
  tax
  lda T3
  .rep 3
  lsr a
  .end
  tay
  lda OLBITS,x
  sec
  sbc #1
  sta T1
  eor #$FF
  ora OFFGRID_BITS,y
  sta OFFGRID_BITS,y
  lda #$FF
  sta OFFGRID_BITS+1,y
  lda T1
  beq bins
  sta OFFGRID_BITS+2,y
bins: lda OLX
  ldy OLX+1
  jsr column
  sta T0
  clc
  lda OLX
  adc #48
  tax
  lda OLX+1
  adc #0
  tay
  txa
  jsr column
  ora T0
  sta T0
  lda OLY
  ldy OLY+1
  jsr row
  clc
  lda OLY
  adc #48
  tax
  lda OLY+1
  adc #0
  tay
  txa
  jsr row
good: inc DYN_GRID_VALID
far: rts
column: sty T2
  asl a
  lda T2
  rol a
  tay
  lda OLBITS,y
  rts
row: sty T2
  asl a
  rol T2
  asl a
  rol T2
  ldy T2
  lda T0
  ora DYN_GRID,y
  sta DYN_GRID,y
  rts
END-CODE

\ --- his own step
CODE OLMEETS \ carry set: the hero's box, as wide as his picture, meets one of ours: T0, T1 = its corner - his (signed), QW, QH = its size
  ldy #2
  lda H_STATE
  cmp #12              \ ducks
  beq is
  lda OLLIES
  bne is
  dey
  lda H_STATE
  cmp #10              \ stands
  beq stands
  cmp #13              \ looks up
  bne is
stands: dey
is: sec
  lda H_X
  sbc OLX
  sta T2
  lda H_X+1
  sbc OLX+1
  sta T3
  lda OLHBX,y          \ 0 <= x + width - 1 - ours < both sizes - 1
  sec
  sbc T0
  jsr sum
  bne no
  lda QW
  clc
  adc OLHBW,y
  cmp T2
  bcc no
  sec
  lda H_Y
  sbc OLY
  sta T2
  lda H_Y+1
  sbc OLY+1
  sta T3
  lda OLHBY,y
  sec
  sbc T1
  jsr sum
  bne no
  lda QH
  clc
  adc OLHBH,y
  cmp T2
  rts
no: clc
  rts
sum: tax               \ T2, T3 + signed A
  bpl plus
  dec T3
plus: clc
  adc T2
  sta T2
  lda T3
  adc #0
  sta T3
  rts
END-CODE
CODE OLCARRY \ Y = 0 or 2: the hero's x or y goes on by OLVX, OLVY. All of his speed counts, not only whole pixels
  lda OLVX,y
  ora OLVX+1,y
  beq done
  lda OLVX+1,y
  ldx #0
  cmp #0
  bpl plus
  dex
plus: stx T2           \ sign
  clc
  lda OLVX,y
  adc OLKX,y
  sta T0               \ fraction
  lda OLVX+1,y
  adc OLKX+1,y
  sta T1               \ whole pixels
  clc
  adc H_X,y            \ signed 8 bits: |speed| < 7
  sta H_X,y
  lda T1
  bmi minus
  lda H_X+1,y
  adc #0
  jmp high
minus: lda H_X+1,y
  adc #$FF
high: sta H_X+1,y
  lda T0               \ a half goes to the even one
  cmp #128
  bcc keep
  bne next
  lda H_X,y
  lsr a
  bcc keep
next: clc
  lda H_X,y
  adc #1
  sta H_X,y
  lda H_X+1,y
  adc #0
  sta H_X+1,y
  lda T0
  sta OLKX,y
  lda #$FF
  sta OLKX+1,y
  rts
keep: lda T0
  sta OLKX,y
  lda #0
  sta OLKX+1,y
done: rts
END-CODE
CODE OLSIDE \ A signed: QX = his x + A
  tax
  bpl plus
  clc
  adc OLX
  sta QX
  lda OLX+1
  adc #$FF
  sta QX+1
  rts
plus: clc
  adc OLX
  sta QX
  lda OLX+1
  adc #0
  sta QX+1
  rts
END-CODE
CODE OLGAPX \ moveTo.gml: DX pixels, up to the next wall. Below his fifth line only
  jsr OLABS
  sta AXX
  lda DX
  bmi left
  lda #62
  jsr OLSIDE
  jmp test
left: clc
  adc #2
  jsr OLSIDE           \ from x + 2 - n
test: ldx AXX
  dex
  stx QW
  lda OLY
  clc
  adc #5
  sta QY
  lda OLY+1
  adc #0
  sta QY+1
  lda #58
  sta QH
  jsr OLHIT
  bne slow
  lda DX
  jmp OLADDX
slow: lda #0           \ something is in the way: pixel by pixel
  sta QW
pixel: lda DX
  bmi l1
  lda #62
  bne l2
l1: lda #1
l2: jsr OLSIDE
  jsr OLHIT
  bne done
  lda DX
  jsr OLSIGN
  jsr OLADDX
  dec AXX
  bne pixel
done: rts
END-CODE
CODE OLDOWN \ A signed: QY = his y + A
  tax
  bpl plus
  clc
  adc OLY
  sta QY
  lda OLY+1
  adc #$FF
  sta QY+1
  rts
plus: clc
  adc OLY
  sta QY
  lda OLY+1
  adc #0
  sta QY+1
  rts
END-CODE
CODE OLGAPY
  jsr OLABS
  sta AYY
  lda DY
  bmi first
  lda #64
first: jsr OLDOWN
  ldx AYY
  dex
  stx QH
  lda #2
  jsr OLSIDE
  lda #59
  sta QW
  jsr OLHIT
  bne slow
  lda DY
  jmp OLADDY
slow: lda #0
  sta QH
pixel: lda DY
  bmi l1
  lda #64
  bne l2
l1: lda #$FF
l2: jsr OLDOWN
  jsr OLHIT
  bne done
  lda DY
  jsr OLSIGN
  jsr OLADDY
  dec AYY
  bne pixel
done: rts
END-CODE
\ His four sides, two pixels narrower than he: A = 1, a wall touches
CODE OLROWHIT \ A signed, Y = height - 1
  sty QH
  jsr OLDOWN
  lda #2
  jsr OLSIDE
  lda #59
  sta QW
  jmp OLHIT
END-CODE
CODE OLTOP
  lda #$FF
  ldy #0
  jmp OLROWHIT
END-CODE
CODE OLBOTTOM
  lda #64
  ldy #0
  jmp OLROWHIT
END-CODE
CODE OLIN
  lda #0
  ldy #63
  jmp OLROWHIT
END-CODE
CODE OLCOLHIT \ A
  jsr OLSIDE
  lda #0
  sta QW
  jsr OLDOWN
  lda #63
  sta QH
  jmp OLHIT
END-CODE
CODE OLLEFT
  lda #1
  jmp OLCOLHIT
END-CODE
CODE OLRIGHT
  lda #62
  jmp OLCOLHIT
END-CODE
\ In the air one look is enough: the box of him before and after, a pixel more at each side. If it is free he goes there and touches nothing
CODE OLFLIES \ LOW = 0, OLFREE = 1: so it was. Else he has moved, the sides are not known
  lda OLVX+1
  ldy OLVX
  jsr OLPIXELS
  sta DX
  lda OLVY+1
  ldy OLVY
  jsr OLPIXELS
  sta DY
  lda OLSTANDS         \ he stood in the last step: the floor is there again
  bne slowly
  lda DX
  jsr OLABS
  clc
  adc #61
  sta QW
  lda DY
  jsr OLABS
  clc
  adc #65
  sta QH
  lda DX
  bmi x1
  lda #0
x1: clc
  adc #1
  jsr OLSIDE
  lda DY
  bmi y1
  lda #0
y1: sec
  sbc #1
  jsr OLDOWN
  jsr OLHIT
  bne slowly
  lda DX
  jsr OLADDX
  lda DY
  jsr OLADDY
  lda #0
  sta LOW
  lda #1
  sta OLFREE
  rts
slowly: lda DX
  beq still
  jsr OLGAPX
still: lda DY
  beq there
  jsr OLGAPY
there: lda #61         \ all but the floor at once
  sta QW
  lda #64
  sta QH
  lda #1
  jsr OLSIDE
  lda #$FF
  jsr OLDOWN
  jsr OLHIT
  eor #1
  sta OLFREE
  jsr OLBOTTOM
  sta LOW
  rts
END-CODE
CODE OLLAVA \ A signed: A = 1, there is lava at his x, his y + A
  jsr OLDOWN
  lda OLX
  ldy OLX+1
  jsr OLCELL
  cmp #42
  bcs no
  sta QC0
  lda QY
  ldy QY+1
  jsr OLCELL
  cmp #55
  bcs no
  tax
  lda OLROWL,x
  sta QP
  lda OLROWH,x
  sta QP+1
  ldy QC0
  lda (QP),y
  tax
  lda OLLIQ,x
  beq no
  bmi yes
  lda QY
  and #15
  bne yes
no: lda #0
  rts
yes: lda #1
  rts
END-CODE
CODE OLSLAMIT \ A signed: a slam at his x + 2, his y + A
  jsr OLDOWN
  ldy OLSLAMS
  cpy #4
  bcs full
  lda QY
  sta OLSLAMY,y
  lda QY+1
  sta OLSLAMY+4,y
  clc
  lda OLX
  adc #2
  sta OLSLAMX,y
  lda OLX+1
  adc #0
  sta OLSLAMX+4,y
  inc OLSLAMS
full: lda #51
  jmp OLSOUND
END-CODE
CODE OLROWPTR \ X = row: QP
  lda OLROWL,x
  sta QP
  lda OLROWH,x
  sta QP+1
  rts
END-CODE
CODE OLSHOW \ A = look, FF = as it is: the cell CC, CR has to be drawn
  pha
  lda OLLCOUNT
  cmp #64
  bcs full
  adc OLLHEAD
  and #63
  tay
  lda CC
  sta OLLC,y
  lda CR
  sta OLLR,y
  pla
  sta OLLL,y
  inc OLLCOUNT
  rts
full: pla
  inc OLLOST
  rts
END-CODE
CODE OL_KIND_STORE
  sta (QP),y
  pha
  lda OLMIRROR
  beq original
  lda QP
  sta $34
  lda QP+1
  eor #$C0
  sta $35
  pla
  sta ($34),y
  rts
original: pla
  rts
END-CODE
CODE OL_LOOK_STORE
  sta (QP),y
  pha
  lda OLMIRROR
  beq original
  tya
  clc
  adc QP
  sta $34
  lda QP+1
  adc #0
  eor #$C0
  cmp #$70
  bcc high
  sta $35
  lda $34
  adc #$7B             \ carry is set, so the deep LOOK moves by $037C
  sta $34
  lda $35
  adc #3
high: sta $35
  pla
  ldy #0
  sta ($34),y
  ldy CC
  rts
original: pla
  rts
END-CODE
CODE OLKIND \ A = kind for the cell CC, CR
  pha
  ldx CR
  jsr OLROWPTR
  ldy CC
  pla
  jmp OL_KIND_STORE
END-CODE
CODE OLDIES
  lda OLFLAGS
  and #$FB
  ora #$10
  sta OLFLAGS
  sec
  lda H_BLOCKCOUNT
  sbc #16
  sta H_BLOCKCOUNT
  lda #1
  sta OLMOVED
  lda #40
  sta CC
  lda #34
  sta CR
  lda #OLK_EXIT
  jsr OLKIND
  lda #OLL_EXIT
  jsr OLSHOW
  inc CR
  ldx CR               \ if nothing is left below the door, a block comes there
  jsr OLROWPTR
  ldy CC
  lda (QP),y
  bne there
  lda #OLL_BLOCK
  bne draw
there: lda #$FF
draw: jsr OLSHOW
  lda #OLK_BORDER
  jsr OLKIND
  jsr OLMAPNEW
  lda #33
  jsr OLSOUND
  lda #1
  rts
END-CODE
CODE OLBOUNCED \ his upward speed becomes 0.8 of it downward
  sec
  lda #0
  sbc OLVY
  sta T0
  lda #0
  sbc OLVY+1
  sta T1
  clc
  lda T0
  adc #2
  sta T2
  lda T1
  adc #0
  sta T3
  lda #0               \ T2, T3 / 5
  ldx #16
bit: asl T2
  rol T3
  rol a
  cmp #5
  bcc small
  sbc #5
  inc T2
small: dex
  bne bit
  sec
  lda T0
  sbc T2
  sta OLVY
  lda T1
  sbc T3
  sta OLVY+1
  rts
END-CODE
CODE OLSTOPS \ no speed
  lda #0
  sta OLVX
  sta OLVX+1
  sta OLVY
  sta OLVY+1
  rts
END-CODE
CODE OLSTOPX \ none sideways. A = 0
  lda #0
  sta OLVX
  sta OLVX+1
  rts
END-CODE
CODE OLFALLS \ no speed down, if he stands
  lda LOW
  beq done
  lda #0
  sta OLVY
  sta OLVY+1
done: rts
END-CODE
CODE OLTHROW \ one ball: roll(768), roll(4), roll(2)
  ldy OLBALLS
  jsr OLROLL
  sta T1               \ * 3 / 256
  lda OLR
  asl a
  sta T2
  lda T1
  rol a
  sta T3
  lda #0
  rol a
  sta QP
  clc
  lda T2
  adc OLR
  lda T3
  adc T1
  sta T2
  lda QP
  adc #0
  sta T3
  jsr OLROLL
  asl a
  rol a
  rol a
  and #3
  clc
  adc #2
  sta T1
  jsr OLROLL2
  bcs right
  sec
  lda #0
  sbc T1
  sta T1
right: cpy #8
  bcs full
  lda T1
  sta OLBVXH,y
  sec
  lda #0
  sta OLBVXL,y
  sta OLBXF,y
  sta OLBYF,y
  sbc T2
  sta OLBVYL,y
  lda #$FC
  sbc T3
  sta OLBVYH,y
  clc
  lda OLX
  adc #32
  sta OLBXL,y
  lda OLX+1
  adc #0
  sta OLBXH,y
  clc
  lda OLY
  adc #16
  sta OLBYL,y
  lda OLY+1
  adc #0
  sta OLBYH,y
  lda OLTURN
  clc
  adc #1
  sta OLFX_BIRTH,y
  inc OLBALLS
  rts
full: inc OLLOST
  rts
END-CODE
CODE OLFARTHER \ GX, GXF = the hero's x - his, GY, GYF likewise, with what is left of the ride
  ldx #0
  jsr one
  ldx #3
  ldy #2
  jmp two
one: ldy #0
two: lda OLKX,y
  sta GXF,x
  lda OLKX+1,y
  sta T0
  sec
  lda H_X,y
  sbc OLX,y
  sta GX,x
  lda H_X+1,y
  sbc OLX+1,y
  sta GX+1,x
  bit T0
  bpl done
  lda GX,x
  bne low
  dec GX+1,x
low: dec GX,x
done: rts
END-CODE
CODE OLRECOVER
  lda LOW
  beq air
  lda #33
  jsr OLSOUND
  lda #0
  sta OLSTATE
  jsr OLSTOPS
  lda #61
  jsr OLROLLN
  clc
  adc #40
  sta OLCOUNT
  rts
air: jsr OLFARTHER
  lda OLCOUNT
  beq sways
  dec OLCOUNT
  bne look
  jsr OLSTOPX          \ after 10 steps: which way?
  lda GX+1
  bmi goleft
  bne goright
  lda GX
  cmp #64
  bcc look
  bne goright
  lda GXF
  beq look
goright: lda #64
  sta OLVX
  bne look
goleft: lda #$C0
  sta OLVX
  lda #$FF
  sta OLVX+1
look: jmp see
sways: lda OLVX
  ora OLVX+1
  beq see
  lda OLVX+1           \ faster if OLTOGGLE, else slower
  asl a
  lda #0
  rol a
  eor OLTOGGLE         \ 1: + 64
  beq minus
  clc
  lda OLVX
  adc #64
  sta OLVX
  bcc turned
  inc OLVX+1
  jmp turned
minus: sec
  lda OLVX
  sbc #64
  sta OLVX
  bcs turned
  dec OLVX+1
turned: lda OLVX+1     \ |speed| >= 512?
  bpl fast
  cmp #$FE
  bcc turn
  bne see
  lda OLVX
  beq turn
  bne see
fast: cmp #2
  bcc see
turn: lda OLTOGGLE
  eor #1
  sta OLTOGGLE
see: lda OLFLAGS       \ the hero lies crushed or cannot move: down at the top of the jump
  and #3
  beq hunts
  lda OLVY+1
  bpl down
hunts: lda GY+1        \ the hero is lower
  bmi no
  ora GY
  ora GYF
  beq no
  lda GX+1             \ and beneath him
  bne no
  lda GX
  cmp #64
  bcs no
  ora GXF
  beq no
  lda OLVX+1           \ and he does not go left with 1 or more
  bpl down
  cmp #$FF
  bne no
  lda OLVX
  beq no
down: lda #5
  sta OLSTATE
  jsr OLSTOPS
  sta OLPULL
  lda #20
  sta OLCOUNT
no: rts
END-CODE
CODE OLSTEP
  lda OLFLAGS
  and #4
  bne is
  rts
is: lda #0
  sta AHEAD
  sta SELF
  lda OLCARRIES
  bne rides
  lda #$FF
  sta T0
  lda #0
  sta T1
  lda #68
  sta QW
  lda #63
  sta QH
  jsr OLMEETS
  bcc walks
rides: ldy #0
  jsr OLCARRY
  ldy #2
  jsr OLCARRY
walks: lda #32
  ldy #106
  jsr OLNEARME
  jsr OLFLIES
  lda OLVY+1           \ gravity
  bmi pull
  cmp #6
  bcs drops
pull: clc
  lda OLVY
  adc OLPULL
  sta OLVY
  bcc drops
  inc OLVY+1
drops: lda OLFREE
  bne noright
  jsr OLTOP
  beq notop
  lda #$F0
  jsr OLSLAMIT
  lda #1
  jsr OLADDY
  lda OLVY+1
  bpl notop
  jsr OLBOUNCED
notop: jsr OLLEFT
  beq noleft
  lda #1
  jsr OLADDX
  jsr OLSTOPX
noleft: jsr OLRIGHT
  beq noright
  lda #$FF
  jsr OLADDX
  jsr OLSTOPX
noright: lda #64
  jsr OLLAVA
  beq dry
  lda #4
  sta OLSTATE
dry: lda #$FE
  jsr OLLAVA
  beq lives
  jmp OLDIES
lives: lda #0
  sta T0
  lda #$FE
  sta T1
  lda #65
  sta QW
  lda #67
  sta QH
  jsr OLMEETS
  lda #0
  rol a
  sta OLCARRIES
  lda OLFREE
  bne knows
  jsr OLBOTTOM
  sta LOW
knows: lda LOW
  sta OLSTANDS
  jsr acts
  lda OLFREE
  bne out
  jsr OLTOP
  beq t2
  lda #0
  sta OLVY
  lda #1
  sta OLVY+1
t2: jsr OLLEFT
  bne turns
  jsr OLRIGHT
  beq t3
turns: sec
  lda #0
  sbc OLVX
  sta OLVX
  lda #0
  sbc OLVX+1
  sta OLVX+1
t3: jsr OLIN
  beq out
  lda #$FE
  jsr OLADDY
out: jsr OLBODY
  lda #0
  rts
acts: lda OLSTATE
  bpl awake
  cmp #$FE
  beq waits
  lda OLVIEW           \ -1: the view goes to him
  cmp #176
  bcs there
  adc #2
  sta OLVIEW
  jmp OLFALLS
there: lda #100
  sta OLWAIT
  lda #1
  sta OLNEXT
  lda #$FE
  sta OLSTATE
waits: jmp OLFALLS
awake: bne notidle
  lda OLCOUNT
  beq jumps
  dec OLCOUNT
  bne rests
jumps: lda #1
  sta OLSTATE
rests: lda #1
  sta OLTOGGLE
  jmp OLFALLS
notidle: cmp #2
  bcs notbounce
  lda LOW
  beq leaves
  lda #0
  sta OLVY
  lda #$FC
  sta OLVY+1
  rts
leaves: lda #10
  sta OLCOUNT
  lda #2
  sta OLSTATE
  lda #50
  jmp OLSOUND
notbounce: bne notrecover
  jmp OLRECOVER
notrecover: cmp #4
  bne notdrown
  jsr OLSTOPX
  sta OLVY+1
  sta OLPULL
  lda #26
  sta OLVY
  lda #10
  jsr OLSHAKES
  lda #41
  jmp OLSOUND
notdrown: cmp #5
  bne notprepare
  lda OLCOUNT
  beq comes
  dec OLCOUNT
  rts
comes: sta OLVY
  sta OLSLAMMED
  lda #5
  sta OLVY+1
  lda #51
  sta OLPULL
  lda #6
  sta OLSTATE
  rts
notprepare: cmp #6
  bne creates
  lda #0
  sta OLCARRIES
  lda LOW
  bne lands
  rts
lands: lda OLSLAMMED
  bne ends
  inc OLSLAMMED
  lda #5
  jsr OLSHAKES
  lda #64
  jmp OLSLAMIT
ends: ldy #0
  jsr OLROLL2
  bcc rest
  lda OLFLAGS
  and #3
  bne rest
  ldy #7
rest: sty OLSTATE
  jsr OLSTOPS
  lda #60
  sta OLCOUNT
  lda OLFLAGS
  and #3
  beq done
  lda #50
  sta OLWAIT
  lda #5
  sta OLNEXT
done: rts
creates: lda #15
  sta OLFX_FLASH
  clc
  lda OLX
  adc #32
  sta OLFX_FLASH_X
  lda OLX+1
  adc #0
  sta OLFX_FLASH_X+1
  clc
  lda OLY
  adc #16
  sta OLFX_FLASH_Y
  lda OLY+1
  adc #0
  sta OLFX_FLASH_Y+1
  jsr OLTHROW
  jsr OLTHROW
  jsr OLTHROW
  lda #0
  sta OLSTATE
  lda #48
  jmp OLSOUND
END-CODE

\ --- calls to the game: the bank at A000 is the game's again meanwhile, 00-3B may change
CODE OLFAR \ Y = 0 OLMAKE, 2 OLGOLD, 4 OLWAKE. A, X for it
  sta $37
  lda OLMAKE,y
  sta $38
  lda OLMAKE+1,y
  sta $39
  ora $38
  beq none
  lda #$81
  sta $5115
  lda $37
  jsr go
  lda #2
  sta $5115
none: rts
go: jmp ($0038)
END-CODE
\ --- before the creatures: his clock
CODE OLWORSHIP \ A = a kind of creature that kneels, Y = what it becomes. All of them, in the order of the slots
  ldx OLWAKE+1
  beq done
  sta OLI
  sty OLJ
  lda #8
  sta OLN
again: ldx #0
find: lda OTYPE,x
  cmp OLI
  beq found
  inx
  cpx #64
  bcc find
  rts
found: lda OLJ
  ldy #4
  jsr OLFAR
  dec OLN
  bne again
done: rts
END-CODE
CODE OLNEXTS \ A = the next event, in Y steps
  sta OLNEXT
  dey
  sty OLWAIT
  rts
END-CODE
CODE OLCLOCK
  lda H_STUN
  sta OLLIES
  inc OLTURN
  lda OLFX_FLASH
  beq trails
  dec OLFX_FLASH
trails: lda OLFX_COUNT
  beq actor
  ldy #11
ages: lda OLFX_TTL,y
  beq older
  sec
  sbc #1
  sta OLFX_TTL,y
  bne older
  dec OLFX_COUNT
older: dey
  bpl ages
actor: lda OLFLAGS
  and #4
  bne is
  rts
is: lda OLWAIT
  beq crushed
  dec OLWAIT
  bne crushed
  jsr rings
crushed: lda H_DEAD
  beq done
  .rep 4
  lda H_X+I
  sta QX+I
  .end
  jsr OLALLNEAR
  lda #0
  sta QW
  sta QH
  lda #1
  sta SELF
  jsr OLHIT
  beq done
  lda OLFLAGS
  ora #2
  sta OLFLAGS
done: rts
rings: lda OLNEXT
  cmp #4
  beq starts
  bcs later
  sta OLPIC            \ 1 .. 3: the stone falls off
  tax
  inx
  txa
  ldy #50
  jsr OLNEXTS
  lda #33
  jsr OLSOUND
  lda OLPIC
  cmp #1
  bne r1
  lda OLFLAGS           \ oOlmec.gml 2_1: the hawkman falls, the cavemen hold their first picture
  bpl hawk
  ora #$40
  sta OLFLAGS
hawk:
  lda #OLT_HAWKW
  ldy #OLT_HAWK
  jmp OLWORSHIP
starts: lda #1
  sta OLTOGGLE
  sta OLSTATE
  lda #6
  ldy #20
  jsr OLNEXTS
  lda #50
  jsr OLSOUND
  lda #36
  jmp OLSOUND
later: cmp #5
  bne cavemen
  lda OLFLAGS
  and #$FC
  ora #8
  sta OLFLAGS
  lda #0
  sta OLVIEW
  sta OLSTATE
  ldy OLWAKE+1         \ the worshippers follow the scripted view until the hero can move
  beq awake
  sta LOGICX
  sta LOGICX+1
awake: lda #100
  sta OLCOUNT
r1: rts
cavemen: lda OLFLAGS
  and #$3F
  sta OLFLAGS
  lda #OLT_CAVEW
  ldy #OLT_CAVE
  jmp OLWORSHIP
END-CODE

\ --- after him: the balls
CODE OLGLIDE \ X = ball, DY = 0 forward, FF back
  lda OLBVXL,x
  sta T0
  lda OLBVXH,x
  jsr sign
  clc
  lda OLBXF,x
  adc T0
  sta OLBXF,x
  lda OLBXL,x
  adc T1
  sta OLBXL,x
  lda OLBXH,x
  adc T2
  sta OLBXH,x
  lda OLBVYL,x
  sta T0
  lda OLBVYH,x
  jsr sign
  clc
  lda OLBYF,x
  adc T0
  sta OLBYF,x
  lda OLBYL,x
  adc T1
  sta OLBYL,x
  lda OLBYH,x
  adc T2
  sta OLBYH,x
  rts
sign: ldy DY
  beq as
  sta T1
  sec
  lda #0
  sbc T0
  sta T0
  lda #0
  sbc T1
as: sta T1
  ldy #0
  cmp #0
  bpl plus
  dey
plus: sty T2
  rts
END-CODE
CODE OLSEE \ X = ball: BX, BY = its nearest pixel, less 8
  ldy OLBXF,x
  cpy #128
  bcc x0
  bne x1
  lda OLBXL,x
  lsr a
  bcc x0
x1: lda #1
  bne x2
x0: lda #0
x2: clc
  adc OLBXL,x
  sta BX
  lda OLBXH,x
  adc #0
  sta BX+1
  ldy OLBYF,x
  cpy #128
  bcc y0
  bne y1
  lda OLBYL,x
  lsr a
  bcc y0
y1: lda #1
  bne y2
y0: lda #0
y2: clc
  adc OLBYL,x
  sta BY
  lda OLBYH,x
  adc #0
  sta BY+1
  sec
  lda BX
  sbc #8
  sta BX
  bcs x3
  dec BX+1
x3: sec
  lda BY
  sbc #8
  sta BY
  bcs y3
  dec BY+1
y3: rts
END-CODE
CODE OLINSIDE \ carry set: the box of 17 x 17 at BX, BY meets him
  lda OLFLAGS
  and #4
  beq no
  sec
  lda BX
  sbc OLX
  tay
  lda BX+1
  sbc OLX+1
  tax
  tya
  clc
  adc #16
  tay
  txa
  adc #0
  bne no
  cpy #80
  bcs no
  sec
  lda BY
  sbc OLY
  tay
  lda BY+1
  sbc OLY+1
  tax
  tya
  clc
  adc #16
  tay
  txa
  adc #0
  bne no
  cpy #80
  bcs no
  sec
  rts
no: clc
  rts
END-CODE
CODE OLCROWDED \ A = 1: 20 creatures are awake, or fewer than 8 slots free
  lda #0
  sta T0
  ldy OLOCOUNT
  beq slots
awake: ldx OLORDER-1,y
  lda OFL,x
  lsr a
  bcc next
  inc T0
next: dey
  bne awake
slots: lda T0
  cmp #20
  bcs yes
  lda OLJ              \ balls that stay, this one, those behind it; this one leaves
  clc
  adc OLN
  sbc #0
  sta T0
  ldy #63
slot: lda OTYPE,y
  beq free
  inc T0
free: dey
  bpl slot
  lda T0
  cmp #57
  bcs yes
  lda #0
  rts
yes: lda #1
  rts
END-CODE
CODE OLKEEPS \ ball OLI becomes ball OLJ
  ldx OLI
  ldy OLJ
  cpx OLJ
  beq same
  .rep 10
  lda OLBXL+I*8,x
  sta OLBXL+I*8,y
  .end
  lda OLFX_BIRTH,x
  sta OLFX_BIRTH,y
same: inc OLJ
  rts
END-CODE
CODE OLTRAIL \ a yellow ball leaves its old center every fourth step
  lda OLFX_COUNT
  cmp #12
  bcs done
  ldy #11
room: lda OLFX_TTL,y
  beq born
  dey
  bpl room
done: rts
born: lda #12
  sta OLFX_TTL,y
  inc OLFX_COUNT
  tya
  pha
  jsr OLSEE
  pla
  tay
  clc
  lda BX
  adc #8
  sta OLFX_XL,y
  lda BX+1
  adc #0
  sta OLFX_XH,y
  clc
  lda BY
  adc #8
  sta OLFX_YL,y
  lda BY+1
  adc #0
  sta OLFX_YH,y
  rts
END-CODE
CODE OLBALLSTEP
  lda OLBALLS
  bne some
  rts
some: sta OLN
  jsr OLALLNEAR
  lda #0
  sta OLI
  sta OLJ
loop: lda #0
  sta DY
  sta SELF
  ldx OLI
  lda OLTURN
  sec
  sbc OLFX_BIRTH,x
  and #3
  bne glide
  jsr OLTRAIL
glide: jsr OLGLIDE
  jsr OLSEE
  .rep 4
  lda BX+I
  sta QX+I
  .end
  lda #16
  sta QW
  sta QH
  jsr OLHIT
  beq flies
  jsr OLINSIDE
  bcs flies
  lda #$FF
  sta DY
  ldx OLI
  jsr OLGLIDE
  jsr OLSEE
  jsr OLROLL2
  bcs five
  jsr OLROLL
  asl a
  rol a
  rol a
  and #3
  jmp kind
five: lda #5
  jsr OLROLLN
kind: sta WHO
  jsr OLCROWDED
  bne next
  .rep 4
  lda BX+I
  sta OA0+I
  .end
  ldy WHO
  lda OLKINDS,y
  ldy #0
  jsr OLFAR
  jsr OLALLNEAR
  jmp next
flies: ldx OLI
  lda OLBVYH,x
  bmi pull
  cmp #6
  bcs keeps
pull: clc
  lda OLBVYL,x
  adc #38
  sta OLBVYL,x
  bcc keeps
  inc OLBVYH,x
keeps: jsr OLKEEPS
next: inc OLI
  dec OLN
  beq done
  jmp loop
done: lda OLJ
  sta OLBALLS
  rts
END-CODE

\ --- last: what the slams break
CODE OLCRASH
  lda OLSLAMS
  bne some
  rts
some: lda #0
  sta SN
  sta OLCUT
slam: ldx SN
  lda OLSLAMY,x
  ldy OLSLAMY+4,x
  jsr OLCELL
  sta CR
  lda OLSLAMY,x
  clc
  adc #7
  pha
  lda OLSLAMY+4,x
  adc #0
  tay
  pla
  jsr OLCELL
  sta CR1
  lda OLSLAMX,x
  ldy OLSLAMX+4,x
  jsr OLCELL
  sta CC0
  lda OLSLAMX,x
  clc
  adc #58
  pha
  lda OLSLAMX+4,x
  adc #0
  tay
  pla
  jsr OLCELL
  sta CC1
row: lda CR
  cmp #55
  bcs nextslam
  lda CC0
  sta CC
cell: lda CC
  cmp #42
  bcs nextrow
  jsr break
  lda CC
  cmp CC1
  inc CC
  bcc cell
nextrow: lda CR
  cmp CR1
  inc CR
  bcc row
nextslam: inc SN
  lda SN
  cmp OLSLAMS
  bcc slam
  lda #0
  sta OLSLAMS
  lda OLCUT
  beq whole
  jsr OLMAPNEW
  lda #1
whole: rts
break: ldx CR
  jsr OLROWPTR
  ldy CC
  lda (QP),y
  tax
  lda OLBREAKS,x
  bne can
  rts
can: jsr gone
  ldx CR
  beq nospikes
  dex
  jsr OLROWPTR
  ldy CC
  lda (QP),y
  cmp #OLK_SPIKES
  bne nospikes
  dec CR
  jsr gone
  inc CR
nospikes: rts
gone: inc OLCUT
  lda #0               \ the cell is empty; the wall behind it shows
  jsr OL_KIND_STORE
  lda QP               \ its look: gold in it?
  clc
  adc #$10
  sta QP
  lda QP+1
  adc #$09
  sta QP+1
  lda (QP),y
  ldx #0
  cmp #OLL_GOLD
  beq gold
  inx
  cmp #OLL_GOLDBIG
  beq gold
  ldx #$FF
gold: stx CN
  lda CR
  lsr a
  lda #0
  rol a
  sta T0
  lda CC
  lsr a
  rol T0
  ldy T0
  lda OLBEHIND,y
  ldy CC
  jsr OL_LOOK_STORE    \ at once, so that it is gold only once
  jsr OLSHOW
  lda CN
  bmi plain
  lda CC
  sta OA0
  lda CR
  sta OA1
  .rep 7
  lda CC+I
  pha
  .end
  lda CN
  ldx OLSP             \ the game's loot callback uses the data stack
  ldy #2
  jsr OLFAR
  .rep 7
  pla
  sta SN-I
  .end
plain: rts
END-CODE

\ --- what the game asks
CODE OLLOOK \ 7210 .. 7213 = where he is drawn, 7214 = his picture, 7215: jewel and worshipper flags. A = 1: a new picture
  lda #0
  sta OA0
  sta OA1
  sta OA5
  sta OA4
  lda #$E8
  sta OA2
  lda #3
  sta OA3
  lda OLFLAGS
  and #4
  beq new
  ldy OLPIC
  lda OLSTATE
  cmp #4
  bne shows
  clc                  \ rows of tiles above the lava, which begins at 768
  lda OLY
  adc #64
  tax
  lda OLY+1
  adc #0
  cmp #3
  bcc shows
  bne sinks
  cpx #0
  beq shows
sinks: lda OLY+1
  sta T1
  lda OLY
  .rep 3
  lsr T1
  ror a
  .end
  sta T0
  lda #96
  sec
  sbc T0
  beq new              \ nothing left
  bcc new
  cmp #9
  bcs shows
  adc #3
  tay
shows: sty OA4
  .rep 4
  lda OLX+I
  sta OA0+I
  .end
  cpy #2
  bcc new
  cpy #4
  bcc jewel
  sec                  \ sinking: while y + 21 <= 768
  lda #$EB
  sbc OLY
  lda #2
  sbc OLY+1
  bcc new
jewel: inc OA5
new: lda OLFLAGS
  and #$C0
  ora OA5
  sta OA5
  lda OA4
  cmp OLSEEN+4
  sta OLSEEN+4
  beq old
  lda #1
  rts
old: lda #0
  rts
END-CODE
CODE OLCAMERA \ 7210 .. 7213 = where the view has to go while all are asleep
  lda OLVIEW
  cmp #32
  bcc start
  lda #32
start: clc
  adc OLVIEW
  sta OA0
  lda #0
  adc #0
  sta OA1
  lda #<424
  sta OA2
  lda #>424
  sta OA3
  rts
END-CODE
CODE OLASK \ A = OLFLAGS, 7210 = steps to shake. What happens once is told once
  lda OLSHAKE
  sta OA0
  lda #0
  sta OLSHAKE
  lda OLFLAGS
  tay
  and #$E7
  sta OLFLAGS
  tya
  rts
END-CODE
CODE OLCHANGED \ A = 1: H_BLOCKS has changed since the last call, its index is new
  lda OLMOVED
  beq same
  lda #0
  sta OLMOVED
  jsr OLINDEX
  lda #1
same: rts
END-CODE
CODE OLSTATUS \ A = OLFLAGS
  lda OLFLAGS
  rts
END-CODE
CODE OLHEAR \ A = the next effect, 0 = none
  ldy OLNOISES
  beq none
  lda OLNOISE
  pha
  .rep 7
  lda OLNOISE+1+I
  sta OLNOISE+I
  .end
  dec OLNOISES
  pla
  rts
none: lda #0
  rts
END-CODE
CODE OLCELLS \ A = 0: the next cell to draw; A = 1, 7210 = kind, look, column, row, or A = 0, none. A = 1: that one is drawn
  cmp #0
  beq ask
  lda OLLCOUNT
  beq none
  dec OLLCOUNT
  ldx OLLHEAD
  inx
  txa
  and #63
  sta OLLHEAD
ask: lda OLLCOUNT
  beq none
  ldy OLLHEAD
  lda OLLC,y
  sta OA2
  lda OLLR,y
  sta OA3
  tax
  jsr OLROWPTR
  lda OLLL,y
  cmp #$FF
  bne given
  clc
  lda QP
  adc #$10
  sta T0
  lda QP+1
  adc #$09
  sta T1
  ldy OA2
  lda (T0),y
given: sta OA1
  ldy OA2
  lda (QP),y
  sta OA0
  lda #1
  rts
none: lda #0
  rts
END-CODE
CODE OLBALL \ A = number: A = 1, 7210 .. 7213 = its middle, 7214 = picture 0 or 1. A = 0: there is none
  cmp OLBALLS
  bcs none
  tax
  jsr OLSEE
  clc
  lda BX
  adc #8
  sta OA0
  lda BX+1
  adc #0
  sta OA1
  clc
  lda BY
  adc #8
  sta OA2
  lda BY+1
  adc #0
  sta OA3
  lda OLTURN
  lsr a
  and #1
  sta OA4
  lda #1
  rts
none: lda #0
  rts
END-CODE
CODE OLHOOK \ A = 0, 2, 4: OLMAKE, OLGOLD, OLWAKE = 7210
  tay
  lda OA0
  sta OLMAKE,y
  lda OA1
  sta OLMAKE+1,y
  cpy #4
  bne done
  lda OLFLAGS
  ora #$80
  sta OLFLAGS
done: rts
END-CODE
CODE OLINIT \ 7210 .. 7213 = x, y: a new level 16
  lda OLSP             \ the caller's data stack: the door keeps it in the same page
  pha
  lda #0
  ldy #0
zero: sta $B900,y
  iny
  bne zero
  ldy #11
trails: sta OLFX_TTL,y
  dey
  bpl trails
  pla
  sta OLSP
  .rep 4
  lda OA0+I
  sta OLX+I
  .end
  lda #$FF
  sta OLSTATE
  sta OLSEEN+4
  lda #51
  sta OLPULL
  lda #5
  sta OLFLAGS
  lda H_BLOCKCOUNT
  asl a
  asl a
  tay
  lda H_BLOCKCOUNT
  clc
  adc #16
  sta H_BLOCKCOUNT
  jsr OL_BODY_WRITE
  jmp OLMAPNEW
END-CODE

\ --- the doors: bank 2 of the PRG-RAM at A000, and back
CODE OL_ENABLE_MIRROR
  lda #1
  sta OLMIRROR
  rts
END-CODE
CODE OLDOORL
  .byte <OLINIT <OLPUSH <OLCLOCK <OLSTEP <OLBALLSTEP <OLCRASH <OLASK <OLLOOK <OLCAMERA <OLHEAR <OLCELLS <OLBALL <OLHOOK <OLCHANGED <OLSTATUS <OL_ENABLE_MIRROR
END-CODE
CODE OLDOORH
  .byte >OLINIT >OLPUSH >OLCLOCK >OLSTEP >OLBALLSTEP >OLCRASH >OLASK >OLLOOK >OLCAMERA >OLHEAR >OLCELLS >OLBALL >OLHOOK >OLCHANGED >OLSTATUS >OL_ENABLE_MIRROR
END-CODE
CODE OLDOOR \ Y = which
  sta $37
  lda #2
  sta $5115
  stx OLSP
  lda OLDOORL,y
  sta $38
  lda OLDOORH,y
  sta $39
  lda $37
  jsr go
  ldx OLSP
  tay
  lda #$81
  sta $5115
  tya
  rts
go: jmp ($0038)
END-CODE
DECIMAL
