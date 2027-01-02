\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ mobs-test.fth: the creatures' steps on command from player/test/mobs.js, without picture and interrupts.
\ The test writes hero, view, push blocks and map; the creatures and their random numbers are only ever read.
HEX
VARIABLE MT-COMMAND
VARIABLE MT-DONE
CODE MT_READY
  sei
  lda #$40
  sta $4017
  lda #0
  sta $2000
  sta $2001
  sta $5204
  lda #$82
  sta $5116
  rts
END-CODE
VARIABLE MT_SLOT       \ slot or type for the words below, and what came out
VARIABLE MT_X
7D10 CONSTANT MT_LIST \ slots that were found; the game keeps its own things here
0A BUFFER MT_ARGS      \ type x y vx vy
CODE MT-HIT
  stx MT_X
  ldx MT_SLOT
  jsr CREATURE_HIT
  ldx MT_X
  rts
END-CODE
CODE MT-MAKE
  stx MT_X
  lda MT_SLOT
  jsr CREATURE_MAKE
  stx MT_SLOT
  ldx MT_X
  rts
END-CODE
CODE MT-ANGER \ MT_SLOT: FF the hero, FE all, see MANGER
  ldy MT_SLOT
  jsr KEEPER_ANGER
  rts
END-CODE
CODE MT_ANGER_FAR \ bank 23 asks bank 24 which shopkeeper gets angry; in the game IG_FAR does it
  lda #$98
  jsr MOBS_BANK
  jsr $DFEE
  lda #$97
  jmp MOBS_BANK
END-CODE
CODE MT-FIND
  stx MT_X
  lda #0
  sta MT_SLOT
  tay
loop: jsr CREATURE_FIND
  bcc none
  tya
  pha
  ldy MT_SLOT
  txa
  sta MT_LIST,y
  inc MT_SLOT
  pla
  tay
  jmp loop
none: ldx MT_X
  rts
END-CODE
7210 CONSTANT MT_COL
7211 CONSTANT MT_ROW
6000 CONSTANT MT_CELLS
: MT_CELL
  MT_COL C@ MT_X C!
  MT_ROW C@ 1 MAX 1 - 2A * MT_CELLS + MT_X C@ +
  DUP C@ 7 = IF 0 OVER C! THEN
  2A + 0 SWAP C! ;
CODE MT_DROP \ 7210 = 4 * block: the later ones move up
  ldx $7210
  dec H_BLOCKCOUNT
  lda H_BLOCKCOUNT
  asl a
  asl a
  sta MT_X
loop: cpx MT_X
  beq done
  lda H_BLOCKS+4,x
  sta H_BLOCKS,x
  inx
  jmp loop
done: rts
END-CODE
LIST: MT_HOOKS
  ['] MT_CELL 2 + BOULDER_BREAK !
  ['] MT_DROP 2 + BOULDER_DROP ! ;
: MT-DO
  MT-COMMAND C@
  DUP 1 = IF POOL-INIT MOBS-INIT TRAPS-INIT BOULDER-OFF THEN
  DUP 2 = IF WAKE-OBJECTS TRAPS-STEP MOBS-STEP THEN
  DUP 3 = IF MT-HIT THEN
  DUP 4 = IF MT-FIND THEN
  DUP 5 = IF MT-MAKE THEN
  DUP 7 = IF THROTTLE-STEP THEN
  DUP 8 = IF MOBS-WHIP-BEGIN THEN
  DUP 9 = IF MOBS-WHIP-BOX THEN
  DUP 0A = IF MOBS-BLAST-BEGIN THEN
  DUP 0B = IF MOBS-BLAST-BOX THEN
  DUP 0C = IF MT_ARGS @ MT_ARGS 2 + @ MT_ARGS 4 + @ MT_ARGS 6 + @ MT_ARGS 8 + @ MOBS-ITEM-SPAWN MT_SLOT ! THEN
  DUP 10 = IF WAKE-OBJECTS MOBS-NEW THEN
  DUP 11 = IF TRAPS-STEP MOBS-STEP THEN
  DUP 0D = IF MT_ARGS @ MT_ARGS 2 + @ BOULDER-MAKE THEN
  DUP 0E = IF BOULDER-END THEN
  DUP 0F = IF BOULDER-STEP THEN
  6 = IF MT-ANGER THEN
  0 MT-COMMAND C! 1 MT-DONE +! ;
: MAIN
  COLD MT_READY MT_HOOKS 82 MOBS_HOME !
  2A COLS C! 22 ROWS C! 0 MT-COMMAND C! 0 MT-DONE !
  BEGIN MT-COMMAND C@ IF MT-DO THEN AGAIN ;
DECIMAL
