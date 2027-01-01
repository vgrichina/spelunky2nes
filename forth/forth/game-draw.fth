\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-draw.fth: the sprites of a step. In bank 5, beside their frames.
HEX
\ WINDOW_DRAW_FRAME of draw.fth: A = number of a frame of the bank at C000; SPRX, SPRY, FACING are set. Carry set when OAM is full.
\ It leaves out a picture whose tiles have no place any more beside those already there.
\ --- sprites: the whip and what he holds, the hero, then the blocks that move, then creatures and things ---
CODE DRAW_FRAME \ WINDOW_DRAW_FRAME, quicker where the whole picture is to be seen and OAM has room for it
  tay
  \ Reject from the global frame bounds before looking up the record or its window.
  lda SPRY+1
  beq vertical
  cmp #$FF
  bne invisible
  lda SPRY
  clc
  adc #192-SAFE_TOP-SAFE_HIGH
  bcc invisible
  bcs horizontal
vertical: lda SPRY
  cmp #192+SAFE_TOP
  bcs invisible
horizontal: lda SPRX+1
  beq visible
  cmp #$FF
  bne right
  lda SPRX
  cmp #SAFE_LEFT+SAFE_WIDE
  bcc invisible
  bcs visible
right: cmp #1
  bne invisible
  lda SPRX
  cmp #SAFE_LEFT
  bcc visible
invisible: clc
  rts
visible: cpy FRAME_DATA
  bcs invisible
  lda #0
  sta SAFEPIECE
  lda $DD00,y
  and #$60
  beq record
  cmp #$40
  beq prep
  lda #>colourBody
  pha
  lda #<colourBody
  pha
  jmp $DE00
colourBody: lda $DD00,y
  and #$40
  beq record
prep: lda COLOUR_SCRATCH+32
  beq take
  \ A red nose or eyes wait at the end of OAM. A picture that WINDOW_FINISH takes
  \ back would have written over them, so leave out one without a window now.
  bit WINDOW_LENT
  bpl take
  ldx $CC00,y
  cpx #$FF
  beq fixed
  lda $CD00,y
  beq take
  cpx SPRITE_CHR_NEXT+7
  beq take
  bit WINDOW_LENT
  bvs six
  bit WINDOW_USED
  bvc take
  bvs five
six: cpx SPRITE_CHR_NEXT+6
  beq take
five: lda WINDOW_LENT
  and #$20
  bne lent5
  lda WINDOW_USED
  and #$20
  beq take
  bne nowindow
lent5: cpx SPRITE_CHR_NEXT+5
  beq take
nowindow: clc
  rts
fixed: lda $CE00,y       \ its slot is lent: WINDOW_FINISH would take it back too
  and #$60
  bit WINDOW_LENT
  bne nowindow
take: jsr WINDOW_PREP
record: lda FACING
  beq raw
  lda $DC00,y
  sta FRAMEPTR
  lda $DD00,y
  and #15
  bne mirrored
  cmp FRAMEPTR
  beq raw
mirrored: ora #$C0
  sta FRAMEPTR+1
  lda #0
  sta FACING
  beq size
raw: tya
  asl a
  tay
  bcs upper
  lda FRAME_DATA+1,y
  sta FRAMEPTR
  lda FRAME_DATA+2,y
  bpl high
upper: lda FRAME_DATA+$101,y
  sta FRAMEPTR
  lda FRAME_DATA+$102,y
high: ora #$C0           \ the offsets share the $C000 frame-data base
  sta FRAMEPTR+1
size: ldy #0
  lda (FRAMEPTR),y
  sta PIECES
  beq empty
  iny
  sty OFFSET
  lda SPRX+1
  ora SPRY+1
  bne clipped
  lda SPRX
  sec
  sbc #SAFE_LEFT
  cmp #SAFE_WIDE
  bcs clipped
  lda SPRY
  sec
  sbc #SAFE_TOP
  cmp #SAFE_HIGH
  bcs clipped
  lda FACING
  bne clipped
  lda PIECES
  asl a
  asl a
  adc OAMNEXT
  bcs clipped
  ldx OAMNEXT
  sta OAMNEXT
  ldy #1
plain: lda (FRAMEPTR),y
  clc
  adc SPRY
  sta OAM,x
  iny
  lda (FRAMEPTR),y
  sta OAM+1,x
  iny
  lda (FRAMEPTR),y
  sta OAM+2,x
  iny
  lda (FRAMEPTR),y
  clc
  adc SPRX
  sta OAM+3,x
  iny
  inx
  inx
  inx
  inx
  dec PIECES
  bne plain
empty: clc
finish: lda WINDOW_PENDING
  beq done
  jmp WINDOW_FINISH
done: rts
clipped: ldy OFFSET       \ DRAW_FRAME enters this loop with SAFEPIECE clear
  ldx #0
  lda (FRAMEPTR),y
  bpl ysign
  dex
ysign: clc
  adc SPRY
  sta TEMP
  txa
  adc SPRY+1
  bne skip
  lda TEMP
  cmp #23
  bcc skip
  cmp #215
  bcs skip
  ldx OAMNEXT
  sta OAM,x
  iny
  lda (FRAMEPTR),y
  sta OAM+1,x
  iny
  lda (FRAMEPTR),y
  eor FACING
  sta OAM+2,x
  iny
  lda (FRAMEPTR),y
  ldy #0
  bit FACING
  bvc xsign
  cmp #$80
  bcc mirrorneg
  cmp #$F9
  bcc mirror
mirrorneg: dey
mirror: eor #$FF
  sec
  sbc #7
  jmp addx
xsign: cmp #0
  bpl addx
  dey
addx: clc
  adc SPRX
  sta OAM+3,x
  tya
  adc SPRX+1
  bne skip
  inx
  inx
  inx
  inx
  stx OAMNEXT
  beq full
skip: lda OFFSET
  clc
  adc #4
  sta OFFSET
  dec PIECES
  bne clipped
  jmp empty
full: sec
  jmp finish
END-CODE
CODE AT_SLOT \ X = slot, GPX = pixels to the right -> SPRX, SPRY
  lda OXL,x
  sec
  sbc CAMX
  sta SPRX
  lda OXH,x
  sbc CAMX+1
  sta SPRX+1
  lda GPX
  beq below
  clc
  adc SPRX
  sta SPRX
  bcc below
  inc SPRX+1
below: lda OYL,x
  sec
  sbc BASEY
  sta SPRY
  lda OYH,x
  sbc BASEY+1
  sta SPRY+1
  rts
END-CODE
CODE PUT_SLOT \ and FACING is set, A = frame or FF. Carry set when OAM is full
  cmp #$FF
  beq none
  pha
  jsr AT_SLOT
  pla
  jmp DRAW_FRAME
none: clc
  rts
END-CODE
CODE FRAMES_OF \ Y = type and 7F: maps the bank with its pictures; both have this code at the same place. Keeps X, Y
  lda ITEM_LOOKS,y
  asl a
  lda A_FRAMES
  adc #0
FRAMES_IN: cmp MAPPER_BANK
  beq there
  sta MAPPER_BANK
  sta $5116
