\ Native scheduler in the unused upper half of the boulder bank.
\ OAM attribute bits 2–4 are unimplemented on the NES. Mark the first
\ piece with its class and each continuation with bit 4. To admit a span,
\ clear its marks. To reject it, hide its Y bytes as well.
  cmp #0
  beq finish
  jmp BLINK_MARK_NATIVE

finish:
  jsr altarTiles
  lda OAMNEXT
  beq groups
  cmp #36
  bcc room
groups:
  lda BLINK_GROUPS
  ora BLINK_GROUPS+1
  beq room
  lda BOX
  cmp #239
  bcs room
  sec
  sbc #15
  bcs lowBound
  lda #0
lowBound:
  sta GPX
  lda BOX+1
  sta GY+1
  clc
  adc #16
  bcs screenHigh
  cmp #239
  bcc highBound
screenHigh:
  lda #239
highBound:
  sta BOX+1
  ldx BLINK_GROUPS
  beq onlyBackground
  lda BLINK_GROUPS+1
  bne manyOffers
  beq singleCheck
onlyBackground:
  ldx BLINK_GROUPS+1
singleCheck:
  txa
  and #2
  bne manyOffers
  txa
  and #$FC
  sta SPRX+1
  jmp prepare
manyOffers:
  lda #$FF
  sta SPRX+1
  ldx #0
  ldy #9
all:
  lda OAM,x
  cmp GPX
  bcc allNext
  cmp BOX+1
  bcs allNext
  dey
  beq prepare
allNext:
  inx
  inx
  inx
  inx
  cpx OAMNEXT
  bne all
room: rts
prepare:
  \ All marked pieces cover this line if their origins are within 16 rows.
  \ Use the smallest offered group to prove that even it cannot fit.
  lda GY+1
  cmp #239
  bcs histogram
  sec
  sbc BOX
  cmp #16
  bcs histogram
  \ Whole bodies usually extend below their colour. Probe low in the
  \ common band, where their overlap is most likely to be largest.
  lda BOX
  clc
  adc #12
  cmp GY+1
  bcs lateProbe
  lda GY+1
lateProbe:
  cmp #239
  bcc shared
  lda #238
shared:
  sta GY+1
  lda #0
  sta GTMP
probeRow:
  lda #9
  sec
  sbc BOX+2
  bcc hideAll
  beq hideAll
  tay
  ldx #0
sharedRow:
  lda GY+1
  sec
  sbc OAM,x
  cmp #16
  bcs sharedNext
  lda OAM+2,x
  and #$1C
  bne sharedNext
  dey
  beq hideAll
sharedNext:
  inx
  inx
  inx
  inx
  cpx OAMNEXT
  bne sharedRow
  \ A second low probe can avoid building the histogram on tight lines.
  cpy #3
  bcs histogram
  lda SPRX+1
  cmp #$FF
  bne histogram
  lda GTMP
  bne histogram
  inc GTMP
  lda BOX
  clc
  adc #14
  cmp #239
  bcs histogram
  cmp GY+1
  beq histogram
  bcc histogram
  sta GY+1
  jmp probeRow
hideAll:
  ldx SPRX+1
  cpx #$FF
  bne hideOne
  ldx #0
hiddenCheck:
  lda OAM+2,x
  and #$1C
  beq hiddenNext
  lda #$F8
  sta OAM,x
hiddenNext:
  inx
  inx
  inx
  inx
  cpx OAMNEXT
  bne hiddenCheck
  rts
hideOne:
  lda #$F8
  sta OAM,x
  inx
  inx
  inx
  inx
  cpx OAMNEXT
  beq hidden
  lda OAM+2,x
  and #$10
  bne hideOne
hidden:
  rts
histogram:
  lda #0
  sta DRAW_BOUNDS
  lda BOX+1
  sec
  sbc BOX
  cmp #31
  bcs choose
  sta DRAW_BOUNDS
  tay
  dey
  lda #0
emptyRows:
  sta BOX+2,y
  dey
  bpl emptyRows
  ldx #0
whole:
  lda OAM,x
  cmp GPX
  bcc wholeNext
  cmp BOX+1
  bcs wholeNext
  lda OAM+2,x
  and #$1C
  bne wholeNext
  jsr addEvents
wholeNext:
  inx
  inx
  inx
  inx
  cpx OAMNEXT
  bne whole
choose:
  ldy #0
  jsr group
  ldy #1
group:
  lda BLINK_GROUPS,y
  beq finished
  and #2
  bne rotation
  lda BLINK_GROUPS,y
  and #$FC
  tax
  jmp trySpan
