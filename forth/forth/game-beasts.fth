\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-beasts.fth: the creatures of levels 5-15 in the game, PRG bank 67: their pictures and their place in a step. What they do is in
\ banks 40-52, forth/forth/area-*.fth. The tables and all names of the game are made by compiler/area-beasts.js. All is called through IG_FAR.
HEX
702E CONSTANT GB_FLY   \ MFLY and MGONE of mobs.fth
7025 CONSTANT GB_LEFT
7018 CONSTANT GB_EPOCH \ MEPOCH
7F6C CONSTANT GB_BODY
7F37 CONSTANT GB_FLUNG \ AFLUNG of area-monkey.fth
7F4B CONSTANT GB_REC1  \ AR1 and AR2 of area-more.fth
7F5B CONSTANT GB_REC2
35 CONSTANT GB_SHOT    \ MOWN of mobs-big.fth: the bullet's slot, MBULLET has put it there
E6 CONSTANT GX
FD CONSTANT GI        \ of game-base.fth
67FD CONSTANT EXIT2_C   \ the second way out, the gold door or that of the black market: column, row
67FE CONSTANT EXIT2_R
67FF CONSTANT EXIT2_V   \ 0 none, else the bit that it sets in GEN_STATE: 8 to the City of Gold, 2 to the market, 4 in the open moai. Bit 7: still closed
FF CONSTANT GB_NOBODY  \ in OFRAME of one that spikes or lava killed: nobody gets the kill, area-base.fth
7F0D CONSTANT GB_SECOND \ Olmec's background in level 16 (BG_RECORD_TILES), here levels 5-8, 6 bytes: x, y, frame, side; the mega mouth's second picture
67BC CONSTANT GB_AYB   \ AYB of area-ice.fth: bit 3 the yeti is dead, bit 2 he has been counted
CODE GB_COUNT \ X = creature slot, A = kind index in XCOUNTS. Most counts come through here once on death.
  sta GTMP
  lda #$FC
  ldy #$AB
  jmp IG_FAR
END-CODE
CODE GB_BLEEDS \ A = $80 + drops of blood, + $40 from the middle of a wide one: FX_SPILL in bank 123. X stays
  sta GTMP
  lda #$FB
  ldy #$AE
  jmp IG_FAR
END-CODE
CODE GB_SPILL \ A = GB_KIND of the creature that is gone from slot X: bits 0-4 whose kill, 31 = nobody's, or counted when it died; bits 5-7 its blood
  pha
  .rep 5
  lsr a
  .end
  tay
  lda drops,y
  beq dry
  jsr GB_BLEEDS
dry: pla
  and #31
  cmp #31
  beq gone
  jmp GB_COUNT
gone: inc ITEM_EPOCH
  rts
drops: .byte 0 $81 $83 $84 0 $C1 $C3 $C4
END-CODE
CODE GB_LANDS \ Y = the new list of the creature in slot X, goes into CPIC, A and Y. FX_LANDS: a drop where a yeti or a hawkman first comes down
  sty GTMP
  cpy #75            \ FX_LANDS has other cases for the mines lists
  bcc lands
  lda CPIC,x         \ for area lists only the airborne poses can shed a drop
  cmp #FX_FLIES
  beq lands
  cmp #FX_FLIES+1
  bne picture
lands: lda #$FB
  ldy #$AB
  jsr IG_FAR
  ldy GTMP
picture: tya
  sta CPIC,x
  rts
END-CODE
CODE GB_RECORD \ Y = the record of area-more.fth of the creature in slot X
  lda OEXTRA,x
  .rep 4
  lsr a
  .end
  tay
  rts
END-CODE
CODE GB_FAST \ A = steps of the next picture. A hawkman who runs at him shows each for half as long, until he is hit: oHawkman.gml 170, 277, 296, 320
  sta CWAIT,x
  lda OTYPE,x
  cmp #GB_HAWK
  bne no
  jsr GB_RECORD       \ his record
  lda GB_REC2,y        \ AR2 of area-hawk.fth
  and #4
  beq no
  lsr CWAIT,x
  bne no
  inc CWAIT,x
no: rts
END-CODE
7F6D CONSTANT GB_PIC_INDEX
7F6E CONSTANT GB_PIC_PAGE
7F6F CONSTANT GB_PIC_LIST
7F70 CONSTANT T0

CODE GB_PIC_VALUE \ A selects the table. GB_PIC_INDEX selects the byte.
  ora GB_PIC_PAGE
  tay
  lda low,y
  sta PTR
  lda high,y
  sta PTR+1
  ldy GB_PIC_INDEX
  lda (PTR),y
  rts
