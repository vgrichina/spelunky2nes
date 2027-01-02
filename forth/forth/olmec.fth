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
OLSEEN 4 + CONSTANT OLPICTURE_SEEN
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
OVER CONSTANT OL_SHARED_COLUMN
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
CODE OLROLL4 \ A = 0 .. 3
  jsr OLROLL
  asl a
  rol a
  rol a
  and #3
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
QX 1 + CONSTANT QX_HI
QY 1 + CONSTANT QY_HI
33 CONSTANT OL_HIT_RESULT
B9AA CONSTANT OL_HIT_X
B9AC CONSTANT OL_HIT_Y
B9AE CONSTANT OL_HIT_DELTA
B9B0 CONSTANT OL_HIT_SLOT
B9BE CONSTANT OL_HIT_PADDING
OL_HIT_X 1 + CONSTANT OL_HIT_X_HI
OL_HIT_Y 1 + CONSTANT OL_HIT_Y_HI
CODE OL_TILE_RECT \ Check the rows and columns of a bounded KIND rectangle.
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
  beq free
  inx
  bne row
solid: lda #1
  rts
free: lda #0
  rts
END-CODE
CODE OL_HIT_BLOCK
  tay
  .rep 4
  lda H_BLOCKS+I,y
  sta OL_HIT_X+I
  .end
  rts
END-CODE
CODE OLHIT
  jsr find_collision
  lda OL_HIT_RESULT
  rts
find_collision:
  .fast FIND-COLLISION r3-olmec-hit.fth rts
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
  .fast DIRTY-HERO olmec-state.fth rts
END-CODE
CODE OLMAPNEW \ the map or the list of blocks has changed
  lda #1
  sta MDIRTY
  jmp OL_HERO_DIRTY
END-CODE
CODE OL_BODY_DIRTY \ only the last sixteen block records moved
  .fast DIRTY-BODY olmec-state.fth rts
END-CODE
H_NEAR_X 2 + CONSTANT OL_HERO_CACHE_Y
CODE OL_BODY_NEAR_HERO
  .fast CHECK-HERO-CACHE r3-olmec-body-cache.fth rts
read_old_body:
  .rep 4
  lda H_BLOCKS+I,y
  sta OL_HIT_X+I
  .end
  rts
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
H_X CONSTANT OL_HERO_AXIS_POS_L
H_X 1 + CONSTANT OL_HERO_AXIS_POS_H
H_HALF CONSTANT OL_HERO_AXIS_INSET
QX CONSTANT OL_QUERY_AXIS_L
QX 1 + CONSTANT OL_QUERY_AXIS_H
OLX CONSTANT OL_ACTOR_AXIS_POS_L
OLX 1 + CONSTANT OL_ACTOR_AXIS_POS_H
B9BD CONSTANT OL_QUERY_SAVE_X
CODE OLQUERY_HERO
  sta T1
  .fast HERO-QUERY-EDGE r3-olmec-box-position.fth ldx OL_QUERY_SAVE_X
  rts
END-CODE
CODE OLQX
  stx OL_QUERY_SAVE_X
  ldx #0
  jmp OLQUERY_HERO
END-CODE
CODE OLQY
  stx OL_QUERY_SAVE_X
  ldx #2
  jmp OLQUERY_HERO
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
  jsr push_body
  ldx $36
  rts
push_body:
  .fast PUSH-BODY whole-olmec-push.fth rts
push_speeds:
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
  rts
span_x: ldx #0
  jsr OLSPAN
  bcc no_span
  sta RL
  rts
span_y: ldx #2
  jsr OLSPAN
  bcc no_span
  sta RT
no_span: rts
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
xmoves:
  .fast PUSH-X olmec-push.fth rts
ymoves: jsr across
  lda #0
  rol a
  eor #1
  sta OVER             \ this does not change any more
  .fast PUSH-Y olmec-push.fth rts
ride_wall: lda #5      \ test the floor with the body out of the way
  jsr OLADDY
  lda HTALL
  jsr OLFLOOR
  pha
  lda #$FB
  jsr OLADDY
  pla
  rts
