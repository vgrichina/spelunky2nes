\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-hero.fth: what happens around the hero in a step: camera, push blocks, webs, spikes, exit.
\ The rules are those of reference/world.js. Used by game.fth, with game-anim.fth and game-draw.fth.
HEX
7AAC CONSTANT HEND     \ column, row of the exit
\ --- 7D10-7DFF ---
7D10 CONSTANT BSTAT    \ push blocks, 32 at most: 1 shown as a sprite, 2 lies on something, 4 its cell must be changed
7D30 CONSTANT BFALL    \ steps it has been falling, up to 14
7D50 CONSTANT BOLDX    \ low byte of x a step ago
7D70 CONSTANT BUNDER   \ look of the cell under it
7D90 CONSTANT BCOL     \ the cell it is part of while it lies still
7DB0 CONSTANT BROW
7DD0 CONSTANT ANIM     \ A_ number
7DD1 CONSTANT ANIMAT   \ place in it, 8.8
7DD3 CONSTANT ANIMSPEED \ a step, 8.8
7DD5 CONSTANT PREV1    \ states of the last two steps
7DD6 CONSTANT PREV2
7DD7 CONSTANT CLIMBWAIT
7DD8 CONSTANT CLIMBSIDE
7DD9 CONSTANT PUSHWAIT
7DDA CONSTANT IN       \ pad of this step, and what went down
7DDB CONSTANT NEWDOWN
7DDC CONSTANT OLDSTATE \ of the hero before the step
7DDD CONSTANT OLDVY    \ high byte
7DDE CONSTANT OLDHP
7DDF CONSTANT OLDHX    \ low bytes
7DE0 CONSTANT OLDHY
7DE1 CONSTANT FRAMENO
7DE2 CONSTANT MODE     \ 0 plays, 1 goes through the exit, 2 is dead
7DE3 CONSTANT MODETIME
7DE4 CONSTANT PAUSED
7DE5 CONSTANT LIFE     \ taken along to the next level
7DE6 CONSTANT SHOWNHP
7DE7 CONSTANT SHOWNPAUSE
7DE8 CONSTANT HUDLEN   \ letters for the NMI to write, 0 none
7DE9 CONSTANT HUDAT    \ PPU address
7DEB CONSTANT HUDBUF   \ 8
7DF3 CONSTANT PUSHED   \ a block was pushed in this step
7DF4 CONSTANT GRIDMOVED \ a block or web moved: the hero must look at the map again
7DF5 CONSTANT XSAVE
7DF6 CONSTANT GMOVE
E6 CONSTANT GX         \ zero page of the objects, which this ROM does not have yet
E8 CONSTANT GY
FD CONSTANT GI
FE CONSTANT GPX
FF CONSTANT GTMP

CODE CELLPTR \ A = column, Y = row, inside the level -> PTR into KIND. Keeps X
  sty $5205
  ldy #42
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
  cmp #42
  bcs out
  cpy #34
  bcs out
  jsr CELLPTR
  lda (PTR),y
  tay
  lda $C540,y
  rts
out: lda #1
  rts
END-CODE

\ --- camera, world.js camera() ---
CODE CAM_LOW
  .byte 128 0 96 0
END-CODE
CODE CAM_HIGH
  .byte 192 0 144 0
END-CODE
CODE CAM_OFFSET
  .byte 128 0 104 0
END-CODE
CODE CAM_SLACK
  .byte 32 0 24 0
END-CODE
CODE CAM_AXIS \ X = 0 or 2. LOGICX keeps the original's 320x240 window, TARGETX is our 256x207 picture in it
  lda H_X,x
  sec
  sbc LOGICX,x
  sta TEMP
  lda H_X+1,x
  sbc LOGICX+1,x
  bmi low
  bne high
  lda TEMP
  cmp CAM_LOW,x
  bcc low
  cmp CAM_HIGH,x
  beq keep
  bcc keep
high: lda H_X,x
  sec
  sbc CAM_HIGH,x
  sta LOGICX,x
  lda H_X+1,x
  sbc #0
  sta LOGICX+1,x
  bpl most
