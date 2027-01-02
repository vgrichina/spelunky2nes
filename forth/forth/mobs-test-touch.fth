\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ What the test ROMs that only step creatures do when one meets the hero. In the game such contacts go into a queue (game-touch.fth);
\ here they count at once. The creatures' files come right before this one, behind mobs-test.fth: their MAX is a variable.
\ compiler/mobs-test-calls.js leads the creature banks' calls to these words on the fixed side.
HEX
CODE MT_SMALL \ snake, bat, spiders, skeleton
  lda H_STATE
  cmp #15
  beq air
  cmp #16
  bne side
air: lda MDYL
  bmi stomp
  cmp #8
  bcs side
stomp: jsr MSTOMP
  jsr MLESS
  beq kill
  bcs far
kill: lda #1
  sta MFATE
far: rts
side: jmp MHURT
END-CODE
CODE MT_HUMAN \ caveman
  lda H_STATE
  cmp #15
  beq air
  cmp #16
  bne side
air: lda MDYL
  bmi stomp
  cmp #5
  bcs side
stomp: jsr MSTOMP
  lda #98
  sta MSTAT,x
  lda #200
  sta MTIME,x
  lda #0
  sta OVXL,x
  sta OVYL,x
  lda #$FA
  sta OVYH,x
  lda #2
  ldy MDXL
  cpy #8
  bcc vx
  lda #$FE
vx: sta OVXH,x
  jsr MLESS
  beq dies
  bpl far
dies: inc MSTAT,x     \ 99
far: rts
side: jsr MHURT
  bcc far
  lda MDYH             \ he is higher: up with him
  bpl far
  lda #$FA
  sta H_VY+1
  lda #0
  sta H_VY
  rts
END-CODE
CODE MT_SPIDER \ A = 1: it hurts twice
  sta MGO
  .fast SPIDER-CONTACT r3-keeper-spider.fth rts
END-CODE
CODE MT_KEEPER \ MKTOUCH in bank 23, which has called. Its MOBS_HIT is made for the time between the steps, and this is in the middle of one:
  jsr MGOES            \ it takes the random numbers from MRANDOM
  lda MGONE            \ and would put the order right that the loop is still going through
  pha
  lda #0
  sta MGONE
  jsr $DFB5
  pla
  ora MGONE
  sta MGONE
  rts
END-CODE
CODE MT_TOUCH \ X = slot, after MDIST, in the caller's bank
  lda OTYPE,x
  cmp #MT_CAVEMAN
  bne n1
  jmp MT_HUMAN
n1: cmp #MT_GHOST
  bne n2
  jmp MGHOST_HIT
n2: cmp #MT_GIANTHANG
  bne n3
  lda #0
  jmp MT_SPIDER
n3: cmp #MT_GIANT
  bne n4
  lda #1
  jmp MT_SPIDER
n4: cmp #MT_SHOPKEEPER
  bne n5
  jmp MT_KEEPER
n5: cmp #MT_SKELETON
  beq bones
  jmp MT_SMALL
bones: jsr MT_SMALL
  lda MFATE
  beq out
  jmp MSKULL
out: rts
END-CODE
CODE MT_KEEPER_SIDE \ MKTOUCH: he grabs or hurts him, in bank 24
  lda #$98
  jsr MOBS_BANK
  jsr $DFFD
  lda #$97
  jmp MOBS_BANK
END-CODE
CODE MT_CAVE_BLOW \ may a blow stun this caveman? Carry set: yes, and he lies
  lda MSTAT,x   \ keep the standalone hit gate in step with FX_CAVE_BLOW
  cmp #98
  bcc cv
  lda MP3
  cmp #1               \ oCaveman.gml 4_576: a machete can cut a stunned one
  beq cv
  cmp #5
  beq cv
  cmp #6
  bne out
cv: lda #98
  sta MSTAT,x
  sta MFLY
  lda #200
  ldy MP3
  cpy #5
  bne long
  lda #20
long: sta MTIME,x
  sec
  rts
out: clc
  rts
END-CODE
DECIMAL