END-CODE

\ --- the engine's index of the blocks, collide.fth: the same as BLOCKS_REBUILD would make, but his 16 at once
B9B4 CONSTANT OL_INDEX_ROW
B9B5 CONSTANT OL_INDEX_MASK
B9B6 CONSTANT OL_INDEX_COUNT
CODE OLINDEX
  .fast REBUILD-OLMEC-INDEX r3-olmec-index.fth rts
END-CODE

\ --- his own step
B9B8 CONSTANT OL_HERO_BOX
B9B9 CONSTANT OL_BOX_X_OFFSET
B9BA CONSTANT OL_BOX_Y_OFFSET
B9BB CONSTANT OL_HERO_REACH
B9BC CONSTANT OL_HERO_SHIFT
CODE OLMEETS
  .fast HERO-MEETS-BODY r3-olmec-hero-box.fth lda OL_HIT_RESULT
  lsr a
  rts
END-CODE
OLVX CONSTANT OL_RIDE_SPEED_L
OLVX 1 + CONSTANT OL_RIDE_SPEED_H
OLKX CONSTANT OL_RIDE_PART_L
OLKX 1 + CONSTANT OL_RIDE_PART_H
OLKX 1 + CONSTANT OL_RIDE_PART_HIGH
H_X CONSTANT OL_RIDER_POS_L
H_X 1 + CONSTANT OL_RIDER_POS_H
CODE OLCARRY
  .fast CARRY-HERO r3-olmec-ride.fth rts
END-CODE
CODE OLQUERY_ACTOR
  sta T1
  .fast OFFSET-ACTOR-EDGE r3-olmec-box-position.fth rts
END-CODE
CODE OLSIDE
  ldx #0
  jmp OLQUERY_ACTOR
END-CODE
CODE OLDOWN
  ldx #2
  jmp OLQUERY_ACTOR
END-CODE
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
CODE OLFLIES \ LOW = 0, OLFREE = 1: so it was. Else he has moved, the sides are not known
  lda OLVX+1
  ldy OLVX
  jsr OLPIXELS
  sta DX
  lda OLVY+1
  ldy OLVY
  jsr OLPIXELS
  sta DY
  .fast MOVE-OLMEC r3-olmec-move.fth rts
END-CODE
CODE OLROWPTR \ X = row: QP
  lda OLROWL,x
  sta QP
  lda OLROWH,x
  sta QP+1
  rts
END-CODE
OLX 1 + CONSTANT OL_X_HI
OLSLAMX 4 + CONSTANT OL_SLAM_X_HI
OLSLAMY 4 + CONSTANT OL_SLAM_Y_HI
CODE OLLAVA
  jsr OLDOWN
  .fast LAVA-CONTACT r3-olmec-lava.fth lda OL_HIT_RESULT
  rts
read_lava_cell:
  tax
  jsr OLROWPTR
  ldy QC0
  lda (QP),y
  rts
END-CODE
CODE OLSLAMIT
  jsr OLDOWN
  .fast QUEUE-SLAM r3-olmec-lava.fth lda #51
  jmp OLSOUND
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
FAST-WORDS olmec-events.fth
CODE OLDIES
  lda OLFLAGS
  and #$FB
  ora #$10
  sta OLFLAGS
  .fast OPEN-DOOR whole-olmec-impact.fth lda #OLK_BORDER
  jsr OLKIND
  .fast FINISH-DOOR whole-olmec-impact.fth lda #1
  rts
draw_exit_support:
  ldx CR               \ if nothing is left below the door, a block comes there
  jsr OLROWPTR
  ldy CC
  lda (QP),y
  bne there
  lda #OLL_BLOCK
  bne draw
there: lda #$FF
draw: jmp OLSHOW
END-CODE
CODE OLBOUNCED \ his upward speed becomes 0.8 of it downward
  .fast BOUNCE-SPEED olmec-events.fth lda #0
  ldx #16
