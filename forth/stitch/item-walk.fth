\ Walks over the items in the order in which they were made: IG_ORDER lists their slots, IG_J is the place of the next one. X is the item.
BVAR IG_J  BVAR IG_COUNT  BVAR ARMS_WHAT  BFIELD OTYPE  BFIELD OSTATUS  BFIELD OHP  BFIELD OFL  BFIELD OHOLDER  BFIELD OFRAME  BFIELD OANIM
BFIELD OXL  BFIELD OXH  BFIELD OYL  BFIELD OYH  BFIELD OVXL  BFIELD OVXH  BFIELD OVYL  BFIELD OVYH  PAIR OX OXL OXH  PAIR OY OYL OYH  PAIR OVX OVXL OVXH  PAIR OVY OVYL OVYH  WVAR IG_X0  WVAR IG_X1  WVAR IG_Y0  WVAR IG_Y1
INLINE MORE? B-F      \ ( so many -- f ) is there a next one among the first so many?
NES: ldy IG_J | cpy @1 | lt
GBC: -
INLINE TAKE -         \ it becomes X, straight after MORE?
NES: inc IG_J | ldx IG_ORDER,y
GBC: -
INLINE NOTHING -      \ the walk found none
NES: ldx #255
GBC: -
INLINE WALK -         \ a word for colon words begins so, for they have their stack pointer in X
NES: stx IG_TMP
GBC: -
INLINE GIVE -         \ ( -- slot|-1 ) and ends so
NES: txa | ldy #0 | cmp #255 | bne 1 | dey | 1: | ldx IG_TMP | dex | dex | sta 0,x | sty 1,x
GBC: -
INLINE ITS-SLOT -A
NES: txa
GBC: -
INLINE LOOK-AT A-     \ ( slot -- ) X becomes it
NES: tax
GBC: -
INLINE IS? B-F        \ ( slot -- f ) is it this one?
NES: cpx @1 | z
GBC: -
INLINE WITHIN? WWW-F  \ ( a from end -- f ) the high bytes first: most items are far away
NES: lda @1H | cmp @2H | bcc no | bne 1 | lda @1L | cmp @2L | bcc no | 1: | lda @1H | cmp @3H | bcc 2 | bne no | lda @1L | cmp @3L | 2: | lt
GBC: -
PRIM IG_BOX_CANDIDATE -A  PRIM IG_TREASURE_REG A-C  PRIM IG_SUPPLY_REG A-C
: IT?        ( type -- f ) OTYPE C@ = ;
: MARKED?    ( bits -- f ) OSTATUS C@ AND 0<> ;                      \ 128 gone, 64 whipped already, see item-rules.fth
: MARK       ( bits -- ) OSTATUS C@ OR OSTATUS C! ;
: TOUCHES?   ( -- f ) IG_BOX_CANDIDATE 0<> ;                         \ BOX2, SIZE2, after IG-COARSE-BOX
: TREASURE?  ( -- f ) OTYPE C@ IG_TREASURE_REG ;
