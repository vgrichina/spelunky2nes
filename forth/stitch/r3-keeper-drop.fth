\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
DECIMAL
BVAR MHOLDS  BVAR MHOLDS+1  BVAR MQX  BVAR MQX+1
BFIELD OYL  BFIELD OYH
PAIR ITEM-Y OYL OYH
INLINE USE-HELD-SLOT -
NES: txa | pha | ldx MHOLDS
GBC: -
INLINE RETURN-FROM-HELD -
NES: pla | tax
GBC: -
: HERO-RELEASES
  MHOLDS C@ C>S 0< IF EXIT THEN
  USE-HELD-SLOT
  MQX+1 C@ 250 =  OTYPE C@ MT_GOLDIDOL = AND IF ITEM-Y @ 8 - ITEM-Y ! THEN
  0 OVXL C!  0 OVYL C!  MQX C@ OVXH C!  MQX+1 C@ OVYH C!
  255 MHOLDS C!  255 MHOLDS+1 C!
  RETURN-FROM-HELD ;

BVAR H_HALF  BVAR MD  BVAR MT2
PAIR GAP MT MT2
INLINE X-TO-LEFT -
NES: lda MGL,y | sec | sbc MDXL | sta MT | lda MGL,y | and #128 | beq pos | lda #255 | pos: | sbc MDXH | sta MT2
GBC: -
INLINE X-TO-RIGHT -
NES: lda MDXL | sec | sbc MGR,y | sta MT | lda MDXH | sbc #0 | sta MT2
GBC: -
INLINE Y-TO-TOP -
NES: lda MGT,y | sec | sbc MDYL | sta MT | lda MGT,y | and #128 | beq pos | lda #255 | pos: | sbc MDYH | sta MT2
GBC: -
INLINE Y-TO-BOTTOM -
NES: lda MDYL | sec | sbc MGB,y | sta MT | lda MDYH | sbc #0 | sta MT2
GBC: -
: BOX-GAPS
  0 MD C!
  MDXH C@ C>S 0< IF X-TO-LEFT ELSE X-TO-RIGHT THEN
  GAP @ H_HALF C@ - GAP !
  MT2 C@ C>S 0< IF 0 MABX C! ELSE MT C@ MABX C! MT2 C@ IF 1 MD C! EXIT THEN THEN
  MDYH C@ C>S 0< IF Y-TO-TOP ELSE Y-TO-BOTTOM GAP @ H_TOP C@ - GAP ! THEN
  MT2 C@ C>S 0< IF 0 MABY C! ELSE MT C@ MABY C! MT2 C@ IF 1 MD C! THEN THEN ;
