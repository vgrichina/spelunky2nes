\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-mobs.fth: the creatures' place in a step, their pictures and sounds. In bank 21. Their rules: banks 15 and 16, see mobs-call.fth.
\ The tables C_ come from build/art/mines/creature-states.json, by compiler/game-bank.js:
\ 1 snake lies, 2 snake creeps, 3 bat hangs, 4 bat to the left, 5 bat to the right, 6 spider hangs, 7 spider turns over, 8 spider,
\ 9 caveman stands, 10 walks, 11 attacks, 12 stunned, 13 stunned in the attack, 14 thrown up, 15 falls, 16, 17 on his way down,
\ 18 false bones, 19, 20 they rise, 21, 22 skeleton comes to be, 23 stands, 24 walks, 25-29 dead caveman: as 14-17, and lies;
\ shopkeeper: 30 runs, 31 runs in the attack, 32 stands, 33 throws, 34 in the attack, 35 held, 36 held dead, 37 stunned in the attack, 38 stunned,
\ 39 thrown up, 40 falls, 41, 42 on his way down, 43 dead, 44 stands in the attack;
\ damsel: 45 held, 46 stands, 47 runs, 48 stunned as she ran, 49 stunned, 50 thrown up, 51 falls, 52, 53 on her way down, 54, 55 calls, 56 goes out,
\ 57, 58 kisses, 59 dead; caveman: 60 held, 61 held dead; 62 bullet, 63 web ball;
\ giant spider: 64 hangs, 65 turns over, 66 sits, 67 in the air, 68 creeps, 69 spits; ghost: 70 to the left, 71 to the right, 72, 73 turns there, 74 goes.
HEX HIDE
FAST-WORDS r3-game-view.fth
71D9 CONSTANT HELD_HI  \ high bytes, for the rules
7AFD CONSTANT H_HP_HI
7AD7 CONSTANT H_VY_HI
E0 CONSTANT T_SPIDER   \ MT_ in mobs.fth
E4 CONSTANT T_SIGHT
EE CONSTANT T_ARROW
OANIM CONSTANT CPIC    \ picture list 1-74, with bit 7 awake but not seen yet, 0 none; mobs.fth does not use these four fields
OYF CONSTANT CAT       \ place in it
OTIMERH CONSTANT CWAIT \ steps until the next; bit 7: his death has been counted
E5 CONSTANT T_WEBBALL
E6 CONSTANT T_BULLET
STEPS 1 + CONSTANT STEPS_HI
CODE BEFORE-CREATURES \ and what THROTTLE-STEP must know: where he is, how many steps
  .fast CREATURES-START gamea-mobs.fth rts
END-CODE
CODE WOKEN_SCAN
  txa
  pha
  ldx #63
  .fast WAKE-PICTURES r3-game-mobs.fth pla
  tax
  rts
area_woken: lda #$C3
  ldy #$ED
  jmp IG_FAR
first_list: lda OTYPE,x
  ldy #12
kind: cmp type-1,y
  beq mark_it
  dey
  bne kind
mark_it: lda mark,y
  rts
type: .byte T_SNAKE T_BAT T_CAVEMAN T_BONES T_SKELETON T_SHOPKEEPER T_DAMSEL T_BULLET T_WEBBALL T_GIANTHANG T_GIANT T_GHOST
mark: .byte $86 $81 $83 $89 $92 $95 $A0 $AE $BE $BF $C0 $C1 $C7
END-CODE
CODE WOKEN \ newly made creatures get a picture mark before the first hit
  lda CREATURE_EPOCH
  cmp OLDEPOCH
  beq same
  sta OLDEPOCH
  jmp WOKEN_SCAN
same: rts
END-CODE
CODE HEARD \ A = effect; the flame cue already explains a hit from magma
  ldy OLDNOISE
  cpy #41
  beq no
  sta OLDNOISE
