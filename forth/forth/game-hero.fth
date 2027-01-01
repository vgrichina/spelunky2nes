\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-hero.fth: what happens around the hero in a step: camera, push blocks, webs; the rest is in game-rules.fth.
\ The rules are those of reference/world.js. Used by game.fth, with game-anim.fth and game-draw.fth.
\ All of it is in bank 21.
HEX HIDE
CODE CELLPTR \ A = column, Y = row, inside the level -> PTR into KIND. Keeps X
  sty $5205
  ldy COLS
  sty $5206
  clc
  adc $5205
  sta PTR
  lda $5206
  adc #>KIND
  sta PTR+1
  ldy #0
  rts
END-CODE
CODE CELLFLAGS \ A = column, Y = row -> A = flags of the kind; outside is solid. Keeps X
  cmp COLS
  bcs out
  cpy MOTION_ROWS
  bcs out
  jsr CELLPTR
  lda (PTR),y
  tay
  lda KIND_FLAGS,y
  rts
out: lda #1
  rts
END-CODE

\ --- camera, world.js camera() ---
CODE CAM_LOW
  .byte 128 0 96 0 64
END-CODE
CODE CAM_HIGH
  .byte 192 0 144 0 176
END-CODE
CODE CAM_OFFSET
  .byte 128 0 104 0
END-CODE
CODE CAM_SLACK
  .byte 32 0 24 0
END-CODE
CODE CAM_AXIS \ X = axis, Y = margins. LOGICX keeps the 320x240 window, TARGETX the picture within it.
  lda H_X,x
  sec
  sbc LOGICX,x
  sta TEMP
  lda H_X+1,x
  sbc LOGICX+1,x
  bmi low
  bne high
  lda TEMP
  cmp CAM_LOW,y
  bcc low
  cmp CAM_HIGH,y
  beq keep
  bcc keep
high: lda H_X,x
  sec
  sbc CAM_HIGH,y
  sta LOGICX,x
  lda H_X+1,x
  sbc #0
  sta LOGICX+1,x
  bpl most
low: lda H_X,x
  sec
  sbc CAM_LOW,y
  sta LOGICX,x
  lda H_X+1,x
  sbc #0
  sta LOGICX+1,x
  bpl most
  lda #0
  sta LOGICX,x
  sta LOGICX+1,x
  beq keep
most: lda MAXLX,x
  cmp LOGICX,x
  lda MAXLX+1,x
  sbc LOGICX+1,x
  bcs keep
  lda MAXLX,x
  sta LOGICX,x
  lda MAXLX+1,x
  sta LOGICX+1,x
keep: lda H_X,x        \ where the hero would be in the middle
  sec
  sbc CAM_OFFSET,x
  sta GX
  lda H_X+1,x
  sbc #0
  sta GX+1
  lda LOGICX,x         \ usual place: the middle of the window
  clc
  adc CAM_SLACK,x
  sta TARGETX,x
  lda LOGICX+1,x
  adc #0
  sta TARGETX+1,x
  lda LOGICX,x
  ora LOGICX+1,x
  bne notfirst
  lda GX+1             \ at the start of the level from 0 to there
  bmi zero
  bne done
  lda GX
  cmp TARGETX,x
  bcs done
  bcc middle
zero: lda #0
  sta TARGETX,x
  sta TARGETX+1,x
  rts
notfirst: lda LOGICX,x
  cmp MAXLX,x
  bne done
  lda LOGICX+1,x
  cmp MAXLX+1,x
  bne done
  lda TARGETX,x        \ at its end from there to MAXX
  cmp GX
  lda TARGETX+1,x
  sbc GX+1
  bcs done
  lda GX
  cmp MAXX,x
  lda GX+1
  sbc MAXX+1,x
  bcc middle
  lda MAXX,x
  sta TARGETX,x
  lda MAXX+1,x
  sta TARGETX+1,x
  rts
middle: lda GX
  sta TARGETX,x
  lda GX+1
  sta TARGETX+1,x
done: rts
END-CODE
CODE BIGGER \ A = signed difference; GTMP = max(GTMP, its size)
  bpl plus
  eor #$FF
  clc
  adc #1
plus: cmp GTMP
  bcc no
  sta GTMP
no: rts
END-CODE
CODE LOOK_AROUND \ Up or Down held for 31 steps on the ground or hanging: 4 pixels a step, as far as CAM_AXIS lets him. objects/oPlayer1.gml 655-669
  lda H_DEAD
  ora H_STUN
  bne same
  lda IN
  and #3
  bne stop
  lda IN
  and #$0C
  beq stop
  ldy H_STATE
  cpy #23
  beq may
  cpy #14
  bcs stop
  cpy #10
  bcc stop
