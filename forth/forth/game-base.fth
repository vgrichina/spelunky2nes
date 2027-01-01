\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-base.fth: numbers and places of the game, and what must stay on the fixed side: the interrupt's part, and words
\ that need a bank at C000 other than 21, where most of the game is. HOME maps bank 21; a call from the fixed side does so too.
HEX
7AA0 CONSTANT HEAD     \ the generator's level head, CONTRACTS.md
HEAD 4 + CONSTANT HLEVEL
HEAD 5 + CONSTANT HSTATE
HEAD 6 + CONSTANT HHERO
HEAD 8 + CONSTANT HSTART
HEAD 20 + CONSTANT HFLAGS
VARIABLE WISH          \ see FULFIL
VARIABLE OLDPAD
VARIABLE GSAVE
VARIABLE DRAW_BOUNDS   \ end of this pass, then end of the wrapped pass (0 means no wrap)
7FF0 CONSTANT WASFAST   \ his speed along x was 2 or more at the end of the last step
VARIABLE LOOKWAIT      \ steps for which he has looked up or down, 31 at most
VARIABLE HEROPAD       \ IN without A and B while SELECT is down: they then throw bombs and ropes
7FF1 CONSTANT SHOWNMODE \ what the status bar says about B: 0 whip, 1 bombs, 2 ropes
7FF2 CONSTANT BOOMS     \ explosions in the list of what is to be drawn
7FF3 CONSTANT ROPESEEN  \ ropes in it
7FB9 CONSTANT BARRED    \ A and B that went down with SELECT, or were down then: not for the hero until they are let go
71E0 CONSTANT IG_MONEY  \ of item-rules.fth: all that he has
7FE6 CONSTANT IG_ARROWS \ of item-call.fth: stay with him from level to level
7DF7 CONSTANT HUDGO     \ the next NMI has time for the letters