there: rts
END-CODE
CODE THIRD_FRAMES \ those of the creatures of levels 5-15 and of what they leave. Keeps X, Y
  clc
  lda A_FRAMES
  adc #2
  jmp FRAMES_OF+9      \ its FRAMES_IN
END-CODE
CODE FIRST_FRAMES \ those of the hero, blocks, whip. Keeps X, Y
  lda A_FRAMES
  cmp MAPPER_BANK
  beq there
  sta MAPPER_BANK
  sta $5116
there: rts
END-CODE
CODE PUT_ROPE \ X = slot of a rope: its end, the hook at the top, and what is between, two pieces in a sprite
  lda #0
  sta GPX
  jsr AT_SLOT
  jsr above
  bcs invisible
  lda OFRAME,x
  sta GPX              \ pieces between
  lda OTYPE,x
  cmp #$EB
  bne body
  lda #F_ROPEEND       \ it still comes down
  jsr DRAW_FRAME
  bcs out
body: lsr GPX
  bcc pairs
  lda #F_ROPE
  jsr DRAW_FRAME
  bcs out
  jsr up
pairs: lda GPX
  beq hook
  \ F_ROPE2 is packed as one fixed-window piece at (-4,-4).
  \ Its tile and attributes are in the linked frame tables.
  lda SPRX
  sec
  sbc #4
  sta GTMP
  lda SPRX+1
  sbc #0
  bne generic
  lda SPRY
  sec
  sbc #12             \ first pair: eight up to its origin, four up to its top
  tay
  lda SPRY+1
  sbc #0
  sta SPRY+1
  ldx OAMNEXT
bodypair: lda SPRY+1
  bmi invisible
  bne advance
  cpy #23
  bcc invisible
  cpy #215
  bcs advance
  tya
  sta OAM,x
  lda $DE00+F_ROPE2
  sta OAM+1,x
  lda $DF00+F_ROPE2
  sta OAM+2,x
  lda GTMP
  sta OAM+3,x
  inx
  inx
  inx
  inx
  stx OAMNEXT
  beq filled
advance: tya
  sec
  sbc #16
  tay
  bcs samepage
  dec SPRY+1
samepage: dec GPX
  bne bodypair
  tya
  clc
  adc #12             \ recover the origin for the hook
  sta SPRY
  bcc hook
  inc SPRY+1
  bcs hook
filled: sec
  rts
generic: jsr up
  jsr above
  bcs invisible
  lda #F_ROPE2
  jsr DRAW_FRAME
  bcs out
  jsr up
  dec GPX
  bne generic
hook: lda #F_ROPETOP
  jmp DRAW_FRAME
invisible: clc
  rts
above: lda SPRY+1       \ once above the picture, all the rest of the rope is higher
  bpl notabove
  cmp #$FF
  bne high
  lda SPRY
  clc
  adc #192-SAFE_TOP-SAFE_HIGH
  bcc high
notabove: clc
  rts
high: sec
  rts
up: lda SPRY
  sec
  sbc #8
  sta SPRY
  bcs out
  dec SPRY+1
out: rts
END-CODE
CODE SIDED \ X = slot, Y = type: a picture for each side, OFACE 1 = it lies as he held it when he looked to the left
  lda OFL,x
  and #16
  bne known
  sta OFACE,x          \ a shotgun that has just dropped lies as it is made
known: lda OFACE,x
  beq right
  lda ITEM_LOOKS,y
  and #7
  cmp #5
  beq bow
  lda ITEM_FRAMES,y
  clc
  adc #1
  jmp PUT_SLOT
bow: lda #4
  sta GTMP
  bne drawn
right: sta GTMP
  lda ITEM_LOOKS,y
  and #7
  cmp #5
  bne plain
drawn: cpx HELD        \ the bow bends in his hands only: objects/oPlayer1.gml, bowStrength
  bne slack
  lda HELD+1
  bne slack
  lda IG_BOW           \ the last shot's strength is still there
  beq slack
  lda IG_STRENGTH+1
  cmp #10
  bcs three
  cmp #7
  bcs two
  cmp #6
  bne less
  lda IG_STRENGTH
  bne two
less: lda IG_STRENGTH+1
  cmp #3
  bcs one
  cmp #2
  bne slack
  lda IG_STRENGTH
  bne one
slack: lda #0
  beq add
three: lda #3
  bne add
two: lda #2
  bne add
one: lda #1
add: clc
  adc GTMP
  adc ITEM_FRAMES,y
  jmp PUT_SLOT
plain: lda ITEM_FRAMES,y
  jmp PUT_SLOT
END-CODE
CODE PUT_DIE \ X = slot
  lda OFACE,x
  bne rolls
  lda OANIM,x
  clc
  adc ITEM_FRAMES+T_DICE
  sbc #0
  jmp PUT_SLOT
rolls: clc
  adc #F_DICEROLL-1
  jmp PUT_SLOT
END-CODE
CODE FISHBONE_POSE \ X = bone slot, A = frame out. PUT_SLOT sets the position.
  lda #0
  sta FACING
  lda OVXL,x
  ora OVXH,x
  beq rightflat
  lda OVYL,x
  ora OVYH,x
  beq flat
  lda OVXL,x
  ldy OVXH,x
  jsr absolute
  sta SPRX
  sty SPRX+1
  lda OVYL,x
  ldy OVYH,x
  jsr absolute
  sta SPRY
  sty SPRY+1
  tya
  lsr a
  tay
  lda SPRY
  ror a
  cpy SPRX+1
  bcc shallow
  bne steep
  cmp SPRX
  bcs steep
shallow: lsr SPRX+1
  ror SPRX
  lda SPRY+1
  cmp SPRX+1
  bcc flat
  bne rise
  lda SPRY
  cmp SPRX
  bcc flat
rise: lda #F_FISHBONE_TILT
  bne side
steep: lda #F_FISHBONE_TILT+1
side: ldy OVXH,x
  bpl done
  ldy #$40
  sty FACING
  ldy OVYH,x
  bmi done
  clc
  adc #3
done: rts
flat: lda OVXH,x
  bpl rightflat
  lda #F_FISHBONE_TILT+2
  rts
rightflat: lda #F_FISHBONE
  rts
absolute: cpy #128
  bcc done
  eor #$FF
  clc
  adc #1
  sta GTMP
  tya
  eor #$FF
  adc #0
  tay
  lda GTMP
  rts
END-CODE

CODE PUT_ITEM \ X = slot of a thing
  lda OTYPE,x
  and #$7F
  tay
  jsr FRAMES_OF
  lda #0
  sta GPX              \ mirrored about its middle, where its place is
  cpy #$68
  bne nobomb
  jmp bomb
nobomb: lda ITEM_LOOKS,y
  and #7
  cmp #6
  beq plain            \ an arrow is turned round
  pha
  lda #0
  sta FACING
  pla
  beq sides
  cmp #1
  bne n1
  jmp PUT_DIE
n1: cmp #2
  bne n2
  lda OFACE,x
  ldy #0
five: sec
  sbc #5
  bcc fives
  iny
  bne five
fives: tya
  clc
  adc #F_FLARECRATE
  jmp PUT_SLOT
n2: cmp #3
  bne n3
  ldy OFACE,x
  lda TELEPORTER_FRAMES,y
  jmp PUT_SLOT
