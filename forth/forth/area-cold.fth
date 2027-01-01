\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-cold.fth: bank 45, behind area-cells.fth: AREA_LEVEL, AREA_LATE are the doors of its AREA_CELLS, AREA_AFTER; the game calls ACOLDNEW, ACOLD. Springs, and the barrier with its emitter, levels 9-12. cold() in reference/area-ice.js.
HEX
14 CONSTANT SPRING_LIMIT  \ the Ice Caves can use the Temple's block snapshot RAM
6899 CONSTANT SPC      \ SPRING_LIMIT columns (0: gone)
68AD CONSTANT SPR      \ rows
68C1 CONSTANT SPT      \ steps to rest
68D5 CONSTANT RIDX     \ ready springs, by index into SPC
68E9 CONSTANT RXL      \ x - 5 of each ready spring
684C CONSTANT RIDER    \ the best overlapping slot for each ready spring, or FF
6800 CONSTANT SP_MIN   \ first visible spring column and row, at offsets 0 and 2
6804 CONSTANT SP_MAX   \ exclusive ends
67A4 CONSTANT EMC      \ the emitter; row 0: none, bit 7: broken, its four cells wait for room in the ring
67A5 CONSTANT EMR
67A6 CONSTANT SPN      \ how many springs
7F50 CONSTANT AOFF     \ area-king.fth
6799 CONSTANT AFMEN    \ how many cavemen are still in the ice
67A3 CONSTANT AFEPOCH  \ low byte of GRID_EPOCH when they were looked at last
28 CONSTANT RN
2C CONSTANT TXL        \ his left edge or his place
2D CONSTANT TXH
2E CONSTANT TYL        \ his upper edge
2F CONSTANT TYH
3A CONSTANT TW         \ his size
3B CONSTANT TH
36 CONSTANT GXL        \ what he is measured with: place, size
38 CONSTANT GYL
7190 CONSTANT IG_ORDER  \ items in creation order
71DA CONSTANT IG_COUNT
2A CONSTANT GW          \ $34 is AHERO
35 CONSTANT GH
CODE ACLASSOF \ A = 0 nothing, 1 creature, 2 thing, 3 damsel, 4 bullet or web, of slot X. Y = its type
  ldy OTYPE,x
  beq none
  cpy #MT_DAMSEL
  beq lady
  cpy #MT_BULLET
  beq shot
  cpy #MT_WEBBALL
  beq shot
  lda ATARGET,y
  and #2
  beq body
  lda OSTATUS,x        \ removed
  bmi none
  lda OFL,x            \ none: a creature that ended in this step, type $FF for MSWEEP. Or buried, a part of the background, or a creature's slot
  beq none
  and #$26
  bne none
  lda #2
  rts
body: lda ABOX,y
  beq out
  cpy #MT_GHOST
  beq none
  lda #1
out: rts
none: lda #0
  rts
lady: lda #3
  rts
shot: lda #4
  rts
END-CODE
CODE ABOXED \ X = slot, A = 2 to 4 from ACLASSOF: TXL, TYL, TW, TH = its box
  cmp #3
  beq lady
  bcs shot
  lda OHEIGHT,x
  sta TH
  cmp #$D              \ 13 and 14 high: 5 and 6
  bcc even
  cmp #$F
  bcs even
  sbc #1               \ and the borrow
even: lsr a
  sta MT
  lda OTYPE,x
  ldy #7
odd: cmp oddkinds,y
  beq is
  dey
  bpl odd
  bmi top
is: lda #0
  cpy #4
  bcc set
  lda #2
set: sta MT
top: lda OWIDTH,x
  and #$FE
  sta TW
  lsr a
  bpl place
lady: lda #8
  sta MT
  lda #12
  sta TW
  lda #16
  sta TH
  lda #6
  bne place
shot: lda OTYPE,x
  cmp #MT_BULLET
  bne web
  lda #1
  bne s1
web: lda #4
s1: sta MT
  asl a
  sta TW
  sta TH
  lsr a
place: sta MT2
  sec
  lda OXL,x
  sbc MT2
  sta TXL
  lda OXH,x
  sbc #0
  sta TXH
  sec
  lda OYL,x
  sbc MT
  sta TYL
  lda OYH,x
  sbc #0
  sta TYH
  rts