7AAC CONSTANT HEND     \ column, row of the exit
7D0E CONSTANT WANTED   \ levels in which shopkeepers wait for a thief; kept from level to level
7D0F CONSTANT DEFILED  \ altars destroyed so far in this game
\ --- 7D10-7DFF ---
7D10 CONSTANT BSTAT    \ push blocks, 32 at most: 1 shown as a sprite, 2 lies on something, 4 its cell must be changed
7D30 CONSTANT BFALL    \ steps it has been falling, up to 14
7D50 CONSTANT BOLDX    \ low byte of x a step ago
7D70 CONSTANT BUNDER   \ look of the cell under it
7D90 CONSTANT BCOL     \ the cell it is part of while it lies still
7DB0 CONSTANT BROW
7DD0 CONSTANT ANIM     \ A_ number
7DD1 CONSTANT ANIMAT   \ place in it, 8.8
7DD3 CONSTANT ANIMSPEED \ a step, 8.8
7DD5 CONSTANT PREV1    \ states of the last two steps
7DD6 CONSTANT PREV2
7DD7 CONSTANT CLIMBWAIT
7DD8 CONSTANT CLIMBSIDE
7DD9 CONSTANT PUSHWAIT
7DDA CONSTANT IN       \ pad of this step, and what went down
7DDB CONSTANT NEWDOWN
7DDC CONSTANT OLDSTATE \ of the hero before the step
7DDD CONSTANT OLDVY    \ high byte
7DDE CONSTANT OLDHP
7DDF CONSTANT OLDHX    \ low bytes
7DE0 CONSTANT OLDHY
7DE1 CONSTANT FRAMENO
7DE2 CONSTANT MODE     \ 0 plays, 1 goes through the exit, 2 is dead
7DE3 CONSTANT MODETIME
7DE4 CONSTANT PAUSED
7DE5 CONSTANT LIFE     \ taken along to the next level
7DE6 CONSTANT SHOWNHP
7DE7 CONSTANT SHOWNPAUSE
7DE8 CONSTANT HUDLEN   \ letters for the NMI to write, 0 none
7DE9 CONSTANT HUDAT    \ PPU address
\ --- 7F80-7FDF: what a game has gathered; the rest is of the status bar and the count after a level ---
7E46 CONSTANT A_FRAMES \ the banks with the two pages of sprites of the area, see game-areas.js
0610 CONSTANT COLOUR_SCRATCH \ collision and object-search scratch after movement has finished
\ Byte 34 is the missed-picture count when admitting colours. Byte 35 is Olmec's stage clock.
7E48 CONSTANT BLINK_GROUPS \ one offer: offset | 1. Many: (count - 1) * 4 + 3
2 CONSTANT BLINK_ACTOR
3 CONSTANT BLINK_BACKGROUND
7E4C CONSTANT HERO_FRAME_PAGE \ 0 = the first page, 1 = the hero's own page
7E4D CONSTANT HERO_LAYER_BUDGET \ bits 0–3: offered equipment
7E4E CONSTANT HERO_HEAD_FRAME \ current hero accent frame, FF when absent
7F80 CONSTANT BOMBS
7F81 CONSTANT ROPES
7F82 CONSTANT MONEY    \ 3 bytes, below a million
7F85 CONSTANT GMIN     \ time of the levels behind him: minutes, then steps below 2000, 2 bytes each
7F89 CONSTANT GAINED   \ money found in this level, 3 bytes
7F8C CONSTANT LTIME    \ steps of this level, 2 bytes
7F8E CONSTANT KILLS    \ of this level: bats, snakes, spiders, skeletons, cavemen, giant spiders, damsels, shopkeepers
7F96 CONSTANT LOOT     \ of this level: chunks, emeralds, sapphires, rubies, nuggets, bars, piles of bars, big emeralds, sapphires, rubies, diamonds
7FA1 CONSTANT HUDBUF   \ 24
7FBA CONSTANT HUDN     \ letters in it so far
7FBB CONSTANT HUDEX    \ not 0: ExRAM byte for the cells of these letters, lines 8-15 only
7FBC CONSTANT SHOWNBOMBS
7FBD CONSTANT SHOWNROPES
7FBE CONSTANT SHOWNMONEY
7FC2 CONSTANT TSLOT    \ kinds on the line so far, 5 at most
7FC3 CONSTANT TAT
7FC5 CONSTANT TMONEY
7FC8 CONSTANT LMIN     \ LTIME as minutes and steps
7FD1 CONSTANT SPARE    \ pieces of 1500 cycles that the last step had left
7FD2 CONSTANT GIVEN    \ pieces that the light got in this step
7FD3 CONSTANT LASTLATE
7FD5 CONSTANT TSHOWN
7FD6 CONSTANT OLDEPOCH
7FD7 CONSTANT CARRY    \ type of the light thing that he takes to the next level, 0 none
7FD8 CONSTANT FLIES    \ the thing that moves is fast enough to hurt a creature
7FCC CONSTANT FLEWX    \ where it was before, the low bytes
7FCD CONSTANT FLEWY
7FD9 CONSTANT LOADED    \ traps that can still fire, see NEW-ARROWS
7FDA CONSTANT HELDWAS  \ slot of what he held a step ago
7203 CONSTANT MKMADE   \ of mobs.fth: bit set once a shopkeeper has a slot
7ED8 CONSTANT MKTURN   \ column before the shopkeeper is made, then a timer
7C98 CONSTANT MKFIRE   \ row before the shopkeeper is made, then a timer
7FC1 CONSTANT IDOLOUT   \ area + 1 in the step in which the idol is sold at the exit
71F8 CONSTANT MRESCUED \ damsels at the exit
71F9 CONSTANT MEXITX   \ the middle of the exit, and y
7FDC CONSTANT LOOSE    \ push blocks: H_BLOCKCOUNT without the idol's boulder, whose 0 or 4 parts come last
71D8 CONSTANT HELD     \ IG_HELD of item-rules.fth: slot, FFFF none
7FD4 CONSTANT BLINK    \ blink countdown, or bit 7 when the ghost hides the hero
7DF3 CONSTANT PUSHED   \ a block was pushed in this step
7DF4 CONSTANT GRIDMOVED \ a block or web moved: the hero must look at the map again
7DF5 CONSTANT XSAVE
7DF6 CONSTANT GMOVE
7DFB CONSTANT SHOWN    \ creatures to draw, listed at 0-2F: slot, + 80 if mirrored
7DFC CONSTANT OLDNOISE \ sound of a creature in this step
7DFD CONSTANT MOBHP    \ of the hero, before the creatures step
7DFE CONSTANT MOBVY    \ high byte
7DF8 CONSTANT ALTARCOL \ left half of the sacrificial altar, 0 = none (any more)
7DF9 CONSTANT ALTARROW
7DFA CONSTANT ALTARFALL \ halves still to be taken away
E6 CONSTANT GX         \ zero page of the objects; engine leaves these free, light uses them too
E8 CONSTANT GY
FD CONSTANT GI
FE CONSTANT GPX
FF CONSTANT GTMP


