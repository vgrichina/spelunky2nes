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
E0 CONSTANT T_SPIDER   \ MT_ in mobs.fth
E1 CONSTANT T_GIANT
E3 CONSTANT T_GHOST
E4 CONSTANT T_SIGHT
EE CONSTANT T_ARROW
OANIM CONSTANT CPIC    \ picture list 1-74, with bit 7 awake but not seen yet, 0 none; mobs.fth does not use these four fields
OYF CONSTANT CAT       \ place in it
OTIMERH CONSTANT CWAIT \ steps until the next; bit 7: his death has been counted
E5 CONSTANT T_WEBBALL
E6 CONSTANT T_BULLET
CODE BEFORE-CREATURES \ and what THROTTLE-STEP must know: where he is, how many steps
  .rep 2
  lda H_X+I
  sta FOCUSX+I
  lda H_Y+I
  sta FOCUSY+I
  .end
  inc STEPS
  bne s
  inc STEPS+1
s:
  lda H_HP
  sta MOBHP
  lda H_VY+1
  sta MOBVY
  lda GRIDMOVED
  beq no
  sta MDIRTY
no: rts
END-CODE
CODE WOKEN \ creatures made in this step get a mark at once: one may be killed before it has a picture
  lda CREATURE_EPOCH
  cmp OLDEPOCH
  beq no
  sta OLDEPOCH
  stx XSAVE
  ldx #63
l: lda CPIC,x
  bne n
  lda OTYPE,x
  beq n
  lda OFL,x
  and #2
  beq n
  lda OTYPE,x
  cmp #T_SIGHT
  beq n
  cmp #85
  bcc old
  cmp #$E0
  bcs old
  lda #$C3             \ GB_WOKEN of game-beasts.fth
  ldy #$ED
  jsr IG_FAR
  jmp n
old: ldy #12
k: cmp type-1,y
  beq put
  dey
  bne k
put: lda mark,y
  sta CPIC,x
  lda #0
  sta CWAIT,x
n: dex
  bpl l
  ldx XSAVE
no: rts
type: .byte T_SNAKE T_BAT T_CAVEMAN T_BONES T_SKELETON T_SHOPKEEPER T_DAMSEL T_BULLET T_WEBBALL T_GIANTHANG T_GIANT T_GHOST
mark: .byte $86 $81 $83 $89 $92 $95 $A0 $AE $BE $BF $C0 $C1 $C7
END-CODE
CODE AFTER-CREATURES \ hurt, or jumped on one: he then flies up with speed 6
  ldy #9
  sec
  lda MOBHP
  sbc H_HP
  beq whole
  cmp #99              \ the ghost, or a thing that hit him (ITEM-GAME-MOTION): he does not blink
  bcs say
  jsr blinks
  jmp say
whole: lda AREA_NUMBER \ creatures of levels 5-15 bite a dead one too: he loses nothing, but blinks
  beq alive
  lda H_HP+1           \ the whole number: traps take a dead one far below -128
  bmi body
  ora H_HP
  bne alive
body: lda BLINK        \ whom the ghost has hidden stays hidden
  bmi alive
  jsr blinks
alive: dey
  lda H_VY+1
  bpl no
  cmp #$FC
  bcs no
  cmp MOBVY
  beq no
say: lda OLDNOISE      \ the flame cue already explains a hit from magma
  cmp #41
  beq no
  sty OLDNOISE
no: ldy HELDWAS        \ the shopkeeper has taken him, and he lets go: the creatures' code does not say so to the thing
  bmi fire
  lda HELD+1
  bpl fire
  lda #0
  sta OHOLDER,y
fire: ldy IG_KEEPERS         \ one of them has just shot. In level 16 there is none, and H_BLOCKS may reach there
  beq quiet
  ldy #7
  lda #30
k: cmp MKFIRE,y
  beq shot
  dey
  bpl k
quiet: rts
shot:
  lda #31
  sta OLDNOISE
  rts
blinks: lda H_INVINCIBLE \ who touches him sets 30 and lets him blink; a bullet does neither
  cmp #30
  bne b
  sta BLINK
b: rts
END-CODE
CODE ONE_BIG \ an explosion, or a rope with all its pieces: X = slot, keeps it
  ldy #24
  cmp #$E9
  beq wide
  ldy #8