n3: cmp #7
  bne n4
  lda OFACE,x          \ a flare: image_speed 0.3 of two pictures
  sta GTMP
  asl a
  adc GTMP
  ldy #0
tens: cmp #10
  bcc odd
  sbc #10
  iny
  bne tens
odd: tya
  and #1
  clc
  adc #F_FLARE
  jmp PUT_SLOT
n4: cmp #4
  bne sides
  lda OFRAME,x
  beq plain
  lda #F_CHESTOPEN
  jmp PUT_SLOT
sides: lda ITEM_LOOKS,y
  asl a
  bpl plain
  jmp SIDED
plain: cpy #$79
  beq frog
  cpy #IT_GOLDIDOL
  beq idol
  cpy #$7C
  beq bone
  cpy #IT_SCEPTRE-$80
  bcs own
  cpy #IT_LAMPITEM-$80
  lda ITEM_FRAMES,y
  bcc still
  adc OFACE,x          \ carry is set
  sbc #0
still: jmp PUT_SLOT
idol: lda AREA_NUMBER  \ in a graveyard it is the crystal skull
  cmp #1
  bne gold
  lda $7EE0
  and #2
  beq gold
  jsr THIRD_FRAMES
  lda #F_CRYSTALSKULL
  bne still            \ always
gold: lda ITEM_FRAMES,y
  jmp PUT_SLOT
bone: jsr THIRD_FRAMES
  jsr FISHBONE_POSE
  jmp PUT_SLOT
own: jsr THIRD_FRAMES  \ sceptre, crown and ankh: each is the first in its area's page
  lda #0
  cpy #IT_CROWN-$80
  bcs still
  lda OFACE,x          \ the sceptre has two sides
  bpl still
frog: jsr THIRD_FRAMES \ the bomb of a fire frog: three pictures in turn, 2 steps each
  lda OTIMERL,x
  lsr a
  sec
l: sbc #3
  bcs l
  adc #F_FROGBOMB+3
  bcs still            \ always
bomb: lda #0           \ never mirrored, not in his hands either
  sta FACING
  lda OTIMERH,x
  bne slow
  lda OTIMERL,x
  beq dark             \ not lit yet
  cmp #41
  bcs slow
  and #1
  bpl which
slow: lda OTIMERL,x
  \ Remainder modulo ten, also for the whole byte in an old save.
  cmp #160
  bcc r160
  sbc #160
r160:
  cmp #80
  bcc r80
  sbc #80
r80:
  cmp #40
  bcc r40
  sbc #40
r40:
  cmp #20
  bcc r20
  sbc #20
r20:
  cmp #10
  bcc r10
  sbc #10
r10:
  cmp #0
  beq dark
  cmp #6
  lda #0
  bcs which
  lda #1
which: beq dark
  lda #F_ARMED
  jmp PUT_SLOT
dark: lda ITEM_FRAMES+$68
  jmp PUT_SLOT
END-CODE

CODE HERO_AT \ his place and side
  lda H_X
  sec
  sbc CAMX
  sta SPRX
  lda H_X+1
  sbc CAMX+1
  sta SPRX+1
  lda H_Y
  sec
  sbc BASEY
  sta SPRY
  lda H_Y+1
  sbc BASEY+1
  sta SPRY+1
  lda H_FACE+1         \ the pictures look to the left
  eor #$FF
  and #$80
  lsr a
  sta FACING
  rts
END-CODE
CODE PUT_WHIP \ behind him at first, then before him
  lda H_WHIPTIMER      \ whip: steps 2-4 behind him, 6-12 before him, machete 2-4 and 6-11, mattock 2-5 and 6-12
  beq no
  cmp #12
  bcs no
  ldy IG_ATTACK
  beq whip
  dey
  bne behind
  cmp #11
  beq no
  cmp #7
  beq no
  bne which
whip: cmp #8
  beq no
behind: cmp #8
which: ldy IG_ATTACK   \ 1 machete, 2 mattock
  bcs rear
  dey
  bmi lash
  bne digs
  eor #$FF             \ oSlash.gml: a picture a step, and twice: 0 at H_WHIPTIMER 6 and 3
  adc #7
  cmp #3
  bcc slash
  sbc #3
  clc
slash: adc #F_SLASH
  bne front
digs: eor #$FF         \ oMattockHit.gml: two steps for a picture, in the last step it comes again
  adc #8
  lsr a
  cmp #3
  bcc hits
  lda #0
hits: clc
  adc #F_DIG
  bne front
lash: lda #F_WHIP
front: clc
  bcc shown
rear: lda #F_WHIPPRE
  dey
  bmi shown
  lda #F_MACHETEPRE
  dey
  bmi shown
  lda #F_MATTOCKPRE
shown: sta GTMP
  php
  jsr FIRST_FRAMES     \ Olmec's art has its own numbers of tiles
  jsr HERO_AT
  plp
  lda FACING
  pha
  lda IG_ATTACK+1      \ the side where it came
  eor #$FF
  and #$40
  sta FACING           \ the picture is turned as he was when it came
  bcc side
  eor #$40
  sta FACING
  eor #$40
side: cmp #0
  jsr beside
  pla
  sta FACING
no: rts
beside: beq left
  lda SPRX
  clc
  adc #16
  sta SPRX
  bcc put
  inc SPRX+1
  bcs put
left: lda SPRX
  sec
  sbc #16
  sta SPRX
  bcs put
  dec SPRX+1
put: lda GTMP
  jmp DRAW_FRAME
END-CODE
CODE PUT_CHAIN \ oChain.gml: four links at the quarters of the way from the ball to him, before everything
  ldy BALLS
  beq none
  lda #2               \ GX, GY: quarters, rounded
  sta GX
  sta GY
  lda #0
  sta GX+1
  sta GY+1
  sta FACING
  lda #4
link: pha
  ldy BALLS
  lda OXL-$80,y
  sta TEMP
  lda OXH-$80,y
  sta TEMP+1
  ldx #0
  jsr axis
  ldy BALLS
  lda OYL-$80,y
  sta TEMP
  lda OYH-$80,y
  sta TEMP+1
  ldx #2
  jsr axis
  lda #0               \ TEMP+1 is WINDOW_PENDING of draw.fth: left at 1 it would lend a window for nothing
  sta TEMP+1
  sec
  lda SPRX
  sbc CAMX
  sta SPRX
  lda SPRX+1
  sbc CAMX+1
  sta SPRX+1
  sec
  lda SPRY
  sbc BASEY
  sta SPRY
  lda SPRY+1
  sbc BASEY+1
  sta SPRY+1
  lda #F_CHAIN
  jsr DRAW_FRAME
  pla
  sec
  sbc #1
  bne link
none: rts
axis: sec
  lda H_X,x
  sbc TEMP
  sta SPRX,x
  lda H_X+1,x
  sbc TEMP+1
  sta SPRX+1,x
  clc
  lda SPRX,x
  adc GX,x
  sta GX,x
  sta SPRX,x
  lda SPRX+1,x
  adc GX+1,x
  sta GX+1,x
  cmp #$80
  ror a
  ror SPRX,x
  cmp #$80
  ror a
  ror SPRX,x
  sta SPRX+1,x
  clc
  lda SPRX,x
  adc TEMP
  sta SPRX,x
  lda SPRX+1,x
  adc TEMP+1
  sta SPRX+1,x
  rts
