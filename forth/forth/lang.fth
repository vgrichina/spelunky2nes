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
: 1-      1 - ;
: 1+      1 + ;
\ n FOR ... NEXT runs n times
: FOR     COMPILE >R [COMPILE] BEGIN COMPILE R@ [COMPILE] WHILE ; IMMEDIATE
: NEXT    COMPILE R> COMPILE 1- COMPILE >R [COMPILE] REPEAT
          COMPILE R> COMPILE DROP ; IMMEDIATE

\ --- basics ---
: 0=      0 = ;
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
: 2DUP    OVER OVER ;
: 2DROP   DROP DROP ;
: *       UM* DROP ;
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