wide: sty TEMP         \ so far to the side it can still be seen
  lda OXL,x
  sec
  sbc CAMX
  tay
  lda OXH,x
  sbc CAMX+1
  jsr near
  bcs out
  lda OTYPE,x
  cmp #$E9
  bne rope
  lda OYL,x
  sec
  sbc CAMY
  tay
  lda OYH,x
  sbc CAMY+1
  jsr near
  bcs out
  jsr put
  bcs out
  inc BOOMS
out: rts
rope: jsr put
  bcs out
  inc ROPESEEN
  rts
put: ldy SHOWN
  cpy #$30
  bcs out
  stx 0,y
  inc SHOWN
  rts
near: sta GTMP         \ carry clear: -TEMP <= A * 256 + Y < 256 + TEMP
  tya
  clc
  adc TEMP
  tay
  lda GTMP
  adc #0
  beq yes
  cmp #1
  bne no
  lda TEMP
  asl a
  sta GTMP
  cpy GTMP
  rts
yes: clc
  rts
no: sec
  rts
END-CODE
CODE ONE_ITEM \ X = slot, keeps it: into the list, if it is to be seen
  lda OFL,x
  and #$35             \ 4 a picture of the background, 20 inside a wall, 10 known to the items' code
  cmp #$11
  bne odd
  lda OSTATUS,x
  bmi no
  lda OHOLDER,x        \ DRAW-SPRITES knows what he holds
  bne no
known: lda OTYPE,x
  cmp #$E9
  bcc see
  beq big
  cmp #T_ARROW
  beq arrow
  cmp #$EB
  beq big
  cmp #$ED
  bne see
big: jmp ONE_BIG
odd: cmp #1
  bne no
  lda OSTATUS,x
  bmi no
  lda OHOLDER,x
  bne no
  ldy OSOURCE,x
  iny
  beq made
  jsr OBJECT_VISIBLE   \ a blast can wake a level item outside the ordinary logic window
  beq no
made: inc ITEM_EPOCH   \ the skull of a skeleton: the items' code looks for new ones only then
  jmp known
arrow:
  lda OVXH,x
  bmi left
  ora OVXL,x
  beq see
  lda #1
  bne side
left: lda #0
side: sta OFACE,x
see: lda OXL,x
  sec
  sbc CAMX
  tay
  lda OXH,x
  sbc CAMX+1
  beq column
  cmp #1
  bne less
  cpy #8
  bcs no
  bcc column
less: cmp #$FF
  bne no
  cpy #$F8
  bcc no
column: lda OYL,x
  sec
  sbc CAMY
  tay
  lda OYH,x
  sbc CAMY+1
  beq put
  cmp #$FF
  bne no
  cpy #$F8
  bcc no
put: ldy SHOWN
  cpy #$30
  bcs no
  lda OTYPE,x
  cmp #T_ARROW
  bne plain
  lda OFACE,x
  beq plain
  txa
  ora #$80
  bne in
plain: txa
in: sta 0,y
  inc SHOWN
no: rts
END-CODE
CODE COUNT_BODY \ X = slot: a caveman or damsel who dies keeps the slot, so GONE does not see it. Once for each
  lda OXF,x
  cmp #99
  bne no
  lda CWAIT,x
  bmi no
  ora #$80
  sta CWAIT,x
  ldy #4
  lda OTYPE,x
  cmp #T_CAVEMAN
  beq one
  ldy #6
  lda #21
  bne say
one: lda #20
say: sta OLDNOISE
  cpy #4
  beq cave
  lda OFL,x            \ MDAMSEL already counted the landing, even if she was hit again
  and #$40
  beq tally
  rts
cave: lda OSTATUS,x
  and #$40
  bne no
tally: lda KILLS,y
  clc
  adc #1
  bcs no
  sta KILLS,y
no: rts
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
have: rts
END-CODE
CODE FALLS_SIDE
  iny
  iny
  lda OVXH,x
  bmi have
  iny
have: rts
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
  jsr IN_HAND
  bne free
  ldy #35
  lda OHP,x
  beq dead
  bmi dead
  rts
dead: iny
  rts
free: lda OXF,x
  cmp #99
  bne n1
  ldy #39
  jsr LIES_BY
  bcs have
  ldy #43