END-CODE
CODE PUT_PLACE \ A = frame; SPRX, SPRY = its SPRX in the level. Carry set when OAM is full
  pha
  lda SPRX
  sec
  sbc CAMX
  sta SPRX
  lda SPRX+1
  sbc CAMX+1
  sta SPRX+1
  lda SPRY
  sec
  sbc BASEY
  sta SPRY
  lda SPRY+1
  sbc BASEY+1
  sta SPRY+1
  pla
  jmp DRAW_FRAME
END-CODE
CODE PUT_BEAST \ X = slot of a creature, FACING is set
  lda CPIC,x           \ lists 75-126 are the third page: levels 5-15
  cmp #75
  bcs third
  lda OTYPE,x
  and #$7F
  tay
  jsr FRAMES_OF
  lda FACING
  beq left
  lda ITEM_LOOKS,y     \ turned round in its width
  and #$30
  jmp left
third: jsr THIRD_FRAMES
there: lda FACING
  beq left
  lda #16
left: sta GPX
  lda OFRAME,x
  ldy OTYPE,x
  cpy #93
  beq jaws
  jmp KING_DRAW_SLOT
jaws: jsr PUT_SLOT     \ the mega mouth has a second picture: GB_JAWS of game-beasts.fth
  bcs full
  ldx #3
l: lda $7F0D,x
  sta SPRX,x
  dex
  bpl l
  lda $7F12
  sta FACING
  lda $7F11
  jmp PUT_PLACE
full: rts
END-CODE
CODE PUT_HELD \ what he holds, before him
  ldx HELD
  lda OFL,x
  and #2
  bne beast
  jsr HERO_AT
  ldx HELD
  lda OTYPE,x
  and #$7F
  tay
  lda ITEM_LOOKS,y
  and #$40
  beq put
  lda FACING           \ the side is kept when he lets go
  cmp #1
  lda #0
  adc #0
  eor #1
  sta OFACE,x
put: lda IG_ATTACK    \ scrUseItem.gml 165, 213: while he swings machete or mattock it is not in his hands, but turns with him (oMattock.gml 15)
  beq show
  lda H_WHIPPING
  bne hidden
show: jmp PUT_ITEM
hidden: rts
beast: ldy SHOWN
l: dey
  bmi none
  lda 0,y
  and #63
  cmp HELD
  bne l
  lda 0,y
  and #$80
  lsr a
  sta FACING
  jmp PUT_BEAST
none: rts
END-CODE
CODE SECOND_FRAMES \ those of the boulder, the heads, dollars, poofs. Keeps X, Y
  lda A_FRAMES+1
  cmp MAPPER_BANK
  beq there
  sta MAPPER_BANK
  sta $5116
there: rts
END-CODE
CODE PUT_COMPASS \ scrDrawHUD.gml:52-74. Targets are the exit's top-left corner, or the Olmec door.
  lda HLEVEL
  cmp #16
  beq olmec
  lda HEND
  bpl exit
  rts
exit: lda HEND+1
  jsr tile
  sty SPRY+1
  sta SPRY
  lda HEND
  jsr tile
  jmp project
olmec: lda #$20       \ 544
  sta SPRY
  lda #2
  sta SPRY+1
  tay
  lda #$80           \ 640
project: sec
  sbc CAMX
  sta SPRX
  tya
  sbc CAMX+1
  tay
  lda SPRY
  sec
  sbc BASEY
  sta SPRY
  lda SPRY+1
  sbc BASEY+1
  sta SPRY+1
  ldx #0
  sty SPRX+1
  tya
  beq span
  bmi left
right: ldx #$40
  lda #0
  sta SPRX
  lda #1             \ the mirrored piece is eight pixels left of its origin
  bne side
span: lda SPRX
  cmp #241
  bcs right
  lda SPRY+1
  bmi none
  bne down
  lda SPRY
  cmp #240
  bcc none
down: lda SPRX
  cmp #4
  bcs bottom
  lda #4             \ the tile starts four pixels right of the origin
  sta SPRX           \ the leftmost eight pixels are masked by the PPU
bottom: lda #204
  ldy #F_COMPASS_DOWN
  bne draw
left: lda #8
  sta SPRX
  lda #0
side: sta SPRX+1
  lda SPRY+1
  bmi top
  bne corner
  lda SPRY
  cmp #240
  bcs corner
  cmp #19
  bcc top
  cmp #210
  bcc across
  lda #210
  bne across
top: lda #19
across: ldy #F_COMPASS_LEFT
  bne draw
corner: lda #206
  ldy #F_COMPASS_DOWN_LEFT
draw: sta SPRY
  lda #0
  sta SPRY+1
  stx FACING
  jsr SECOND_FRAMES
  tya
  jmp DRAW_FRAME
none: rts
tile: ldy #0
  sty SPRX+1
  .rep 4
  asl a
  rol SPRX+1
  .end
  ldy SPRX+1
  rts
END-CODE
CODE JET_ORIGIN \ The thrust alarm repeats after three fuel steps (characterStepEvent.gml:330).
  ldy H_FUEL
  lda burst,y
  beq quiet
  lda H_FACE+1
  bmi pointsLeft
  lda #$FC
  ldy #$FF
  bne nozzle
pointsLeft: lda #4
  ldy #0
nozzle: clc
  adc H_X
  sta FX_ORIGIN
  tya
  adc H_X+1
  sta FX_ORIGIN+1
  lda H_Y
  clc
  adc #6
  sta FX_ORIGIN+2
  lda H_Y+1
  adc #0
  sta FX_ORIGIN+3
  sec
  rts
quiet: clc
  rts
burst: .byte 0 1
  .rep 16
  .byte 0 0 1
  .end
END-CODE
CODE PUT_SIGNS \ the dollars, behind all else that is a sprite. Goods at rest are background and not in the list of what is drawn, so in a level
\ with a shop A = 81 adds them to it, bit 6, before the light looks at it, 82 takes them out of the count again: they stay behind it,
\ an FF after them. 80 draws: what he holds, then what is nearest to him, then the others. Carry set when OAM is full
  lsr a
  bcs add
  lsr a
  bcs split
  jmp draw
add: lda MOBS_HOME       \ no goods in the title bank's rooms
  cmp #COLD_BANK
  beq level
  cmp #START_BANK
  bne added
level: ldy #0
rest: cpy IG_COUNT
  bcs added
  ldx IG_ORDER,y
  lda OFL,x
  and #4
  beq a2
  jsr priced
  bcc a2
  txa
  ora #$40
  ldx SHOWN
  cpx #47
  bcs added
  sta 0,x
  inc SHOWN
a2: iny
  bne rest
added: rts
split: ldx SHOWN
  cpx #48
  bcs s
  lda #$FF
  sta 0,x
s: dex
  bmi s2
  lda 0,x
  and #$40
  bne s
s2: inx
  stx SHOWN
  rts
priced: lda OTYPE,x      \ carry set: a dollar belongs over slot X. Keeps X, Y
  cmp #T_DAMSEL
  bne goods
  lda IG_LADY
  bne yes
  lda LOADING          \ the first picture: she is made in the first step, with this mark
  beq no
  lda OEXTRA,x
  cmp #1
  beq yes
  bne no