may: ldy LOOKWAIT
  cpy #31
  bcs go
  inc LOOKWAIT
same: rts
stop: lda #0
  sta LOOKWAIT
  rts
go: and #4
  bne down
  lda LOGICY
  sec
  sbc #4
  sta LOGICY
  bcs same
  dec LOGICY+1
  bpl same
  lda #0
  beq set
down: lda LOGICY
  clc
  adc #4
  sta LOGICY
  bcc below
  inc LOGICY+1
below: lda MAXLY
  cmp LOGICY
  lda MAXLY+1
  sbc LOGICY+1
  bcs same
  lda MAXLY+1
  sta LOGICY+1
  lda MAXLY
  sta LOGICY
  rts
set: sta LOGICY
  sta LOGICY+1
  rts
END-CODE
SHOW
CODE CAMERA_MOVES \ the picture may move 4 pixels a step faster than the hero: at the edges the place jumps by 32
  stx XSAVE
  jsr LOOK_AROUND
  ldx #0
  ldy #0
  jsr CAM_AXIS
  ldx #2
  ldy #2
  lda HLEVEL
  cmp #16
  bne vertical
  ldy #4
vertical:
  jsr CAM_AXIS
  ldx XSAVE
  lda #0
  sta GTMP
  lda H_X
  sec
  sbc OLDHX
  jsr BIGGER
  lda H_Y
  sec
  sbc OLDHY
  jsr BIGGER
  lda GTMP
  clc
  adc #4
  cmp #17
  bcc ok
  lda #16
ok: ldy BLINK          \ revived by the ankh: the view goes to him at once in the original, here as fast as it can
  bmi slow
  cpy #31
  bcc slow
  lda #16
slow: sta CAMSTEP
  rts
END-CODE
CODE CAMERA \ in bank 124 with all it needs
  lda #$FC
  ldy #$8D
  jmp IG_FAR
END-CODE

HIDE
\ --- push blocks: hero.fth pushes them, they fall here ---
CODE CAVE_LOOK \ A = column, Y = row -> A = look of the empty cave there. Keeps X
  and #3
  sta GTMP
  tya
  and #3
  asl a
  asl a
  adc GTMP
  tay
  lda L_CAVE,y
  rts
END-CODE
CODE BLOCK_CELL \ X = 4 * block -> A = column, Y = row
  lda H_BLOCKS+2,x
  ldy H_BLOCKS+3,x
  jsr PIXEL_CELL
  pha
  lda H_BLOCKS,x
  ldy H_BLOCKS+1,x
  jsr PIXEL_CELL
  sta GTMP
  pla
  tay
  lda GTMP
  rts
END-CODE
CODE BLOCKS-START \ after HERO-INIT
  stx XSAVE
  ldy #0
loop: cpy H_BLOCKCOUNT
  bcs done
  sty GI
  tya
  asl a
  asl a
  tax
  lda H_BLOCKS,x
  sta BOLDX,y
  jsr BLOCK_CELL
  ldx GI
  sta BCOL,x
  pha
  tya
  sta BROW,x
  pla
  jsr CAVE_LOOK
  sta BUNDER,x
  lda #0
  sta BSTAT,x
  sta BFALL,x
  ldy GI
  iny
  cpy #32
  bcc loop
  sty H_BLOCKCOUNT
done: ldy H_BLOCKCOUNT
  sty LOOSE
  lda #0               \ no platform of the level before among those that come later
rest: cpy #32
  bcs all
  sta BFALL,y
  iny
  bne rest
all: ldx XSAVE
  rts
END-CODE
CODE UNREST \ a block moved: all look again whether they lie on something. Keeps X, Y
  txa
  pha
  ldx LOOSE            \ only loose blocks can have the rest bit set by their motion
  beq clear
  dex
l: lda BSTAT,x
  and #5
  sta BSTAT,x
  dex
  bpl l
clear: pla
  tax
  lda #1
  sta GRIDMOVED
  sta GMOVE
  rts
  .rep 9               \ keep the following block motion loops on their pages
  .byte 0
  .end
END-CODE
CODE FALLPX \ gameStepEvent.gml:243-250: add 0.6 before moving, in whole steps up to the new speed
  .byte 1 2 2 3 3 4 5 5 6 6 7 8 8 8 8