bit: asl T2            \ T2, T3 / 5
  rol T3
  rol a
  cmp #5
  bcc small
  sbc #5
  inc T2
small: dex
  bne bit
  .fast REBOUND olmec-events.fth rts
END-CODE
CODE OLSTOPS \ no speed
  .fast STOP olmec-state.fth rts
END-CODE
CODE OLSTOPX \ none sideways. A = 0
  .fast STOP-X olmec-state.fth rts
END-CODE
CODE OLFALLS \ no speed down, if he stands
  .fast STOP-IF-STANDING olmec-state.fth rts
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
  jsr OLROLL4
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
  txa
  pha
  ldx OLBALLS
  .fast PLACE-BALL olmec-events.fth pla
  tax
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
CODE OLRECOVER \ he flies to the hero
  .fast FLIES-ON olmec-flight.fth rts   \ the rule: forth/stitch/olmec-flight.fth
END-CODE
CODE OL_FLASHES \ the flash in his middle
  .fast FLASH olmec-state.fth rts
END-CODE
CODE OLACTS \ what he does, by OLSTATE. LOW: he stands on something
  .fast ACTS olmec-acts.fth rts   \ the rule: forth/stitch/olmec-acts.fth
END-CODE
CODE OLUNDER \ carry set: the hero touches him from any side
  lda #$FF
  sta OL_BOX_X_OFFSET
  lda #0
  sta OL_BOX_Y_OFFSET
  lda #68
  sta QW
  lda #63
  sta QH
  jmp OLMEETS
END-CODE
CODE OLRIDES \ carry set: the hero is on him or in him
  lda #0
  sta OL_BOX_X_OFFSET
  lda #$FE
  sta OL_BOX_Y_OFFSET
  lda #65
  sta QW
  lda #67
  sta QH
  jmp OLMEETS
END-CODE
CODE OLTAKES \ the hero goes as far as he does
  ldx #0
  jsr OLCARRY
  ldx #2
  jmp OLCARRY
END-CODE
CODE OLMOVES \ he moves, with what is near him
  lda #32
  ldy #106
  jsr OLNEARME
  jmp OLFLIES
END-CODE
FAST-WORDS olmec-step.fth
CODE OLSTEP \ A = 1: he has died in this step
  .fast ACTOR-STEP whole-olmec-step.fth rts
step_result:
  lda OLFLAGS
  and #4
  eor #4
  lsr a
  lsr a
  rts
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
  .fast WORSHIPPERS olmec-events.fth rts
done: rts
find_worshipper: ldx #0
find: lda OTYPE,x
  cmp OLI
  beq found
  inx
  cpx #64
  bcc find
  clc
  rts
found: sec
  rts
wake_worshipper: lda OLJ
  ldy #4
  jmp OLFAR
END-CODE
CODE OLNEXTS \ A = the next event, in Y steps
  sta OLNEXT
  dey
  sty OLWAIT
  rts
END-CODE
CODE OLHAWKS \ oOlmec.gml 2_1: the hawkmen fall
  lda #OLT_HAWKW
  ldy #OLT_HAWK
  jmp OLWORSHIP
END-CODE
CODE OLCAVES
  lda #OLT_CAVEW
  ldy #OLT_CAVE
  jmp OLWORSHIP
END-CODE
CODE OLVIEWS \ the worshippers follow the scripted view until the hero can move
  ldy OLWAKE+1
  beq none
  lda #0
  sta LOGICX
  sta LOGICX+1
none: rts
END-CODE
CODE OLRINGS \ his clock has run out
  .fast RINGS olmec-clock.fth rts   \ the rule: forth/stitch/olmec-clock.fth
END-CODE
FAST-WORDS olmec-state.fth
CODE OLCLOCK
  .fast ACTOR-CLOCK whole-olmec-clock.fth rts
age_trails:
  ldx #11
ages: lda OLFX_TTL,x
  beq older
  dec OLFX_TTL,x
  bne older
  dec OLFX_COUNT
older: dex
  bpl ages
  rts
END-CODE