rotation:
  lda BLINK_GROUPS,y
  lsr a
  lsr a                 \ bit 1 supplies the carry for count - 1 + 1
  adc #0
  sta SPRY
  tya
  asl a
  asl a
  clc
  adc #4
  sta SPRX
  lda SPRY
  cmp #3
  bcs modulus
  lda H_TIME
  and #1
  jmp ordinal
modulus:
  lda H_TIME+1
  sta TEMP
  lda #0
  jsr remainder
  ldy H_TIME
  sty TEMP
  jsr remainder
ordinal:
  tay
  ldx #0
seek:
  lda OAM+2,x
  and #$1C
  cmp SPRX
  bne seekNext
  dey
  bmi schedule
seekNext:
  inx
  inx
  inx
  inx
  cpx OAMNEXT
  bne seek
  ldx #0
  beq seek
schedule:
  jsr trySpan
  dec SPRY
  beq finished
  ldy #0
  cpx OAMNEXT
  bne seek
  ldx #0
  beq seek
finished:
  rts

\ One byte of restoring remainder. A carries the previous byte's remainder.
remainder:
  ldy #8
bit:
  asl TEMP
  rol a
  cmp SPRY
  bcc nextBit
  sbc SPRY
nextBit:
  dey
  bne bit
  rts

trySpan:
  stx GX
  lda OAM,x
  sta GY
  sta GY+1
span:
  lda OAM+2,x
  and #$E3
  sta OAM+2,x
  lda OAM,x
  cmp GY
  bcs high
  sta GY
high:
  cmp GY+1
  bcc nextPiece
  sta GY+1
nextPiece:
  inx
  inx
  inx
  inx
  cpx OAMNEXT
  beq spanEnd
  lda OAM+2,x
  and #$10
  bne span
spanEnd:
  stx GX+1
  lda DRAW_BOUNDS
  bne cached
  lda GY
  cmp #239
  bcs accepted
  sec
  sbc #15
  bcs low
  lda #0
low:
  sta GPX
  lda GY+1
  clc
  adc #16
  bcc clip
  lda #239
clip:
  cmp #239
  bcc top
  lda #239
top:
  sta GY+1
  ldx #0
  ldy #9
bound:
  lda OAM,x
  cmp GPX
  bcc boundNext
  cmp GY+1
  bcs boundNext
  lda OAM+2,x
  and #$1C
  bne boundNext
  dey
  beq crowded
boundNext:
  inx
  inx
  inx
  inx
  cpx OAMNEXT
  bne bound
accepted:
  ldx GX+1
  rts

\ Reuse whole-sprite row events for all offers in a compact band.
\ A group adds a start and end event for each piece, then the running
\ total shows whether any of those lines would overflow. Undo its
\ events if it loses. No other group has to rescan the ordinary OAM.
cached:
  ldx GX
addGroup:
  lda OAM,x
  cmp #239
  bcs addNext
  jsr addEvents
addNext:
  inx
  inx
  inx
  inx
  cpx GX+1
  bne addGroup
  ldy #0
  lda #0
cachedRow:
  clc
  adc BOX+2,y
  cmp #9
  bcs covered
cachedNext:
  iny
  cpy DRAW_BOUNDS
  bcc cachedRow
  ldx GX+1
  rts
covered:
  pha
  tya
  clc
  adc BOX
  sta TEMP
  cmp GY
  bcc coveredOutside
  sec
  sbc GY+1
  cmp #16
  bcc undo
  lda GY+1
  sec
  sbc GY
  cmp #16
  bcs disjoint
  lda TEMP
  sec
  sbc GY
  cmp #16
  bcc undo
  jmp coveredOutside
disjoint:
  ldx GX
candidate:
  lda TEMP
  sec
  sbc OAM,x
  cmp #16
  bcc undo
  inx
  inx
  inx
  inx
  cpx GX+1
  bne candidate
coveredOutside:
  pla
  jmp cachedNext
undo:
  pla
  ldx GX
remove:
  lda OAM,x
  cmp #239
  bcs removeNext
  sec
  sbc BOX
  tay
  lda BOX+2,y
  sec
  sbc #1
  sta BOX+2,y
  tya
  clc
  adc #16
  cmp DRAW_BOUNDS
  bcs removeNext
  tay
  lda BOX+2,y
  clc
  adc #1
  sta BOX+2,y
removeNext:
  inx
  inx
  inx
  inx
  cpx GX+1
  bne remove
  jmp hide

