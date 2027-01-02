\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ The loop over all creatures, and the small ones: bank 15, behind mobs.fth.
HEX
\ --- snake ---
CODE MSNAKE
  .fast SNAKE snake.fth rts
END-CODE

\ --- bat ---
CODE MCEILING
  .fast CHECK-CEILING r3-mobs2-contact.fth lda MT
  rts
END-CODE
CODE MAIM8 \ MAX, MAY = distances from our middle, MSGX, MSGY their signs; carry set if one is over 159
  lda MDXL
  sec
  sbc #8
  tay
  lda MDXH
  sbc #0
  sta MSGX
  beq xplus
  cmp #$FF
  bne far
  tya
  beq far
  eor #$FF
  tay
  iny
xplus: sty MAX
  cpy #160
  bcs far
  lda MDYL
  sec
  sbc #8
  tay
  lda MDYH
  sbc #0
  sta MSGY
  beq yplus
  cmp #$FF
  bne far
  tya
  beq far
  eor #$FF
  tay
  iny
yplus: sty MAY
  cpy #160
  rts
far: sec
  rts
END-CODE
CODE MDIRECTION \ speed 1 towards MAX, MAY; not both 0
  ldy MAX
  lda MAY
  cmp MAX
  bcc flat             \ y smaller
  beq equal
  ldy MAY              \ x smaller
  lda MAX
flat: sta MD           \ smaller; Y = larger
  sta $5205
  lda MAL,y
  sta $5206
  lda $5206
  sta MT
  lda MAH,y
  sta $5206
  lda $5205
  clc
  adc MT
  sty MT
  tay
  lda MOCT,y
  tay
  beq found
  lda MAT,y            \ one too high?
  sta $5205
  lda MT
  sta $5206
  lda MD
  cmp $5206
  bcc lower
  bne found
  lda $5205
  beq found
lower: dey
  jmp found
equal: ldy #16
found: lda MAY         \ steep: x gets the sine
  cmp MAX
  beq shallow
  bcs steep
shallow: lda MUXL,y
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
signs:
  .fast AIM-SIGNS mobs-motion.fth rts
END-CODE
CODE MWITHIN \ A = r, up to 160: carry clear: the hero is less than r from our middle; needs MDIST
  sta MD
  jsr MAIM8
  bcc on               \ on into the next word
  rts
on:
END-CODE
CODE MNEARER \ carry clear: MAX * MAX + MAY * MAY < MD * MD; needs both below 160
  jsr MSQUARE
  sta MT2
  lda MD
  sta $5205
  sta $5206
  lda MT
  cmp $5205
  lda MT2
  sbc $5206
  rts
END-CODE
CODE MREACHES \ A = r, up to 160: carry clear: less than r between the spider's box and the hero's; needs MDIST
  sta MD
  lda #0
  sta MAX
  sta MAY
  lda MDXH             \ gap in x: d - half - 14 or 2 - d - half
  bmi xm
  bne far
  lda MDXL
  sec
  sbc #14
  bcc rows
  sbc H_HALF
  bcc rows
  sta MAX
  jmp rows
xm: cmp #$FF
  bne far
  lda #2
  sec
  sbc MDXL             \ 2 - d, d = -1 .. -256
  bcs far
  sec
  sbc H_HALF
  bcc rows
  sta MAX
rows: lda MDYH            \ gap in y: d - top - 15 or -d - 2
  bmi ym
  bne far
  lda MDYL
  sec
  sbc #15
  bcc sum
  sbc H_TOP
  bcc sum
  sta MAY
  jmp sum
ym: cmp #$FF
  bne far
  lda #0
  sec
  sbc MDYL
  beq far
  sec
  sbc #2
  bcc sum
  sta MAY
sum: lda MAX
  cmp MD
  bcs far
  lda MAY
  cmp MD
  bcs far
  jmp MNEARER
far: sec
  rts