\ --- after him: the balls
OLBXL CONSTANT BALL_X_L
OLBXH CONSTANT BALL_X_H
OLBYL CONSTANT BALL_Y_L
OLBYH CONSTANT BALL_Y_H
OLBVXL CONSTANT BALL_VX_L
OLBVXH CONSTANT BALL_VX_H
OLBVYL CONSTANT BALL_VY_L
OLBVYH CONSTANT BALL_VY_H
OLBVYH CONSTANT BALL_VY_WHOLE
B9B1 CONSTANT OL_BALL_SPEED
OL_BALL_SPEED 1 + CONSTANT OL_BALL_WHOLE
B9B3 CONSTANT OL_BALL_SUM
CODE OLSEE
  .fast SEE-BALL r3-olmec-balls.fth rts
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
CODE OLHATCH \ A = which. CREATURE_MAKE takes a real object slot. Yellow balls have their own storage.
  sta WHO
  .rep 4
  lda BX+I
  sta OA0+I
  .end
  ldy WHO
  lda OLKINDS,y
  ldy #0
  jmp OLFAR
END-CODE
CODE OLBALLSTEP
  .fast STEP-YELLOW-BALLS r3-olmec-balls.fth rts
select_ball:
  ldx OLI
  rts
END-CODE

\ --- last: what the slams break
FAST-WORDS olmec-crash.fth
CODE OLCRASH
  .fast APPLY-SLAMS whole-olmec-impact.fth rts
impact_changed: lda #1
  rts
OL_SLAM_BOUNDS:
  ldx SN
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
  rts
OL_BREAK_CELL:
  .fast BREAK-CELL olmec-events.fth rts
slam_breakable:
  ldx CR
  jsr OLROWPTR
  ldy CC
  lda (QP),y
  tax
  lda OLBREAKS,x
  rts
slam_above:
  ldx CR
  dex
  jsr OLROWPTR
  ldy CC
  lda (QP),y
  rts
clear_cell: inc OLCUT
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
B9B7 CONSTANT OL_VISIBLE_ROWS
FAST-WORDS olmec-picture.fth
CODE OLLOOK \ 7210 .. 7215: anchor, picture, flags. A = 1 when the picture changes
  .fast PICTURE-OLMEC r3-olmec-picture.fth lda OL_HIT_RESULT
  rts
END-CODE
CODE OLCAMERA \ 7210 .. 7213 = where the view has to go while all are asleep
  .fast CAMERA olmec-state.fth lda #1
  rts
END-CODE
CODE OLASK \ A = OLFLAGS, 7210 = steps to shake. What happens once is told once
  .fast TAKE-SHAKE olmec-state.fth lda OLFLAGS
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
  lda OLNOISES
  beq none
  lda OLNOISE
  pha
  ldy #249             \ seven bytes, stopping when Y wraps
shift: lda OLNOISE+1-249,y
  sta OLNOISE-249,y
  iny
  bne shift
  dec OLNOISES
  pla
none: rts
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
  .fast BALL-CENTER olmec-state.fth lda OLTURN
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
CODE OL_CLEAR_ACTOR
  lda OLSP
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
  rts
END-CODE
CODE OL_INIT_STATE
  .fast INIT-ACTOR olmec-state.fth rts
END-CODE
CODE OL_INIT_BODY ( first-record -- )
  lda 0,x
  inx
  inx
  asl a
  asl a
  tay
  txa
  pha
  jsr OL_BODY_WRITE
  jsr OLMAPNEW
  pla
  tax
  rts
END-CODE
LIST: OL_START_LEVEL
  OL_CLEAR_ACTOR OL_INIT_STATE
  H_BLOCKCOUNT C@ DUP 10 + H_BLOCKCOUNT C! OL_INIT_BODY ;

CODE OLINIT
  jmp OL_START_LEVEL
END-CODE

\ --- the doors: bank 2 of the PRG-RAM at A000, and back
CODE OL_ENABLE_MIRROR
  .fast ENABLE-MAP-MIRROR r3-olmec-lava.fth rts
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