low:
  .byte <GB_MARK-85 <GB_MARK-85 <GB_MARK-85 <GB_MARK_4-85
  .byte <GB_LIST-85 <GB_LIST-85 <GB_LIST-85 <GB_LIST_4-85
  .byte <GB_LENGTH_1-75 <GB_LENGTH_2-75 <GB_LENGTH_3-75 <GB_LENGTH_4-75
  .byte <GB_NEXT_1-75 <GB_NEXT_2-75 <GB_NEXT_3-75 <GB_NEXT_4-75
  .byte <GB_START_1-75 <GB_START_2-75 <GB_START_3-75 <GB_START_4-75
  .byte <GB_FRAMES_1 <GB_FRAMES_2 <GB_FRAMES_3 <GB_FRAMES_4
  .byte <GB_STEPS_1 <GB_STEPS_2 <GB_STEPS_3 <GB_STEPS_4
  .byte <GB_TURNS_1-75 <GB_TURNS_2-75 <GB_TURNS_3-75 <GB_TURNS_4-75
high:
  .byte >GB_MARK-85 >GB_MARK-85 >GB_MARK-85 >GB_MARK_4-85
  .byte >GB_LIST-85 >GB_LIST-85 >GB_LIST-85 >GB_LIST_4-85
  .byte >GB_LENGTH_1-75 >GB_LENGTH_2-75 >GB_LENGTH_3-75 >GB_LENGTH_4-75
  .byte >GB_NEXT_1-75 >GB_NEXT_2-75 >GB_NEXT_3-75 >GB_NEXT_4-75
  .byte >GB_START_1-75 >GB_START_2-75 >GB_START_3-75 >GB_START_4-75
  .byte >GB_FRAMES_1 >GB_FRAMES_2 >GB_FRAMES_3 >GB_FRAMES_4
  .byte >GB_STEPS_1 >GB_STEPS_2 >GB_STEPS_3 >GB_STEPS_4
  .byte >GB_TURNS_1-75 >GB_TURNS_2-75 >GB_TURNS_3-75 >GB_TURNS_4-75
END-CODE

CODE GB_PIC_DEATH
  ldy GB_PIC_PAGE
  lda lists,y
  rts
lists: .byte GB_DIES_1 GB_DIES_2 GB_DIES_3 GB_DIES_4
END-CODE

CODE GB_PICTURE_STEP
  lda AREA_NUMBER
  sec
  sbc #1
  cmp #4
  bcc chosen
  lda #2
chosen: sta GB_PIC_PAGE
  .fast BEAST-PICTURE r3-game-beast-picture.fth rts
turn_right: sec
  rts
stand_left: clc
  rts
END-CODE
CODE GB_TRAPPIC \ the man trap: its own count of pictures, two steps each, and lists by who is eaten
  lda CPIC,x
  ora OHP,x
  bne known
  jmp GB_PICTURE_STEP
known: jsr GB_RECORD    \ its record
  lda OEXTRA,x
  and #15
  cmp #1
  bne list
  lda GB_REC2,y
  and #$18
  clc
  beq hero
  lsr a
  lsr a
  lsr a
  adc #2
  adc #1
  bne list
hero: lda HHERO         \ 0 he, 1 the damsel, 2 the tunnel man: lists 1, 4 and 7
  asl a
  adc HHERO
  adc #1
list: clc
  adc #GB_MANTRAP
  sta CPIC,x
  lda GB_REC1,y
  lsr a
  ldy CPIC,x
turn: cmp GB_LENGTH_1-75,y
  bcc at
  sbc GB_LENGTH_1-75,y
  bcs turn
at: adc GB_START_1-75,y
  tay
  lda GB_FRAMES_1,y
  sta OFRAME,x
  lda OFACE,x
  cmp #1
  rts
END-CODE
CODE GB_JAWS \ the mega mouth is two pictures: OFRAME, and what PUT_BEAST of game-draw.fth finds in GB_SECOND: place, frame, side. While it turns there is only the second
  jsr GB_PICTURE_STEP
  lda OYL,x
  sta GB_SECOND+2
  lda OYH,x
  sta GB_SECOND+3
  lda CPIC,x
  sec
  sbc #GB_MOUTHS
  cmp #2
  bcs turns
  tay
  txa
  pha
  lda OHP,x
  ldx #0
  cmp #20
  bcs life
  inx
  cmp #10
  bcs life
  inx
life: cpy #0
  beq body
  inx
  inx
  inx
body: lda GB_BODIES,x
  sta GB_SECOND+4
  pla
  tax
  lda #0
  sta GB_SECOND+5
  lda places,y
  jmp sums
turns: lda OFRAME,x
  cmp #$FF
  beq known
  sta GB_SECOND+4
  lda #$FF
  sta OFRAME,x
known: lda #0
  sta GB_SECOND+5
  tay
  lda #31
sums: clc
  bmi left
  adc OXL,x
  sta GB_SECOND
  lda OXH,x
  adc #0
  jmp high
left: adc OXL,x
  sta GB_SECOND
  lda OXH,x
  adc #$FF
high: sta GB_SECOND+1
  cpy #1               \ carry set: it looks to the right
  rts
places: .byte 40 $E8
END-CODE
CODE GB_PICTURE
  lda AREA_NUMBER
  cmp #1
  bne regular
  lda OTYPE,x
  cmp #87
  beq trap
  cmp #93
  beq jaws