END-CODE
CODE MBAT
  .fast BAT bat.fth rts
END-CODE

\ --- spider ---
CODE MHANG \ hangs until the hero is under it. Then the same slot becomes a spider, made last
  .fast SPIDER-HANGS spider.fth rts
END-CODE
CODE MSPIDER
  .fast SPIDER spider.fth rts
END-CODE

CODE MKEEPER_NEW \ X = slot of a new shopkeeper. OEXTRA: 64 he walks about, 56 his number
  .fast KEEPER-EXTRA rare-mobs-level.fth lda OEXTRA,x
  lsr a
  lsr a
  lsr a
  and #7
  tay
  lda MBIT,y
  ora MKMADE
  sta MKMADE
  lda #0
  sta MKTURN,y
  sta MKFIRE,y
  lda MBIT,y
  and MKANGRY
  beq n9
  lda #2
  sta MSTAT,x
n9: rts
END-CODE
CODE MLISTS \ X = slot: its thing of the level is made, and its place in the order is by its number there
  stx MSX
  lda OSOURCE,x        \ made: note it in THINGS + 4 * number + 3
  sta MT
  ldy #0
  sty MP+1
  asl a
  rol MP+1
  asl a
  rol MP+1
  adc #<THINGS
  sta MP
  lda MP+1
  adc #>THINGS
  sta MP+1
  ldy #3
  lda (MP),y
  ora #$80
  sta (MP),y
  ldy MCOUNT
loop: tya
  beq put
  ldx MORDER-1,y
  lda OSOURCE,x
  cmp MT
  bcc put
  txa
  sta MORDER,y
  dey
  jmp loop
put: ldx MSX
  txa
  sta MORDER,y
  inc MCOUNT
  rts
END-CODE
CODE MADOPT \ X = slot of a new thing of the kind creature: first values, and its place in the order
  .fast ADOPTS adopt.fth rts   \ the rule: forth/stitch/adopt.fth
END-CODE
CODE MNEW \ find what WAKE-OBJECTS has made: a creature's flags are then 3
  ldx #56
group: lda OFL,x
  cmp #3
  beq some
  lda OFL+1,x
  cmp #3
  beq some
  lda OFL+2,x
  cmp #3
  beq some
  lda OFL+3,x
  cmp #3
  beq some
  lda OFL+4,x
  cmp #3
  beq some
  lda OFL+5,x
  cmp #3
  beq some
  lda OFL+6,x
  cmp #3
  beq some
  lda OFL+7,x
  cmp #3
  beq some
next: txa
  sec
  sbc #8
  tax
  bpl group
  rts
some: stx MI
  lda #8
  sta MJ
one: lda OFL,x
  cmp #3
  bne not
  lda OTYPE,x
  beq free
  jsr MADOPT
  jmp not
free: sta OFL,x
not: inx
  dec MJ
  bne one
  ldx MI
  jmp next
END-CODE
CODE MAROUND \ A high, Y low: mark cells two before to one after
  sta MC0
  tya
  ldy MC0
  jsr M_GRID_MULTIPLE
  sta MC0
  .fast BLOCK-CELL-RANGE r3-mobs2-map.fth rts
END-CODE
CODE M_BODY_LOOKS \ The level 16-only scan runs from the phase bank.
  tax
  lda #$D9
  sta $5115
  jsr $BE00
  lda #$81
  sta $5115
  rts
END-CODE
6899 CONSTANT M_TRAP_BYTES  \ size of temple block list, FF means no saved grid
68A2 CONSTANT M_TRAP_STATE  \ 0 no trial, 1 new grid, 2 grid matches the last rebuild
36 CONSTANT M_MAP_OFFSET
37 CONSTANT M_MAP_DIRTY
16 CONSTANT M_MAP_MATCH
7FDC CONSTANT M_BODY_START

