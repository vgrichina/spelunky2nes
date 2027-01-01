\ The words of forth/forth/game-particles.fth. X is the creature or thing; FX_ORIGIN and FX_DOWN say where the next particle begins, in pixels of the level.
\ EFF_T has four small pictures, places 0-3, and four particles, 4-7: their kinds, 0 = free.
WVAR FX_ORIGIN  WVAR FX_DOWN  WVAR H_X  WVAR H_Y  WVAR H_HP
BVAR OLDNOISE  BVAR HIT_BY  BVAR FX_HIT_HP  
BVAR EFF_SEEN  BVAR EFF_ANY  BVAR GIVEN  BVAR SPARE  BVAR LATE  BVAR LASTLATE  BVAR AREA_NUMBER  BVAR FX_KIND  BVAR FX_FLAMES  BVAR KAPALA_BLOOD  BVAR HUD_RELICS  BVAR FX_IN_LAVA  BVAR GEN_FLAGS  BVAR IG_COL  BVAR IG_ROW
BFIELD OTYPE  BFIELD OSTATUS  BFIELD OFL  BFIELD OHP  BFIELD OFACE  BFIELD OTIMERH  BFIELD CPIC  BFIELD OANIM
INLINE POINTS -          \ A and Y = how far right of and below its place: FX_ORIGIN, FX_DOWN
NES: clc | adc OXL,x | sta FX_ORIGIN | lda OXH,x | adc #0 | sta FX_ORIGIN+1 | tya | clc | adc OYL,x | sta FX_DOWN | lda OYH,x | adc #0 | sta FX_DOWN+1
GBC: -
: POINT  POINTS ;
INLINE CENTRE! BR-       \ ( cell wvar -- ) its middle in pixels
NES: lda @1 | asl a | asl a | asl a | asl a | ora #8 | sta @2L | lda @1 | lsr a | lsr a | lsr a | lsr a | sta @2H
GBC: -
INLINE ALTAR-Y! R-       \ ( wvar -- ) the y of what the items' code holds: item-rules.fth
NES: lda IG_Y | sta @1L | lda IG_Y+1 | sta @1H
GBC: -
INLINE NIBBLE A-A        \ the high one
NES: lsr a | lsr a | lsr a | lsr a
GBC: -
INLINE 8* A-A
NES: asl a | asl a | asl a
GBC: -
INLINE FLYING? A-F       \ ( kind -- f ) is there a particle of that kind already?
NES: cmp EFF_T+4 | beq 1 | cmp EFF_T+5 | beq 1 | cmp EFF_T+6 | beq 1 | cmp EFF_T+7 | 1: | z
GBC: -
INLINE IN-X -A           \ a word called from machine code, with a number in X
NES: txa
GBC: -
INLINE TOLD -            \ or in A
NES: sta FX_KIND
GBC: -
INLINE LOOK-AT A-        \ ( slot -- ) X becomes it
NES: tax
GBC: -
INLINE CUP! A-           \ ( drops -- ) how full the cup is drawn
NES: clc | adc #1 | lsr a | asl a | asl a | asl a | asl a | eor HUD_RELICS | and #$70 | eor HUD_RELICS | sta HUD_RELICS
GBC: -
INLINE KEEP-X -
NES: txa | pha
GBC: -
INLINE SAME-X -
NES: pla | tax
GBC: -
INLINE CUE N-            \ ( n -- ) a sound, only in a word for colon words
NES: dex | dex | lda @1 | sta 0,x | lda #0 | sta 1,x | jsr EFFECT
GBC: -
INLINE FROM-STACK -      \ ( slot -- slot ) the other way: X = it, until BACK
NES: stx GPX | lda 0,x | tax
GBC: -
INLINE BACK -
NES: ldx GPX
GBC: -
INLINE DOOR BB-          \ ( bank n -- ) the door at DF00 + n + 1 of a cold bank
NES: lda @1 | ldy @2 | jsr IG_FAR
GBC: -
PRIM CREATURE_HIT_BODY -  PRIM HIT_BLOOD -  PRIM HIT_LEAF -      \ the hit itself; X stays, its carry is the answer
PRIM FX_ACTOR_POINT AY-  PRIM FX_SCENE_POINT A-  PRIM FX_EMIT A-  PRIM FX_NEW A-  PRIM FX_ICON -  PRIM FX_BLOOD -  PRIM FX_DROPS A-
PRIM FX_RAISE A-  PRIM FX_SINK A-  PRIM FX_AT_HIM -  PRIM FX_BLEED AY-  PRIM FX_SCENE_SEND A-  PRIM SCENE_ROOM -C  PRIM SCENE_PUT A-  PRIM FX_WET -C  PRIM FX_AT_IT -  PRIM FX_SWIMMER A-C  PRIM FX_STOMPED -  PRIM FX_CATCHES -  PRIM FX_SCENE_PART A-  PRIM FX_SHIFT_X A-
: IT?        ( type -- f ) OTYPE C@ = ;
: AT         ( right down -- ) FX_ACTOR_POINT ;
: ROOM?      ( n -- f ) SPARE C@ SWAP U< 0=  GIVEN C@ 0<> AND  LATE C@ LASTLATE C@ = AND ;   \ had the last step so much time to spare, and no picture came late?
: MANY?      ( list first count -- f ) ROT ROT - 255 AND SWAP U< ;         \ is it one of so many lists from the first on?
: KILLED? ( -- f ) \ by a bullet, X: whom it hit, and what that one had left. MBULLET of mobs-shop.fth
  OSTATUS C@ 0<>  OSTATUS C@ T_BONES = 0= AND  OSTATUS C@ T_SKELETON = 0= AND  OHP C@ 12 + 255 AND 140 U<  AND ;   \ -12 to 127