regular: jmp GB_PICTURE_STEP
trap: jmp GB_TRAPPIC
jaws: jmp GB_JAWS
END-CODE
CODE GB_WOKEN \ X = slot of one that was made in this step: a mark in CPIC, it may be killed before it has a picture
  ldy OTYPE,x
  lda AREA_NUMBER
  cmp #4
  bne regular
  lda GB_MARK_4-85,y
  jmp mark
regular:
  lda GB_MARK-85,y
mark:
  sta CPIC,x
  lda #0
  sta CWAIT,x
  sta OFRAME,x
  rts
END-CODE
CODE GB_GONE_A \ X = slot without a creature that had the list GTMP: it counts, and the items' code lists what it left
  ldy GTMP
  lda GB_KIND_A-75,y
  jmp GB_SPILL
END-CODE
CODE GB_GONE
  ldy AREA_NUMBER
  cpy #4
  beq a4
  dey
  beq a1
  dey
  beq a2
  jmp GB_GONE_3
a1: jmp GB_GONE_1
a2: jmp GB_GONE_2
a4: jmp GB_GONE_4
END-CODE
6799 CONSTANT AFMEN   \ cavemen in the ice, area-cold.fth
67A3 CONSTANT AFEPOCH
CODE GB_AREA_NEW
  lda #$A8
  ldy #$F3
  jmp IG_FAR
END-CODE
CODE GB_NEWONES \ before MOBS-NEW and MOBS-STEP
  .fast NEW-ONES gameb-beasts.fth rts
END-CODE
CODE GB_THAW
  lda #$AD            \ ATHAWS
  ldy #$E4
  jmp IG_FAR
END-CODE
CODE GB_BEFORE \ early in a step, when all cells of the last one are changed
  .fast BEFORE-MOTION gameb-beasts.fth rts
END-CODE
\ The ice caves have no floor. Creatures and push blocks that have left the room are gone and nobody's kill (oEnemy.gml and oPushBlock.gml,
\ event 7_0). Things and the damsel stay where they are, as in the original: under the picture, asleep.
CODE GB_FALLEN \ X does not stay
  lda ROWS
  cmp #38
  beq ice
  rts
ice: ldy IG_CREATURES
  beq blocks
  dey
loop: ldx IG_CORDER,y
  lda OYH,x
  cmp #2               \ y = 608
  bne next
  lda OYL,x
  cmp #$60
  bcc next
  cpx HELD
  beq next
  lda OTYPE,x
  cmp #GB_LADY
  beq next
  cmp #$E3         \ he, looks and bullets are no oEnemy; $FF has gone already
  beq next
  cmp #$E4
  beq next
  cmp #$E6
  bcs next
  lda #$FF             \ as MREMOVE
  sta OTYPE,x
  lda #0
  sta OFL,x
  lda #32              \ a picture that GONE of game-gone.fth does not count
  sta OANIM,x
  sta GB_LEFT
  lda #GB_NOBODY
  sta OFRAME,x
next: dey
  bpl loop
blocks: ldx #0
b: txa
  lsr a
  lsr a
  cmp LOOSE
  bcs end
  lda H_BLOCKS+3,x
  cmp #2
  bne n
  lda H_BLOCKS+2,x
  cmp #$60
  bcs out
n: inx
  inx
  inx
  inx
  bne b
end: rts
out: txa               \ BLOCK_OUT of game-cold.fth takes its number from 0,x: the others move up
  pha
  lsr a
  lsr a
  sta TEMP
  ldx #TEMP
  lda #$FC
  ldy #$F9
  jsr IG_FAR
  jsr BLOCKS_REBUILD
  lda #1
  sta GRIDMOVED
  pla
  tax
  jmp b
END-CODE
CODE GB_THEFT \ a monkey has stolen 625: that is not taken from what the level has brought, see BAG_OUT of game-mobs.fth
  lda MONEY
  sec
  sbc #$71
  sta MONEY
  lda MONEY+1
  sbc #2
  sta MONEY+1
  lda MONEY+2
  sbc #0
  sta MONEY+2
  rts
END-CODE
CODE GB_UNREST \ what a monkey has thrown is no part of the background any more. X does not stay
  ldx #63
l: lda OFL,x
  and #7
  cmp #5
  bne next
  lda OSTATUS,x        \ of all that lie there only these have a speed
  and #$1C
  ora OVXL,x
  bne next
  lda OVYH,x
  cmp #$FC
  bne next
  jsr IG_UNREST
next: dex
  bpl l
  rts
END-CODE
CODE GB_TIMES16 \ A * 16 in the multiplier
  sta $5205
  lda #16
  sta $5206
  rts
END-CODE
CODE GB_LESS \ A = GTMP:TEMP less the product, FF if that is not 0-255
  sec              \ A = GTMP:TEMP less the product, FF if that is not 0-255
  lda TEMP
  sbc $5205
  sta TEMP
  lda GTMP
  sbc $5206
  bne far
  lda TEMP
  rts
far: lda #$FF
  rts