have: rts
n1: cmp #98
  bne n2
  lda OVYL,x           \ on the ground
  ora OVYH,x
  beq ground
  ldy #39
  jmp FALLS_BY
ground: ldy #37        \ image_speed stays that of the attack
  lda CPIC,x
  cmp #31
  beq have
  cmp #44
  beq have
  cmp #37
  beq have
  iny
  rts
n2: cmp #3
  bne n3
  ldy CPIC,x
  cpy #33
  beq have
  cpy #34
  beq have
  ldy #34
  lda CPIC,x
  cmp #31
  beq have
  cmp #44
  beq have
  dey
  rts
n3: cmp #2
  bne calm
  ldy #31
  lda OVXL,x
  ora OVXH,x
  bne have
  ldy #44
  rts
calm: ldy #30
  lda OVXL,x
  ora OVXH,x
  bne have
  ldy #32
  rts
END-CODE
CODE LADY_LIST \ the same for the damsel, objects/oDamsel.gml
  lda OXF,x
  cmp #4
  bne in
  ldy #56
  rts
in: jsr IN_HAND
  bne free
  ldy #45
  rts
free: lda OXF,x
  cmp #99
  bne n1
  ldy #50
  jsr LIES_BY
  bcs have
  ldy #59
have: rts
n1: cmp #2
  bne n2
  lda OVXL,x
  ora OVXH,x
  beq still
  ldy #50
  jmp FALLS_BY
still: ldy #48         \ image_speed stays that of the run
  lda CPIC,x
  cmp #47
  beq have
  cmp #48
  beq have
  iny
  rts
n2: ldy #47
  cmp #1
  beq have
  ldy #54
  cmp #3
  beq side
  ldy #57
  cmp #6
  beq side
  ldy #46
  rts
side: lda OFACE,x
  beq have
  iny
  rts
END-CODE
CODE LADY_SAYS \ Y = her new pictures, CPIC,x the old ones. Keeps X, Y
  lda #28
  cpy #56
  beq say
  lda #21
  cpy #54
  beq say
  cpy #55
  beq say
  cpy #48              \ thrown, or hit
  bcc no
  cpy #54
  bcs no
  lda CPIC,x
  cmp #48
  bcc yes
  cmp #54
  bcc no
yes: lda #21
say: sta OLDNOISE
no: rts
END-CODE
CODE NEW_ONE \ X = slot of a creature that sleeps or begins in the next step. One that hung became a spider, bones a skeleton: a bomb with paste falls off
  lda OTYPE,x
  cmp #T_CAVEMAN       \ one may be killed in his sleep, by a blast out of sight
  beq body
  cmp #T_DAMSEL
  bne stuck
body: jmp COUNT_BODY
no: rts
stuck: lda H_ATTACHED_COUNT
  beq no
  ldy OTYPE,x          \ by the picture it still has
  lda CPIC,x
  cpy #T_SPIDER
  bne bones
  cmp #6
  beq off
bones: cpy #T_GIANT
  bne small
  cmp #64
  beq off
small: cpy #T_SKELETON
  bne no
  cmp #18
  bcc no
  cmp #21
  bcs no
off: txa
  pha
  ldx #GPX             \ as a data stack
  sta 0,x
  jsr ITEM_GAME_DETACH
  pla
  tax
  rts
END-CODE
CODE ONE_CREATURE \ X = slot, keeps it: its picture, and its place in the list for DRAW-SPRITES
  lda OFL,x
  and #2
  bne creature
  jmp ONE_ITEM
creature: lda OFL,x
  lsr a
  bcs awake
  lda OTYPE,x
  cmp #T_GIANTHANG     \ made with the level, asleep: the first picture already shows it
  beq hangs
  jmp NEW_ONE
awake: lda OTYPE,x
  cmp #85
  bcc old
  cmp #$E0
  bcs old
  lda #$C3             \ GB_PICTURE of game-beasts.fth: carry set, turned round
  ldy #$FC
  jsr IG_FAR
  lda #0
  ror a
  ldy SHOWN
  cpy #$30
  bcc put
  rts
old: cmp #T_SNAKE
  bne n1
  ldy #1
  lda OVXL,x
  ora OVXH,x
  beq have
  iny
  bne have
n1: cmp #T_BAT
  bne n2
  ldy #3
  lda OXF,x
  beq have
  iny
  lda OFACE,x
  beq have
  iny
  bne have