CODE M_BOULDER_LOOKS
  tax
  sec                 \ who is within 64 of it across looks again: a dead body at rest may have lain on it
  lda H_BLOCKS,x
  sbc #64
  sta MC0
  lda H_BLOCKS+1,x
  sbc #0
  sta MC1
  ldy MCOUNT
  beq none
near: ldx MORDER-1,y
  sec
  lda OXL,x
  sbc MC0
  sta MT
  lda OXH,x
  sbc MC1
  bne away
  lda MT
  bmi away
  lda OSTATUS,x
  ora #2
  sta OSTATUS,x
away: dey
  bne near
none: rts
END-CODE
CODE M_CLEAR_GRID
  lda #0
  sta MUNAL
  ldy #24               \ 99 bytes plus padding
clear:
  .rep 4
  sta MBLKCOL+I*25,y
  .end
  dey
  bpl clear
  rts
END-CODE
CODE M_OLMEC_GRID
  lda MI
  cmp $7FDC                \ Olmec starts after the loose blocks.
  bne skip
  lda $05E5
  beq skip
  lda #$D9
  sta $5115
  jsr $BD80
  lda #$81
  sta $5115
  rts
skip: clc
  rts
END-CODE
CODE M_GRID_RECORD \ push block MI: MJ = its bit, X and M_MAP_OFFSET = its place in H_BLOCKS, M_MAP_MATCH not 0 = off the grid
  lda MI
  and #7
  tay
  lda MBIT,y
  sta MJ
  lda MI
  lsr a
  lsr a
  lsr a
  tay
  lda MI
  asl a
  asl a
  tax
  stx M_MAP_OFFSET
  lda MCROOKED,y
  and MJ
  sta M_MAP_MATCH
  rts
END-CODE
CODE M_MARK_GRID
  ldy H_BLOCKS,x
  lda H_BLOCKS+1,x
  jsr MAROUND
  ldy MC0
cols: lda MBLKCOL,y
  ora MJ
  sta MBLKCOL,y
  iny
  cpy MC1
  bcc cols
  beq cols
  ldy H_BLOCKS+2,x
  lda H_BLOCKS+3,x
  jsr MAROUND
  ldy MC0
rows: lda MBLKROW,y
  ora MJ
  sta MBLKROW,y
  iny
  cpy MC1
  bcc rows
  beq rows
  rts
END-CODE
CODE M_REBUILD_BLOCKS
  .fast REBUILD-BLOCK-GRID r3-mobs2-map.fth rts
END-CODE
CODE M_INVALIDATE_LOOKS
  ldy MCOUNT
  beq out
l: ldx MORDER-1,y
  lda OSTATUS,x
  ora #2
  sta OSTATUS,x
  dey
  bne l
out: rts
END-CODE
CODE MCHANGED
  .fast MAP-CHANGED r3-mobs2-map.fth rts
END-CODE
FAST-WORDS mobs-level.fth
CODE MOBS_LEVEL_CLEAR
  .fast LEVEL-CLEAR r3-mobs-level.fth rts
END-CODE
CODE MOBS_CLEAR_MARKS \ clear the packed level arrays
  lda #0
  ldy #22              \ MSQUIRT .. MKSHOP
z: sta MSQUIRT,y
  dey
  bpl z
  ldy #9
z2: sta MHITG,y
  sta MKFIRE-2,y       \ the two before it are set by SHOP_INIT, later
  dey
  bpl z2
  rts
END-CODE
CODE MOBS_LEVEL_PREP
  .fast RESET-LEVEL-STATE rare-mobs-level.fth rts
END-CODE
MT_GIANTHANG CONSTANT LEVEL_SPIDER
MT_SHOPKEEPER CONSTANT LEVEL_KEEPER
37 CONSTANT M_LEVEL_SLOT
16 CONSTANT M_LEVEL_EXTRA
CODE M_LEVEL_BYTE
  lda (MP),y
  rts
END-CODE
CODE M_LEVEL_STYLE
  ldy #3
  sta (MP),y
  rts
