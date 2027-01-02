\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
BVAR H_WROW  BVAR H_WCOL  BVAR H_WIN_ROW  BVAR H_WIN_COL  BVAR TEMP  BVAR $70D9

INLINE WINDOW-ROW-OFFSET A-B
NES: asl a | asl a
GBC: add a,a | add a,a
INLINE CLEAR-WINDOW-CELL A-
NES: tay | lda #0 | sta H_WINDOW,y
GBC: ld e,a | ld d,0 | ld hl,H_WINDOW | add hl,de | xor a | ld [hl],a

: WEB-WINDOW
  1 $70D9 C!
  H_WROW C@ H_WIN_ROW C@ - 255 AND DUP 4 U< IF
    WINDOW-ROW-OFFSET TEMP C!
    H_WCOL C@ H_WIN_COL C@ - 255 AND DUP 4 U< IF
      TEMP C@ + 255 AND CLEAR-WINDOW-CELL
    ELSE DROP THEN
  ELSE DROP THEN ;
