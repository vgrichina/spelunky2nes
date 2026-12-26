\ The top row's pending cash, gear, and the seed during pause. Compiled with the dialogue in bank 7.
HEX
7E04 CONSTANT HUD_CASH_CELLS \ seven cells after the dollar
7E0B CONSTANT HUD_AMOUNT     \ three bytes, last pending amount (0 for blank); top bit marks a partially updated row
7E0E CONSTANT HUD_PASTE      \ bits 0 and 1 say which rows show sticky bombs
7E4A CONSTANT KAPALA_BLOOD   \ actual count, 0-8, taken through the exit
7E0F CONSTANT HUD_RELICS     \ bit 0 blink eye, bit 1 Ankh, bit 2 crown; bits 4-6 Kapala fill, 0-4
7E66 CONSTANT HUD_GEAR_CELLS \ eight cells at the right
7E6E CONSTANT HUD_ROLL_AT    \ low byte of LTIME when the last icon changed
7E6F CONSTANT HUD_ROLL       \ index into the eighth and later gear entries
05EA CONSTANT HUD_KEYS       \ gear low, gear high with pause bit, relic states, bow tile
05EE CONSTANT HUD_ROLL_N     \ number of choices for the last cell; rotate when greater than 1
05EF CONSTANT HUD_GEAR_INK   \ actual attributes at $23C5-$23C7

CODE HUD_CLEAR \ after STATUS or when speech has restored BAR and HUD_INKS
  lda #$20
  ldy #7
gear: sta HUD_GEAR_CELLS,y
  dey
  bpl gear
  ldy #6
cash: sta HUD_CASH_CELLS,y
  dey
  bpl cash
  lda #0
  sta HUD_AMOUNT
  sta HUD_AMOUNT+1
  sta HUD_AMOUNT+2
  sta HUD_PASTE
  sta HUD_ROLL_N
  sta HUD_ROLL
  sta HUD_KEYS
  sta HUD_KEYS+1
  sta HUD_KEYS+2
  sta HUD_KEYS+3
  lda LTIME
  sta HUD_ROLL_AT
  ldy #5
  lda AREA_NUMBER
  bne inks
  ldy #13
inks: lda HUD_INKS,y
  sta HUD_GEAR_INK
  lda HUD_INKS+1,y
  sta HUD_GEAR_INK+1
  lda HUD_INKS+2,y
  sta HUD_GEAR_INK+2
  rts
END-CODE

CODE HUD_DIFF \ PTR caches the cells, GPX is the address low byte, Y is the width.
  sty GI     \ write the first contiguous run of changed cells, without rewriting the others
  ldy #0
scan: lda HUDBUF,y
  cmp (PTR),y
  bne found
  iny
  cpy GI
  bcc scan
  rts
found: tya
  clc
  adc GPX
  sta HUDAT
  ldx #0
copy: lda HUDBUF,y
  sta (PTR),y
  sta HUDBUF,x
  inx
  iny
  cpy GI
  bcs send
  lda HUDBUF,y
  cmp (PTR),y
  bne copy
send: stx HUDLEN
  rts
END-CODE

CODE HUD_CASH
  lda IG_COLLECT_COUNTER
  bne count
  lda HUD_AMOUNT
  ora HUD_AMOUNT+1
  ora HUD_AMOUNT+2
  beq quiet
  lda #0
  sta GX
  sta GY
  sta GX+1
  beq new
quiet: rts
count: lda IG_PENDING_HI+1
  bne max
  lda IG_PENDING_HI
  cmp #$0F
  bcc value
  bne max
  lda IG_PENDING+1
  cmp #$42
  bcc value
  bne max
  lda IG_PENDING
  cmp #$40
  bcc value
max: lda #$3F
  sta GX
  lda #$42
  sta GY
  lda #$0F
  sta GX+1
  bne compare
value: lda IG_PENDING
  sta GX
  lda IG_PENDING+1
  sta GY
  lda IG_PENDING_HI
  sta GX+1
compare: lda GX
  cmp HUD_AMOUNT
  bne new
  lda GY
  cmp HUD_AMOUNT+1
  bne new
  lda GX+1
  cmp HUD_AMOUNT+2
  bne new
  rts
new: lda #$20
  ldy #6
blank: sta HUDBUF,y
  dey
  bpl blank
  lda GX
  sta N0
  lda GY
  sta N0+1
  ora N0
  ldy GX+1
  sty N0+2
  bne digits
  cmp #0
  beq diff