oddkinds: .byte $0C $1D $0B $37 $20 $1F $0D $1E
END-CODE
CODE AOVERY \ TYL, TH and GYL, GH: carry set, they share rows
  sec
  lda TYL
  sbc GYL
  tay
  lda TYH
  sbc GYL+1
  beq below
  cmp #$FF
  bne no
  tya                  \ above it by 256 - Y
  clc
  adc TH
  bcc no
  bne yes
no: clc
  rts
below: cpy GH
  bcs no
yes: sec
  rts
END-CODE
CODE AOVERX
  sec
  lda TXL
  sbc GXL
  tay
  lda TXH
  sbc GXL+1
  beq right
  cmp #$FF
  bne no
  tya
  clc
  adc TW
  bcc no
  bne yes
no: clc
  rts
right: cpy GW
  bcs no
yes: sec
  rts
END-CODE
CODE AAWAKE \ a thing that rests moves again: see area-magma.fth
  lda OSTATUS,x
  and #234
  ora #2
  sta OSTATUS,x
  rts
END-CODE
CODE AWITHIN \ GXL, GYL = a cell; A = pixels around the view: carry clear, it is there. x > view - A, x < view + 336 - A
  sta MT
  ldx #0
  ldy #0
  jsr axis
  bcs out
  ldx #2
  ldy #1
axis: clc
  lda GXL,x
  adc MT
  sta PX
  lda GXL+1,x
  adc #0
  sta PX+1
  sec
  lda PX
  sbc LOGICX,x
  sta PX
  lda PX+1
  sbc LOGICX+1,x
  bmi far
  sta PX+1
  ora PX
  beq far              \ just at the edge
  lda PX               \ less than 336, 256: for A = 16 to 320, 240 behind the view's start, for A = 8 to 328, 248
  cmp longs,y
  lda PX+1
  sbc #1
  rts
far: sec
out: rts
longs: .byte 80 0
END-CODE
CODE APIXELS \ GXL, GYL = 16 * CC, CR
  lda CC
  jsr TIMES16
  sta GXL
  sty GXL+1
  lda CR
  jsr TIMES16
  sta GYL
  sty GYL+1
  rts
END-CODE
CODE ACOLDS \ a new level: where they are
  ldx #1
  stx CR
row: ldy CR
  clc
  lda MROWLO,y
  adc #43
  sta MP
  lda MROWHI,y
  adc #0
  sta MP+1
  ldy #0
cell: lda (MP),y
  cmp #K_SPRING
  beq spring
  cmp #K_EMITTER
  bne next
  sty EMC
  lda CR
  sta EMR
next: iny
  cpy #42
  bcc cell
  inc CR
  lda CR
  cmp ROWS
  bcc row
  rts
spring: ldx SPN
  cpx #SPRING_LIMIT
  bcs next
  tya
  sta SPC,x
  lda CR
  sta SPR,x
  lda #0
  sta SPT,x
  inc SPN
  bne next
END-CODE
CODE AHIS \ TXL, TYL, TW, TH = the hero's box
  jsr AHEROBOX
  sec
  lda AHR,y            \ x + right edge - width + 1
  sbc AHW,y
  clc
  adc #1
  clc
  adc H_X
  sta TXL
  lda H_X+1
  adc #$FF
  sta TXH
  lda AHW,y
  sta TW
  lda AHH,y
  sta TH
  sec                  \ his lowest line is y + 7
  lda H_Y
  sbc AHH,y
  sta TYL
  lda H_Y+1
  sbc #0
  sta TYH
  clc
  lda TYL
  adc #8
  sta TYL
  bcc out
  inc TYH
out: rts
END-CODE
CODE ACLEAR_CELL \ remove the cell and restore the cave pattern at its coordinates
  lda #0
  jsr AEDIT
  lda CC
  and #3
  sta MT
  lda CR
  and #3
  asl a
  asl a
  ora MT
  tax
  lda ACAVE,x
  ldy #43
  sta (LISTP),y
  rts
END-CODE
CODE BARRIER_PLACE \ of the emitter
  lda EMR
  sta CR
  lda EMC
  sta CC
  jsr APLACED
  jmp APIXELS
END-CODE
CODE BARRIER_HOLDS \ carry set: too far from him to matter, or it still stands on something
  lda #8
  jsr AWITHIN
  bcs out
  ldx #0
  jmp ASTANDS
out: rts
END-CODE
CODE BARRIER_STRUCK \ carry set: a bullet or something fast hits the emitter. Else RN = how many are near, and the box is that of the barrier
  jsr APIXELS     \ ASTANDS has used its place
  lda #16
  sta GW
  sta GH
  lda #0               \ how many touch its three cells
  sta RN
  ldx #63
