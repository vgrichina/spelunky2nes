\ core.fth for the NES: forth-os's forth/core.fth with 16-bit cells.
\ Compiled on the Mac by tools/cross.js to 6502 code in ROM at 8000. No I/O here.
\ A release keeps only the words that the game uses, so none of the interpreter.
\ What differs from forth-os, and why, is marked NES:

\ Opcode numbers follow this order and must match the VM's tables.
OPCODES
  EXIT LIT BRANCH 0BRANCH EXECUTE NATIVE
  DUP DROP SWAP OVER >R R> R@
  + - UM* AND OR = U<
  @ ! C@ C!
END-OPCODES

\ System variables, 2 bytes each. The image header starts them off, see tools/cross.js;
\ COLD copies it to 0300, as the image itself is ROM.
\ NES: the header is 32 bytes, not 64, and RAM is the console's own 2 KB.
32768 CONSTANT IMG     \ NES: the image is not at 0, so COLD needs its address
768 CONSTANT SYS
768 CONSTANT VP        \ where the next variable goes
770 CONSTANT SEALED    \ the image is read-only up to here
772 CONSTANT DP        \ next free byte: NES: in PRG-RAM at 7AA0, not after the image
774 CONSTANT LATEST    \ newest dictionary entry
776 CONSTANT SRC       \ text being interpreted
778 CONSTANT SRC#
780 CONSTANT ARCH      \ 3 = 6502
782 CONSTANT RAM-KB    \ PRG-RAM
784 CONSTANT >IN       \ position in SRC
786 CONSTANT STATE     \ nonzero = compiling
788 CONSTANT BASE
790 CONSTANT 'ERR      \ error handler ( a u -- )
792 CONSTANT BOOT-SRC
794 CONSTANT BOOT-SRC#
796 CONSTANT TMP       \ name being searched for
798 CONSTANT TMP#

CODE HOME \ the prompt's own bank at C000, if it has one (tools/cross.js --bank): 30
  lda #$9E
  sta $5116
  rts
END-CODE
: RUN     ( xt -- ) EXECUTE HOME ;
: +!      ( n a -- ) DUP >R @ + R> ! ;

\ --- parsing ---
: MORE?   ( -- f ) >IN @ SRC# @ U< ;
: PEEK    ( -- c ) SRC @ >IN @ + C@ ;
: ADV     1 >IN +! ;
: BLANK?  ( c -- f ) 33 U< ;
: PARSE-NAME ( -- a u ) \ u = 0 at the end of the text
  BEGIN MORE? IF PEEK BLANK? ELSE 0 THEN WHILE ADV REPEAT
  >IN @ >R
  BEGIN MORE? IF PEEK BLANK? 0 = ELSE 0 THEN WHILE ADV REPEAT
  SRC @ R@ +  >IN @ R> - ;
: \       BEGIN MORE? IF PEEK 10 = 0 = ELSE 0 THEN WHILE ADV REPEAT ; IMMEDIATE
: (       BEGIN MORE? IF PEEK 41 = 0 = ELSE 0 THEN WHILE ADV REPEAT ADV ; IMMEDIATE

\ --- dictionary: link, xt, flags+length byte, name, body ---
\ flags: 128 immediate, 64 hidden.  NES: 2-byte link and xt, no padding.
: UPC     ( c -- c ) DUP 97 - 26 U< IF 32 - THEN ;
: STEP    ( a u -- a+1 u-1 ) 1 - SWAP 1 + SWAP ;
: SAME?   ( a1 a2 u -- f )
  BEGIN DUP WHILE
    1 - >R
    OVER C@ UPC OVER C@ UPC = 0 = IF R> DROP DROP DROP 0 EXIT THEN
    1 + SWAP 1 + SWAP R>
  REPEAT DROP DROP DROP -1 ;
: FIND    ( a u -- entry | 0 )
  TMP# ! TMP !  LATEST @
  BEGIN DUP WHILE
    DUP 4 + C@ 127 AND TMP# @ = IF
      DUP 5 + TMP @ TMP# @ SAME? IF EXIT THEN
    THEN @
  REPEAT ;

\ --- numbers ---
: DIGIT   ( c -- n ) \ a bad digit gives a huge n
  UPC 48 - DUP 10 U< IF EXIT THEN
  7 - DUP 10 U< IF DROP -1 THEN ;
: UNUMBER ( a u -- n f )
  0 >R
  BEGIN DUP WHILE
    OVER C@ DIGIT DUP BASE @ U< 0 = IF
      DROP DROP DROP R> DROP 0 0 EXIT
    THEN
    R> BASE @ UM* DROP + >R  STEP
  REPEAT DROP DROP R> -1 ;
: HNUMBER ( a u -- n f ) \ $ is hex in any base
  OVER C@ 36 = IF STEP BASE @ >R 16 BASE ! UNUMBER R> BASE ! ELSE UNUMBER THEN ;
: NUMBER  ( a u -- n f )
  OVER C@ 45 = IF STEP HNUMBER SWAP 0 SWAP - SWAP ELSE HNUMBER THEN ;

\ --- compiling ---
: ERROR-HOOK ( a u -- ) 'ERR @ EXECUTE ;   \ does not return
: HERE    DP @ ;
: ,       HERE ! 2 DP +! ;                   \ NES: 2
: C,      HERE C! 1 DP +! ;
: ALIGN   ;                                  \ NES: the 6502 needs no alignment
: HEADER  \ parse a name and start a dictionary entry
  PARSE-NAME DUP 1 - 63 U< 0 = IF ERROR-HOOK THEN
  ALIGN HERE >R  LATEST @ , 0 , DUP C,
  BEGIN DUP WHILE OVER C@ C, STEP REPEAT DROP DROP
  ALIGN HERE R@ 2 + !  R> LATEST ! ;
: FLAGS   LATEST @ 4 + ;
: IMMEDIATE FLAGS C@ 128 OR FLAGS C! ;
: [       0 STATE ! ; IMMEDIATE
: ]       1 STATE ! ;
: :       HEADER FLAGS C@ 64 OR FLAGS C! ] ;   \ hidden until ;
: ;       ['] EXIT , FLAGS C@ 191 AND FLAGS C! [ ; IMMEDIATE
: LITERAL ['] LIT , , ; IMMEDIATE
: '       ( -- xt )
  PARSE-NAME OVER OVER FIND DUP IF
    SWAP DROP SWAP DROP 2 + @
  ELSE DROP ERROR-HOOK THEN ;

\ --- interpreting ---
: HANG    BEGIN AGAIN ;   \ first 'ERR: no console yet, inspect SRC and >IN
: INTERPRET
  BEGIN PARSE-NAME DUP WHILE
    OVER OVER FIND DUP IF
      SWAP DROP SWAP DROP
      DUP 2 + @ SWAP 4 + C@ 128 AND
      STATE @ 0 = OR IF RUN ELSE , THEN   \ NES: RUN
    ELSE
      DROP OVER OVER NUMBER IF
        SWAP DROP SWAP DROP
        STATE @ IF LITERAL THEN
      ELSE DROP ERROR-HOOK THEN
    THEN
  REPEAT DROP DROP ;
: EVALUATE ( a u -- )
  SRC @ >R SRC# @ >R >IN @ >R
  SRC# ! SRC ! 0 >IN !  INTERPRET
  R> >IN ! R> SRC# ! R> SRC ! ;
: COLD     \ NES: the image is ROM, so its header goes to SYS
  30 BEGIN DUP IMG + @ OVER SYS + ! DUP WHILE 2 - REPEAT DROP ;
