\ lang.fth: the rest of the language. cross.js has its own control flow for files; the
\ IMMEDIATE words here are for lines typed at the prompt, which the NES compiles.

\ --- control flow, as in forth-os's boot.fth ---
: [COMPILE] ' , ; IMMEDIATE
: [']     ' [COMPILE] LITERAL ; IMMEDIATE
: COMPILE ' [COMPILE] LITERAL ['] , , ; IMMEDIATE
: BEGIN   HERE ; IMMEDIATE
: IF      COMPILE 0BRANCH HERE 0 , ; IMMEDIATE
: THEN    HERE SWAP ! ; IMMEDIATE
: ELSE    COMPILE BRANCH HERE 0 , SWAP HERE SWAP ! ; IMMEDIATE
: UNTIL   COMPILE 0BRANCH , ; IMMEDIATE
: AGAIN   COMPILE BRANCH , ; IMMEDIATE
: WHILE   [COMPILE] IF SWAP ; IMMEDIATE
: REPEAT  [COMPILE] AGAIN [COMPILE] THEN ; IMMEDIATE
CODE 1-
  lda 0,x
  bne n
  dec 1,x
n: dec 0,x
  rts
END-CODE
CODE 1+
  inc 0,x
  bne d
  inc 1,x
d: rts
END-CODE
\ n FOR ... NEXT runs n times
: FOR     COMPILE >R [COMPILE] BEGIN COMPILE R@ [COMPILE] WHILE ; IMMEDIATE
: NEXT    COMPILE R> COMPILE 1- COMPILE >R [COMPILE] REPEAT
          COMPILE R> COMPILE DROP ; IMMEDIATE

\ --- basics ---
CODE 0= \ true is -1
  lda 0,x
  ora 1,x
  beq t
  lda #$FF
t: eor #$FF
  sta 0,x
  sta 1,x
  rts
END-CODE
: 0<      32768 AND 0= 0= ;
: 0<>     0= 0= ;
: XOR     OVER OVER OR >R AND R> SWAP - ;
: INVERT  -1 SWAP - ;
: C>S     ( byte -- n ) DUP 128 AND IF 65280 OR THEN ;   \ with its sign
CODE LESS \ ( a b -- a b ) the N flag says a < b, signed
  lda 2,x
  cmp 0,x
  lda 3,x
  sbc 1,x
  bvc out
  eor #$80
out: rts
END-CODE
CODE < ( a b -- f )
  jsr LESS
  asl a
  lda #0
  bcc no
  lda #$FF
no: inx
  inx
  sta 0,x
  sta 1,x
  rts
END-CODE
CODE LOWER \ ( a b -- b ) for MIN and MAX
  lda 0,x
  sta 2,x
  lda 1,x
  sta 3,x
  inx
  inx
  rts
END-CODE
CODE MIN ( a b -- n )
  jsr LESS
  bpl b
  inx
  inx
  rts
b: jmp LOWER
END-CODE
CODE MAX ( a b -- n )
  jsr LESS
  bmi b
  inx
  inx
  rts
b: jmp LOWER
END-CODE
: >       SWAP < ;
: NEGATE  0 SWAP - ;
: NIP     SWAP DROP ;
: ROT     >R SWAP R> SWAP ;
CODE 2DUP
  dex
  dex
  dex
  dex
  lda 4,x
  sta 0,x
  lda 5,x
  sta 1,x
  lda 6,x
  sta 2,x
  lda 7,x
  sta 3,x
  rts
END-CODE
CODE 2DROP
  inx
  inx
  inx
  inx
  rts
END-CODE
\ with the multiplier of the MMC5: not for interrupts
CODE *
  lda 0,x
  sta $5205
  lda 3,x
  sta $5206
  lda $5205
  pha
  lda 1,x
  sta $5205
  lda 2,x
  sta $5206
  pla
  clc
  adc $5205
  tay
  lda 0,x
  sta $5205
  lda $5205
  sta 2,x
  tya
  clc
  adc $5206
  sta 3,x
  inx
  inx
  rts
END-CODE
: COUNT   ( a -- a+1 c ) DUP 1+ SWAP C@ ;
: HEX     16 BASE ! ;
: DECIMAL 10 BASE ! ;
: CONSTANT ( n -- ) HEADER COMPILE LIT , COMPILE EXIT ;
\ What words write to is set aside at VP, in the console's RAM, never next to the words:
\ so the dictionary can be baked into ROM as it is
: BUFFER   ( n -- ) VP @ CONSTANT VP +! ;
: VARIABLE 2 BUFFER ;

\ --- strings ---
: PARSE   ( char -- a u ) \ up to char, after one space
  ADV >R  SRC @ >IN @ +  0
  BEGIN MORE? IF PEEK R@ = 0= ELSE 0 THEN WHILE 1+ ADV REPEAT
  ADV R> DROP ;
: S,      ( a u -- ) FOR COUNT C, NEXT DROP ;
: SLIT,   ( a u -- ) \ compile an inline string
  COMPILE BRANCH HERE 0 , ROT ROT  DUP >R S,  HERE OVER !
  2 + [COMPILE] LITERAL R> [COMPILE] LITERAL ;
: S"      34 PARSE STATE @ IF SLIT, THEN ; IMMEDIATE

\ --- shifts: u from 0 to 15. FAST: words want a number there ---
: LSHIFT ( x u -- x ) BEGIN DUP WHILE SWAP DUP + SWAP 1- REPEAT DROP ;
: RSHIFT ( x u -- x ) DUP IF 16 SWAP - 1 SWAP LSHIFT UM* NIP ELSE DROP THEN ;