scan: ldy OTYPE,x
  beq next
  sec                  \ near at all? The widest is 16
  lda OXL,x
  sbc GXL
  tay
  lda OXH,x
  sbc GXL+1
  beq near
  cmp #$FF
  bne next
  cpy #$E8
  bcs near2
next: dex
  bpl scan
  bmi over
near: cpy #40
  bcs next
near2: jsr ACLASSOF
  cmp #2
  bcc next
  pha
  jsr ABOXED
  jsr AOVERX
  pla
  bcc next
  inc RN
  cmp #4
  bcs hits             \ a bullet; a web does not break it
  lda OVXH,x
  ldy OVXL,x
  jsr fast
  bcs strikes
  lda OVYH,x
  ldy OVYL,x
  jsr fast
  bcc next
strikes: jsr AOVERY
  bcc next
  rts
hits: lda OTYPE,x
  cmp #MT_BULLET
  beq strikes
  bne next
fast: cmp #0           \ A, Y = speed: carry set, more than 2 pixels a step
  bmi back
  cmp #2
  bne f1
  cpy #1
f1: rts
back: cmp #$FE
  bcc f2
  clc
  rts
f2: sec
  rts
over: clc              \ the barrier: 9 wide, 48 high
  lda GXL
  adc #3
  sta GXL
  bcc o1
  inc GXL+1
  clc
o1: lda GYL
  adc #16
  sta GYL
  bcc o2
  inc GYL+1
o2: lda #9
  sta GW
  lda #48
  sta GH
  clc
  rts
END-CODE
CODE BARRIER_AT_HIM \ carry set: he is in it
  jsr AHIS
  jsr AOVERX
  bcc out
  jmp AOVERY
out: rts
END-CODE
CODE BARRIER_THROWS_HIM
  sec                  \ to the side of the emitter where he is
  lda GXL
  sbc #3
  sta MT
  lda GXL+1
  sbc #0
  sta MT2
  lda H_X
  cmp MT
  lda H_X+1
  sbc MT2
  lda #6
  bcs bites
  lda #$FA
bites: sta H_VX+1
  lda #0
  sta H_VX
  sta H_VY
  sta H_INVINCIBLE+1
  lda #$FE
  sta H_VY+1
  lda #30
  sta H_INVINCIBLE
  rts
END-CODE
CODE BARRIER_THINGS \ it throws things and creatures; a bullet or web ends here
  lda RN
  beq out
  ldx #0
each: jsr ACLASSOF
  cmp #2
  bcc no
  pha
  jsr ABOXED
  jsr AOVERX
  bcc p
  jsr AOVERY
p: pla
  bcc no
  cmp #4
  beq gone
  jsr thrown
no: inx
  cpx #64
  bcc each
out: rts
gone: lda OTYPE,x
  cmp #MT_BULLET
  bne web
  lda #8
  sta OLDNOISE
  lda #34              \ oSmokePuff
  ldy #0
  jsr AFX_AT
web: lda #$FF          \ a bullet or web ends here
  sta OTYPE,x
  lda #1
  sta MGONE
  bne no
thrown: lda OTYPE,x
  cmp #$E8             \ a bomb
  bne t1
  lda #5
  jsr MROLLN
  clc
  adc #4
  sta MTIME,x
  lda #0
  sta OTIMERH,x
t1: lda #3             \ always to the left
  jsr MROLLN
  eor #$FF
  sec
  sbc #3
  sta OVXH,x
  lda #0
  sta OVXL,x
  sta OVYL,x
  lda #$FE
  sta OVYH,x
  jsr AAWAKE
  cpx MHOLDS
  bne t2
  lda #$FF
  sta MHOLDS
  sta MHOLDS+1
t2: rts
END-CODE
CODE BARRIER_CLEARS
  lda QCOUNT     \ four cells at once, when there is room
  cmp #21
  bcs full
  lda EMR
  and #$7F
  sta CR
  lda EMC
  sta CC
  lda #4
  sta RN
clears: jsr APLACED
  cmp #K_EMITTER
  beq clear
  cmp #K_BARRIER       \ a part of the barrier can be behind a brick, that stays
  bne stays
clear: jsr ACLEAR_CELL
stays: inc CR
  dec RN
  bne clears
  lda #0
  sta EMR