goods: cmp #IT_ANKH
  beq price
  cmp #IT_PASTE
  bcc no
  cmp #IT_PARAPICKUP+1
  bcs no
price: lda OANIM,x       \ 1 a price, 2 a prize with a price
  beq no
  cmp #3
  bcs no
yes: sec
  rts
no: clc
  rts
draw: jsr SECOND_FRAMES
  ldx HELD
  lda HELD+1
  bne list
  jsr priced
  bcc list
  jsr sign
  bcc list
  rts
list: ldx SHOWN          \ the end of those at rest
l: cpx #48
  bcs ends
  lda 0,x
  cmp #$FF
  beq ends
  inx
  bne l
ends: stx DRAW_BOUNDS
  ldy #0               \ behind them the goods that are sprites, and the damsel
g: cpy SHOWN
  bcs near
  ldx 0,y
  txa
  and #63
  tax
  cpx HELD
  bne g1
  lda HELD+1
  beq g2
g1: jsr priced
  bcc g2
  txa
  ldx DRAW_BOUNDS
  cpx #48
  bcs near
  sta 0,x
  inc DRAW_BOUNDS
g2: iny
  bne g
near: ldy SHOWN
  sty DRAW_BOUNDS+1    \ the nearest until now
  lda #$FF
  sta GTMP
n: cpy DRAW_BOUNDS
  bcs first
  lda 0,y
  and #63
  tax
  sec
  lda OXL,x
  sbc H_X
  sta GI
  lda OXH,x
  sbc H_X+1
  jsr abs
  bne n2
  sta GPX
  sec
  lda OYL,x
  sbc H_Y
  sta GI
  lda OYH,x
  sbc H_Y+1
  jsr abs
  bne n2
  clc
  adc GPX
  bcs n2
  cmp GTMP
  bcs n2
  sta GTMP
  sty DRAW_BOUNDS+1
n2: iny
  bne n
first: ldy SHOWN
  sty GI
  cpy DRAW_BOUNDS
  bcs none
  ldx DRAW_BOUNDS+1    \ it changes places with the first
  lda 0,x
  pha
  lda 0,y
  sta 0,x
  pla
  sta 0,y
  lda H_TIME           \ the others from the first or from the last, in turn: where there are too many on a line, they flicker
  lsr a
  bcc d
  jsr put
  bcs full
back: dec DRAW_BOUNDS
  ldy DRAW_BOUNDS
  cpy GI
  beq none
  jsr put
  bcc back
  rts
d: ldy GI
  cpy DRAW_BOUNDS
  bcs none
  jsr put
  bcs full
  inc GI
  bne d
none: clc
full: rts
put: lda 0,y
  and #63
  tax
  jmp sign
abs: beq pos             \ GI and A = a distance, two bytes: A = its size, one less if it is negative; Z clear if that is more than a byte
  cmp #$FF
  bne far
  lda GI
  eor #$FF
  jmp fits
pos: lda GI
fits: sta GI
  lda #0
  cmp #0
  php
  lda GI
  plp
far: rts
sign: lda #0
  sta GPX
  sta FACING
  jsr AT_SLOT
  lda SPRY
  sec
  sbc #12
  sta SPRY
  bcs in
  dec SPRY+1
in: lda DOLLARTIME
  ldy #F_DOLLAR
  cmp #6
  bcc have
  iny
  cmp #8
  bcc have
  iny
have: tya
  jmp DRAW_FRAME
END-CODE
CODE EFFECTS_FROM \ A = 12: late effects; 80-82: PUT_SIGNS. Carry set when OAM is full
  bpl effects
  jmp PUT_SIGNS
effects: cmp #12
  beq late
  ldy #0
  cmp #16
  bne impacts
  ldy #2
  lda #0
  beq start
impacts: cmp #8
  bne start
  lda EFF_SEEN
  and #3
  cmp #3
  bne noJar
  iny
  lda #7               \ the caller has checked for full OAM; zero here can be empty
  bne start
noJar: clc
  rts
late: lda EFF_ANY
  beq lastImpact
  bmi rubbleOnly
  lda #16
  jsr effects
  bcs finish
  lda #0
  jsr effects
  bcs finish
rubbleOnly: lda EFF_SEEN
  lsr a
  bcc lastImpact
  lda #4
  jsr effects
  bcs finish
lastImpact: lda #8
  jmp effects
finish: rts
start: sty GPX
  sta GI
  jsr SECOND_FRAMES
one: ldx GI
  ldy EFF_T,x
  beq next
  cpx #4
  bcs lowKind
  cpy #6
  bcc highOrdinary
  lda GPX
  cmp #2
  beq point
  bne next
highOrdinary: lda GPX
  beq point
  bne next
lowKind: cpy #32
  bcs sceneDue
  cpy #28
  bne ordinary
  lda EFF_XH,x
  cmp #$10
  bcc ordinary
lastfx:
  lda GPX
  bne point
  beq next
sceneDue: lda SPARE
  cmp #6                \ leave a margin for blink6 colour admission
  bcs lastfx
  bcc next
ordinary: lda GPX
  bne next
point:
  lda EFF_XL,x         \ kept 8 too far to the right: see RARE_SHOW
  sec
  sbc #8
  sta SPRX
  lda EFF_XH,x
  and #$0F             \ above it the drops of blood less 1
  sbc #0
  sta SPRX+1
  lda EFF_YL,x
  sta SPRX+2
  lda EFF_YH,x
  sta SPRX+3
  cpx #4
  bcs piece
  cpy #6
  bcs icon
  lda EFF_A,x
  cpy #4
  beq heart
  bcs yell
  tax
  lda poofs,x
  cpy #2
  bcc puff
  beq west
  jsr east
  jmp puff
west: jsr back
puff: ldx GI
  ldy EFF_A,x
  lda poofs,y
  clc
  adc #F_POOF
  bne put
heart: jsr up
  lda EFF_A,x
  and #1
  clc
  adc #F_HEART
  bne put
icon: lda EFF_A,x
  lsr a
  lsr a
  jsr up
  tya
  sec
  sbc #6
  asl a
  tay
  ldx GI
  lda EFF_A,x
  tax
  lda pickupPhase,x
  beq iconFrame
  iny
iconFrame: lda PICKUP_FRAMES,y
  jmp firstput
pickupPhase: .byte 0 0 1 0 1 0 0 1 0 1 0 0 1 0 1 0 0 1 0 1
             .byte 0 0 1 0 1 0 0 1 0 1 0 0 1 0 1 0 0 1 0 1
piece: cpy #14
  bcc rubble
  jmp particle
rubble: tya            \ of a wall
  clc
  adc #F_RUBBLE-6
  bne put
yell: ldy #0
ten: cmp #10
  bcc tens
  sbc #10
  iny
  bne ten
tens: tya
  jsr up
  lda #F_YELL
put: jsr at
result: bcs out
next: lda GPX
  cmp #1
  beq earlier
  inc GI
  lda GI
  and #3
  bne one
  clc
out: rts
earlier: dec GI
  lda GI
  cmp #4
  bcs one
  clc
  rts