CODE PAID \ for BAG_OUT, which else would take it from the money of the level
  lda IG_MONEY
  sta MONEY
  lda IG_MONEY+1
  sta MONEY+1
  lda IG_MONEY_HI
  sta MONEY+2
  rts
END-CODE
CODE HOME_21 \ bank 21; the copy first, as interrupts restore it
  lda #COLD_BANK
  sta MAPPER_BANK
  sta $5116
  rts
END-CODE
CODE HOME \ bank 21, or 27 while a level begins
  lda MOBS_HOME
  sta MAPPER_BANK
  sta $5116
  rts
END-CODE
: WITH-BANK ( xt bank -- ) SOUND_BANK EXECUTE HOME ;
: WITH-LEVEL ( xt -- ) DATA_BANK C@ WITH-BANK ; \ a word that reads the level bank
B1 CONSTANT PRACTICE_BANK \ bank 49
F9 CONSTANT PRACTICE_PROMPT_DOOR \ address DFFA, minus one for IG_FAR
D7 CONSTANT TITLE_BANK \ 87, see title.fth
7E00 CONSTANT TUNNELS  \ the tunnels that are paid for: 1 the first, 2 also the second, 3 all. 3 bytes more: what he got for the next one, see between.fth
7E10 CONSTANT XCOUNTS  \ of this level, 19: scarabs, idols, skulls and the killed of the later areas, order in forth/tools/between-pack.js
7E23 CONSTANT HEADS_F  \ pictures of the idol's head and of Kali's, 0 = none in this level; their columns, rows, 2 bytes each
7E25 CONSTANT HEADS_C
7E27 CONSTANT HEADS_R
7E29 CONSTANT BOULDERAT \ the boulder's picture, 8.8
7E2B CONSTANT DOLLARTIME \ 0-9, for the dollars at what has a price
E2 CONSTANT T_SKELETON
E1 CONSTANT T_GIANT
E3 CONSTANT T_GHOST
7E2C CONSTANT EFF_T    \ four small pictures and four low-priority particles, see game-rare.fth: kind, 0 = none; their steps; places
7E34 CONSTANT EFF_A
7CA4 CONSTANT EFF_XL   \ behind H_BLOCKS, which so has room for 39 blocks; 32 and the boulder's 4 are the most
7CAC CONSTANT EFF_XH
7CB4 CONSTANT EFF_YL
7E3C CONSTANT EFF_YH
7F39 CONSTANT ASWIM   \ of hero-later.fth
05F3 CONSTANT FX_SWAM \ ASWIM at the start of this step
05F8 CONSTANT FX_HIT_HP \ before the creature's hit
05F4 CONSTANT FX_ORIGIN \ four bytes: centre of a new particle in world pixels
7CBC CONSTANT EFF_SEEN \ bit 0: low-priority pictures draw; bit 1: impacts to offer last; bit 7: some came in this step
7CBD CONSTANT EFF_ANY  \ 0 = none of these pictures, 80 = only rubble that waits, 1 = something to draw
7CBE CONSTANT EFF_WAIT \ how many steps it has waited
7E44 CONSTANT ROCKWAS   \ BL_ON a step ago
D0 CONSTANT BETWEEN_BANK \ 80, see between.fth
CODE TITLE_DOOR
  jmp $DFFD