digits: lda #$2B
  sta HUDBUF
  ldy #1
  jsr DIGITS
diff: lda #<HUD_CASH_CELLS
  sta PTR
  lda #>HUD_CASH_CELLS
  sta PTR+1
  lda #$20
  sta HUDAT+1
  lda #$30
  sta GPX
  ldy #7
  jsr HUD_DIFF
  lda HUDLEN
  beq balanced
  lda HUD_AMOUNT+2
  ora #$80
  sta HUD_AMOUNT+2
  rts
balanced: lda GX
  sta HUD_AMOUNT
  lda GY
  sta HUD_AMOUNT+1
  lda GX+1
  sta HUD_AMOUNT+2
  rts
END-CODE

CODE HUD_BOMB \ the two halves of the 16x16 icon may go on separate steps
  lda H_GEAR_LO
  and #HG_PASTE
  beq compare
  lda #3
compare: eor HUD_PASTE
  beq done
  lsr a
  lda #1
  ldy #0
  bcs top
  asl a
  ldy #2
top: eor HUD_PASTE
  sta HUD_PASTE
  lda #$26
  cpy #0
  beq at
  lda #$46
at: sta HUDAT
  lda H_GEAR_LO
  bmi sticky
  lda #4
  ldx AREA_NUMBER
  bne normal
  clc
  adc #MINE_BOMB_OFFSET
normal: sty GPX
  clc
  adc GPX
  sta HUDBUF
  adc #1
  bne send
sticky: lda HUD_STICKY,y
  sta HUDBUF
  lda HUD_STICKY+1,y
send: sta HUDBUF+1
  lda #2
  sta HUDLEN
done: rts
END-CODE

CODE HUD_SEED \ in bank 123, as HUD_KIT: COLD_GAME in compiler/game-link.js. Eight hexadecimal digits with the high end of the seed first
  ldx #3
  ldy #0
s: lda HEAD,x
  lsr a
  lsr a
  lsr a
  lsr a
  jsr digit
  lda HEAD,x
  and #15
  jsr digit
  dex
  bpl s
  rts
digit: cmp #10
  bcc d
  adc #6
d: adc #$30
  sta HUDBUF,y
  iny
  rts
END-CODE

CODE HUD_KIT \ original equipment order, scrDrawHUD.gml:99-174
  ldx #0
  lda N0+1
  and #8
  beq ankh
  lda N0+2
  and #1
  clc
  adc #HUD_EYE
  jsr put
ankh: lda N0+2
  and #2
  beq crown
  lda #HUD_ANKH
  jsr put
crown: lda N0+2
  and #4
  beq cup
  lda #HUD_CROWN
  jsr put
cup: lda N0+1
  and #4
  beq glasses
  lda N0+2
  lsr a
  lsr a
  lsr a
  lsr a
  cmp #5
  bcc fill
  lda #4
fill: clc
  adc #HUD_CUP0
  jsr put
glasses: lda N0+1
  and #2
  beq wear
  lda #HUD_GLASSES
  jsr put
wear: ldy #0
w: lda N0
  and masks,y
  beq next
  lda tiles,y
  jsr put
next: iny
  cpy #6
  bcc w
  lda N0+1
  and #1
  beq chute
  lda #HUD_COMPASS
  jsr put
chute: lda N0
  and #HG_PARA
  beq ammo
  lda #HUD_CHUTE
  jsr put
ammo: lda GTMP
  beq width
  jsr put
width: cpx #8
  bcc blank
  txa
  sec
  sbc #7
  ldy HUD_ROLL_N
  bne size
  ldy LTIME
  sty HUD_ROLL_AT
size: sta HUD_ROLL_N
  cmp HUD_ROLL
  bcc reset
  beq reset
  bne roll
reset: ldy #0
  sty HUD_ROLL
roll: ldx HUD_ROLL
  lda HUDBUF+7,x
  sta HUDBUF+7
  rts
blank: ldy #0
  sty HUD_ROLL_N
  sty HUD_ROLL
  lda #$20
b: sta HUDBUF,x
  inx
  cpx #8
  bcc b
  rts
put: sta HUDBUF,x
  inx
  rts
masks: .byte HG_GLOVES HG_MITT HG_SPRING HG_SPIKES HG_CAPE HG_JET
tiles: .byte HUD_GLOVES HUD_MITT HUD_SPRING HUD_SPIKES HUD_CAPE HUD_JET
END-CODE