END-CODE
CODE GB_OTHER \ Z clear: the cell of the second way out is not of kind A
  pha            \ Z set: the cell's kind is A
  lda EXIT2_C
  ldy EXIT2_R
  jsr CELL_PTR
  pla
  ldy #0
  cmp (PTR),y
  rts
END-CODE
CODE GB_BECOMES \ A = look: the cell is an exit now. Z set: the queue of changed cells is full, next step again
  pha           \ A = look: the cell is an exit now. Z set: the queue of changed cells is full, next step again
  dex
  dex
  dex
  dex
  dex
  dex
  dex
  dex
  lda #0
  sta 1,x
  sta 3,x
  sta 5,x
  sta 7,x
  lda #GB_EXIT
  sta 6,x
  pla
  sta 4,x
  lda EXIT2_C
  sta 2,x
  lda EXIT2_R
  sta 0,x
  jsr CHANGE_CELL
  lda 0,x
  inx
  inx
  cmp #0
  beq full
  asl EXIT2_V          \ open
  lsr EXIT2_V
  lda #1
  sta GRIDMOVED
full: rts
END-CODE
CODE GB_UNCOVERS \ what will show when the trap leaves
  lda #<THINGS  \ what will show when the trap leaves
  sta PTR
  lda #>THINGS
  sta PTR+1
c: ldy #0
  lda (PTR),y
  beq c1
  cmp #GB_COVERED
  bne c0
  ldy #3
  lda (PTR),y
  cmp #GB_GOLDDOOR
  bne c0
  lda #GB_EXIT
  sta (PTR),y
c1: asl EXIT2_V
  lsr EXIT2_V
  rts
c0: clc
  lda PTR
  adc #4
  sta PTR
  bcc c
  inc PTR+1
  bne c
END-CODE
CODE GB_OPENED \ the sceptre is gone, as IG-MARK-DEAD does it; IG-CLEAN comes next in this step
  ldy HELD             \ the sceptre is gone, as IG-MARK-DEAD does it; IG-CLEAN comes next in this step
  lda OSTATUS,y
  ora #$80
  sta OSTATUS,y
  lda #1
  sta IG_REMOVED
  lda #$FF
  sta HELD
  sta HELD+1
  lda #23              \ a chest opens
  sta OLDNOISE
  rts
END-CODE
CODE GB_SCEPTRE \ Z clear: he holds the sceptre
  lda HELD+1
  bne no
  ldy HELD
  lda OTYPE,y
  cmp #$FD
  bne no
  lda #1
  rts
no: lda #0
  rts
END-CODE
CODE GB_DOORX \ how far right of it the sceptre is, from 7 to the left on
  lda EXIT2_C
  jsr GB_TIMES16
  clc
  lda OXL,y
  adc #7
  sta TEMP
  lda OXH,y
  adc #0
  sta GTMP
  jmp GB_LESS
END-CODE
CODE GB_DOORY \ how far below it, from 4 above on
  lda EXIT2_R
  jsr GB_TIMES16
  clc
  lda OYL,y
  adc #4
  sta TEMP
  lda OYH,y
  adc #0
  sta GTMP
  jmp GB_LESS
END-CODE
CODE GB_OPENS \ X = data stack, stays. Does the second way out open?
  cmp #$82
  bne gold
  lda #0               \ the market: his door shows when the wall before it is gone
  jsr GB_OTHER
  bne no
  lda #GB_EXIT_JUNGLE
  jmp GB_BECOMES
no: rts
gold:
  .fast GOLD-DOOR golddoor.fth rts   \ the rule: forth/stitch/golddoor.fth
END-CODE
CODE GB_ROLL \ A = n: A = 0 to n - 1, as IG_ROLL_REG, which is in another bank. X and Y stay
  sta $5205
  .fast ROLLED random.fth rts
END-CODE
CODE GB_QUEUE \ loot that comes out as soon as there is a slot: A = type, IG_LOOT = x, IG_AGE = y, IG_BEST = speeds. X stays
  tay
  txa
  pha
  ldx IG_DEBRIS_TAIL
  inx
  cpx IG_QUEUE_LIMIT
  bcc room
  ldx #0
room: cpx IG_DEBRIS_HEAD
  beq full
  lda #0
  sta H_PTR+1
  lda IG_DEBRIS_TAIL
  stx IG_DEBRIS_TAIL
  .rep 3
  asl a
  rol H_PTR+1
  .end
  sta H_PTR
  sec
  lda #<IG_QUEUE_TOP
  sbc H_PTR
  sta H_PTR
  lda #>IG_QUEUE_TOP
  sbc H_PTR+1
  sta H_PTR+1
  tya
  ldy #0
  sta (H_PTR),y
  iny
  lda IG_LOOT
  sta (H_PTR),y
  iny
  lda IG_LOOT+1
  sta (H_PTR),y
  iny
  lda IG_AGE
  sta (H_PTR),y
  iny
  lda IG_AGE+1
  sta (H_PTR),y
  iny
  lda IG_BEST
  sta (H_PTR),y
  iny
  lda IG_BEST+1
  sta (H_PTR),y
  pla
  tax
  rts