east: clc
  adc SPRX
  sta SPRX
  bcc e
  inc SPRX+1
e: rts
back: eor #$FF
  sec
  adc SPRX
  sta SPRX
  bcs e
  dec SPRX+1
  rts
up: eor #$FF
  sec
  adc SPRX+2
  sta SPRX+2
  bcs e
  dec SPRX+3
  rts
at: pha
  lda #0
  sta FACING
  pla
  jmp PUT_PLACE
poofs: .byte 0 0 0 1 1 2 2 2 3 3 4 4 4 5 5 5 6 6 7 7 8 8 8
particle: lda EFF_A,x
  cpy #32
  bcc common
  jmp scene
common:
  cpy #16
  bcc dust
  cpy #18
  bcc blood
  cpy #20
  bcc leaf
  cpy #21
  beq spark
  bcs extra
  lsr a
  lsr a
  clc
  adc #F_PARTICLES+4
  jmp put
spark: lsr a
  lsr a
  jsr up
  lda #F_SPARK
  jmp put
extra: cpy #24
  bcc existing
  jmp details
existing: cpy #23
  beq pickup
  asl a
  clc
  adc SPRY
  sta SPRY
  bcc exhaust
  inc SPRY+1
exhaust: lda EFF_A,x
  cmp #3
  bcc flame
  lsr a
  clc
  adc #F_POOF
  jmp put
flame: lda #F_SPARK
  jmp put
pickup: lsr a
  jsr up
  lda #F_PARTICLES+1
  jmp put
dust: tax
  lda poofs,x
  clc
  adc #4
  jsr side
  jmp puff
blood: lsr a
  tax
  lda arc,x
  jsr up
  txa
  jsr side
  ldx GI
  lda EFF_A,x
  lsr a
  lsr a
  lsr a
  clc
  adc #F_PARTICLES
  jmp put
leaf: lsr a
  clc
  adc SPRX+2
  sta SPRX+2
  bcc drift
  inc SPRX+3
drift: ldx GI
  lda EFF_A,x
  lsr a
  lsr a
  jsr side
  ldx GI
  lda EFF_A,x
  lsr a
  lsr a
  and #1
  clc
  adc #F_PARTICLES+2
  jmp put
side: pha
  tya
  lsr a
  pla
  bcs toRight
  jmp back
toRight: jmp east
arc: .byte 0 3 5 5 3 0 0 0
details: cpy #25
  bcc bubble
  beq drip
  cpy #28
  bcc bones
  beq smoke
  cpy #31
  beq ice
  jsr side
stillpuff: ldx GI
  ldy EFF_A,x
  lda poofs,y
  clc
  adc #F_POOF
  jmp put
smoke: ldy EFF_XH,x
  cpy #$10
  bcc stillpuff
  cpy #$20
  bcs jarshard
  tay
  cpy #10
  bcc jarframe
  lda #1
  jsr up
jarframe:
  lda jarphase,y
  clc
  adc #F_JAR_SMOKE
firstput: pha
  jsr FIRST_FRAMES
  pla
  jsr at
  php
  jsr SECOND_FRAMES
  plp
  jmp result
jarphase: .byte 0 0 0 1 1 2 2 2 3 3 4 4 4 5 5 6 6 6 7 7 8 8 8  \ the burn has a ninth, transparent frame
jarshard: cpy #$50
  bcs skullbone
  tax
  lda jarfall,x
  clc
  adc SPRY
  sta SPRY
  bcc shardx
  inc SPRY+1
shardx: txa
  asl a
  cpy #$30
  bcc shardleft
  cpy #$40
  bcs shardart
  jsr east
  jmp shardart
shardleft: jsr back
shardart: lda #F_RUBBLE+3  \ the same outline with the pot's amber in its two highlight pixels
  jmp put
jarfall: .byte 0 0 0 1 3 6 9 12 16 \ floor(0.6 * age * (age - 1) / 2)
skullbone: tax
  lda bonelift,x
  jsr up
  txa
  cpy #$60
  bcs boneright
  jsr back
  jmp boneframe
boneright: jsr east
boneframe: lda bonephase,x
  clc
  adc #F_SKULL_BONE
  jmp firstput
bonelift: .byte 0 2 3 4 4 4 3 1 0
bonephase: .byte 0 0 0 0 1 1 1 2 2
scene: cpy #34
  bcs lavafx
  cpy #33
  bcc sceneLeaf
  tax
  lda jarfall,x
  jsr down
  lda #F_DRIP
  jmp third
sceneLeaf: tax
  lsr a
  jsr down
  txa
  lsr a
  lsr a
  ldy GI
  pha
  lda EFF_XL,y
  lsr a
  pla
  bcs lefteffect
  jsr east
  jmp leafart
lefteffect: jsr back
leafart: lda leafframe,x
  jmp third
leafframe: .byte F_LEAF0 F_LEAF0 F_LEAF0 F_LEAF0 F_LEAF0 F_LEAF1 F_LEAF1 F_LEAF1 F_LEAF1 F_LEAF1 F_LEAF2 F_LEAF2 F_LEAF2 F_LEAF2 F_LEAF2
lavafx: beq lavaburn
  tax
  lda bonelift,x
  jsr up
  lda #F_LAVA_FLAME
  jmp firstput
lavaburn: cmp #$FF
  bne burnPhase
  jmp next
burnPhase: tay
  lda jarphase,y
  clc
  adc #F_LAVA_BURN
  jmp firstput
down: clc
  adc SPRY
  sta SPRY
  bcc downs
  inc SPRY+1
downs: rts
ice: lda EFF_XH,x      \ ICE_FX of compiler/particles.js
  .rep 4
  lsr a
  .end
  tay
  cpy #4
  beq frogflame
  bcs trail
  lda EFF_A,x
  cpy #2
  bcc slow
  asl a
  cpy #3
  bne slow
  jsr east             \ two a step to the middle of the boss
  lda EFF_A,x
slow: tax
  lda icephase,x
  clc
  adc icefirst,y
  tay
  lda icefx,y
  jmp third
icephase: .byte 0 0 0 1 1 2 2 2 3 3 4 4 4 5 5 6 6 6 7 7 8 8 8  \ cold frames at floor(age * 0.4)
icefirst: .byte 0 5 14 22
icefx: .byte F_ICE0 F_ICE1 F_ICE2 F_ICE3 F_ICE4 F_ICE5 F_ICE6 F_ICE7 F_ICE8 F_ICE9 F_ICE10 F_ICE11 F_ICE12 F_ICE13
  .byte F_ICE14 F_ICE15 F_ICE16 F_ICE17 F_ICE18 F_ICE19 F_ICE20 F_ICE21 F_ICE22 F_ICE23 F_ICE24 F_ICE25 F_ICE26 F_ICE27
frogflame: lda EFF_A,x
  lsr a
  lsr a
  tax
  lda frogrise,x
  jsr up
  txa
  jsr east
  txa
  clc
  adc #F_FROG_FLAME
  jmp third
frogrise: .byte FROG_FLAME_Y0 FROG_FLAME_Y1 FROG_FLAME_Y2 FROG_FLAME_Y3 FROG_FLAME_Y4
trail: cpy #5
  beq magmatrail
  lda EFF_A,x
  jsr up
  ldx GI
  ldy EFF_A,x
  ldx fastfx,y
  lda ropefire,x
  jmp third