END-CODE
CODE UNDER_SOLID \ A = row; carry set if a solid cell of that row is under block X
  sta GTMP
  lda H_BLOCKS,x
  ldy H_BLOCKS+1,x
  jsr PIXEL_CELL
  sta TEMP
  ldy GTMP
  jsr CELLFLAGS
  lsr a
  bcs yes
  lda H_BLOCKS,x
  and #15
  beq yes              \ carry is already clear
  lda TEMP
  adc #1
  ldy GTMP
  jsr CELLFLAGS
  lsr a
yes: rts
END-CODE
CODE BLOCK_FALL \ X = 4 * block GI. GPX = pixels it falls in this step
  ldy GI
  lda BFALL,y
  tay
  lda FALLPX,y
  sta GPX
  sta GX                \ requested travel, before clipping against obstacles
  lda H_BLOCKS+2,x
  ldy H_BLOCKS+3,x
  jsr PIXEL_CELL
  tay
  iny
  tya                  \ off the grid it reaches into this row: in lava it may have sunk beside a wall
  jsr UNDER_SOLID
  bcs stays
  lda H_BLOCKS+2,x
  and #15
  beq blocks
  eor #$FF             \ 16 - it
  sec
  adc #16
  cmp GPX
  bcs blocks
  pha
  ldy GTMP
  iny
  tya
  jsr UNDER_SOLID
  pla
  bcc blocks
  sta GPX
  bcs blocks
stays: lda #0
  sta GPX
  rts
blocks: ldy #0         \ other blocks
next: cpy H_BLOCKCOUNT
  bcs done
  cpy GI
  beq skip
  sty GTMP
  tya
  asl a
  asl a
  tay
  lda H_BLOCKS,y
  sec
  sbc H_BLOCKS,x
  sta TEMP
  lda H_BLOCKS+1,y
  sbc H_BLOCKS+1,x
  beq right
  cmp #$FF
  bne back
  lda TEMP
  cmp #$F1
  bcc back
  bcs across
right: lda TEMP
  cmp #16
  bcs back
across: lda H_BLOCKS+2,y
  sec
  sbc H_BLOCKS+2,x
  sta TEMP
  lda H_BLOCKS+3,y
  sbc H_BLOCKS+3,x
  bne back             \ higher or far below
  lda TEMP
  sec
  sbc #16
  bcs below
  lda TEMP             \ inside each other cannot be, but world.js would stop it
  beq back
  lda #0
below: cmp GPX
  bcs back
  sta GPX
back: ldy GTMP
skip: iny
  bne next
done: rts
END-CODE
CODE ROCK_UNDER \ what may have lain on the idol's boulder looks again: it rolls on, or a bomb broke it
  lda BL_ON
  cmp ROCKWAS
  beq same
  sta ROCKWAS
  jmp UNREST
same: tax
  beq out
  lda LOOSE            \ the boulder's own blocks come after the loose ones
  asl a
  asl a
  tax
  lda H_BLOCKS,x
  sec
  sbc #64
  sta TEMP
  ldy LOOSE
  beq out
  dey
l: tya
  asl a
  asl a
  tax
  lda H_BLOCKS,x
  sec
  sbc TEMP
  bmi no               \ 128 wide, the low byte is enough
  lda BSTAT,y
  and #5
  sta BSTAT,y
no: dey
  bpl l
out: rts
END-CODE
CODE MOVE-BLOCKS
  stx XSAVE
  jsr ROCK_UNDER
  lda #0
  sta GI
  sta PUSHED
  sta OLDNOISE
  ldy LOOSE            \ first all that he pushed, as one of them may have carried an earlier one
  beq loop
  dey
p: tya
  asl a
  asl a
  tax
  lda H_BLOCKS,x
  cmp BOLDX,y
  beq same
  jsr UNREST
  lda #1
  sta PUSHED
same: dey
  bpl p
loop: ldy GI
  bpl n
rests: iny             \ it lies still, and nobody has pushed it: UNREST takes bit 1 away
n: cpy LOOSE
  bcs end
  lda BFALL,y          \ Bank 125 moves released ice before the hero.
  bmi rests
  lda BSTAT,y
  and #2
  bne rests
  sty GI
  tya
  asl a
  asl a
  tax
  lda #0
  sta GMOVE
  lda H_BLOCKS,x
  cmp BOLDX,y
  beq still
  sta BOLDX,y
  lda #1
  sta GMOVE
still: lda H_BLOCKS,x  \ only near the window: x - 16 to x + 336, y - 16 to y + 256
  sec
  sbc LOGICX
  sta TEMP
  lda H_BLOCKS+1,x
  sbc LOGICX+1
  sta GTMP
  lda TEMP
  clc
  adc #16
  tay
  lda GTMP
  adc #0
  beq inx1
  cmp #1
  bne next
  cpy #$60
  bcs next