no: rts
END-CODE
CODE LETS_GO \ the creatures' code does not tell the thing that he has let go. Runs on into KEEPER_SHOT
  ldy HELDWAS
  lda #0
  sta OHOLDER,y
END-CODE
CODE KEEPER_SHOT \ one of them has just shot. In level 16 there is none, and H_BLOCKS may reach there
  ldy IG_KEEPERS
  beq quiet
  ldy #7
  lda #30
k: cmp MKFIRE,y
  beq shot
  dey
  bpl k
quiet: rts
shot: lda #31
  sta OLDNOISE
  rts
END-CODE
CODE AFTER-CREATURES \ hurt, or jumped on one
  .fast AFTERMATH aftermath.fth rts   \ the rule: forth/stitch/aftermath.fth
END-CODE
CODE ADD_SHOWN \ X = slot, A = mirror bit. Carry clear if it joined the list.
  ldy SHOWN
  cpy #$30
  bcs out
  sta TEMP
  txa
  ora TEMP
  sta 0,y
  inc SHOWN
out: rts
END-CODE

CODE ADD_PLAIN
  lda #0
  jmp ADD_SHOWN
END-CODE

CODE ONE_ITEM \ X = slot, keeps it: into the list, if it is to be seen
  .fast ITEM-PICTURE r3-game-mobs.fth rts
END-CODE
KILLS 4 + CONSTANT MEN_DEAD
KILLS 6 + CONSTANT LADIES_DEAD
CODE COUNT_BODY \ X = slot: a caveman or damsel who dies keeps the slot, so GONE does not see it. Once for each
  .fast BODY-COUNTS bodies.fth rts   \ the rule: forth/stitch/bodies.fth
END-CODE
CODE IN_HAND \ X = slot: Z set if he holds it
  cpx HELD
  bne no
  lda HELD+1
no: rts
END-CODE
\ Y = the list of one thrown up; the next three are: falls, on his way down to the left, to the right
CODE FALLS_UP
  lda OVYH,x
  bmi have
  iny
have: sty GTMP       \ for lists.fth
  rts
END-CODE
CODE FALLS_SIDE
  iny
  iny
  lda OVXH,x
  bmi have
  iny
have: sty GTMP       \ for lists.fth
  rts
END-CODE
CODE FALLS_BY \ X = slot. OEXTRA says whether he has bounced
  lda OEXTRA,x
  bpl low
  jmp FALLS_UP
low: jmp FALLS_SIDE
END-CODE
CODE LIES_BY \ X = slot, Y as above, of a dead one: carry clear if he lies still
  lda OVYL,x
  ora OVYH,x
  bne up
  lda OVXL,x
  ora OVXH,x
  bne side
  clc
  rts
up: jsr FALLS_UP
  sec
  rts
side: jsr FALLS_SIDE
  sec
  rts
END-CODE
CODE KEEPER_LIST \ X = slot of the shopkeeper: Y = the pictures for what he does, objects/oShopkeeper.gml
  .fast KEEPER-LOOKS lists.fth ldy GTMP   \ the rule: forth/stitch/lists.fth
  rts
END-CODE
CODE LADY_LIST \ the same for the damsel, objects/oDamsel.gml
  .fast LADY-LOOKS lists.fth ldy GTMP   \ the rule: forth/stitch/lists.fth
  rts
END-CODE
CODE LADY_SAYS \ Y = her new pictures, CPIC,x the old ones. Keeps X, Y
  sty GTMP
  .fast LADY-CRIES bodies.fth ldy GTMP   \ the rule: forth/stitch/bodies.fth
  rts
END-CODE
CODE LETS_LOOSE \ X = slot: whatever sticks in this one
  txa
  pha
  ldx #GPX             \ as a data stack
  sta 0,x
  jsr ITEM_GAME_DETACH
  pla
  tax
  rts
END-CODE
CODE NEW_ONE \ X = slot of a creature that sleeps or begins in the next step. One that hung became a spider, bones a skeleton: a bomb with paste falls off
  .fast NEW-ONE newone.fth rts   \ the rule: forth/stitch/newone.fth