full: lda #1
  sta IG_FAILED
  pla
  tax
  rts
END-CODE
CODE GB_WORTH \ the cell IG_COL, IG_ROW has broken, IG_SCAN_KIND was in it: gems come out, and in the City of Gold it counts as one with much gold
  ldy #7               \ (objects/oTemple.gml, oBlock.gml, oXocBlock.gml)
kind: lda kinds,y
  cmp IG_SCAN_KIND
  beq found
  dey
  bpl kind
  rts
found: lda number,y
  beq city
  pha
  lda gems,y
  pha
  lda #0
  sta IG_LOOT+1
  sta IG_AGE+1
  sta IG_BEST
  sta IG_BEST+1
  lda IG_COL
  .rep 4
  asl a
  rol IG_LOOT+1
  .end
  ora #8
  sta IG_LOOT
  lda IG_ROW
  .rep 4
  asl a
  rol IG_AGE+1
  .end
  ora #8
  sta IG_AGE
  pla
  tay
  pla
  lsr a
  bcs one              \ 1 in a wall, 2 of Lady Xoc's
  tya
  pha
  jsr GB_QUEUE
  pla
  tay
one: tya
  jsr GB_QUEUE
  lda #$94             \ IG-FLUSH-DEBRIS
  ldy #$FC
  jsr IG_FAR
city: lda GEN_FLAGS+1
  and #2
  beq no
  lda L_GOLD+1
  sta IG_SIDE
no: rts
kinds: .byte IK_BRICK IK_BLOCK IK_RUBYBRICK IK_XOC IK_XOCDIAMOND IK_XOCSAPPHIRE IK_XOCEMERALD IK_XOCRUBY
gems: .byte 0 0 IT_RUBYBIG 0 IT_DIAMOND IT_SAPPHIREBIG IT_EMERALDBIG IT_RUBYBIG
number: .byte 0 0 1 0 2 2 2 2
END-CODE
CODE GB_SCATTER \ A = low byte, Y = high byte: + 8 + 0 to 4 - 0 to 4, the same way back
  clc
  adc #8
  bcc one
  iny
one: sta IG_BEST
  lda #5
  jsr GB_ROLL
  clc
  adc IG_BEST
  bcc two
  iny
two: sta IG_BEST
  lda #5
  jsr GB_ROLL
  eor #255
  sec
  adc IG_BEST
  bcs done
  dey
done: rts
END-CODE
CODE GB_SCATTER_PIXEL ( x -- scattered-x )
  lda 0,x
  ldy 1,x
  jsr GB_SCATTER
  sta 0,x
  sty 1,x
  rts
END-CODE
CODE GB_ROLLED ( bound -- n )
  lda 0,x
  jsr GB_ROLL
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
CODE GB_QUEUE_KIND ( type -- )
  lda 0,x
  inx
  inx
  jmp GB_QUEUE
END-CODE
CODE GB_DROP_QUEUED
  lda #$94
  ldy #$FC
  jmp IG_FAR
END-CODE
LIST: GB_GOLD_PIECE ( type -- )
  IG_J C@ DUP + DUP + H_BLOCKS +
  DUP @ GB_SCATTER_PIXEL IG_LOOT !
  2 + @ GB_SCATTER_PIXEL IG_AGE !
  4 GB_ROLLED 4 GB_ROLLED - IG_BEST C!
  3 GB_ROLLED 2 + IG_BEST 1+ C!
  GB_QUEUE_KIND ;

LIST: GB_BLOCKWORTH \ gold from a push block in the City of Gold
  IG_J C@ LOOSE C@ U< GEN_FLAGS 1+ C@ 2 AND 0<> AND IF
    3 FOR IT_GOLDCHUNK GB_GOLD_PIECE NEXT
    IT_GOLDNUGGET GB_GOLD_PIECE
    GB_DROP_QUEUED
  THEN ;

CODE GB_LEAVES \ carry set: the hero stands in the second way out, GX = its middle, and GEN_STATE says where it leads. X stays
  lda AREA_NUMBER
  beq no
  cmp #4
  bcs no
  lda EXIT2_V
  beq no
  bmi no
  cmp #4               \ the moai's: that bit is set already and stays
  beq look
  eor #$FF
  and GEN_STATE
  sta GEN_STATE
look: txa
  pha
  ldx #0
  lda EXIT2_C
  jsr axis
  bne off
  ldx #2
  lda EXIT2_R
  jsr axis
  bne off
  lda EXIT2_V
  ora GEN_STATE
  sta GEN_STATE
  pla
  tax
  sec
  rts
off: pla
  tax
no: clc
  rts
axis: sta $5205        \ Z set: he is in this column or row
  lda #16
  sta $5206
  lda $5206
  sta GX+1,x
  lda $5205
  ora #8
  sta GX,x
  eor H_X,x
  and #$F0
  bne out
  lda GX+1,x
  cmp H_X+1,x