n2: cmp #T_CAVEMAN
  beq caveman
  cmp #T_BONES
  beq bones
  cmp #T_SKELETON
  beq skeleton
  cmp #T_SIGHT
  bne n3
nothing: rts
bones: ldy #18
  lda OXF,x
  beq have
  iny
side: lda OFACE,x
  beq have
  iny
  bne have
skeleton: ldy #24
  lda OXF,x
  bne have
  ldy CPIC,x
  cpy #21
  beq have
  cpy #22
  beq have
  ldy #21
  lda CPIC,x           \ he has just come to be, in the bones' place or another
  bmi side
  cmp #21
  bcc side
  ldy #23
  bne have
caveman: jsr COUNT_BODY
  jsr IN_HAND
  bne loose
  ldy #60
  lda OHP,x
  beq body
  bpl have
body: iny
  bne have
loose: ldy #11
  lda OXF,x
  cmp #2
  beq have
  bcs down
  ldy #9
  lda OVXL,x
  ora OVXH,x
  beq have
  iny
  bne have
down: cmp #99
  beq dead
  lda OVXL,x
  ora OVXH,x
  bne flies
  lda OHP,x
  beq flies
  bmi flies
  ldy #13
  lda CPIC,x
  cmp #11
  beq have
  cmp #13
  beq have
  dey
  bne have
flies: lda OEXTRA,x
  bpl low
  ldy #14
  lda OVYH,x
  bmi have
  iny
  bne have
low: ldy #16
  lda OVXL,x
  ora OVXH,x
  bne have
  iny
  bne have
dead: ldy #25
  lda OVYH,x
  bmi have
  iny
  ora OVYL,x
  bne have
  iny
  lda OVXH,x
  bmi have
  iny
  ora OVXL,x
  bne have
  iny
  bne have
n3: cmp #T_SHOPKEEPER
  bne n4
  jsr KEEPER_LIST
  jmp have
n4: cmp #T_DAMSEL
  bne n5
  jsr COUNT_BODY
  jsr LADY_LIST
  tya
  cmp CPIC,x
  beq have
  jsr LADY_SAYS
  jmp have
n5: cmp #T_GIANTHANG
hangs: beq rare
  cmp #T_GIANT
  beq rare
  cmp #T_GHOST
  bne n6
rare: lda #$9C         \ RARE_LIST in game-rare.fth
  ldy #$F0
  jsr IG_FAR
  jmp have
n6: ldy #62
  cmp #T_BULLET
  beq have
  iny
  cmp #T_WEBBALL
  beq have
  ldy #6
  cmp #T_HANG
  beq have
  ldy #8
  lda CPIC,x
  cmp #8
  beq have
  dey
have: tya
  cmp CPIC,x
  beq same
  lda CPIC,x
  cmp #3
  bne first
  lda #17              \ the bat wakes
  sta OLDNOISE
first: sty GTMP
  lda #$FB             \ FX_LANDS of game-particles.fth: a stunned man comes down
  ldy #$AB
  jsr IG_FAR
  lda GTMP
  tay
  sta CPIC,x
  lda #0
  sta CAT,x
  beq load
same: dec CWAIT,x
  lda CWAIT,x
  and #$7F
  bne list
  inc CAT,x
  lda CAT,x
  cmp #7
  beq seven
  cmp #4
  bne quiet
  cpy #54
  beq show
  cpy #55
  beq show
  bne quiet
seven: cpy #57
  beq kiss
  cpy #58
  bne quiet
kiss: lda #22
  sta OLDNOISE
show: tya
  pha
  lda #$9C             \ RARE_SHOW
  ldy #$ED
  jsr IG_FAR
  pla
  tay
quiet: lda CAT,x
  cmp C_LENGTH-1,y
  bcc load
  lda C_NEXT-1,y
  beq stays
  tay
  bne first
stays: dec CAT,x
  lda CAT,x
load: clc
  adc C_START-1,y
  cpy #C_HIGH
  tay
  bcs far
  lda C_FRAMES,y
  sta OFRAME,x
  lda C_STEPS,y
  bne steps
far: lda C_FRAMES+$100,y
  sta OFRAME,x
  lda C_STEPS+$100,y