full: rts
END-CODE
CODE ABARRIER \ the emitter and what is below it. The rule: forth/stitch/barrier.fth
  .fast BARRIER barrier.fth rts
END-CODE
CODE ANEARS \ TXL = x of the one in slot X (X stays): carry set, less than 6 from a ready spring: MROW = which one of the list, GYL = its y + 12. Y = RN, or MROW to look for the next: two can stand in one column
  dey
  bmi none
loop: sec
  lda TXL
  sbc RXL,y
  cmp #11
  bcc maybe
again: dey
  bpl loop
none: clc
  rts
maybe: sty MROW
  sta MT               \ x - 5 + MT = TXL: the high bytes too?
  ldx RIDX,y
  lda SPT,x
  bne other
  lda SPC,x
  lsr a
  lsr a
  lsr a
  lsr a
  sta MT2
  lda SPC,x
  asl a
  asl a
  asl a
  asl a
  sec
  sbc #5
  bcs m1
  dec MT2
m1: clc
  adc MT
  lda MT2
  adc #0
  cmp TXH
  bne other
  lda SPR,x
  jsr TIMES16
  ora #12
  sta GYL
  sty GYL+1
  ldx MSX
  sec
  rts
other: ldx MSX
  ldy MROW
  jmp again
END-CODE
CODE AHIM \ the hero on a ready spring: 16 a step upwards
  lda H_STATE
  cmp #14
  bcs out
  stx MSX
  jsr AHIS
  sec
  lda H_X
  sbc #8
  sta TXL
  lda H_X+1
  sbc #0
  sta TXH
  ldy RN
more: jsr ANEARS
  bcc out
  jsr AOVERY
  ldy MROW
  bcc more
  sec
  lda H_Y
  sbc #16
  sta H_Y
  bcs h1
  dec H_Y+1
h1: lda #0
  sta H_VY
  lda #$F0
  sta H_VY+1
  sta MOBVY            \ not a blow, see AFTER-CREATURES
  lda #37              \ sndBoing
  sta OLDNOISE
  ldy MROW         \ this one rests for 10 steps
  ldx RIDX,y
  lda #10
  sta SPT,x
out: rts
END-CODE
CODE ASPRING_BOX \ X = rider, MCOL = its class; carry set if it overlaps the spring vertically
  lda MCOL
  cmp #1
  bne thing
  lda OTYPE,x
  cmp #MT_BAT
  beq out
  cmp #AT_UFO
  beq out
  tay
  lda ABOX,y
  bpl c1
  jsr ALOWER
c1: tay
  sec                  \ upper edge: 16 - FY
  lda #16
  sbc FY,y
  clc
  adc OYL,x
  sta TYL
  lda OYH,x
  adc #0
  sta TYH
  lda FH,y
  clc
  adc #1
  sta TH
  jmp AOVERY
thing: cpx MHOLDS
  beq out
  lda MCOL
  jsr ABOXED
  jmp AOVERY
out: clc
  rts
END-CODE
CODE ATHROWN \ X = the chosen rider, MROW = index of its spring in RIDX
  jsr ACLASSOF
  sta MCOL
  cmp #1
  bne item
  lda #16
  bne shift
item: lda #24
shift: sta MT2
  sec
  lda OYL,x
  sbc MT2
  sta OYL,x
  bcs t1
  dec OYH,x
t1: lda #0
  sta OVYL,x
  lda #$F8
  sta OVYH,x
  lda MCOL
  cmp #2
  beq wakes
  ldy OFACE,x          \ creatures and the damsel: 1 more to where they look
  bne right
  dec OVXH,x
  jmp faced
right: inc OVXH,x
faced: lda OSTATUS,x
  ora #2
  sta OSTATUS,x
  bne rest
wakes: jsr AAWAKE
rest: lda #37
  sta OLDNOISE
  stx MSX
  ldy MROW
  ldx RIDX,y
  lda #10
  sta SPT,x
  ldx MSX
  rts
END-CODE
CODE AITSX \ TXL = x of the one in slot X, MCOL = its class; things: 8 to the right
  sec
  lda OXL,x
  sta TXL
  lda OXH,x
  sta TXH
  ldy MCOL
  dey
  beq left
  lda TXL
  sbc #8
  sta TXL
  bcs left
  dec TXH
left: rts
  .rep 16              \ keep the spring's slot and column loops on the same page
  .byte 0
  .end