low: lda H_X,x
  sec
  sbc CAM_LOW,x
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
CODE CAMERA \ the picture may move 4 pixels a step faster than the hero: at the edges the place jumps by 32
  stx XSAVE
  ldx #0
  jsr CAM_AXIS
  ldx #2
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
ok: sta CAMSTEP
  rts
END-CODE

\ --- push blocks: hero.fth pushes them, they fall here ---
CODE CAVE_LOOK \ A = column, Y = row -> A = look of the empty cave there. Keeps X
  and #3
  sta GTMP
  tya
  and #3
  asl a
  asl a
  adc GTMP
  adc #L_CAVE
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
done: ldx XSAVE
  rts
END-CODE
CODE UNREST \ a block moved: all look again whether they lie on something. Keeps X, Y
  txa
  pha
  ldx #31
l: lda BSTAT,x
  and #5
  sta BSTAT,x
  dex
  bpl l
  pla
  tax
  lda #1
  sta GRIDMOVED
  sta GMOVE
  rts
END-CODE
CODE FALLPX \ round(speed / 256), at least 1, for the speeds 0, 154, 308 .. 2002, 2048
  .byte 1 1 1 2 2 3 4 4 5 5 6 7 7 8 8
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
  beq no
  lda TEMP
  adc #1
  ldy GTMP
  jsr CELLFLAGS
  lsr a
  rts
no: clc
yes: rts
END-CODE
CODE BLOCK_FALL \ X = 4 * block GI. GPX = pixels it falls in this step
  ldy GI
  lda BFALL,y
  tay
  lda FALLPX,y
  sta GPX
  lda H_BLOCKS+2,x
  ldy H_BLOCKS+3,x
  jsr PIXEL_CELL
  tay
  iny
  lda H_BLOCKS+2,x
  and #15
  beq even
  eor #$FF             \ 16 - it
  sec
  adc #16
  cmp GPX
  bcs blocks
  pha
  iny
  tya
  jsr UNDER_SOLID
  pla
  bcc blocks
  sta GPX
  bcs blocks
even: tya
  jsr UNDER_SOLID
  bcc blocks
  lda #0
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
CODE MOVE-BLOCKS
  stx XSAVE
  lda #0
  sta GI
  sta PUSHED
loop: ldy GI
  cpy H_BLOCKCOUNT
  bcc go
  ldx XSAVE
  rts
go: tya
  asl a
  asl a
  tax
  lda #0
  sta GMOVE
  lda H_BLOCKS,x
  cmp BOLDX,y
  beq still
  sta BOLDX,y
  jsr UNREST
  lda #1
  sta PUSHED
still: lda BSTAT,y
  and #2
  bne next
  lda H_BLOCKS,x       \ only near the window: x - 16 to x + 336, y - 16 to y + 256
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
iny1: jsr BLOCK_FALL
  ldy GI
  lda GPX
  beq lies
  clc
  adc H_BLOCKS+2,x
  sta H_BLOCKS+2,x
  bcc nocarry
  inc H_BLOCKS+3,x
nocarry: jsr UNREST
  lda BFALL,y
  cmp #14
  bcs fallen
  adc #1
  bcc fallen
next: inc GI
  jmp loop
lies: lda GMOVE
  bne nolie
  lda BSTAT,y
  ora #2
  sta BSTAT,y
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
loop: cpy H_BLOCKCOUNT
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
  lda PTR
  clc
  adc #$10
  sta PTR
  lda PTR+1
  adc #9
  sta PTR+1
  lda (PTR),y
  sta BUNDER,x
  ldx XSAVE
  ldy GI
  lda #L_PUSHBLOCK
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
  lda PTR
  clc
  adc #$10
  sta PTR
  lda PTR+1
  adc #9
  sta PTR+1
  lda (PTR),y
  cmp #L_WEB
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
END-CODE

\ --- spikes and the way out ---
CODE SPIKES? ( -- f ) \ falls into spikes
  dex
  dex
  lda #0
  sta 0,x
  sta 1,x
  lda H_DEAD
  bne no
  lda H_VY+1
  bmi no
  ora H_VY
  beq no
  lda H_STUN
  bne look
  lda H_FALL+1
  bne look
  lda H_FALL
  cmp #5
  bcc no
