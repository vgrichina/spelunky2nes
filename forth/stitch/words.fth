\ The dictionary, first part: portable words, the same meaning in the VM and on both consoles: see forth/DIALECT.md.
\ A colon definition says what a word does; the VM and tools/cross.js use it (MIN MAX and +! are in forth/forth).
\ INLINE name arguments-result, then a text for each processor, is what forth/stitch pastes in its place.
\ Arguments: A in the accumulator, B a byte, W a word (@2L @2H), R a word field to change, N a number known when compiling.
\ Result: A in the accumulator, F a truth value (`lt ge z nz` at the end; a jump to `no` before it), nothing.
\ t: a temporary byte. 1 2: labels here. `at @2H`: Game Boy, point HL there now, so that both ways agree about it.

\ --- numbers ---
INLINE MIN AB-A       \ ( a b -- the smaller )
NES: cmp @2 | bcc 1 | lda @2 | 1:
GBC: cp @2 | jr c,1 | ld a,@2 | 1:
INLINE MAX AB-A       \ ( a b -- the larger )
NES: cmp @2 | bcs 1 | lda @2 | 1:
GBC: cp @2 | jr nc,1 | ld a,@2 | 1:
: CLAMP    ( n low high -- n between them ) >R MAX R> MIN ;
INLINE CLAMP ABB-A
NES: cmp @2 | bcs 1 | lda @2 | 1: | cmp @3 | bcc 2 | lda @3 | 2:
GBC: cp @2 | jr nc,1 | ld a,@2 | 1: | cp @3 | jr c,2 | ld a,@3 | 2:
: CABS     ( signed byte -- without its sign ) DUP 128 AND IF NEGATE 255 AND THEN ;
INLINE CABS A-A
NES: cmp #128 | bcc 1 | eor #255 | adc #0 | 1:
GBC: bit 7,a | jr z,1 | cpl | inc a | 1:
: TOPBIT   ( n -- 0 or 1 ) 127 SWAP U< 1 AND ;                 \ its highest bit
INLINE TOPBIT A-A
NES: asl a | lda #0 | rol a
GBC: rlca | and 1
: TOP2BITS ( n -- 0..3 ) 1024 UM* NIP ;                        \ its two highest bits
INLINE TOP2BITS A-A
NES: asl a | rol a | rol a | and #3
GBC: rlca | rlca | and 3
: SIDE     ( 0 or 1 -- 255 or 1 ) DUP + 1- 255 AND ;           \ a step the way it looks, as a byte
INLINE SIDE A-A
NES: asl a | adc #255
GBC: add a,a | dec a
: YES      ( n -- 0 or 1 ) 0= 1+ ;                             \ is it something? For a field that must be 0 or 1
INLINE YES A-A
NES: cmp #1 | lda #0 | rol a
GBC: add a,255 | ld a,0 | adc a,0
: COLUMN   ( place in the cell, 0 to 15 -- mask ) IF 68 ELSE 136 THEN ;
INLINE COLUMN A-A     \ the column left of it in the 4 by 4 cells round a creature
NES: cmp #1 | lda #136 | bcc 1 | lsr a | 1:
GBC: or a | ld a,136 | jr z,1 | ld a,68 | 1:

\ --- memory ---
INLINE +! AR-         \ ( byte wfield -- ) add a byte to a word. With a word on the stack the compiler does it
NES: clc | adc @2L | sta @2L | bcc 1 | inc @2H | 1:
GBC: add a,@2L | ld @2L,a | at @2H | jr nc,1 | inc @2H | 1:
: -!       ( n address -- ) SWAP NEGATE SWAP +! ;
INLINE -! BR-         \ ( byte wfield -- ) take a byte from a word
NES: lda @2L | sec | sbc @1 | sta @2L | bcs 1 | dec @2H | 1:
GBC: ld a,@2L | sub @1 | ld @2L,a | at @2H | jr nc,1 | dec @2H | 1:
INLINE OF aV-A        \ ( n table -- byte ) the n-th byte of a table, or of an array in memory
NES: tay | lda @2,y
GBC: -
INLINE OF! abV-       \ ( byte n array -- )
NES: ldy @2 | sta @3,y
GBC: -

\ --- places ---
: NEAR?    ( a b r -- f ) >R - R@ + R> DUP + U< ;               \ is a from b - r up to b + r - 1? r: 1 to 127
INLINE NEAR? WWN-F    \ high byte 0 or -1, then the low one
NES: lda @1L | sec | sbc @2L | sta t | lda @1H | sbc @2H | clc | adc #1 | cmp #2 | bcs no | lsr a | lda t | bcs 1 | eor #255 | 1: | cmp @3 | lt
GBC: ld a,@1L | sub @2L | ld t,a | ld a,@1H | sbc a,@2H | inc a | cp 2 | jr nc,no | or a | ld a,t | jr nz,1 | cpl | 1: | cp @3 | lt
