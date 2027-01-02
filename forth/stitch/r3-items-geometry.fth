\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.

INLINE CELL-POINT AR-
NES: pha | asl a | asl a | asl a | asl a | sta @2L | pla | lsr a | lsr a | lsr a | lsr a | sta @2H
GBC: -

INLINE SQUARE-W! AR-
NES: sta $5205 | sta $5206 | lda $5205 | sta @2L | lda $5206 | sta @2H
GBC: -