END-CODE
CODE AEARLIER_RIDER \ equal source type: carry clear if X came before the rider in entry Y
  stx MT2
  lda RIDER,y
  sta MT
  ldy #0
  lda MCOL
  cmp #2
  bne creature
item: cpy IG_COUNT
  bcs keep
  lda IG_ORDER,y
  cmp MT
  beq keep
  cmp MT2
  beq replace
  iny
  bne item
creature: cpy MCOUNT
  bcs keep
  lda MORDER,y
  cmp MT
  beq keep
  cmp MT2
  beq replace
  iny
  bne creature
keep: sec
  rts
replace: clc
  rts
END-CODE
CODE ASPRINGS
  lda #0
  sta RN
  sta TI
  lda SPN
  bne limits
  rts
limits: ldx #2
axis: lda LOGICX+1,x
  .rep 4
  asl a
  .end
  sta SP_MIN,x
  lda LOGICX,x
  .rep 4
  lsr a
  .end
  ora SP_MIN,x
  sta SP_MIN,x
  lda LOGICX,x
  and #15
  cmp #1               \ a fractional scroll brings in another spring column or row
  lda SP_MIN,x
  adc span,x
  sta SP_MAX,x
  dex
  dex
  bpl axis
each: ldx TI
  lda SPC,x
  beq next
  cmp SP_MIN
  bcc next
  cmp SP_MAX
  bcs next
  sta CC
  lda SPR,x
  cmp SP_MIN+2
  bcc next
  cmp SP_MAX+2
  bcs next
  sta CR               \ out of view it rests
  lda SPT,x
  beq zero
  dec SPT,x
zero: jsr APLACED
  cmp #K_SPRING
  beq still
  ldx TI
  lda #0
  sta SPC,x
  beq next
still: ldx #4
  jsr ASTANDS
  bcs stands
  lda QCOUNT           \ its floor is gone
  cmp #24
  bcs next
  jsr ACLEAR_CELL
  ldx TI
  lda #0
  sta SPC,x
  beq next
stands: ldx TI
  lda SPT,x
  bne next
  ldy RN
  txa
  sta RIDX,y
  lda #$FF
  sta RIDER,y
  lda SPC,x
  asl a
  asl a
  asl a
  asl a
  sec
  sbc #5
  sta RXL,y
  inc RN
next: inc TI
  lda TI
  cmp SPN
  bcc each
  lda RN
  bne some
out: rts
some: lda #4
  sta GH
  jsr AHIM
  ldx #0
slot: lda OTYPE,x
  beq no
  ldy RN               \ in the columns of a ready spring at all? Low bytes only; a thing's place is 8 further right
quick: lda OXL,x
  sec
  sbc RXL-1,y
  cmp #19
  bcc maybe
  dey
  bne quick
  beq no
maybe: jsr ACLASSOF
  cmp #0
  beq no
  cmp #4
  beq no
  sta MCOL             \ 1 creature, 2 thing, 3 damsel
  stx MSX
  ldy RN
more: tya
  pha
  jsr AITSX            \ ATHROWN uses its place
  pla
  tay
  jsr ANEARS
  bcc no
  jsr ASPRING_BOX
  ldy MROW
  bcc more
  lda RIDER,y
  bmi save
  tax
  lda OTYPE,x
  tay
  lda ASPRING_RANK,y
  sta MT
  ldx MSX
  lda OTYPE,x
  tay
  lda ASPRING_RANK,y
  cmp MT
  beq equal
  ldy MROW
  bcs more
  bcc save
equal: ldy MROW
  jsr AEARLIER_RIDER
  ldy MROW
  bcs more
save: txa
  sta RIDER,y
  bpl more
no: inx
  cpx #64
  bcc slot
  lda RN
launch: tay
  dey
  bmi done
  ldx RIDER,y
  bmi next_rider
  sty MROW
  jsr ATHROWN
  ldy MROW
next_rider: tya
  bpl launch
done: rts
span: .byte 20 0 15
END-CODE
CODE ATHAW \ cavemen in the ice: when the cell goes, he is there, stunned for 200 steps. In the ice caves no other cavemen live, and those feel no blast, ray, wave or thing: MBLOW, area-ufo.fth
  lda AFMEN
  beq out
  lda GRID_EPOCH       \ no cell has changed
  cmp AFEPOCH
  bne look
out: rts
look: sta AFEPOCH
  lda #<THINGS
  sta LISTP
  lda #>THINGS
  sta LISTP+1