addEvents:
  lda OAM,x
  sec
  sbc BOX
  sta TEMP
  bcs eventStart
  lda #0
eventStart:
  tay
  lda BOX+2,y
  clc
  adc #1
  sta BOX+2,y
  lda TEMP
  clc
  adc #16
  cmp DRAW_BOUNDS
  bcs added
  tay
  lda BOX+2,y
  sec
  sbc #1
  sta BOX+2,y
added: rts

\ For the usual hero-sized range, use the collision workspace after
\ movement has finished. Two events per sprite give the 16-line count.
crowded:
  lda GY+1
  sec
  sbc GY
  cmp #33
  bcs exact
  sta GTMP
  tay
  dey
  lda #0
clear:
  sta BOX,y
  dey
  bpl clear
  ldx #0
events:
  lda OAM,x
  cmp GPX
  bcc eventNext
  cmp GY+1
  bcs eventNext
  lda OAM+2,x
  and #$1C
  bne eventNext
  lda OAM,x
  sec
  sbc GY
  sta TEMP
  bcs start
  lda #0
start:
  tay
  lda BOX,y
  clc
  adc #1
  sta BOX,y
  lda TEMP
  clc
  adc #16
  cmp GTMP
  bcs eventNext
  tay
  lda BOX,y
  sec
  sbc #1
  sta BOX,y
eventNext:
  inx
  inx
  inx
  inx
  cpx OAMNEXT
  bne events
  ldy #0
  lda #0
sweep:
  clc
  adc BOX,y
  cmp #9
  bcs verify
advanceRow:
  iny
  cpy GTMP
  bcc sweep
  jmp accepted
verify:
  pha
  tya
  clc
  adc GY
  sta TEMP
  ldx GX
inside:
  lda TEMP
  sec
  sbc OAM,x
  cmp #16
  bcc reject
  inx
  inx
  inx
  inx
  cpx GX+1
  bne inside
  pla
  jmp advanceRow
reject:
  pla
  jmp hide

\ Taller scenery can span more than this scratch range. It uses a
\ sparse count at each sprite start instead. Ignore
\ existing overflow on scanlines to which this group contributes nothing.
exact:
  lda #$FF
  sta GPX               \ the most recent row checked for this offer
  ldx #0
line:
  stx GI
  lda OAM+2,x
  and #$1C
  bne advance
  lda OAM,x
  cmp GY
  bcc advance
  cmp GY+1
  bcs advance
  cmp GPX
  beq advance
  sta GPX
  sta TEMP
  ldx GX
overlap:
  lda TEMP
  sec
  sbc OAM,x
  cmp #16
  bcc count
  inx
  inx
  inx
  inx
  cpx GX+1
  bne overlap
  beq advance
count:
  ldy #9
  ldx #0
sprite:
  lda TEMP
  sec
  sbc OAM,x
  cmp #16
  bcs countNext
  lda OAM+2,x
  and #$1C
  bne countNext
  dey
  beq hide
countNext:
  inx
  inx
  inx
  inx
  cpx OAMNEXT
  bne sprite
advance:
  ldx GI
  inx
  inx
  inx
  inx
  cpx OAMNEXT
  bne line
  beq accepted
hide:
  ldx GX
  lda #$F8
erase:
  sta OAM,x
  inx
  inx
  inx
  inx
  cpx GX+1
  bne erase
  rts

\ With the wall's teal in the sprites (LEVEL_SHADE), the jetpack and the
\ Jungle's bat have solid tiles, in copies of their banks: altar-tiles.js.
altarTiles:
  ldy AREA_NUMBER
  cpy #1
  beq tealArea
  cpy #3
  bne plainTiles
tealArea:
  lda #3
  sta $5115
  lda LEVEL_PALETTE+$15
  ldx #$81
  stx $5115
  and #$EF             \ $0C with an altar, $1C in a graveyard
  cmp #$0C
  bne plainTiles
  cpy #1
  bne streams
  lda #231             \ the bat's window, instead of 145
  sta SPRITE_CHR_NEXT+1
streams:
  ldx #7
stream:
  lda SPRITE_CHR_NEXT,x
  sec
  cpy #1
  beq jungleBank
  sbc #176             \ 432 and 433
  jmp jetBank
jungleBank:
  sbc #205
jetBank:
  cmp #2
  bcs nextStream
  lda SPRITE_CHR_NEXT,x
  adc #24
  sta SPRITE_CHR_NEXT,x
nextStream:
  dex
  cpx #5
  bcs stream
plainTiles:
  rts
