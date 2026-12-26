\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-cold.fth: what a step needs only now and then. KEEP_LIST is in bank 27, the other words in bank 124. The doors are in compiler/game-link.js.
HEX
CODE KEEP_LIST \ for DARKER: the list of what is drawn, with its order and facing. RESTORE-SPRITES takes it back.
  ldy HLEVEL            \ BL_KEPT is rows 49 and 50 of the map in level 16, which has neither darkness nor the page of START
  cpy #$10
  beq done
  ldy SHOWN
  sty BL_KEPT+48
  beq done
keep: dey
  lda 0,y
  sta BL_KEPT,y
  tya
  bne keep
done: rts
END-CODE
CODE GOES_OUT \ for LAST_STEPS: the level ends at the exit
  lda #1
  sta WISH
  lda H_HP
  sta LIFE
  lda HSTATE           \ bit 4: he has killed a shopkeeper, bit 5: a thief. After some levels they forget that
  and #$CF
  ldy IG_MURDER
  beq m
  ora #$10
m: ldy IG_THIEF
  beq t
  dey
  beq t
  ora #$20
t: sta HSTATE
  sty WANTED
  rts
END-CODE
CODE BLOCK_OUT ( i -- ) \ a push block is gone, the others move up
  ldy 0,x
  inx
  inx
  stx XSAVE
  cpy LOOSE            \ a falling platform of the ice caves lies behind them
  bcs l
  dec LOOSE
l: iny
  cpy H_BLOCKCOUNT
  bcs end
  lda BSTAT,y
  sta BSTAT-1,y
  lda BFALL,y
  sta BFALL-1,y
  lda BOLDX,y
  sta BOLDX-1,y
  lda BUNDER,y
  sta BUNDER-1,y
  lda BCOL,y
  sta BCOL-1,y
  lda BROW,y
  sta BROW-1,y
  tya
  asl a
  asl a
  tax
  .rep 4
  lda H_BLOCKS+I,x
  sta H_BLOCKS-4+I,x
  .end
  bcc l
end: dec H_BLOCKCOUNT
  ldy H_BLOCKCOUNT
  lda #0
  sta BFALL,y
  ldx XSAVE
  rts
END-CODE
DECIMAL

: FLARES-OUT ( slot -- ) \ objects/oPlayer1.gml:920-941
  5 OLDNOISE C!
  3 BEGIN
    OVER >R IT_FLARE R@ IG-X@ R> IG-Y@ 4 IG-ROLL 4 IG-ROLL - 256 * -1 3 IG-ROLL - 256 * IG-TRY-NEW DROP
    1- DUP 0= UNTIL
  DROP IG-MARK-DEAD ;