CODE HUD_TINT \ use the first colour request in each pair. Only the top quadrants change.
  ldx #0
  lda AREA_NUMBER
  beq mine
  cmp #1
  bne later
  ldx #8
  bne later
mine: ldx #4
later: stx GX
  lda #5
  ldx AREA_NUMBER
  bne attrs
  lda #13
attrs: sta GY
  ldx #0
  ldy #$FF
pair: lda #0
  cpy #$FF
  beq right
  lda HUDBUF,y
  jsr role
right: iny
  cmp #0
  bne ink
  cpy #8
  beq ink
  lda HUDBUF,y
  jsr role
ink: clc
  adc GX
  stx GI
  tax
  lda HUD_COLOURS,x
  ldx GI
  sta HUDBUF+16,x
  iny
  inx
  cpx #5
  bcc pair
  ldy GY
  lda HUD_INKS,y
  and #$F3
  sta GX
  lda HUDBUF+16
  asl a
  asl a
  ora GX
  sta HUDBUF
  lda HUDBUF+18
  asl a
  asl a
  ora HUDBUF+17
  sta GX
  lda HUD_INKS+1,y
  and #$F0
  ora GX
  sta HUDBUF+1
  lda HUDBUF+20
  asl a
  asl a
  ora HUDBUF+19
  sta GX
  lda HUD_INKS+2,y
  and #$F0
  ora GX
  sta HUDBUF+2
  rts
role: cmp #HUD_EYE
  bcc no
  cmp #HUD_CHUTE+1
  bcs no
  stx GI
  tax
  lda HUD_ROLES-HUD_EYE,x
  ldx GI
  rts
no: lda #0
  rts
END-CODE

CODE HUD_GEAR_STEP
  lda PAUSED
  lsr a
  bcc playing
  lda HUD_KEYS+1
  cmp #$80
  bne seed
  rts
seed: jsr HUD_SEED
  jmp row
playing: lda H_GEAR_LO
  sta N0
  lda H_GEAR_HI
  and #15
  sta N0+1
  lda HUD_RELICS
  sta N0+2
  ldy #0
  lda HELD+1
  bne keys
  ldy HELD
  lda OTYPE,y
  ldy #0
  cmp #IT_BOW
  bne keys
  lda IG_ARROWS+1
  bne full
  lda IG_ARROWS
  cmp #10
  bcc bow
full: lda #10
bow: tay
  lda HUD_AMMO,y
  tay
keys: sty GTMP
  cpy HUD_KEYS+3
  bne changed
  ldx #2
k: lda N0,x
  cmp HUD_KEYS,x
  bne changed
  dex
  bpl k
  lda HUD_ROLL_N
  cmp #2
  bcc done
  lda LTIME
  sec
  sbc HUD_ROLL_AT
  cmp #30
  bcc done
  lda LTIME
  sta HUD_ROLL_AT
  inc HUD_ROLL
  lda HUD_ROLL
  cmp HUD_ROLL_N
  bcc rotate
  lda #0
  sta HUD_ROLL
rotate: lda #$FF
  sta HUD_KEYS+1
changed: jsr HUD_KIT
row: lda #<HUD_GEAR_CELLS
  sta PTR
  lda #>HUD_GEAR_CELLS
  sta PTR+1
  lda #$37
  sta GPX
  ldy #8
  jsr HUD_DIFF
  lda HUDLEN
  bne done
  jsr HUD_TINT
  lda #<HUD_GEAR_INK
  sta PTR
  lda #>HUD_GEAR_INK
  sta PTR+1
  lda #$C5
  sta GPX
  lda #$23
  sta HUDAT+1
  ldy #3
  jsr HUD_DIFF
  lda HUDLEN
  bne done
  lda PAUSED
  lsr a
  bcc kit
  lda #$80
  sta HUD_KEYS+1
  rts
kit: ldx #2
s: lda N0,x
  sta HUD_KEYS,x
  dex
  bpl s
  lda GTMP
  sta HUD_KEYS+3
done: rts
END-CODE

CODE HUD_EXTRAS
  lda PAUSED
  ora LOADING
  bne room
  bit READY             \ skip optional work after the staging picture has arrived
  bvc done
  lda SHOWN
  cmp #16               \ leave time for the rest of a crowded picture
  bcs done
room: lda #$20
  sta HUDAT+1
  jsr HUD_BOMB
  lda HUDLEN
  bne done
  jsr HUD_GEAR_STEP
  lda HUDLEN
  bne done
  jsr HUD_CASH
done: ldx GSAVE
  rts
END-CODE
DECIMAL