END-CODE
CODE NOT_HELD \ X = slot; not 0: he does not hold it
  jmp IN_HAND
END-CODE
CODE MAN_LIST \ X = slot of a caveman: GTMP is his picture list
  .fast MAN-LOOK manlook.fth rts   \ the rule: forth/stitch/manlook.fth
END-CODE
CODE SMALL_LIST \ X = slot of a snake, a bat, bones or a skeleton: GTMP is its picture list
  .fast SMALL-LOOK smalllook.fth rts   \ the rule: forth/stitch/smalllook.fth
END-CODE
CODE ONE_CREATURE \ X = slot, keeps it: pick the picture and add it to the draw list
  .fast CREATURE-PICTURE r3-game-mobs.fth rts
area_picture:
  lda #$C3
  ldy #$FC
  jmp IG_FAR
rare_picture:
  lda #$9C
  ldy #$F0
  jmp IG_FAR
land_picture:
  lda #$FB
  ldy #$AB
  jmp IG_FAR
show_puff:
  lda #$9C
  ldy #$ED
  jmp IG_FAR
END-CODE
CODE NEW-ARROWS \ after TRAPS-STEP: a mark for the items' code, they fly from the next step on
  lda $7022            \ traps of the level
  beq no
  lda #0
  sta IG_PRESSED       \ they have written over this too: things would not come to rest. It was used before them
  lda $38              \ TLOADED of mobs-traps.fth: one less, if one has fired
  cmp LOADED
  beq no
  sta LOADED
  lda #2
  sta IG_BLAST_BUDGET  \ the trap that fired has written over it: 003B is the items' and the creatures'
  stx XSAVE
  ldx #63
l: lda OTYPE,x
  cmp #T_ARROW
  bne n
  lda OFL,x
  and #16
  bne n
  lda #1
  sta OANIM,x
  inc ITEM_EPOCH
  lda #16
  sta OLDNOISE
n: dex
  bpl l
  ldx XSAVE
no: rts
END-CODE
CODE CUES \ A = effect, if the step has none yet
  ldy OLDNOISE
  bne no
  sta OLDNOISE
no: rts
END-CODE
CODE AFTER-ACTIONS \ sounds: the whip comes down, he picks up, he throws
  .fast ACTION-SOUNDS actions.fth rts   \ the rule: forth/stitch/actions.fth
END-CODE
CODE BAG_OUT \ for the status bar and the count. what has come in counts for the level
  lda IG_BOMBS
  sta BOMBS
  lda IG_ROPES
  sta ROPES
  lda IG_MONEY
  cmp MONEY
  bne new
  lda IG_MONEY+1
  cmp MONEY+1
  beq no               \ never 65536 at once
new: sec
  lda IG_MONEY
  sbc MONEY
  pha
  lda IG_MONEY+1
  sbc MONEY+1
  tay
  lda IG_MONEY_HI
  sbc MONEY+2
  sta GTMP
  clc
  pla
  adc GAINED
  sta GAINED
  tya
  adc GAINED+1
  sta GAINED+1
  lda GTMP
  adc GAINED+2
  sta GAINED+2
  jmp PAID
no: rts
END-CODE
CODE LIGHT_THING \ carry set: thing X is one that he can take to the next level. X stays
  ldy #light_end-light
  lda OTYPE,x
l: cmp light-1,y
  beq yes              \ carry is set
  dey
  bne l
  clc
yes: rts
light: .byte IT_ROCK IT_JAR T_SKULL T_ARROW IT_MACHETE IT_MATTOCK IT_PISTOL IT_WEBCANNON IT_TELEPORTER IT_SHOTGUN IT_BOW IT_KEY IT_MATTOCKHEAD IT_FLARE IT_SCEPTRE
light_end:
END-CODE
CODE TAKES_ALONG
  .fast LEAVES-WITH leavewith.fth rts   \ the rule: forth/stitch/leavewith.fth