out: rts
END-CODE
\ Lava of levels 13-15 against the mines' creatures and against things: `burnsUp` and `lavaTakes` of reference/area-temple.js with w.nes. GB_SORT, by type:
\ bit 0 an enemy, 1 a thing or treasure, 2 a bomb, 3 a caveman or shopkeeper, 4 the giant spider, 5 the damsel, 6 the sceptre.
7F6D CONSTANT GB_AT    \ place in the order
7F6E CONSTANT GB_DX
7F6F CONSTANT GB_WHAT
7F70 CONSTANT GB_LY
CODE GB_WET \ X = slot: carry set, lava at x + GB_DX, y + A (A from -128 to 127). X stays
  ldy #0
  cmp #$80
  bcc down
  dey
down: clc
  adc OYL,x
  sta GB_LY
  tya
  adc OYH,x
  cmp #4
  bcs dry
  tay
  lda GB_LY
  lsr a
  lsr a
  lsr a
  lsr a
  ora GB_16,y
  tay
  lda GB_ROWLO,y
  sta H_PTR
  lda GB_ROWHI,y
  sta H_PTR+1
  clc
  lda OXL,x
  adc GB_DX
  pha
  lda OXH,x
  adc #0
  tay
  pla
  lsr a
  lsr a
  lsr a
  lsr a
  cpy #4
  bcs dry
  ora GB_16,y
  tay
  lda (H_PTR),y
  tay
  lda GB_LIQUID,y
  beq dry
  bmi wet
  lda GB_LY           \ the surface begins one line lower
  and #15
  beq dry
wet: sec
  rts
dry: clc
  rts
END-CODE
CODE GB_NEAR \ carry set: the creature in slot X is awake in this step, as AINVIEW of area-magma.fth. X stays
  sec
  lda OXL,x
  sbc LOGICX
  tay
  lda OXH,x
  sbc LOGICX+1
  sta GB_LY
  tya
  clc
  adc #19
  tay
  lda GB_LY
  adc #0
  beq inx
  cmp #1
  bne no
  cpy #87
  bcs no
inx: sec
  lda OYL,x
  sbc LOGICY
  tay
  lda OYH,x
  sbc LOGICY+1
  sta GB_LY
  tya
  clc
  adc #19
  tay
  lda GB_LY
  adc #0
  beq yes
  cmp #1
  bne no
  cpy #7
  bcs no
yes: sec
  rts
no: clc
  rts
END-CODE
CODE GB_FIRE \ X stays. The effect pool decides whether there is room.
  lda #$FC
  ldy #$C9              \ FX_LAVA_ACTOR in bank 124
  jmp IG_FAR
END-CODE
CODE GB_LAVA_BODY \ keep a body without adding a kill, oDamsel 3_0 and oEnemy 3_0. X stays
  .fast LAVA-BODY gameb-beasts.fth rts
END-CODE
CODE GB_BURNS \ A = GB_SORT of the enemy in slot X. X stays
  sta GB_WHAT
  .fast BURN-IN-LAVA gameb-beasts.fth rts
keeper_lava: lda #$FC
  ldy #$AE
  jmp IG_FAR
slot_unheld: cpx HELD
  rts
END-CODE
CODE GB_TWENTY \ carry set: a step in which all in the lava sinks by a pixel, one of 20, as 0.05 a step. X stays
  lda H_TIME
  and #3
  bne no
  lda H_TIME           \ 256 and 1 have the same rest by 5
  clc
  adc H_TIME+1
  adc #0
five: cmp #5
  bcc rest
  sbc #5
  bcs five
rest: tay
  bne no
  sec
  rts
no: clc
  rts
END-CODE
CODE GB_BLOCKCELL \ X = 4 * block, A = lines below its y: A = column, Y = row of the point 8 from its left side. GB_LY = low byte of that y. X stays
  clc
  adc H_BLOCKS+2,x
  sta GB_LY
  lda H_BLOCKS+3,x
  adc #0
  and #3
  tay
  lda GB_LY
  lsr a
  lsr a
  lsr a
  lsr a
  ora GB_16,y
  pha
  lda H_BLOCKS,x
  clc
  adc #8
  sta GB_WHAT
  lda H_BLOCKS+1,x
  adc #0
  and #3
  tay
  lda GB_WHAT
  lsr a
  lsr a
  lsr a
  lsr a
  ora GB_16,y
  sta GB_WHAT
  pla
  tay
  lda GB_WHAT
  rts
END-CODE
CODE GB_FLOATS \ push block GI, X = 4 * GI. Carry set: it is in lava, does not fall, and sinks a pixel in 20 steps while nothing solid is 17 lines below its y: oPushBlock.gml 3_0. Then Y = GI and it is a sprite. X stays
  lda #14
  jsr GB_BLOCKCELL
  jsr CELL_PTR
  bcc out
  ldy #0
  lda (PTR),y
  tay
  lda GB_LIQUID,y
  beq dry
  bmi wet
  lda GB_LY            \ the surface begins one line lower
  and #15
  bne wet
dry: clc
out: rts
wet: jsr GB_TWENTY
  bcc still
  lda #17
  jsr GB_BLOCKCELL
  jsr CELL_PTR
  bcc still
  ldy #0
  lda (PTR),y
  tay
  lda KIND_FLAGS,y
  lsr a
  bcs still
  ldy #0               \ no other block at that point either