inx1: lda H_BLOCKS+2,x
  sec
  sbc LOGICY
  sta TEMP
  lda H_BLOCKS+3,x
  sbc LOGICY+1
  sta GTMP
  lda TEMP
  clc
  adc #16
  tay
  lda GTMP
  adc #0
  beq iny1
  cmp #1
  bne next
  cpy #$10
  bcs next
iny1: lda AREA_NUMBER   \ on lava it floats: GB_FLOATS of game-beasts.fth
  cmp #3
  bcc dry
  lda #$C3
  ldy #$D2
  jsr IG_FAR
  bcs nolie
dry: jsr BLOCK_FALL
  ldy GI
  lda GPX
  beq lies
  cmp GX
  php
  clc
  adc H_BLOCKS+2,x
  sta H_BLOCKS+2,x
  bcc nocarry
  inc H_BLOCKS+3,x
nocarry: jsr UNREST
  plp
  bcc land
  lda BFALL,y
  cmp #14
  bcs fallen
  adc #1
  bcc fallen
next: inc GI
  jmp loop
end: ldx XSAVE
  rts
lies: lda GMOVE
  bne land
  lda BSTAT,y
  ora #2
  sta BSTAT,y
land: lda BFALL,y
  beq fallen
  lda #11
  sta OLDNOISE
nolie: lda #0
fallen: sta BFALL,y
  lda GMOVE            \ how it should be seen: 1 sprite
  bne show
  lda H_BLOCKS,x
  ora H_BLOCKS+2,x
  and #15
  beq show
  lda #1
show: sta GTMP
  lda BSTAT,y
  and #3
  sta BSTAT,y
  eor GTMP
  lsr a
  bcc next
  lda BSTAT,y
  ora #4
  sta BSTAT,y
  bne next
END-CODE
CODE CELL_CHANGE \ A = look, GX, GY -> kind look col row 1
  sta GTMP
  txa
  sec
  sbc #10
  tax
  lda #0
  sta 1,x
  sta 3,x
  sta 5,x
  sta 7,x
  sta 9,x
  lda #1
  sta 0,x
  lda GY
  sta 2,x
  tay
  lda GTMP
  sta 6,x
  lda GX
  sta 4,x
  jsr CELLPTR
  lda (PTR),y
  sta 8,x
  rts
END-CODE
CODE BLOCK-CHANGE ( -- kind look col row 1 | 0 ) \ next cell to change because of a block
  ldy #0
  lda QCOUNT           \ room for the queue; the rest comes a step later
  cmp #28
  bcs none
loop: cpy LOOSE
  bcs none
  lda BSTAT,y
  and #4
  bne found
  iny
  bne loop
none: lda #0
  dex
  dex
  sta 0,x
  sta 1,x
  rts
found: sty GI
  lda BSTAT,y
  eor #5
  sta BSTAT,y
  lsr a
  bcs leaves
  stx XSAVE
  tya
  asl a
  asl a
  tax
  jsr BLOCK_CELL
  ldx GI
  sta BCOL,x
  tya
  sta BROW,x
  lda BCOL,x
  jsr CELLPTR
  jsr LOOK_PTR
  lda (PTR),y
  sta BUNDER,x
  ldx XSAVE
  ldy GI
  lda L_PUSHBLOCK
  bne give
leaves: lda BUNDER,y
give: pha
  lda BCOL,y
  sta GX
  lda BROW,y
  sta GY
  pla
  jmp CELL_CHANGE
END-CODE
CODE WEB-CHANGE ( -- kind look col row 1 | 0 ) \ a web that the hero broke is still on the screen
  stx XSAVE
  ldx #0
loop: cpx H_WEBCOUNT
  bcs none
  lda H_WEBREC,x
  sta GX
  lda H_WEBREC+1,x
  sta GY
  tay
  lda GX
  jsr CELLPTR
  lda (PTR),y
  bne next
  jsr LOOK_PTR
  lda (PTR),y
  cmp L_WEB
  bne next
  lda GX
  ldy GY
  jsr CAVE_LOOK
  ldx XSAVE
  jmp CELL_CHANGE
next: inx
  inx
  inx
  bne loop
none: ldx XSAVE
  dex
  dex
  lda #0
  sta 0,x
  sta 1,x
  rts
  .rep 13              \ keeps the loops of SHOW-CREATURES inside their pages, 20-30 cycles a step
  .byte 0
  .end
END-CODE
DECIMAL
