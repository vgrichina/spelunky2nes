\ hello.fth: letters on the screen and the prompt, without any level. MAIN for repl.nes.
\ Name table 0 through the PPU's port, while rendering is off
HEX
: PPU-AT  ( a -- ) 2002 C@ DROP  DUP 100 UM* NIP 2006 C!  FF AND 2006 C! ;
VARIABLE CURSOR
: AT      ( col row -- ) 20 * + 2000 + CURSOR ! ;
: EMIT    ( c -- ) CURSOR @ PPU-AT  2007 C!  1 CURSOR +! ;
: TYPE    ( a u -- ) FOR COUNT EMIT NEXT DROP ;
: PAGE    2000 PPU-AT  400 FOR 0 2007 C! NEXT ;       \ letters and colours of name table 0
: COLOURS 3F00 PPU-AT  0F 2007 C!  30 2007 C!  30 2007 C!  30 2007 C! ;  \ white on black
: VBLANK  BEGIN 2002 C@ 80 AND UNTIL ;
: SHOW    VBLANK  0 PPU-AT  0 2005 C! 0 2005 C!  0 2000 C!  A 2001 C! ;
: HIDE    VBLANK  0 2001 C! ;
: SHOW-TEXT ( a u col row -- ) HIDE AT TYPE SHOW ;     \ S" HI" 2 3 SHOW-TEXT at the prompt
: HELLO   S" HELLO WORLD" A E SHOW-TEXT ;
CODE CPU-OFF \ no APU interrupts
  lda #$40
  sta $4017
  rts
END-CODE
: MAIN
  CPU-OFF COLD PAGE COLOURS HELLO
  DEV[ ['] VBLANK PROMPT-ON ]DEV
  HANG ;