steps: sta GTMP
  lda CWAIT,x
  and #$80
  ora GTMP
  sta CWAIT,x
list: ldy SHOWN
  cpy #$30
  bcs out
  ldy CPIC,x
  lda C_MIRROR-1,y     \ the others are alike to both sides or have their own pictures
  beq plain
  lda OFACE,x
  beq plain
  lda #$80
  bne put
plain: lda #0
put: sta TEMP
  ldy SHOWN
  txa
  ora TEMP
  sta 0,y
  inc SHOWN
out: rts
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
CODE AFTER-ACTIONS \ sounds: the whip comes down, he picks up, he throws
  ldy H_WHIPTIMER      \ where one comes before him: whip 7, machete 6 and 3, mattock 7 and 1
  lda IG_ATTACK
  lsr a
  bcs machete
  beq seven
  cpy #1
  beq down
seven: cpy #7
  beq down
  bne hand
machete: cpy #6
  beq down
  cpy #3
  bne hand
down: ldy #3
  bne say
hand: ldy #4           \ a bomb or a rope less
  lda IG_BOMBS
  cmp BOMBS
  bcc say
  lda IG_ROPES
  cmp ROPES
  bcc say
  lda HELD
  cmp HELDWAS
  beq no
  sta HELDWAS
  ldy #5
  cmp #$FF
  bne say
  lda H_STUN
  ora H_DEAD
  bne no
  dey
say: lda OLDNOISE
  bne no
  sty OLDNOISE
no: rts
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
  lda #0
  sta IG_PENDING
  sta IG_PENDING+1
  sta IG_PENDING_HI
  sta IG_COLLECT_COUNTER
  sta CARRY
  jsr BAG_OUT
  lda #$9C             \ IDOL_OUT
  ldy #$E1
  jsr IG_FAR
  ldy HELD
  lda HELD+1
  bmi no
  lda #$FF
  sta HELD
  sta HELD+1
  lda #0
  sta OHOLDER,y
  lda OTYPE,y
  cmp #IT_BOMB
  beq bomb
  stx XSAVE
  ldx #light_end-light
l: cmp light-1,x
  beq take
  dex
  bne l
  ldx XSAVE
no: rts
take: ldx XSAVE
  sta CARRY
  bne away
bomb: lda OTIMERL,y    \ one that does not burn goes back into his bag
  ora OTIMERH,y
  bne no
  lda BOMBS
  cmp #99
  bcs away
  inc BOMBS
away: lda #0
  sta OTYPE,y
  rts
light: .byte IT_ROCK IT_JAR T_SKULL T_ARROW IT_MACHETE IT_MATTOCK IT_PISTOL IT_WEBCANNON IT_TELEPORTER IT_SHOTGUN IT_BOW IT_KEY IT_MATTOCKHEAD IT_FLARE IT_SCEPTRE
light_end:
END-CODE
CODE HER_OUT \ he carries a living damsel to the exit: she is saved. MOBS-STEP does it for one that walks
  ldy HELD
  lda HELD+1
  bmi no
  lda OTYPE,y
  cmp #T_DAMSEL
  bne no
  lda OHP,y
  beq no
  bmi no
  lda H_DEAD
  bne no
  stx XSAVE
  jsr AT_EXIT
  bcc not
  ldy HELD
  lda GX
  sta OXL,y
  lda GX+1
  sta OXH,y
  lda GX+2
  sta OYL,y
  lda GX+3
  sta OYH,y
  lda #0
  sta OVXL,y
  sta OVXH,y
  sta OVYL,y
  sta OVYH,y
  sta OHOLDER,y
  lda #4
  sta OXF,y
  lda #16
  sta OTIMERL,y
  lda #$FF
  sta HELD
  sta HELD+1
  inc MRESCUED
  lda HLEVEL
  cmp #16
  bne not             \ ordinary caves build the list after STEP-RESULT
  tya                  \ Olmec has drawn up the list already
  tax
  lda SHOWN
  pha
  jsr ONE_CREATURE
  pla
  tay
  cmp SHOWN
  sta SHOWN
  beq not
  lda 0,y
  sta TEMP
  stx GTMP
find: dey
  bmi not
  lda 0,y
  and #$7F
  cmp GTMP
  bne find
  lda TEMP
  sta 0,y
not: ldx XSAVE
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
