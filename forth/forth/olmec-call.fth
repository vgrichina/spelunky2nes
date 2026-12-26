\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ olmec-call.fth: Olmec's words on the fixed side, after mobs-call.fth, collide.fth and the EFFECT and SHAKE of the game. His code is in PRG bank 88: olmec.fth.
\ A new level 16, after HERO-INIT and the push blocks: x y OLMEC-INIT, then the three addresses below. Every step, in this order:
\   OLMEC-PUSH, HERO-STEP (pad 0 while OLMEC-ASLEEP?), the view, OLMEC-CLOCK, all creatures and things, OLMEC-STEP, the lava's spurts, OLMEC-BALLS,
\   the magma men, the magma, OLMEC-CRASH, OLMEC-TOLD. Then the picture: OLMEC-LOOK, OLMEC-CELL.
\ He is the last 16 of H_BLOCKS while he lives: what lets push blocks fall, be pushed or be drawn has to stop OLMEC-BLOCKS before the end.
HEX
CODE OLMEC_DOOR \ Y = which, A = for it. A, 7210 .. 7215 come back
  sta $3A
  lda $06CE
  pha
  lda #$D8
  jsr MOBS_BANK
  lda $3A
  jsr $DFFD
  sta $3A
  pla
  jsr MOBS_BANK
  lda $3A
  rts
END-CODE
CODE OLMEC_A \ ( -- a ) of the last door
  dex
  dex
  lda $3A
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
CODE OLMEC_7210! \ ( n -- )
  lda 0,x
  sta $7210
  lda 1,x
  sta $7211
  inx
  inx
  rts
END-CODE
CODE OLMEC_7212! \ ( n -- )
  lda 0,x
  sta $7212
  lda 1,x
  sta $7213
  inx
  inx
  rts
END-CODE
CODE OLMEC_INIT
  ldy #0
  jmp OLMEC_DOOR
END-CODE
CODE OLMEC_PUSH \ A = 1: his blocks have changed, now or in the last step
  ldy #1
  jsr OLMEC_DOOR
  ldy #13
  jsr OLMEC_DOOR
  beq same
  jmp GRID_DIRTY
same: rts
END-CODE
CODE OLMEC_CLOCK
  ldy #2
  jmp OLMEC_DOOR
END-CODE
CODE OLMEC_STEP
  ldy #3
  jsr OLMEC_DOOR
  beq same
  jmp GRID_DIRTY
same: rts
END-CODE
CODE OLMEC_BALLS
  ldy #4
  jmp OLMEC_DOOR
END-CODE
CODE OLMEC_CRASH
  ldy #5
  jsr OLMEC_DOOR
  beq same
  jmp GRID_DIRTY
same: rts
END-CODE
CODE OLMEC_ASK
  ldy #6
  jmp OLMEC_DOOR
END-CODE
CODE OLMEC_LOOK
  ldy #7
  jmp OLMEC_DOOR
END-CODE
CODE OLMEC_CAMERA
  ldy #8
  jmp OLMEC_DOOR
END-CODE
CODE OLMEC_HEAR
  ldy #9
  jmp OLMEC_DOOR
END-CODE
CODE OLMEC_CELLASK
  lda #0
  ldy #10
  jmp OLMEC_DOOR
END-CODE
CODE OLMEC_CELLDONE
  lda #1
  ldy #10
  jmp OLMEC_DOOR
END-CODE
CODE OLMEC_BALL
  ldy #11
  jmp OLMEC_DOOR
END-CODE
CODE OLMEC_HOOK0
  lda #0
  ldy #12
  jmp OLMEC_DOOR
END-CODE
CODE OLMEC_HOOK2
  lda #2
  ldy #12
  jmp OLMEC_DOOR
END-CODE
CODE OLMEC_HOOK4
  lda #4
  ldy #12
  jmp OLMEC_DOOR
END-CODE
CODE OLMEC_STATE \ A = as OLMEC-FLAGS, nothing is forgotten
  ldy #14
  jmp OLMEC_DOOR
END-CODE
: OLMEC-INIT ( x y -- ) OLMEC_7212! OLMEC_7210! OLMEC_INIT BLOCKS_REBUILD ;
: OLMEC-MAKES OLMEC_7210! OLMEC_HOOK0 ;  \ ( address -- ) native: a creature is born, A = type, 7210 .. 7213 = x, y. CREATURE_MAKE
: OLMEC-GOLD OLMEC_7210! OLMEC_HOOK2 ;   \ ( address -- ) native: gold was in a wall, A = 0 or 1: big; 7210, 7211 = column, row
: OLMEC-WAKES OLMEC_7210! OLMEC_HOOK4 ;  \ ( address -- ) native: one who kneels gets up, X = slot, A = type. The slot must not have the old type after it
: OLMEC-PUSH OLMEC_PUSH ;
: OLMEC-CLOCK OLMEC_CLOCK ;
: OLMEC-STEP OLMEC_STEP ;
: OLMEC-BALLS OLMEC_BALLS ;
: OLMEC-CRASH OLMEC_CRASH ;
: OLMEC-FLAGS ( -- flags ) OLMEC_STATE OLMEC_A ; \ bit 0: all are asleep, 1: he goes on without the hero, 2: he lives
: OLMEC-ASLEEP? ( -- flag ) OLMEC-FLAGS 1 AND ;
: OLMEC-BLOCKS ( -- n ) OLMEC-FLAGS 4 AND IF 10 ELSE 0 THEN ; \ how many of H_BLOCKS are his
: OLMEC-TOLD ( -- flags ) \ once a step: his sounds, the shaking; bit 3: begin his song, bit 4: he has just died, count it, the door is open
  BEGIN OLMEC_HEAR OLMEC_A DUP WHILE DUP 29 = SACTIVE C@ 29 = AND IF DROP ELSE EFFECT THEN REPEAT DROP
  OLMEC_ASK OLMEC_A 7210 C@ DUP IF SHAKE ELSE DROP THEN ;
: OLMEC-LOOK ( -- x y jewel picture other ) \ where to draw him; picture 0 .. 11; other: not the picture of the last time
  OLMEC_LOOK 7210 @ 7212 @ 7215 C@ 1 AND 7214 C@ OLMEC_A ;
: OLMEC-CAMERA ( -- x y ) OLMEC_CAMERA 7210 @ 7212 @ ; \ while all are asleep
: OLMEC-CELL ( -- kind look column row flag ) \ the next cell to draw, for 3 TALL-CALL; not more than 2 a step
  OLMEC_CELLASK 7210 C@ 7211 C@ 7212 C@ 7213 C@ OLMEC_A ;
: OLMEC-CELL-DONE OLMEC_CELLDONE ;
CODE OLMEC_BALLNO \ ( n -- )
  lda 0,x
  inx
  inx
  jmp OLMEC_BALL
END-CODE
: OLMEC-BALL ( n -- x y picture flag ) OLMEC_BALLNO 7210 @ 7212 @ 7214 C@ OLMEC_A ; \ flag 0: no more balls
DECIMAL