loop: ldy #0
  lda (LISTP),y
  beq out
  cmp #T_FROZEN
  bne next
  iny
  lda (LISTP),y
  sta CC
  iny
  lda (LISTP),y
  sta CR
  jsr APLACED
  cmp #K_ICE
  beq next
  ldx #63
free: lda OTYPE,x
  beq found
  dex
  bpl free
  dec AFEPOCH          \ no room: again in the next step
  rts
next: clc
  lda LISTP
  adc #4
  sta LISTP
  bcc loop
  inc LISTP+1
  bne loop
found:                 \ A = 0
  .rep 24
  sta OTYPE+I*64,x
  .end
  tay
  lda #HIDDEN          \ he is no more in the list: nothing is hidden in cell 0, 0
  sta (LISTP),y
  tya
  iny
  sta (LISTP),y
  iny
  sta (LISTP),y
  jsr APIXELS
  lda GXL
  sta OXL,x
  lda GXL+1
  sta OXH,x
  lda GYL
  sta OYL,x
  lda GYL+1
  sta OYH,x
  lda #MT_CAVEMAN
  sta OTYPE,x
  lda #$0A
  sta OFL,x
  lda #3
  sta OHP,x
  lda #1
  sta OFACE,x
  lda #2
  sta OSTATUS,x
  sta OVXH,x           \ 2.5
  lda #$80
  sta OVXL,x
  lda #$FF
  sta OSOURCE,x
  lda #98
  sta MSTAT,x
  lda #200
  sta MTIME,x
  txa
  ldy MCOUNT
  sta MORDER,y
  inc MCOUNT
  lda #1
  sta MDIRTY
  dec AFMEN
  jmp next
END-CODE
CODE ATHAWS \ early in a step, a door for the game. X stays
  txa
  pha
  jsr ATHAW
  pla
  tax
  rts
END-CODE
CODE ACOLDNEW \ a new level of the ice caves, after its map: a door of its own for the game, that has other code for its cells. X stays
  txa
  pha
  jsr ACOLDS
  lda GRID_EPOCH
  sta AFEPOCH
  ldx #0               \ how many cavemen are in the ice
  lda #<THINGS
  sta LISTP
  lda #>THINGS
  sta LISTP+1
  ldy #0
men: lda (LISTP),y
  beq counted
  cmp #T_FROZEN
  bne m1
  inx
m1: clc
  lda LISTP
  adc #4
  sta LISTP
  bcc men
  inc LISTP+1
  bne men
counted: stx AFMEN
  pla
  tax
  rts
END-CODE
CODE ASPRING_DRAW     \ give the queue a picture change without a collision change
  ldx #0
  cpx SPN
  bcc each
  rts
each: lda SPC,x
  beq next
  sta CC
  lda SPR,x
  sta CR
  jsr APLACED
  cmp #K_SPRING
  bne next
  jsr ACOVERED       \ the cell, cover and queue helpers keep X
  ldy SPT,x
  lda ASPRING_LOOKS,y
  cmp MT
  beq next
  ldy COVER
  bmi visible
  sta ABUNDER,y
  bpl next
visible: pha
  lda QCOUNT
  cmp #32
  bcs full
  pla
  ldy #43
  sta (LISTP),y
  lda CC
  jsr AQUEUE_CELL
next: inx
  cpx SPN
  bcc each
  rts
full: pla
  rts
END-CODE
CODE ACOLD \ behind the creatures' turn, also a door for the game. X stays
  txa
  pha
  jsr MCOMES
  jsr ABARRIER
  jsr ASPRINGS
  jsr ASPRING_DRAW
  jsr MGOES
  pla
  tax
  rts
END-CODE
CODE AREA_LEVEL \ a new level
  jsr AREA_CELLS
  lda AREA_NUMBER
  cmp #2
  bne out
  jmp ACOLDNEW
out: rts
END-CODE
CODE AREA_LATE \ behind the creatures' turn. X stays
  lda AREA_NUMBER
  cmp #2
  bne warm
  jsr ACOLD
  jmp AREA_AFTER
warm: cmp #1           \ levels 5-8: nothing has changed and no list waits? Most steps
  bne out
  lda QCOUNT
  cmp #26
  bcs work
  lda AQCOUNT
  ora SCANR
  bne work
  lda ASEEN
  cmp QTAIL
  beq out
work: jmp AREA_AFTER   \ runs before the game builds the sprite list
out: rts
END-CODE
DECIMAL