magmatrail: ldy EFF_A,x
  ldx poofs,y
  lda magmafx,x
  jmp third
fastfx: .byte 0 0 1 2 3 4 4 5 6 7 8 8
magmafx: .byte F_MAGMA_TRAIL0 F_MAGMA_TRAIL1 F_MAGMA_TRAIL2 F_MAGMA_TRAIL3 F_MAGMA_TRAIL4
ropefire: .byte F_ROPE_FIRE0 F_ROPE_FIRE1 F_ROPE_FIRE2 F_ROPE_FIRE3 F_ROPE_FIRE4 F_ROPE_FIRE5 F_ROPE_FIRE6 F_ROPE_FIRE7 F_ROPE_FIRE8
bubble: jsr up
  ldx GI
  lda EFF_A,x
  lsr a
  lsr a
  tay
  lda bubbles,y
  bne third
drip: asl a
  clc
  adc SPRY
  sta SPRY
  bcc falling
  inc SPRY+1
falling: lda AREA_NUMBER
  cmp #2
  beq colddrip
  lda #F_DRIP
  bne third
colddrip: lda #F_ICE_DRIP
  jmp third
bones: lsr a
  tax
  lda arc,x
  jsr up
  txa
  jsr side
  txa
  and #3
  tay
  lda bone,y
  ldy AREA_NUMBER      \ on the temple's page they lie elsewhere: the tomb lord's
  cpy #3
  bne third
  clc
  adc #BONES_3
third: pha
  jsr THIRD_FRAMES
  pla
  jsr at
  php
  jsr SECOND_FRAMES
  plp
  jmp result
bubbles: .byte F_BUBBLE0 F_BUBBLE1 F_BUBBLE2
bone: .byte F_BONE0 F_BONE1 F_BONE2 F_BONE1
END-CODE
CODE PUT_BOULDER \ carry set when OAM is full
  lda LIGHT_HIDES
  bmi nothing
  lda BL_ON
  bne boulder
nothing: clc
  rts
\ SPRX+2 is SPRY
boulder: jsr SECOND_FRAMES
  ldx #3
b: lda BL_STATE,x
  sta SPRX,x
  dex
  bpl b
  lda BL_STATE+5       \ rolling to the left it turns the other way
  asl a
  lda BOULDERAT+1
  bcc right
  eor #3
right: clc
  adc #F_BOULDER
  ldy #0
  sty FACING
  jmp PUT_PLACE
END-CODE
CODE PUT_SPEARS \ of the traps in levels 5-8 and 13-15, see area-cells.fth: columns at 66E8, rows, states. Carry set when OAM is full
  lda AREA_NUMBER
  lsr a
  bcs some
  rts
some: jsr THIRD_FRAMES
  lda #0
  sta FACING
  sta GI
l: ldx GI
  cpx $67A8
  bcs none
  lda $6718,x
  and #$3F
  sec
  sbc #20
  cmp #29              \ there is no picture in its first two steps
  bcs next
  tay
  lda L_ENABLED
  beq visible          \ the previous dark picture's bit 6 can survive relighting
  lda $6718,x
  and #$40
  bne next
visible:
  lda $6718,x
  asl a                \ carry: to the left
  lda pics,y
  bcs left
  adc #5
  pha
  lda $66E8,x
  adc #1
  bne place
left: pha
  lda $66E8,x
  sbc #1
place: sta SPRX
  lda $6700,x
  sta SPRY
  lda #0
  sta SPRX+1
  sta SPRY+1
  .rep 4
  asl SPRX
  rol SPRX+1
  asl SPRY
  rol SPRY+1
  .end
  pla
  ldy AREA_NUMBER
  clc
  adc first-1,y
  jsr PUT_PLACE
  bcs out
next: inc GI
  bne l
none: clc
out: php
  jsr FIRST_FRAMES
  plp
  rts
first: .byte F_SPEARS_1 0 F_SPEARS_3
pics: .byte 0 1 2 4 4 4 4 4 4 4 4 3 2 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0
END-CODE
CODE PUT_LAST \ behind all else: dollars, then the heads
  lda IG_SHOP
  bmi heads
  lda #$80             \ PUT_SIGNS
  jsr DRAW_COLD_EFFECTS
  bcs out
heads: lda #1
  sta GI
h: ldx GI
  lda HEADS_F,x
  beq n
  lda LIGHT_HIDES
  and headbits,x
  bne n
  jsr SECOND_FRAMES
  lda #0
  sta FACING
  sta SPRX+1
  sta SPRY+1
  lda HEADS_C,x
  .rep 4
  asl a
  rol SPRX+1
  .end
  sta SPRX
  lda HEADS_R,x
  .rep 4
  asl a
  rol SPRY+1
  .end
  cpx #1
  bcs kali
  adc #12              \ the idol's hangs lower
kali: sta SPRY
  lda HEADS_F,x
  jsr PUT_PLACE
  bcs out
n: dec GI
  bpl h
  clc
out: rts
headbits: .byte 1 2
END-CODE
CODE DRAW_HERO
  jmp DRAW_HERO_EXTRA
END-CODE
CODE PUT_BLOCK_SPRITES
  ldx #0
  stx FACING
  jsr odd              \ the ceiling is 12 sprites wide: turn about, so that no part of it is never seen
  bcc first
  ldx H_BLOCKCOUNT
  dex
first: stx GI
loop: ldy GI
  cpy LOOSE
  bcc block
  lda AREA_NUMBER      \ 2 or 3
  lsr a
  cmp #1
  bne done
  cpy H_BLOCKCOUNT
  bcs done
  lda BFALL,y
  and #64
  beq next
block:
  lda BSTAT,y
  lsr a
  bcc next
  tya
  asl a
  asl a
  tay
  lda H_BLOCKS,y
  sec
  sbc CAMX
  sta SPRX
  lda H_BLOCKS+1,y
  sbc CAMX+1
  sta SPRX+1
  lda H_BLOCKS+2,y
  sec
  sbc BASEY
  sta SPRY
  lda H_BLOCKS+3,y
  sbc BASEY+1
  sta SPRY+1
  ldy GI
  lda BFALL,y
  and #64
  bne plate
  lda #F_BLOCK
  jsr KING_ICE_BLOCK
  bcs full
  bcc next
plate: jsr SECOND_FRAMES \ of the ice caves and the temple: the giant tiki head is sDarkFall or sSmashTrap there, the hole sSmashTrapLit, compiler/art-area.js
  lda BFALL,y          \ in the temple: smash trap, lit, ceiling, lower and upper half of a door, that half in the wall
  and #7
  tay
  lda AREA_NUMBER
  lsr a
  bcs stone
  ldy #0
stone: lda stones,y
  clc
  beq hidden
  cpy #2               \ the ceiling: its teeth grow while it comes down its first three pixels
  bne put
  lda GI
  asl a
  asl a
  tay
  lda H_BLOCKS+2,y
  and #15
  cmp #3
  lda #F_BOULDER
  bcs put
  lda #F_BOULDER+3
put: jsr DRAW_FRAME
hidden:
  jsr FIRST_FRAMES     \ keeps carry
  bcs full
