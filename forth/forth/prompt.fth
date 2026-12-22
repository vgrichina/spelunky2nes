\ prompt.fth: the prompt in the user's terminal. Development only: a release leaves it out.
\ The emulator exposes the following debug ports:
\   401F read = the next key or 0, 401E write = a byte to the terminal
\ In a level's ROM all this is in PRG bank 30 at C000: what a line at the prompt runs may map
\ other banks there, and gets this one back after it. Remap data banks explicitly before accessing them.
DEV[
HEX
: KEY?    ( -- c | 0 ) 401F C@ ;
: PUT     ( c -- ) 401E C! ;
: NL      D PUT ;                 
: SAY     ( a u -- ) FOR COUNT PUT NEXT DROP ;
: SPACE   20 PUT ;

\ u n -- remainder quotient
CODE /MOD
  lda #0
  sta $F4
  sta $F5
  ldy #16
loop: asl 2,x          \ the dividend goes out at the top, the quotient comes in below
  rol 3,x
  rol $F4
  rol $F5
  lda $F4
  sec
  sbc 0,x
  pha
  lda $F5
  sbc 1,x
  bcc less
  sta $F5
  pla
  sta $F4
  inc 2,x
  bne on
less: pla
on: dey
  bne loop
  lda 2,x
  sta 0,x
  lda 3,x
  sta 1,x
  lda $F4
  sta 2,x
  lda $F5
  sta 3,x
  rts
END-CODE
: DIGIT.  ( n -- ) DUP A U< 0= IF 7 + THEN 30 + PUT ;
: (U.)    ( u -- ) BASE @ /MOD DUP IF RECURSE ELSE DROP THEN DIGIT. ;
: U.      (U.) SPACE ;
: .       DUP 0< IF 2D PUT NEGATE THEN U. ;
: ?       @ . ;
: WORDS   LATEST @ BEGIN DUP WHILE DUP 4 + COUNT 3F AND SAY SPACE @ REPEAT DROP ;
: DUMP    ( a u -- ) FOR COUNT U. NEXT DROP ;

CODE DEPTH ( -- n ) \ cells on the data stack, X = 80 when empty
  txa
  eor #$FF
  sec
  adc #$80
  cmp #$80            \ arithmetic shift: negative after too many DROPs
  ror a
  dex
  dex
  sta 0,x
  ldy #0
  cmp #0
  bpl plus
  dey
plus: sty 1,x
  rts
END-CODE
: .S      DEPTH BEGIN DUP WHILE DUP 2 * 80 SWAP - @ . 1- REPEAT DROP ;

\ --- a line of input, polled once a frame, so the game runs on while you type ---
50 BUFFER LINE  VARIABLE LINE#  VARIABLE 'FRAME  VARIABLE WARMV
: PROMPT  STATE @ IF S" .. " ELSE S" ok " THEN SAY ;
CODE ABORT0 \ back to the main loop with both stacks empty, from wherever an error was
  ldx #$FF
  txs
  ldx #$80
  jmp (WARMV)
END-CODE
: BAD     ( a u -- ) SAY  S"  ?" SAY NL  0 STATE !  ABORT0 ;
: ON-ERROR ( a u -- ) BAD ;
: DO-LINE
  SPACE  LINE LINE# @  0 LINE# !  EVALUATE
  DEPTH 0< IF S" stack empty" BAD THEN
  NL PROMPT ;
: KEY-IN  ( c -- )
  DUP D = IF DROP DO-LINE EXIT THEN
  DUP 7F = OVER 8 = OR IF DROP LINE# @ IF -1 LINE# +!  8 PUT SPACE 8 PUT THEN EXIT THEN
  DUP 20 U< IF DROP EXIT THEN                \ also LF, so pasted text works
  LINE# @ 50 U< IF DUP PUT  LINE LINE# @ + C!  1 LINE# +! ELSE DROP THEN ;
: POLL    BEGIN KEY? DUP WHILE KEY-IN REPEAT DROP ;
: WARM0   0 STATE !  0 LINE# !  PROMPT  BEGIN 'FRAME @ RUN  POLL AGAIN ;
: PROMPT-ON ( xt -- ) \ runs xt, one frame of the program, for ever, with the prompt
  'FRAME !  ['] WARM0 2 + WARMV !  NL S" NES Forth" SAY NL  WARM0 ;
]DEV
DECIMAL