each: tya
  lsr a
  lsr a
  cmp H_BLOCKCOUNT
  bcs free
  cmp GI
  beq skip
  lda H_BLOCKS,x
  adc #8               \ carry is clear
  sta GB_WHAT
  lda H_BLOCKS+1,x
  adc #0
  sta GB_LY
  sec
  lda GB_WHAT
  sbc H_BLOCKS,y
  sta GB_WHAT
  lda GB_LY
  sbc H_BLOCKS+1,y
  bne skip
  lda GB_WHAT
  cmp #16
  bcs skip
  lda H_BLOCKS+2,x
  adc #17              \ carry is clear
  sta GB_WHAT
  lda H_BLOCKS+3,x
  adc #0
  sta GB_LY
  sec
  lda GB_WHAT
  sbc H_BLOCKS+2,y
  sta GB_WHAT
  lda GB_LY
  sbc H_BLOCKS+3,y
  bne skip
  lda GB_WHAT
  cmp #16
  bcc still
skip: iny
  iny
  iny
  iny
  bne each
free: inc H_BLOCKS+2,x
  bne moved
  inc H_BLOCKS+3,x
moved: ldy #31         \ as UNREST of game-hero.fth
  lda AREA_NUMBER
  cmp #4
  bne unrest
  ldy LOOSE
  dey
unrest: lda BSTAT,y
  and #5
  sta BSTAT,y
  dey
  bpl unrest
  lda #1
  sta GRIDMOVED
still: lda #1
  sta GMOVE
  ldy GI
  sec
  rts
END-CODE
GB_AT CONSTANT GB_LAVA_TYPE
CODE GB_FRAYS \ lava takes submerged rope pieces first, then the fire climbs
  .fast ROPE-FIRE r3-game-lava-items.fth rts
rope_flame: lda #$FB
  ldy #$B1
  jmp IG_FAR
END-CODE
CODE GB_SINKS \ A = GB_SORT of the thing in slot X, that is awake: in lava it stands still and sinks, 5 under the surface it is gone. X stays
  sta GB_WHAT
  .fast SINK-IN-LAVA gameb-beasts.fth rts
END-CODE
68B4 CONSTANT M_TRAP_BLOCKS \ 18 block records, only in temple levels
6899 CONSTANT M_TRAP_BYTES  \ size of the last block list, FF means unknown
68A2 CONSTANT M_TRAP_STATE
70D9 CONSTANT MDIRTY   \ mobs.fth
CODE GB_TRAP_GRID \ record whether the temple creature grid needs rebuilding
  .fast TRAP-GRID-STATE gameb-beasts.fth rts
same_trap_grid:
  ldx #0
loop: cpx GB_AT
  bcs matched
  lda H_BLOCKS,x
  ora H_BLOCKS+2,x
  and #15
  bne off
  .rep 4
  lda H_BLOCKS+I,x
  cmp M_TRAP_BLOCKS+I,x
  bne changed
  .end
  beq next
off: lda M_TRAP_BLOCKS,x
  ora M_TRAP_BLOCKS+2,x
  and #15
  beq changed
next:
  .rep 4
  inx
  .end
  bne loop
matched: sec
  rts
changed: clc
  rts
copy_trap_grid: ldx GB_AT
  dex
  bmi done
copy: lda H_BLOCKS,x
  sta M_TRAP_BLOCKS,x
  dex
  bpl copy
done: rts
END-CODE
CODE GB_FIRST \ before MOBS-STEP
  jsr GB_NEWONES
  lda AREA_NUMBER
  cmp #3
  bne none
  txa
  pha
  ldy IG_CREATURES
  beq done
next: dey
  sty GB_AT
  ldx IG_CORDER,y
  ldy OTYPE,x
  lda GB_SORT,y
  tay
  lsr a
  bcc on
  tya
  jsr GB_BURNS
on: ldy GB_AT
  bne next
done: jsr GB_TRAP_GRID
  pla
  tax
none: rts
END-CODE
CODE GB_LAVAS \ after object motion
  lda AREA_NUMBER
  cmp #3
  bne out
  ldx #63
  .fast LAVA-ITEMS r3-game-lava-items.fth rts
out: rts
END-CODE
7E4F CONSTANT GB_EYETIME \ steps until the Udjat eye blinks, 0: none
03 CONSTANT EYE_BIT
05 CONSTANT EYE_DX
06 CONSTANT EYE_ROOT
5205 CONSTANT EYE_PRODUCT
5206 CONSTANT EYE_FACTOR
CODE GB_EYEFAR \ carry set: too far. Otherwise GTMP is the blink interval.
  .fast EYE-INTERVAL r3-game-udjat.fth rts
square_byte: sta EYE_PRODUCT
  sta EYE_FACTOR
  rts
eye_near: clc
  rts
eye_far: sec
  rts