END-CODE
CODE M_LEVEL_SHOP_SLOT \ first unused shop number, up to seven
  lda MKALL
  ldy #0
nth: lsr a
  bcc number
  iny
  cpy #7
  bcc nth
number: sty M_LEVEL_SLOT
  rts
END-CODE
CODE M_REGISTER_SHOP
  .fast REGISTER-SHOP r3-mobs2-level.fth rts
END-CODE
CODE M_MAKE_SLEEPER
  stx MSAVE
  ldx #63
slot: ldy OTYPE,x
  beq free
  dex
  bpl slot
  bmi full
free: lda MP          \ use the thing pointer to clear this slot across the arrays
  pha
  lda MP+1
  pha
  lda #<OTYPE
  sta MP
  lda #>OTYPE
  sta MP+1
  txa
  tay
  ldx #24
clear: lda #0
  sta (MP),y
  clc
  lda MP
  adc #64
  sta MP
  bcc next
  inc MP+1
next: dex
  bne clear
  tya
  tax
  pla
  sta MP+1
  pla
  sta MP
  .fast SLEEPING-SPIDER rare-mobs-level.fth ldy #1
  lda (MP),y           \ column and row, times 16
  jsr times
  sta OXL,x
  lda MC1
  sta OXH,x
  ldy #2
  lda (MP),y
  jsr times
  sta OYL,x
  lda MC1
  sta OYH,x
  ldy MC0
  tya
  sta OSOURCE,x
  lda #1
  sta CREATED,y
  jsr MADOPT           \ the first in the order; those with lower numbers come before it
full: ldx MSAVE
  rts
times: ldy #0
  sty MC1
  .rep 4
  asl a
  rol MC1
  .end
  rts
END-CODE

CODE MOBS_SCAN_LEVEL
  .fast SCAN-LEVEL r3-mobs2-level.fth rts
END-CODE

LIST: MOBS_INIT MOBS_LEVEL_CLEAR MOBS_CLEAR_MARKS MOBS_LEVEL_PREP THINGS MP ! MOBS_SCAN_LEVEL ;

37 CONSTANT M_BIG_AWAKE
CODE MBIG \ giant spider's wider wake window
  .fast GIANT-WAKE-WINDOW r3-mobs2-step.fth lda M_BIG_AWAKE
  lsr a
  rts
END-CODE
CODE MRATE \ after a late step, those far from the hero take turns: carry set = not in this step
  lda #0
  sta MTWICE
  cpx MHOLDS
  beq usual
  lda MUNAL            \ only what moves in whole pixels, does not fall and meets no moving block
  bne usual
  lda OVXL,x
  ora OVYL,x
  bne usual
  lda OTYPE,x
  cmp #MT_SNAKE
  beq floor
  cmp #MT_SKELETON
  beq floor
  cmp #MT_BAT
  beq ask
  cmp #MT_HANG
  beq ask
  cmp #MT_SPIDER       \ these only while they wait
  beq still
  cmp #MT_BONES
  beq lies
  cmp #MT_CAVEMAN
  bne usual
lies: lda MSTAT,x
  bne usual
still: lda OVXH,x
  bne usual
floor: lda OVYH,x
  bne usual
ask: jsr engine        \ 0 not now, 1 as usual, 2 for two steps
  cmp #1
  bcc skip
  beq usual
  sta MTWICE
  lda MTIME,x          \ its waiting too
  bmi usual
  cmp #2
  bcc usual
  dec MTIME,x
usual: clc
  rts
skip: sec
  rts
engine: jmp (MRATEAT)
END-CODE
CODE MOBS_NEW \ the new ones of WAKE-OBJECTS into the order now, before things fly. MOBS_STEP does it else
  lda CREATURE_EPOCH
  cmp MEPOCH
  beq none
  sta MEPOCH
  stx MSAVE
  jsr MNEW
  ldx MSAVE