END-CODE
: TITLE-ROOM ( start -- event ) ['] TITLE_DOOR TITLE_BANK WITH-BANK ;
: BETWEEN ( n -- ) ['] TITLE_DOOR BETWEEN_BANK WITH-BANK ; \ 1 the room after a level, alive in the interrupt from then on, 2 until he goes on: its door is at the same place
7E50 CONSTANT BESTS    \ what the battery keeps, 15 bytes, see save.fth; then the sums of this game: killed, saved, whether it began at a shortcut
7E60 CONSTANT KILLSUM
7E62 CONSTANT SAVESUM
7E64 CONSTANT SHORTCUT
7E80 CONSTANT PRACTICE_FRESH \ loaded by the score bank; one if both slots were invalid
6400 CONSTANT PRACTICE_BUFFER \ active practice prompt, after the largest allowed KIND plane
7E81 CONSTANT PRACTICE_ZONE \ last prompt shown in the practice course
7E83 CONSTANT WEB_LEVEL      \ boot mailbox and practice flag, in the game's unused water-palette RAM
FF CONSTANT WEB_READY
FE CONSTANT WEB_PRACTICE
11 CONSTANT WEB_TUTORIAL   \ request code above the last numbered level
D5 CONSTANT SCORES_BANK \ 85, see scores.fth
: SCORES ( n -- ) ['] TITLE_DOOR SCORES_BANK WITH-BANK ; \ 0 the room of the scores, 1 the battery into RAM, 2 a lost game counts, 3 a won one
D6 CONSTANT ENDING_BANK \ 86, see ending.fth
: ENDING ( -- ) ['] TITLE_DOOR ENDING_BANK WITH-BANK ; \ Olmec's exit, the volcano, the desert: MONEY and the sums of this game grow
BE CONSTANT CREDITS_BANK \ 62, see credits.fth
: CREDITS ( n -- ) ['] TITLE_DOOR CREDITS_BANK WITH-BANK ; \ 0 by day, 1 by night
B6 CONSTANT PAUSE_BANK \ 54, see pause.fth
: SOUND-ON  SOUND_INIT MUSIC_INIT HOME ; \ SOUND_INIT maps the level bank

\ --- interrupts ---
CODE EVERY-PICTURE \ the engine's NMI calls this at its end, still before the picture begins
  jsr BG_NMI
  lda LOADING
  beq playing
  ldy #0               \ in play the engine sends the sprites, here this
  lda TSHOWN
  cmp #5
  bne ready
  lda TICKS            \ five creatures are ten pieces on a line, two too many: the last two take turns
  lsr a
  bcc send
  ldy #224
  bne send
ready: lda OAMREADY
  beq playing
send: lda SPRITE_WINDOW
  beq picture
  jsr SPRITE_CHR_SEND
picture: sty $2003
  lda #2
  sta $4014
  ldy #0
  sty OAMREADY
  sty $2003
playing: lda HUDGO
  beq sound
  ldx #0
  stx HUDGO
  lda HUDLEN
  beq sound
  bit $2002            \ the engine has selected page 1
  lda HUDAT+1
  sta $2006
  lda HUDAT
  sta $2006
l: lda HUDBUF,x
  sta $2007
  inx
  cpx HUDLEN
  bcc l
  lda HUDEX
  beq plain
  ldy #2
  sty $5104
  ldy HUDAT
e: sta $5D00,y
  iny
  dex
  bne e
  stx HUDEX
  lda #1
  sta $5104
plain:
  lda #0
  sta HUDLEN
  sta $2006
  sta $2006
  sta $2005
  sta $2005
sound: jmp SOUND_TICK
END-CODE
CODE MAY-WRITE \ letters for the status bar go with the first half of a step, if no rows do
  lda PEND
  and #$14
  bne no
  inc HUDGO
no: rts
END-CODE

CODE COPY-SCREEN ( n -- ) \ a name table and its ExRAM page; the screen is off
  lda 0,x
  clc
  adc #SCREEN_TILES
  pha
  lda 0,x
  asl a
  asl a
  asl a
  ora #$C0
  sta PTR+1
  lda #0
  sta PTR
  sta $5105
  lda #2
  sta $5104
  inx
  inx
  stx GSAVE
  lda #SCREEN_BANK
  sta MAPPER_BANK
  sta $5116
  lda #$20
  sta $2006
  ldy #0
  sty $2006
  ldx #4
name: lda (PTR),y
  sta $2007
  iny
  bne name
  inc PTR+1
  dex
  bne name
  lda #0
  sta DEST
  lda #$5C
  sta DEST+1
  ldx #4
extra: lda (PTR),y
  sta (DEST),y
  iny
  bne extra
  inc PTR+1
  inc DEST+1
  dex
  bne extra
  pla                  \ the first tiles of line 0 come before the MMC5 looks into ExRAM
  sta $512B
  ldx GSAVE
  jmp HOME
END-CODE
CODE AREA_DOOR \ of bank 32, for WITH-BANK: a level of 5-16
  jmp $DFFA
END-CODE
CODE MAKE-LEVEL \ from the first 7 bytes of HEAD. Destroys 90-CC, so the engine must be asleep
  lda #GEN_BANK1
  sta SOUND_BANK_SHADOW
  sta $5116
  jsr $DFFA            \ way through the rooms
  lda #GEN_BANK2
  sta SOUND_BANK_SHADOW
  sta $5116
  jsr $DFFD            \ rooms
  lda #GEN_BANK1
  sta SOUND_BANK_SHADOW
  sta $5116
  jsr $DFFD            \ inhabitants, edges
  ldy #3
rolls: lda $90,y      \ the game goes on with the same random numbers
  sta MRANDOM,y
  dey
  bpl rolls
  jmp HOME
END-CODE
: WAIT-READY  BEGIN READY C@ 0= UNTIL ;

\ --- numbers and buttons, for banks 21 and 22 ---
HEX
30 CONSTANT N0         \ zero page: a number of 3 bytes, then scratch; the deep end of the data stack
33 CONSTANT NANY
34 CONSTANT NDIGIT
37 CONSTANT NWIDTH
CODE DIGITS \ N0, below a million, as digits into HUDBUF from Y on; Y = behind the last. X is lost
  ldx #0
  stx NANY
p: lda #$30
  sta NDIGIT
sub: sec
  lda N0
  sbc low,x
  sta NDIGIT+1
  lda N0+1
  sbc middle,x
  sta NDIGIT+2
  lda N0+2
  sbc high,x
  bcc less
  sta N0+2
  lda NDIGIT+2
  sta N0+1
  lda NDIGIT+1
  sta N0
  inc NDIGIT
  bne sub
less: lda NDIGIT
  cmp #$30
  bne put
  bit NANY
  bmi put
  cpx #5
  bne skip
put: sta HUDBUF,y
  iny
  lda #$80
  sta NANY
skip: inx
  cpx #6
  bcc p
  rts
low: .byte $A0 $10 $E8 100 10 1
middle: .byte $86 $27 3 0 0 0
high: .byte 1 0 0 0 0 0
END-CODE
CODE NEWPAD ( -- bits )
  dex
  dex
  lda OLDPAD
  eor #$FF
  and PAD
  sta 0,x
  lda #0
  sta 1,x
  lda PAD
  sta OLDPAD
  rts
END-CODE
: PRESSED ( -- bits )  PADS NEWPAD ; \ buttons that went down since the last look
CODE MORE ( n -- ) \ work that lies in bank 22, see game-tally.fth
  lda #MORE_BANK
  sta SOUND_BANK_SHADOW
  sta $5116
  jsr $DFFD
  jmp HOME
END-CODE

\ --- called by the items' code, see compiler/game-link.js ---
CODE LOOT_TYPES \ in the order of LOOT
  .byte $E7 $EF $F0 $F1 T_NUGGET T_BAR T_BARS T_EMERALD T_SAPPHIRE T_RUBY $F2
END-CODE
CODE COUNT-LOOT ( slot -- ) \ he takes a treasure
  ldy 0,x
  inx
  inx
  lda OTYPE,y
  ldy #$0A
l: cmp LOOT_TYPES,y
  beq found
  dey
  bpl l
  rts
found: lda LOOT,y
  adc #0               \ carry is set
  bcs full
  sta LOOT,y
full: lda gem,y
  sta OLDNOISE
  rts
gem: .byte 6 7 7 7 6 6 6 7 7 7 7
END-CODE
CODE LIES-RIGHT ( slot -- flag ) \ is it where the background picture of its cell would show it?
  lda MAPPER_BANK
  pha
  jsr SELECT_DATA
  ldy 0,x
  stx GSAVE
  ldx OTYPE,y
  lda $DB80,x          \ background picture only in rows of priced goods
  beq tile
  lda OANIM,y
  beq no
tile: lda $D700,x     \ a picture
  beq no
  cmp L_CHEST         \ an open one has none
  bne side
  lda OFRAME,y
  bne no
side: lda OFACE,y      \ to the left it has none
  bne no
  lda OXL,y
  and #$0F
  cmp $D400,x
  bne no
  lda OYL,y
  and #$0F
  cmp $D500,x
  bne no
  lda #$FF
  bne put
no: lda #0
put: ldx GSAVE
  sta 0,x
  sta 1,x
  pla
  sta MAPPER_BANK
  sta $5116
  rts
END-CODE

\ --- how much of a step is left ---
CODE WAIT_SPARE \ WAIT-READY, and count the pieces of 1500 cycles until then
  lda #0
  sta SPARE
n: ldy #150
l: lda READY
  beq end
  dey
  bne l
  inc SPARE
  bne n
end: rts
END-CODE
CODE LIGHT-PIECES ( -- n ) \ for this step: 0-3. What the last step had left and what it gave to the light, less two for change
  dex
  dex
  lda LATE
  cmp LASTLATE
  sta LASTLATE
  beq intime
  lda #0
  beq give
intime: lda SPARE
  clc
  adc GIVEN
  sec
  sbc #2
  bcs some
  lda #0
some: cmp #4
  bcc give
  lda #3
give: sta GIVEN
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
CODE LIGHT_DOOR \ Y = low byte of a door of compiler/light-bank.js: its bank at A000, its RAM at C000. Nothing of ours at A000-BFFF is called meanwhile
  sty PTR
  lda #$BF
  sta PTR+1
  lda MAPPER_BANK
  pha
  lda #2
  sta MAPPER_BANK
  sta $5116
  lda #$8B
  sta $5115
  jsr go
  lda #$81
  sta $5115
  pla
  sta MAPPER_BANK
  sta $5116
  rts
go: jmp (PTR)
END-CODE
CODE LIT_AWAY \ what stands in the dark is not drawn. DRAW-SPRITES calls it
  ldy #$EE
  lda L_ENABLED
  bne lit
  sta LIGHT_HIDES
  rts
lit: jmp LIGHT_DOOR
END-CODE
CODE DARK \ A = 1 if it has to be dark now, oScreen.gml:225: not when he is dead
  lda $7FFD            \ KALI_DARK of item-altar.fth
  and #$7F
  beq no
  lda H_GEAR_HI        \ the Hedjet's light reaches everywhere
  and #32
  eor #32
  beq no
  lda H_DEAD
  eor #1
no: rts
END-CODE
CODE SCREEN-IN \ the whole picture, while the screen is off; the light first if it is dark
  lda #0
  sta L_ENABLED
  sta L_RUNS
  sta REST_RASTER
  sta QREADY           \ the queue stays: its cells are drawn once more
  jsr DARK
  beq light
  ldy #$E8
  jmp LIGHT_DOOR
light: lda MAPPER_BANK
  pha
  jsr INIT_SCREEN
  pla
  sta MAPPER_BANK
  sta $5116
  rts
END-CODE
DECIMAL