END-CODE
CODE GB_EYE \ the eye blinks near the black market's door, the faster the nearer: oGame.gml 2_2 and 3_0. X does not stay. As udjat() of reference/area-jungle.js
  .fast EYE-BLINKS eyeblinks.fth rts   \ the rule: forth/stitch/eyeblinks.fth
END-CODE
XCOUNTS GB_MANTRAPS + CONSTANT GB_TRAP_KILLS
CODE GB_AFTER \ behind MOBS-STEP: who fell out of the room is gone, stunned ones that fly hit others
  txa
  pha
  asl GB_FLUNG
  bcc kept
  jsr GB_THEFT
kept:
  .fast RELEASED-THINGS gameb-beasts.fth jsr GB_FALLEN
  jsr GB_LAVAS
  lda AREA_NUMBER
  cmp #2
  bne warm
  lda #$AD             \ ACOLD: springs
  ldy #$E7
  jsr IG_FAR
warm: lda GB_FLY
  ora GB_LEFT
  beq none
  lda #$FF
  sta GB_BODY
hits: lda #$A8         \ AREA_BODIES
  ldy #$EA
  jsr IG_FAR
  bcc none
  jsr CREATURE_HIT
  jmp hits
none: jsr GB_EYE
  pla
  tax
  lda EXIT2_V
  bmi closed
  rts
closed: jmp GB_OPENS
END-CODE
CODE GB_BULLET \ X = slot of a bullet, 7210 .. 7215 = the box that it swept: carry clear: hits nobody. Else X = whom, or the bullet itself: all is done
  ldy #0
who: jsr CREATURE_FIND
  bcc none
  tya
  pha
  ldy GB_SHOT
  lda OTYPE,x
  cmp #GB_LADY
  beq hits
  lda OEXTRA,y         \ a shopkeeper's bullets hit damsels only
  bpl hits
  pla
  tay                  \ 1 or more
  bne who
hits: pla
  lda OTYPE,x
  cmp #85
  bcc mines
  cmp #$E0
  bcs mines
  lda OXL,y
  sta $7210
  lda OXH,y
  sta $7211
  lda #4
  sta $7212
  lda #5
  sta $7213
  lda OVXL,y
  sta $7214
  lda OVXH,y
  sta $7215
  tya
  pha
  lda #$FB             \ FX_CREATURE_HIT: with his blood
  ldy #$E7
  jsr IG_FAR
  pla
  sta GB_SHOT
  tax
mines: sec
none: rts
END-CODE
CODE GB_TRAP \ X = slot of a creature of types 85-DF: its box for TTEST of mobs-traps.fth, 2 .. 6 = TB .. TR1. Carry set: it has none. X stays
  lda OTYPE,x
  sec
  sbc #85
  tay
  lda OEXTRA,x
  and #15
  clc
  adc GB_TBASE,y
  tay
  lda GB_TWIDE,y
  beq none
  sta 4
  lda GB_TRIGHT,y
  clc
  adc OXL,x
  sta 2
  lda OXH,x
  adc #0
  sta 3
  lda GB_TTOP,y
  clc
  adc OYL,x
  sta 5
  lda OYH,x
  adc #0
  sta 6
  lda GB_THIGH,y       \ its last line first
  clc
  adc 5
  pha
  lda 6
  adc #0
  tay
  .rep 4
  lsr 6
  ror 5
  .end
  sty 6
  pla
  .rep 4
  lsr 6
  ror a
  .end
  sta 6
  clc
  rts
none: sec
  rts
END-CODE
THINGS CONSTANT GB_THINGS
PTR 1 + CONSTANT GB_PTR_HIGH
CODE GB_WAYS \ the second way out; and ankh and crown get the numbers that they have in play. X stays
  .fast LEVEL-EXITS gameb-beasts.fth lda GEN_FLAGS+1
  and #1
  beq done
  lda EXIT2_V
  bne done
row: lda #0
  ldy EXIT2_R
  jsr CELL_PTR
  bcc done
  ldy #0
cell: lda (PTR),y
  cmp #GB_GOLDDOOR
  beq found
  iny
  cpy COLS
  bcc cell
  inc EXIT2_R
  bne row
found: sty EXIT2_C
  lda #$88
  sta EXIT2_V
done: rts
END-CODE
CODE GB_INIT \ a new level, after MOBS-INIT
  jsr GB_WAYS
  .fast INIT-LEVEL-BEASTS gameb-beasts.fth ldy #0
  tya
l: sta $66E8,y
  iny
  bne l
  ldy #$14
m: sta $67E8,y
  dey
  bpl m
  lda #$A8             \ AREA_INIT
  ldy #$ED
  jsr IG_FAR
  lda #$AD             \ AREA_LEVEL of area-cold.fth: water, and in the ice caves springs, emitter and frozen cavemen. Once only: each call adds to the springs' list
  ldy #$ED
  jsr IG_FAR
  lda AREA_NUMBER
  cmp #3
  bne no
  lda #$B4             \ ALAVA of area-spurts.fth
  ldy #$F0
  jmp IG_FAR
no: rts
END-CODE
DECIMAL