none: rts
END-CODE
35 CONSTANT M_STEP_SLOT
36 CONSTANT M_STEP_ACTION
MT_SIGHT CONSTANT MT_SIGHT_TYPE
MT_GHOST CONSTANT MT_GHOST_TYPE
MT_BULLET CONSTANT MT_BULLET_TYPE
MT_GIANT CONSTANT MT_GIANT_TYPE
MT_GIANTHANG CONSTANT MT_GIANT_HANG_TYPE
MT_DAMSEL CONSTANT MT_DAMSEL_TYPE

CODE M_STEP_BEGIN
  .fast BEGIN-MOB-STEP r3-mobs2-step.fth rts
END-CODE
CODE M_STEP_SELECT
  .fast SELECT-MOB-STEP r3-mobs2-step.fth rts
END-CODE
CODE M_STEP_FLYING
  .fast NOTE-FLYING r3-mobs2-step.fth rts
END-CODE
CODE M_STEP_REMOVE
  .fast NOTE-REMOVED r3-mobs2-step.fth rts
END-CODE
CODE MOBS_STEP \ A = 0 at the end. Otherwise step slot X in bank A, then resume at +3.
  jmp begin
  jmp done
begin: stx MSAVE
  ldx #9
hits: lda MHITG,x
  beq h
  dec MHITG,x
h: dex
  bpl hits
  ldx #3
r: lda MRANDOM,x
  sta MRX,x
  dex
  bpl r
  jsr M_STEP_BEGIN
next: ldy MRI
  cpy MN0
  bcc one
  jmp end
one: inc MRI
  ldx MORDER,y
  stx M_STEP_SLOT
  jsr M_STEP_SELECT
  lda M_STEP_ACTION
  beq keep
  cmp #2
  beq t4
  lda OTYPE,x
  cmp #MT_SNAKE
  bne t1
  jsr MSNAKE
  jmp done
t1: cmp #MT_BAT
  bne t2
  jsr MBAT
  jmp done
t2: cmp #MT_HANG
  bne t3
  jsr MHANG
  jmp done
t3: cmp #MT_SPIDER
  bne t4
  jsr MSPIDER
done: lda MFATE
  bne fate
keep: jsr M_STEP_FLYING
  jmp next
t4: lda OTYPE,x
  cmp #MT_CAVEMAN
  beq human
  cmp #MT_SKELETON
  beq b16
  cmp #MT_SIGHT
  beq b16
  cmp #MT_BONES
  beq b16
  cmp #MT_GIANT
  beq giant
  cmp #MT_GIANTHANG
  bne b17
giant: jsr MBIG
  bcs b
  dec OFL,x            \ and sleeps sooner at the other sides
  jmp keep
human: cpx MHOLDS
  beq b
  lda $7F77
  bne spear
b16: lda #$90
  rts
b17: cpx MHOLDS
  beq b
  cmp #MT_SHOPKEEPER
  bne bullet
  lda $7F77
  bne spear
  beq b23
bullet: cmp #MT_BULLET
  beq b23
b: lda OTYPE,x
  cmp #85
  bcc mines
  cmp #$E0
  bcs mines
  lda $7F77
  bne spear
  lda #$A8
  rts
spear: lda #$AD
  rts
mines: lda #$91
  rts
b23: lda #$97
  rts
fate: ldy #0
  sty MFATE
  cmp #2
  beq last
  jsr M_STEP_REMOVE
  jmp next
last: ldy MRI          \ behind all others, which move up at once: a search in this step finds each of them once. It steps from the next step on
up: cpy MCOUNT
  bcs behind
  lda MORDER,y
  sta MORDER-1,y
  iny
  bne up
behind: txa
  sta MORDER-1,y
  dec MRI
  dec MN0
  jmp next
end: ldx #3
w: lda MRX,x
  sta MRANDOM,x
  dex
  bpl w
  ldx MSAVE
  lda #0
  rts
END-CODE
DECIMAL