look: lda H_X          \ x-4 .. x+3, y-4 .. y+7
  sec
  sbc #4
  ldy H_X+1
  bcs a1
  dey
a1: jsr PIXEL_CELL
  sta GX
  lda H_X
  clc
  adc #3
  ldy H_X+1
  bcc a2
  iny
a2: jsr PIXEL_CELL
  sta GX+1
  lda H_Y
  sec
  sbc #4
  ldy H_Y+1
  bcs a3
  dey
a3: jsr PIXEL_CELL
  sta GY
  jsr row
  lda H_Y
  clc
  adc #7
  ldy H_Y+1
  bcc a4
  iny
a4: jsr PIXEL_CELL
  cmp GY
  beq no
  sta GY
row: lda GX
  ldy GY
  jsr CELLFLAGS
  and #16
  bne yes
  lda GX+1
  cmp GX
  beq no
  ldy GY
  jsr CELLFLAGS
  and #16
  beq no
yes: lda #1
  sta 0,x
no: rts
END-CODE
CODE IMPALED \ hurt(99) and he lies still
  lda H_HP
  sec
  sbc #99
  sta H_HP
  lda H_HP+1
  sbc #0
  sta H_HP+1
  lda #0
  sta H_VX
  sta H_VX+1
  sta H_VY
  sta H_VY+1
  sta H_DEAD+1
  sta H_STUN+1
  sta H_STIMER+1
  sta H_INVINCIBLE+1
  lda #1
  sta H_DEAD
  sta H_STUN
  lda #100
  sta H_STIMER
  lda #30
  sta H_INVINCIBLE
  rts
END-CODE
CODE EXIT_AXIS \ X = 0 or 2, A = cell. GX,x = its middle; carry set if the hero is not further than GPX
  sta GX,x
  lda #0
  sta GX+1,x
  .rep 4
  asl GX,x
  rol GX+1,x
  .end
  lda GX,x
  ora #8
  sta GX,x
  clc                  \ 0 <= hero + GPX - middle <= 2 * GPX
  lda H_X,x
  adc GPX
  sta TEMP
  lda H_X+1,x
  adc #0
  sta GTMP
  lda TEMP
  sec
  sbc GX,x
  sta TEMP
  lda GTMP
  sbc GX+1,x
  bne no
  asl GPX
  lda GPX
  cmp TEMP
  rts
no: clc
  rts
END-CODE
CODE LEAVES? ( -- f ) \ UP in front of the exit; he then stands in its middle
  dex
  dex
  lda #0
  sta 0,x
  sta 1,x
  lda H_DEAD
  bne no
  lda IN
  and NEWDOWN
  and #8
  beq no
  stx XSAVE
  ldx #0
  lda #8
  sta GPX
  lda HEND
  jsr EXIT_AXIS
  bcc no2
  ldx #2
  lda #10
  sta GPX
  lda HEND+1
  jsr EXIT_AXIS
  bcc no2
  ldx #3
l: lda GX,x
  sta H_X,x
  dex
  bpl l
  ldx XSAVE
  inc 0,x
  lda #0
  sta ANIMAT
  sta ANIMAT+1
  lda #1
  sta MODE
  lda #32              \ 16 pictures, half a picture a step
  sta MODETIME
  rts
no2: ldx XSAVE
no: rts
END-CODE

\ --- between steps ---
CODE REMEMBER \ before the hero's step
  lda H_STATE
  sta OLDSTATE
  lda H_VY+1
  sta OLDVY
  lda H_HP
  sta OLDHP
  lda H_X
  sta OLDHX
  lda H_Y
  sta OLDHY
  lda #0
  sta GRIDMOVED
  rts
END-CODE
CODE TAKE_PAD \ a short tap between two looks counts too
  lda IN
  eor #$FF
  pha
  lda PADPRESSED
  ora PAD
  sta IN
  pla
  and IN
  sta NEWDOWN
  rts
END-CODE
DECIMAL
