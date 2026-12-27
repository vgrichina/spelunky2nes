\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-jump.fth: frog, fire frog and zombie, `hopper` in reference/area-jungle.js. Bank 40.
\ MSTAT: 0 waits, 1 jumps, 2 lands. MTIME: steps still to wait.
HEX
CODE AFROGBOMB \ a fire frog is gone: a bomb, going off after 120 steps
  lda #IT_FROGBOMB
  jsr ATHING
  bcc full
  lda #120
  sta OTIMERL,x
  lda #12              \ from 6 left to 6 right, 4 above to 8 below
  sta OWIDTH,x
  sta OHEIGHT,x
  ldx AMINE
full: rts
END-CODE
CODE ASKULL \ a zombie is gone: its skull flies off
  lda AREA_NUMBER
  cmp #1
  bne skull
  lda #26
  ldy #8
  jsr AFX_AT
skull: lda #3
  jsr MROLLN
  eor #$FF             \ -(1 + n)
  sta MAY
  jsr AROLL4
  sta MAX
  jsr AROLL4
  eor #$FF
  sec
  adc MAX              \ the first - the second
  sta MAX
  lda #MT_SKULL
  jsr ATHING
  bcc full
  lda MAX
  sta OVXH,x
  lda MAY
  sta OVYH,x
  ldx AMINE
full: rts
END-CODE
CODE ASTILL \ no speed; A = 0
  lda #0
  sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  sta OVYH,x
  rts
END-CODE
CODE AFROG_MARK \ compiler/area-beasts.js links GB_WOKEN here; the creature test has no picture lists
  rts
  .byte 0 0 0 0 0 0
END-CODE
CODE AQUENCH \ a fire frog in water: the same slot becomes a frog, made last. One that dies in this step leaves its bomb too
  jsr MROLL
  asl a
  lda #0
  rol a
  sta OFACE,x
  ldy #0               \ MXL, MXH, MYL, MYH
keep: lda MXL,y
  pha
  iny
  cpy #4
  bne keep
  jsr AMOVE
  lda OHP,x
  beq bomb
  bmi bomb
  jsr ACRUSHED
  bcc whole
bomb: jsr AFROGBOMB
whole: pla
  sta OYH,x
  pla
  sta OYL,x
  pla
  sta OXH,x
  pla
  sta OXL,x
  lda #AT_FROG
  sta OTYPE,x
  lda #$0A
  sta OFL,x
  lda #$FF
  sta OSOURCE,x
  lda #1
  sta OHP,x
  jsr ASTILL
  sta MTIME,x
  sta APIC,x
  lda #2
  sta OSTATUS,x
  sta MFATE
  jmp AFROG_MARK       \ an item can kill it before its next picture
END-CODE
CODE AHOPPER_CONTACT \ the game links this contact to the shared queue
  jmp ATOUCH
  .rep 10
  .byte 0
  .end
END-CODE
CODE AHOPPER
  lda #0
  jsr MLOAD
  lda OTYPE,x
  cmp #AT_FIREFROG
  bne common
  lda AWET
  lsr a
  bcc common
  lda #8
  jsr ASWIMS
  bcc common
  jmp AQUENCH
common: lda #51
  jsr ACOMMON
  jsr AMOVE
  lda AGRAV
  jsr MFALL
  jsr ACRUSHED
  bcs dies
  lda OHP,x
  beq dies
  bpl lives
dies: inc MFATE
  lda OTYPE,x
  cmp #AT_FIREFROG
  bne d1
  jmp AFROGBOMB
d1: cmp #AT_ZOMBIE
  bne d2
  jmp ASKULL
d2: rts
lives: lda MCR
  beq nr
  ldy #$FF
  jsr sideways
nr: lda MCL
  beq nl
  ldy #1
  jsr sideways
nl: lda MSTAT,x
  beq waits
  cmp #1
  beq jumps
  lda MCB              \ lands
  beq landed
  jsr ASTILL
  sta MSTAT,x
  lda OTYPE,x
  cmp #AT_FROG         \ the zombie comes before the frogs: carry clear
  lda #61
  ldy #40
  bcc rolls
  lda #31
  ldy #10
rolls: sty MAX
  jsr MROLLN
  clc
  adc MAX
  sta MTIME,x
landed: jmp over
sideways: tya          \ away from the wall
  sta OVXH,x
  lda #0
  sta OVXL,x
  rts
jumps: lda MCB
  bne leaps
  lda #2
  sta MSTAT,x
  jmp over
waits: sta OVXL,x      \ A = 0
  sta OVXH,x
  ldy MTIME,x
  beq looks
  dec MTIME,x
  lda OTYPE,x          \ a zombie looks while it waits
  cmp #AT_ZOMBIE
  bne landed
  jsr AGAPS
  bcs landed
  jsr MSQUARE
close: cmp #9          \ 48 pixels: 9 * 256
  bcs landed
  lda ASWIM
  bne landed
  beq goes
looks: jsr AGAPS
  bcs over
  jsr MSQUARE
  cmp #$10             \ 64 pixels
  bcs over
  lda OTYPE,x
  cmp #AT_ZOMBIE
  bne goes
  lda ASWIM            \ not after one who swims
  bne over
goes: inc MSTAT,x
  lda OLDNOISE          \ let an impact in the same step take precedence
  bne over
  lda #42              \ oFrog.gml and oFireFrog.gml:85
  ldy OTYPE,x
  cpy #AT_ZOMBIE
  bne cue
  lda #43              \ oZombie.gml:91
cue: sta OLDNOISE
  bne over
leaps: lda #3
  sta MAX              \ how fast sideways
  lda OTYPE,x
  cmp #AT_ZOMBIE
  bne high
  jsr AROLL4
  beq high
  lda #1               \ mostly it only shuffles
  sta MAX
  jsr MROLL            \ -(1 + roll(2))
  asl a
  lda #$FF
  sbc #0
  eor #1               \ carry 1: FF, 0: FE
  bne upward
high: lda #3           \ -(2 + roll(3))
  jsr MROLLN
  eor #$FF
  sec
  sbc #1
upward: sta OVYH,x
  lda #0
  sta OVYL,x
  jsr ADX
  ldy MAX
  lda #1
  bit MDXH
  bpl turned
  tya                  \ to the left
  eor #$FF
  tay
  iny
  lda #0
turned: sta OFACE,x
  jsr sideways
over: lda MCT
  beq picture
  lda #0
  sta OVYL,x
  lda #1
  sta OVYH,x
picture: ldy OTYPE,x
  lda APICS-AT_FIRST,y
  ldy MCB
  bne down
  clc
  adc #1
down: sta APIC,x
  jmp AHOPPER_CONTACT
END-CODE
DECIMAL