END-CODE
CODE LEAVE-WITH \ through the exit: all money counts at once, and light things come along
  clc
  .rep 2
  lda IG_MONEY+I
  adc IG_PENDING+I
  sta IG_MONEY+I
  .end
  lda IG_MONEY_HI
  adc IG_PENDING_HI
  sta IG_MONEY_HI
  .fast CLEAR-EXIT-COLLECTION gamea-mobs.fth jsr BAG_OUT
  lda #$9C             \ IDOL_OUT
  ldy #$E1
  jsr IG_FAR
  ldy HELD
  lda HELD+1
  bmi no
  lda #$FF
  sta HELD
  sta HELD+1
  stx XSAVE
  tya
  tax
  jsr TAKES_ALONG
  ldx XSAVE
no: rts
END-CODE
CODE HER_DOOR \ carry set: he is at an exit, GX is its middle. X = what he holds
  jsr AT_EXIT
  ldx HELD
  rts
END-CODE
CODE HER_PLACE \ she stands in the middle of the exit
  .fast HER-AT-EXIT gamea-mobs.fth rts
END-CODE
CODE HER_PICTURE \ Olmec has drawn up the list already: her new picture in the old one's place
  lda SHOWN
  pha
  jsr ONE_CREATURE
  pla
  tay
  cmp SHOWN
  sta SHOWN
  beq out
  lda 0,y
  sta TEMP
  stx GTMP
find: dey
  bmi out
  lda 0,y
  and #$7F
  cmp GTMP
  bne find
  lda TEMP
  sta 0,y
out: rts
END-CODE
CODE HER_RULE
  .fast HER-OUT herout.fth rts   \ the rule: forth/stitch/herout.fth
END-CODE
CODE HER_OUT \ he carries a living damsel to the exit: she is saved
  lda HELD+1
  bmi no
  stx XSAVE
  ldx HELD
  jsr HER_RULE
  ldx XSAVE
no: rts
END-CODE
CODE GONE_HERE \ A = CPIC of a slot X without a creature: GONE, and for those of levels 5-15 GB_GONE of game-beasts.fth
  pha
  jsr GONE
  pla
  and #$7F
  cmp #75
  bcc no
  sta GTMP
  lda #$C3
  ldy #$F0
  jmp IG_FAR
no: rts
END-CODE
CODE SHOW-CREATURES \ from the first slot or from the last, in turn: where there are too many on a line, they flicker
  stx XSAVE
  lda #0
  sta SHOWN
  sta BOOMS
  sta ROPESEEN
  lda H_TIME
  lsr a
  bcs up
  ldx #63
down: lda OTYPE,x
  beq g
  lda OFL,x            \ most things lie still and are part of the background
  and #6
  cmp #4
  beq d
  jsr ONE_CREATURE
d: dex
  bpl down
  bmi end
g: lda CPIC,x
  beq g4
  jsr GONE_HERE
  jmp d
g4: txa                \ four empty slots at once
  and #3
  cmp #3
  bne d
  lda OTYPE-1,x
  ora OTYPE-2,x
  ora OTYPE-3,x
  ora CPIC-1,x
  ora CPIC-2,x
  ora CPIC-3,x
  bne d
  txa
  sec
  sbc #4
  tax
  bcs down
  bcc end
up: ldx #0
u: lda OTYPE,x
  beq h
  lda OFL,x
  and #6
  cmp #4
  beq n
  jsr ONE_CREATURE
n: inx
  cpx #64
  bcc u
end: ldx XSAVE
  rts
h: lda CPIC,x
  beq h4
  jsr GONE_HERE
  jmp n
h4: txa
  and #3
  bne n
  lda OTYPE+1,x
  ora OTYPE+2,x
  ora OTYPE+3,x
  ora CPIC+1,x
  ora CPIC+2,x
  ora CPIC+3,x
  bne n
  txa
  clc
  adc #4
  tax
  cpx #64
  bcc u
  bcs end
END-CODE
DECIMAL