next: jsr odd
  bcc on
  dec GI
  bpl loop
  bmi done
on: inc GI
  bne loop
odd: lda AREA_NUMBER   \ carry set: from the last to the first
  cmp #3
  bne even
  lda H_TIME
  lsr a
  rts
even: clc
  rts
done: clc
full: rts
stones: .byte F_TIKI F_HOLE F_BOULDER F_BOULDER+1 F_BOULDER+2 0
END-CODE
CODE KING_CREATURES_FIRST \ alternate OAM priority for the creatures and loose ice
  lda AREA_NUMBER
  cmp #2
  bne done
  lda H_BLOCKCOUNT
  beq done
  lda H_TIME
  and #1
  bne done
  ldy SHOWN
find: dey
  bmi done
  lda 0,y
  and #63
  tax
  lda OTYPE,x
  cmp #T_YETI_KING
  bne find
  sec
  rts
done: clc
  rts
END-CODE
CODE FINISH_LAYERS
  jsr DRAW_TUNNEL_HEAD
  lda COLOUR_SCRATCH+32
  beq offered
  lda #$DE
  sta $5115
  jsr $A000
  lda #$81
  sta $5115
offered: jmp BLINK_END
END-CODE
CODE DRAW-SPRITES
  stx XSAVE
  lda IG_SHOP
  bpl shop
  jsr LIT_AWAY
begin: jsr BLINK_BEGIN
  sta COLOUR_SCRATCH+32
  sta COLOUR_SCRATCH+34
  sta OAMNEXT
  sta SAFEPIECE
  sta HERO_LAYER_BUDGET
  jsr SHAKE_Y
  sec
  sbc #23
  sta BASEY
  tya
  sbc #0
  sta BASEY+1
  jsr WINDOW_BEGIN
  lda #$DE
  sta $5115
  jsr $BF80            \ game-hud-heart.fth
  lda #$81
  sta $5115
  lda H_GEAR_HI
  and #HG_COMPASS
  beq scene
  lda MOBS_HOME
  cmp #COLD_BANK
  beq compass
  cmp #START_BANK
  bne scene
compass: lda #$FB
  sta $5115
  jsr $AFEE            \ PUT_COMPASS, with the drawing code still mapped at C000
  lda #$81
  sta $5115
scene: jsr KING_DRAW_BEGIN
  jsr FIRST_FRAMES      \ the whip uses the area's frame table
  ldy BALLS
  beq whip
  jsr DRAW_COLD_CHAIN
whip: jsr PUT_WHIP
  lda HELD+1
  bmi hero
  jsr PUT_HELD
  jsr FIRST_FRAMES      \ held objects can select the second table
hero: lda BLINK        \ the ghost hides the hero with bit 7, bit 0 is the current blink phase
  bmi blocks
  and #1
  bne blocks
seen: lda AREA_NUMBER  \ in a man trap?
  beq whole
  lda $7F6B            \ AHIDDEN of area-more.fth
  bne blocks
whole: jsr DRAW_HERO
  bcs full
blocks: jsr KING_CREATURES_FIRST
  bcs creatures
  jsr PUT_BLOCK_SPRITES
  bcs full
creatures: jsr PUT_BOULDER
  bcs far
  jsr FIRST_FRAMES
  lda BOOMS   \ explosions first, ropes last
  beq others
  lda #0
  sta GI
boom: ldx GI
  cpx SHOWN
  bcs others
  lda 0,x
  and #63              \ bit 7: a creature that looks to the right
  tax
  lda OTYPE,x
  cmp #$E9
  bne noboom
  lda #0
  sta GPX
  lda OFRAME,x
  clc
  adc #F_EXPLOSION
  jsr PUT_SLOT
  bcs far
noboom: inc GI
  bne boom
far: jmp full
unrotated: lda #0
  beq start
others: lda SHOWN
  sta DRAW_BOUNDS
  cmp #14             \ avoid changing window priority on longer lists
  bcc unrotated
  cmp #17
  bcs unrotated
  lda H_TIME          \ advance the cut by 3/64 after each pair of steps
  lsr a
  and #63
  sta DRAW_BOUNDS+1
  asl a
  adc DRAW_BOUNDS+1
  asl a
  asl a
  sta $5205
  lda SHOWN
  sta $5206
  lda $5206             \ floor(paired phase * SHOWN / 64)
  beq start
  lda H_TIME
  lsr a
  lda $5206
  bcs start
  lda SHOWN             \ the descending pass starts just before the same cut
  sec
  sbc $5206
start:
  sta DRAW_BOUNDS+1
  sta GI
  lda OLMEC_RASTER
  bne olmec
mob: ldy GI
  cpy DRAW_BOUNDS
  bcs wrap
  lda 0,y
  and #$80
  lsr a
  sta FACING
  lda 0,y
  and #63
  tax
  lda OFL,x
  and #2
  beq thing
  cpx HELD             \ he holds it: PUT_HELD has drawn it
  bne free
  lda HELD+1
  beq drawn
free: jsr PUT_BEAST
  bcs far
  bcc drawn
wrap: lda DRAW_BOUNDS+1
  beq ropes
  sta DRAW_BOUNDS
  lda #0
  sta DRAW_BOUNDS+1
  sta GI
  beq mob
ropes: jsr FIRST_FRAMES
  jsr KING_CREATURES_FIRST
  bcc ready_rope
  jsr PUT_BLOCK_SPRITES
  bcs full
ready_rope: lda ROPESEEN
  beq end
  lda #0
  sta GI
  sta FACING
rope: ldx GI
  cpx SHOWN
  bcs end
  lda 0,x
  and #63
  tax
  lda OTYPE,x
  cmp #$EB
  beq pull
  cmp #$ED
  bne norope
pull: jsr PUT_ROPE
  bcs full
norope: inc GI
  bne rope
thing: jsr PUT_ITEM
  bcs full
drawn: inc GI
  bne mob
end: lda #$FB
  sta $5115
  jsr $AFEB            \ PUT_SPEARS
  lda #$81
  sta $5115
  bcs full
  jsr PUT_LAST
  bcs full
  jsr KING_DRAW_END
full: php
  jsr FINISH_LAYERS
  plp
  bcs ready
  lda EFF_ANY
  bne drawEffects
  lda EFF_SEEN
  and #2
  beq hideTail
drawEffects: lda #12               \ acquisition icons lead the effects after actor and colour admission
  jsr DRAW_COLD_EFFECTS
  bcs ready
hideTail: ldx OAMNEXT
hide: txa              \ the others out of sight: one at a time to a multiple of eight, then eight at once
  and #$1F
  beq many
  lda #$F8
  sta OAM,x
  inx
  inx
  inx
  inx
  bne hide
  beq ready
many: jmp HIDE_OAM_TAIL
shop: lda #$81
  jsr DRAW_COLD_EFFECTS
  jsr LIT_AWAY
  lda #$82
  jsr DRAW_COLD_EFFECTS
  jmp begin
ready: lda #1
  sta OAMREADY
  ldx XSAVE
  rts
olmec:
  lda #$DD
  sta $5115
  jsr $BFFA
  lda #$81
  sta $5115
  bcs full
  bcc end
END-CODE
DECIMAL
