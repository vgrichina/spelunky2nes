\ gen-base.fth: what every level generator stands on: the LEVEL HEAD, the names in page zero, random numbers, the list of things.
\ The mines (gen.fth), levels 5-15 (gen-areas.fth) and Olmec (gen-olmec.fth) load it first. Each says itself how its cells lie.
\ Names in the comments (scrEntityGen ...) are scripts of Spelunky, (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\
\ LEVEL HEAD, 7AA0-7AC1:
\   in   +0 seed, 4 bytes, low first   +4 level   +6 hero: 0 spelunker, 1 damsel, 2 tunnel man
\   both +5 what a run remembers: 1 Udjat eye made, 2 dark level had, 4 no dark levels,
\           8 black market made, 10 murderer, 20 thief
\   out  +8 start: column, row, room x, room y   +C end: the same   +10 rooms, 4 rows of 4
\        +20 flags: 1 dark, 2 snake pit, 4 idol, 8 altar, 10 damsel, 20 giant spider,
\           40 locked chest, 80 key   +21 shop, 0 none, 1-7 as SHOPS in gen.js
HEX
7AA0 CONSTANT HEAD
HEAD 4 + CONSTANT HLEVEL
HEAD 5 + CONSTANT HSTATE
HEAD 6 + CONSTANT HHERO
HEAD 8 + CONSTANT HSTART
HEAD 9 + CONSTANT HSTARTROW
HEAD C + CONSTANT HEND
HEAD D + CONSTANT HENDROW
HEAD 10 + CONSTANT PATH
HEAD 20 + CONSTANT HFLAGS
HEAD 21 + CONSTANT HSHOP
7EE4 CONSTANT PATH5   \ the fifth row of rooms, from level 5 on

\ --- page zero 90-CC (not CD-D2, the engine's NMI has those). Free again afterwards ---
90 CONSTANT RX        \ random numbers
92 CONSTANT RW
94 CONSTANT R
96 CONSTANT KB        \ KB, LB, MB point some bytes before the current cell in the three planes, so that all its neighbours
98 CONSTANT LB        \ are at small offsets: SELF, ABV above, BLW below ..: see gen-cells.fth and gen-areas.fth
9A CONSTANT MB
9C CONSTANT COL
9D CONSTANT ROW
9E CONSTANT RMX
9F CONSTANT RMY
A0 CONSTANT SAVEX
A1 CONSTANT LISTP     \ the end of the list of things
A3 CONSTANT SRCP
A5 CONSTANT CELLNR
A6 CONSTANT COLEND
A9 CONSTANT LEVEL
AA CONSTANT DARK
AB CONSTANT DAMSEL
B1 CONSTANT EXTRA     \ fourth byte of the next thing
B2 CONSTANT TK
B3 CONSTANT TL
B4 CONSTANT VEC
B6 CONSTANT T
B7 CONSTANT TW
B8 CONSTANT SHOPT
B9 CONSTANT BOFF      \ which odds of bones
BA CONSTANT STARTX
BB CONSTANT ENDX
BC CONSTANT PX
BD CONSTANT PY
BE CONSTANT PN
BF CONSTANT P0        \ for a routine: the value below the top of the stack
C0 CONSTANT ALTAR
C1 CONSTANT IDOL
C2 CONSTANT DOORK
C3 CONSTANT TRIES
C4 CONSTANT T0        \ values of FAST: words. No routine changes them
C5 CONSTANT CC
C6 CONSTANT CR
C7 CONSTANT PTYPE
CA CONSTANT T1
AF CONSTANT S0L       \ what is on the stack where the ways of an IF meet
B0 CONSTANT S0H
P0 CONSTANT Q0        \ what a FAST: word takes from Forth or gives back; only the low byte has to last
T CONSTANT Q1
\ FAST: words that are only pasted into others would need these if they stood alone. No bank may use them: ROM.
FFE2 CONSTANT Q2   FFE3 CONSTANT Q3   FFE6 CONSTANT S1L   FFE7 CONSTANT S1H
FFE8 CONSTANT T2   FFE9 CONSTANT T3
T0 CONSTANT THIS      \ colon words may call routines that change X, see forth/tools/cross.js

\ Scratch bytes under the names they have in a rule. No routine that the rule calls changes them.
TK CONSTANT LINK      \ of a chain
TL CONSTANT WHAT      \ type of a thing
TW CONSTANT ODDS
TL CONSTANT GEMODDS
TL CONSTANT SPOT      \ number of a room
TW CONSTANT FOUND
TW CONSTANT WALLTYPE  \ 0 or 3, of WALL_LOOK

\ --- random numbers, CONTRACTS.md ---
CODE RANDOM \ A, R = the next 16-bit number; X and Y stay
  lda RX+1           \ x ^= x << 7, high byte
  lsr a
  lda RX
  ror a
  eor RX+1
  sta RX+1
  ror a              \ its low byte and x ^= x >> 9 together
  eor RX
  sta RX
  eor RX+1           \ x ^= x << 8
  sta RX+1
  clc
  lda RW
  adc #$87
  sta RW
  lda RW+1
  adc #$64
  sta RW+1
  clc
  lda RX
  adc RW
  sta R
  lda RX+1
  adc RW+1
  sta R+1
  rts
END-CODE
CODE CHANCE \ Y = odds: a new number, carry clear if it wins
  jsr RANDOM
  cmp ODDS_HIGH,y    \ WINS comes in here, with A = R+1
  bne out
  lda R
  cmp ODDS_LOW,y
out: rts
END-CODE
CODE WINS \ Y = odds: carry clear if R wins
  lda R+1
  jmp CHANCE+3
END-CODE
CODE BELOW \ A = n, 0-255: a random number from 0 to n-1
  sta $5205
  jsr RANDOM
  lda R
  sta $5206
  lda $5206
  sta R
  lda R+1
  sta $5206
  clc
  lda $5205
  adc R
  lda $5206
  adc #0
  rts
END-CODE
CODE RAND ( a b -- n ) \ from a to b
  sec
  lda 0,x
  sbc 2,x
  clc
  adc #1
  jsr BELOW
  inx
  inx
  clc
  adc 0,x
  sta 0,x
  rts
END-CODE
CODE FLAG \ the top of the stack = true if the carry is clear
  lda #$FF
  bcc yes
  lda #0
yes: sta 0,x
  sta 1,x
  rts
END-CODE
CODE ODDS? ( odds -- f )
  ldy 0,x
  jsr CHANCE
  jmp FLAG
END-CODE
CODE SEED \ x = low word ^ level * 9E37, w = high word
  lda HLEVEL
  sta LEVEL
  sta $5205
  lda #$37
  sta $5206
  lda $5205
  eor HEAD
  sta RX
  lda $5206
  sta T
  lda #$9E
  sta $5206
  clc
  lda $5205
  adc T
  eor HEAD+1
  sta RX+1
  ora RX
  bne a1
  inc RX
a1: lda HEAD+2
  sta RW
  lda HEAD+3
  sta RW+1
  rts
END-CODE

\ --- things: type, column, row, extra. The list begins at GLIST ---
CODE PUTAT \ A = type, Y = row. EXTRA is 0 again; X stays. Nothing outside the map
  cpy HROWS
  bcs no
  sty T
  ldy COL
  cpy #THINGCOLS
  bcs no
  ldy LISTP+1
  cpy #>LISTEND
  bcc go
  ldy LISTP
  cpy #<LISTEND
  bcs no             \ the list is full
go: ldy #0
  sta (LISTP),y
  iny
  lda COL
  sta (LISTP),y
  iny
  lda T
  sta (LISTP),y
  iny
  lda EXTRA
  sta (LISTP),y
  clc
  lda LISTP
  adc #4
  sta LISTP
  bcc no
  inc LISTP+1
no: lda #0
  sta EXTRA
  rts
END-CODE
CODE PUT
  ldy ROW
  jmp PUTAT
END-CODE
CODE PUTABOVE
  ldy ROW
  dey
  jmp PUTAT
END-CODE
CODE FIRSTITEM \ before a walk over the list with NEXTITEM
  lda #<GLIST-4
  sta SRCP
  lda #>GLIST-4
  sta SRCP+1
  rts
END-CODE
CODE NEXTITEM \ A = its type, or carry set at the end; X stays
  clc
  lda SRCP
  adc #4
  sta SRCP
  bcc a1
  inc SRCP+1
a1: lda SRCP
  cmp LISTP
  bne go
  lda SRCP+1
  cmp LISTP+1
  beq out
go: ldy #0
  lda (SRCP),y
  clc
out: rts
END-CODE
DECIMAL
