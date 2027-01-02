\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ room.fth: the hero in a room that is no level: the title (title.fth) and the scores (scores.fth). Compiled into the bank of each.
HEX
HIDE
: TL_GROUND ( -- f )  H_STATE C@ A - 4 U< ;
: TL_FRESH \ before the first look at the pad, keeping LIFE
  0 7DE7 19 TL_FILL 0 7DD0 16 TL_FILL ;
: TL_STILL \ effects, held things and camera
  0 CAMX ! 18 CAMY ! 0 SHOWN C! 0 BOOMS C! 0 ROPESEEN C!
  0 BLINK C! 0 TSHOWN C! 0 MODE C! 0 PAUSED C! 0 IG_ATTACK !
  0 HEADS_F ! 0 EFF_ANY C! 0 EFF_WAIT C! 0 EFF_T 8 TL_FILL
  0 BL_ON C! -1 HELD ! FF IG_SHOP C! ;
CODE TL_MAP_BITS ( a -- ) \ 15 rows, two bytes of wall bits each
  lda 0,x
  sta PTR
  lda 1,x
  sta PTR+1
  inx
  inx
  ldy #0
cell: tya
  and #7
  bne bit
  tya
  lsr a
  lsr a
  lsr a
  tay
  lda (PTR),y
  sta TEMP
  tya
  asl a
  asl a
  asl a
  tay
bit: asl TEMP
  lda #0
  bcc put
  lda #K_WALL
put: sta KIND,y
  iny
  cpy #240
  bne cell
  rts
END-CODE
: TL-MAP-CELLS ( a -- )  10 COLS C! F ROWS C! TL_MAP_BITS ;
TL_PAL 11 + CONSTANT TL_BODY_INK1
TL_PAL 12 + CONSTANT TL_BODY_INK2
TL_PAL 13 + CONSTANT TL_BODY_INK3
: TL_TUNNEL_BODY \ the head's outline uses S0 ink as in play
  HHERO C@ 2 = IF F TL_BODY_INK1 C! 17 TL_BODY_INK2 C! 11 TL_BODY_INK3 C! THEN ;
H_FACE 1 + CONSTANT TL_FACING
IG_ATTACK 1 + CONSTANT TL_SWING
CODE TL_WHIPS \ 12 steps from the press on. Down and B on the ground is no whip
  .fast ROOM-WHIP room-whip.fth rts   \ the rule: forth/stitch/room-whip.fth
END-CODE
CODE TL_HERO_TILES
  lda #0
  sta $5130
  .rep 8
  lda SPRITE_CHR_NEXT+I
  sta $5120+I
  .end
  rts
END-CODE
: TL-ROOM-TILES ( first -- )
  TL_HERO_TILES 2 5130 C! TL_SPRITES 5127 C!
  4 FOR DUP 4 R@ - 5128 + C! 1+ NEXT DROP ;
: TL-CLOCK  X_H_CLOCK HERO_BANK WITH-BANK ; \ his clock, that all speeds share, in steps in which he himself does not move
: TL-MOVE  4 H_HP ! X_REMEMBER COLD_BANK WITH-BANK  IN C@ X_HERO_STEP LEVEL-DATA WITH-BANK ;
: TL-UP? ( -- f ) \ wants to go in at a door: asked before the whip, as in oPlayer1.gml 945
  H_WHIPPING C@ 0= IN C@ 8 AND 0= 0= AND TL_GROUND AND ;
: TL-WHIP  TL_WHIPS H_WHIPTIMER C@ 7 = IF 3 EFFECT THEN ;
: TL-IN  1C EFFECT 1 MODE C! 0 ANIMAT ! 0 H_WHIPTIMER C! ; \ through the door
: TL-CHANGE ( hero -- ) \ at the end of a changing door, oPlayer1.gml
  DUP HHERO C@ = IF DROP 0 THEN HHERO C!
  0 MODE C! 0 H_VX ! A H_STATE ! 0 ANIMAT ! ;
: TL-NOISE  X_NOISE COLD_BANK WITH-BANK EFFECT ;
DECIMAL
