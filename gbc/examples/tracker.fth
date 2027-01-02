\ TRACKER: a small music maker for the Game Boy Color, written in Forth.
\ A song is a list of patterns. A pattern has 16 steps for 4 voices: two pulses, a wave and drums.
\
\ cross: move    A: put a note, and with A held UP DOWN a half tone, LEFT RIGHT an octave
\ B: take it away, and with B held UP DOWN another sound, LEFT RIGHT another pattern, A a stop
\ SELECT held: LEFT RIGHT a place in the song, UP DOWN its pattern, A slower, B faster
\ START: play this pattern, or stop    SELECT and START: play the song from that place

128 SHAPE FRAME-END  129 SHAPE FRAME-MIDDLE
.1111111             11111111
11......             ........
11......             ........
11......             ........
11......             ........
11......             ........
11......             ........
.1111111             11111111

\ --- the song, in its own RAM: note and sound of every step, then the list of patterns ---
16   CONSTANT STEPS
24   CONSTANT PATTERNS
3072 CONSTANT LIST            \ 16 places; 255: the song goes back to its start
127  CONSTANT STOP            \ a note that ends the one before. 0 is no note, 1 is C 2, 72 is B 7
\ CODE words are assembler: the few that are needed all the time. DE and BC come from and go to the data stack.
CODE SONG@ \ ( n -- byte ) from RAM bank 7
    call PopDE
    ld hl, $D000
    add hl, de
    ldh a, [$FF70]
    ld c, a
    ld a, 7
    ldh [$FF70], a
    ld e, [hl]
    ld d, 0
    ld a, c
    ldh [$FF70], a
    jp PushDE
END-CODE
CODE SONG! \ ( byte n -- )
    call PopTwo
    ld hl, $D000
    add hl, bc
    ldh a, [$FF70]
    ld c, a
    ld a, 7
    ldh [$FF70], a
    ld [hl], e
    ld a, c
    ldh [$FF70], a
    ret
END-CODE
VARIABLE PATTERN              \ the one on the screen, and the one that plays
VARIABLE PATTERN-AT           \ where that begins
VARIABLE LINE-AT   VARIABLE VOICE          \ the cursor
: STEP-AT ( step -- n )  DUP + DUP + DUP +  PATTERN-AT @ + ;
: CELL-AT ( step voice -- n )  DUP +  SWAP STEP-AT + ;
: CURSOR-AT ( -- n )  LINE-AT @ VOICE @ CELL-AT ;

\ --- sounds ---
CELLS PERIODS                 \ what the chip wants for C 2 and every half tone above it
44 157 263 363 457 547 631 711 786 856 923 986
1046 1102 1155 1205 1253 1297 1339 1379 1417 1452 1486 1517
1547 1575 1602 1627 1650 1673 1694 1714 1732 1750 1767 1783
1798 1812 1825 1837 1849 1860 1871 1881 1890 1899 1907 1915
1923 1930 1936 1943 1949 1954 1959 1964 1969 1974 1978 1982
1985 1989 1992 1995 1998 2001 2004 2006 2009 2011 2013 2015
2017 2018 2020 2022 2023 2025 2026 2027 2028 2029 2030 2031
END
BYTES PULSES                  \ tone, loudness and fading, two more notes of a chord, trembling
$80 $B5  0 0 1                \ 0 lead
$40 $C2  0 0 0                \ 1 pluck
$80 $93  4 7 0                \ 2 major chord
$80 $93  3 7 0                \ 3 minor chord
$00 $C3 12 0 0                \ 4 bell
$C0 $2A  0 0 1                \ 5 pad, gets louder
$00 $A3  0 0 0                \ 6 thin
$40 $54  0 0 0                \ 7 echo
END
BYTES WAVES                   \ 32 levels from 0 to 15: triangle, saw, organ, hollow
$01 $23 $45 $67 $89 $AB $CD $EF $FE $DC $BA $98 $76 $54 $32 $10
$00 $11 $22 $33 $44 $55 $66 $77 $88 $99 $AA $BB $CC $DD $EE $FF
$AD $FF $EC $CC $DD $B9 $65 $56 $9A $A9 $64 $22 $33 $31 $00 $25
$AE $FE $CB $BC $CB $BC $EF $EA $51 $01 $34 $43 $34 $43 $10 $15
END
BYTES DRUMS                   \ loudness and fading, grain at first, grain then
$F1 $44 $74                   \ kick
$C2 $31 $42                   \ snare
$61 $10 $00                   \ hat
$73 $10 $10                   \ open hat
$D2 $4C $6C                   \ tom
$B5 $21 $32                   \ crash
END
0 CONSTANT LEAD  2 CONSTANT MAJOR  3 CONSTANT MINOR   0 CONSTANT SUB

\ --- the voices: what each one does now ---
$C400 CONSTANT NOTES     $C408 CONSTANT SOUNDS     $C410 CONSTANT AGES
$C418 CONSTANT OLD-NOTES $C420 CONSTANT OLD-SOUNDS      \ what the cursor put there last
$C428 CONSTANT NOW            \ the voice at work
CODE OWN \ ( table -- a ) the voice's own cell in a table
    call PopDE
    ld a, [NOW]
    add a
    add e
    ld e, a
    jp nc, PushDE
    inc d
    jp PushDE
END-CODE
CODE REGISTER \ ( n -- a ) one of its 5 sound registers
    call PopDE
    ld a, [NOW]
    ld c, a
    add a
    add a
    add c
    add $10
    add e
    ld e, a
    ld d, $FF
    jp PushDE
END-CODE
CODE TUNED \ ( period start -- ) start 128: from the beginning, 0: only another height
    call PopTwo
    ld b, c
    ld a, [NOW]
    ld c, a
    add a
    add a
    add c
    add $13
    ld c, a
    ld a, e
    ldh [c], a
    inc c
    ld a, d
    or b
    ldh [c], a
    ret
END-CODE
$C430 CONSTANT TRAITS         \ where the description of a voice's sound is
: PERIOD ( note -- n )  DUP +  PERIODS 2 - + @ ;
: TUNE-TO ( note start -- )  SWAP PERIOD SWAP TUNED ;
: TRAIT ( n -- x )  TRAITS OWN @ + C@ ;
: PULSE
  SOUNDS OWN @ DUP DUP + DUP + + PULSES + TRAITS OWN !
  0 TRAIT 1 REGISTER C!  1 TRAIT 2 REGISTER C!  NOTES OWN @ 128 TUNE-TO ;
VARIABLE WAVE-IN              \ the wave in the chip, counted from 1
: LOAD-WAVE ( n -- )
  DUP 1+ WAVE-IN !  16 * WAVES +  0 $FF1A C!
  16 FOR DUP R@ 1- + C@  $FF2F R@ + C! NEXT DROP  128 $FF1A C! ;
: WAVE
  SOUNDS OWN @ 3 AND  DUP 1+ WAVE-IN @ = IF DROP ELSE LOAD-WAVE THEN
  32 2 REGISTER C!  NOTES OWN @ 12 + 128 TUNE-TO ;      \ this voice sounds an octave lower
: GRAIN ( n -- x )  NOTES OWN @ 1- DUP DUP + + + DRUMS + C@ ;
: DRUM  0 GRAIN $FF21 C!  1 GRAIN $FF22 C!  128 $FF23 C! ;
: HUSH  0 NOTES OWN !  0 2 REGISTER C! ;
: STRIKE ( note sound voice -- )
  NOW !  SOUNDS OWN !  0 AGES OWN !
  DUP STOP = IF DROP HUSH EXIT THEN  NOTES OWN !
  NOW @ 3 = IF DRUM EXIT THEN  NOW @ 2 = IF WAVE EXIT THEN  PULSE ;

\ what happens to a note while it sounds
BYTES WAVER 2 2 3 3 4 4 3 3 2 2 1 1 0 0 1 1 END
: TREMBLE
  AGES OWN @ 14 > IF
    NOTES OWN @ PERIOD  AGES OWN @ 15 AND WAVER + C@ + 2 -  0 TUNED
  THEN ;
: CHORD                       \ three notes in turn sound like a chord
  AGES OWN @ 3 /MOD-U DROP  DUP IF 1+ TRAIT THEN  NOTES OWN @ +  0 TUNE-TO ;
: PULSE-ON  2 TRAIT IF CHORD ELSE 4 TRAIT IF TREMBLE THEN THEN ;
: WAVE-ON   SOUNDS OWN @ 3 >  AGES OWN @ 6 = AND IF HUSH THEN ;      \ sounds 4 to 7 are short
: DRUM-ON   AGES OWN @ 2 = IF 2 GRAIN $FF22 C! THEN ;
: GO-ON ( voice -- )
  NOW !  NOTES OWN @ 0= IF EXIT THEN  1 AGES OWN +!
  NOW @ 3 = IF DRUM-ON EXIT THEN  NOW @ 2 = IF WAVE-ON EXIT THEN  PULSE-ON ;

\ --- playing ---
VARIABLE MODE                 \ 0: still, 1: this pattern, 2: the song
VARIABLE STEP-NOW   VARIABLE PICTURES      \ pictures since that step began
VARIABLE TEMPO                \ pictures for a step: 6 is 150 beats in a minute
VARIABLE SPOT                 \ the place in the song
VARIABLE STEPS-PLAYED
VARIABLE TODO                 \ steps to draw again
: MIXER  $80 $FF26 C!  $77 $FF24 C!  $FF $FF25 C!  0 $FF10 C! ;
: PLAY-STEP
  MIXER  STEP-NOW @ STEP-AT 8 +
  4 FOR 2 - DUP SONG@ DUP IF OVER 1+ SONG@ R@ 1- STRIKE ELSE DROP THEN NEXT DROP ;
: LIST@ ( place -- pattern )  LIST + SONG@ ;
: SEE ( pattern -- )  DUP PATTERN !  128 * PATTERN-AT !  STEPS TODO ! ;
: NEXT-SPOT
  SPOT @ 1+ DUP 16 = IF DROP 0 THEN  DUP LIST@ 255 = IF DROP 0 THEN  SPOT !
  SPOT @ LIST@ DUP 255 = IF DROP ELSE SEE THEN ;
: NEXT-STEP
  0 PICTURES !  STEP-NOW @ 1+ 15 AND STEP-NOW !
  STEP-NOW @ 0= MODE @ 2 = AND IF NEXT-SPOT THEN ;
: MUSIC                       \ once in every picture
  4 FOR R@ 1- GO-ON NEXT
  MODE @ IF
    PICTURES @ 0= IF PLAY-STEP THEN
    1 PICTURES +!  PICTURES @ TEMPO @ < 0= IF 1 STEPS-PLAYED +!  NEXT-STEP THEN
  THEN ;
: QUIET  4 FOR R@ 1- NOW ! HUSH NEXT ;
: BEGIN-PLAY ( mode -- )  0 STEP-NOW !  0 PICTURES !  MODE ! ;

\ --- writing on the screen ---
$C42A CONSTANT COLUMN   $C42C CONSTANT ROW
: AT ( column row -- )  ROW !  COLUMN ! ;
CODE LETTERS \ ( text length -- ) at COLUMN and ROW
    call PopTwo
    push bc
    push de
    ld a, [ROW]
    call MapAddress
    ld a, [COLUMN]
    ld e, a
    ld d, 0
    add hl, de
    pop de
    pop bc
    ld b, c
.letter
    ld a, b
    and a
    ret z
.wait
    ldh a, [$FF41]
    and 2
    jr nz, .wait
    ld a, [de]
    ld [hli], a
    inc de
    ld a, [COLUMN]
    inc a
    ld [COLUMN], a
    dec b
    jr .letter
END-CODE
CODE TINT \ ( palette n x y -- ) the colours of n places beside each other
    call PopTwo
    push de
    ld a, c
    and 31
    call MapAddress
    pop de
    ld d, 0
    add hl, de
    push hl
    call PopTwo
    pop hl
    ld d, e
    ld b, c
.cell
    ldh a, [$FF41]
    and 2
    jr nz, .cell
    inc a
    ldh [$FF4F], a
    ld [hl], d
    xor a
    ldh [$FF4F], a
    inc l                  ; a row of the map never crosses a page
    dec b
    jr nz, .cell
    ret
END-CODE
: LETTER ( c -- )  COLUMN @ ROW @ TILE  1 COLUMN +! ;
: FIGURE ( n -- )  DUP 9 > IF 7 + THEN 48 + LETTER ;       \ 0 to 9, A to N
: NAMES       S" C-C#D-D#E-F-F#G-G#A-A#B-" DROP ;
: DRUM-NAMES  S" KICKSNARHAT OPENTOM CRSH" DROP ;
: SHOW-CELL ( step voice -- )
  DUP >R CELL-AT  DUP SONG@
  DUP 0=     IF 2DROP S" ...." LETTERS  R> DROP EXIT THEN
  DUP STOP = IF 2DROP S" ====" LETTERS  R> DROP EXIT THEN
  1- R> 3 = IF NIP 4 * DRUM-NAMES + 4 LETTERS EXIT THEN
  12 /MOD-U SWAP DUP + NAMES + 2 LETTERS  2 + FIGURE  1+ SONG@ FIGURE ;
VARIABLE DRAWN
: SHOW-STEP ( step -- )
  DRAWN !  0 DRAWN @ 1+ AT  DRAWN @ FIGURE
  4 FOR
    4 R@ - DUP 5 * 1+ COLUMN !  DRAWN @ SWAP SHOW-CELL
  NEXT ;

: PULSE-NAMES  S" LEAD PLUCKMAJORMINORBELL PAD  THIN ECHO " DROP ;
: WAVE-NAMES   S" SUB  SAW  ORGANHOLOWSUB S SAW SORG SHOL S" DROP ;
: SOUND-NAME
  VOICE @ 3 = IF S" DRUMS" LETTERS EXIT THEN
  VOICE @ 2 = IF WAVE-NAMES ELSE PULSE-NAMES THEN
  OLD-SOUNDS VOICE @ DUP + + @ 5 * + 5 LETTERS ;
: STATUS                      \ not the corner: the prompt counts there
  REPLY @ IF EXIT THEN
  0 17 AT  S" PAT " LETTERS  PATTERN @ FIGURE  S"  SPD " LETTERS  TEMPO @ FIGURE
  32 LETTER SOUND-NAME  32 LETTER  MODE @ IF 62 ELSE 32 THEN LETTER ;
: SHOW-MORE                   \ one step in a picture, and none while notes begin: the music comes first
  TODO @  MODE @ IF PICTURES @ 1- 2 U< 0= AND THEN IF STEPS TODO @ - SHOW-STEP  -1 TODO +!  TODO @ 0= IF STATUS THEN THEN ;
: SHOW-LIST
  0 0 AT  S" SONG" LETTERS
  16 FOR 16 R@ - LIST@ DUP 255 = IF DROP 46 LETTER ELSE FIGURE THEN NEXT
  7 16 4 0 TINT  6 1 SPOT @ 4 + 0 TINT ;

\ --- colours: red + 32 * green + 1024 * blue, each 0 to 31 ---
CELLS PAPERS                  \ paper and letters
$1882 $3DEF                   \ 0 the steps' numbers
$1882 $7F8C                   \ 1 pulse: blue
$1882 $4BF0                   \ 2 pulse: green
$1882 $1EBF                   \ 3 wave: orange
$1882 $65DF                   \ 4 drums: pink
$1882 $7FFF                   \ 5 every fourth number
$7FFF $1882                   \ 6 the step that plays
$30C4 $7F18                   \ 7 the lines above and below
END
: PAPER ( n -- )              \ while the screen is off
  DUP 8 * 128 + $FF68 C!  4 * PAPERS +
  4 FOR R@ 4 = IF DUP ELSE DUP 2 + THEN  DUP C@ $FF69 C!  1+ C@ $FF69 C! NEXT DROP ;
: TINT-STEP ( step -- )
  1+ ROW !
  ROW @ 1- 3 AND IF 0 ELSE 5 THEN 1 0 ROW @ TINT
  4 FOR R@ 5 R@ 1- 5 * 1+ ROW @ TINT NEXT ;       \ with the gap behind it
VARIABLE LIT-STEP                  \ the step that is lit, or 255
: LIGHT
  MODE @ IF PICTURES @ 2 = IF          \ one picture after the notes, which have enough to do
    LIT-STEP @ 255 = 0= IF LIT-STEP @ TINT-STEP THEN
    STEP-NOW @ LIT-STEP !  6 20 0 LIT-STEP @ 1+ TINT
  THEN ELSE LIT-STEP @ 255 = 0= IF LIT-STEP @ TINT-STEP 255 LIT-STEP ! THEN THEN ;
VARIABLE SPOT-LIT
: FOLLOW                      \ the song has come to another place
  SPOT @ SPOT-LIT @ = 0= IF  7 1 SPOT-LIT @ 4 + 0 TINT  SPOT @ SPOT-LIT !  6 1 SPOT @ 4 + 0 TINT THEN ;
: SCREEN
  PICTURE 0 $FF40 C!
  8 FOR R@ 1- PAPER NEXT
  $92 $FF6A C!  $FF $FF6B C!  $23 $FF6B C!      \ the frame is yellow
  STEPS FOR R@ 1- TINT-STEP  R@ 1- SHOW-STEP NEXT
  7 20 0 17 TINT  SHOW-LIST STATUS  0 TODO !  $93 $FF40 C! ;

2 CONSTANT YELLOW
: FRAME
  0 SLOT !  YELLOW INK C!  VOICE @ 40 * 16 + ACROSS !  LINE-AT @ 8 * 24 +
  FRAME-END OVER PART  8 ACROSS +!  FRAME-MIDDLE OVER PART  8 ACROSS +!  FRAME-MIDDLE OVER PART
  8 ACROSS +!  YELLOW 32 OR INK C!  FRAME-END SWAP PART ;

\ --- buttons ---
1 CONSTANT RIGHT  2 CONSTANT LEFT  4 CONSTANT UP  8 CONSTANT DOWN
16 CONSTANT A-BUTTON  32 CONSTANT B-BUTTON  64 CONSTANT SELECT  128 CONSTANT START
VARIABLE SEEN                 \ in the last picture: only what stays for two counts, so a lost message from the Mac presses nothing
VARIABLE HELD   VARIABLE FRESH-ONES   VARIABLE HOLDING   \ pictures since the buttons changed
VARIABLE B-USED               \ B did something else, so letting it go takes nothing away
: HELD? ( button -- f )  HELD @ AND ;
: HIT? ( button -- f )   FRESH-ONES @ AND ;
: FROM-MAC? ( buttons -- f )  \ all its presses have LEFT or RIGHT together with others from the start; fingers hardly do that
  HELD @ IF 116 = EXIT THEN
  DUP 116 =  OVER 3 AND 0= 0=  ROT 240 AND 0= 0=  AND OR ;
: READ-BUTTONS
  PAD  DUP FROM-MAC? IF DROP 0 THEN
  DUP SEEN @ XOR IF SEEN ! HELD @ THEN
  DUP HELD @ OR 0= IF DROP 0 FRESH-ONES ! EXIT THEN
  DUP HELD @ INVERT AND FRESH-ONES !
  DUP HELD @ = IF 1 HOLDING +! ELSE 0 HOLDING ! THEN  HELD !
  HOLDING @ 15 >  HOLDING @ 3 AND 0= AND IF HELD @ 15 AND FRESH-ONES ! THEN ;
: WAY ( more less -- n )      \ 1, -1 or 0
  HIT? IF DROP -1 ELSE HIT? IF 1 ELSE 0 THEN THEN ;
: AROUND ( n limit -- n )     \ from the end back to the start, and the other way
  OVER 0< IF + ELSE 2DUP < IF DROP ELSE - THEN THEN ;

\ --- changing the song ---
: OLD ( table -- a )  VOICE @ DUP + + ;
: HEAR  CURSOR-AT DUP SONG@ DUP IF SWAP 1+ SONG@ MIXER VOICE @ STRIKE ELSE 2DROP THEN ;
: WRITE ( note -- )
  CURSOR-AT SONG!  OLD-SOUNDS OLD @ CURSOR-AT 1+ SONG!  LINE-AT @ SHOW-STEP  HEAR ;
: HIGHEST  VOICE @ 3 = IF 6 ELSE 72 THEN ;
: PUT-NOTE                    \ a note that is there already is only heard, and remembered
  CURSOR-AT SONG@ DUP 0= OVER STOP = OR IF DROP OLD-NOTES OLD @ WRITE EXIT THEN
  OLD-NOTES OLD !  CURSOR-AT 1+ SONG@ OLD-SOUNDS OLD !  HEAR STATUS ;
: MOVE-NOTE ( half-tones -- )
  OLD-NOTES OLD @ +  1 MAX HIGHEST MIN  DUP OLD-NOTES OLD !  WRITE ;
: TAKE-AWAY  0 CURSOR-AT SONG!  LINE-AT @ SHOW-STEP ;
: OTHER-SOUND ( n -- )
  OLD-SOUNDS OLD @ + 7 AND OLD-SOUNDS OLD !  STATUS
  CURSOR-AT SONG@ DUP IF WRITE ELSE DROP THEN ;
: OTHER-PATTERN ( n -- )  PATTERN @ + PATTERNS AROUND SEE STATUS ;
: OTHER-SPOT ( n -- )
  SPOT @ + 15 AND SPOT !  SPOT @ LIST@ DUP 255 = IF DROP ELSE SEE THEN ;
: OTHER-CHOICE ( n -- )       \ 255 comes before 0: the end of the song
  SPOT @ LIST@ DUP 255 = IF DROP -1 THEN  + 1+ PATTERNS 1+ AROUND 1-
  DUP 0< IF DROP SPOT @ IF 255 ELSE 0 THEN THEN          \ the first place always has a pattern
  DUP SPOT @ LIST + SONG!  DUP 255 = IF DROP ELSE SEE THEN  SHOW-LIST STATUS ;
: OTHER-TEMPO ( n -- )  TEMPO @ + 3 MAX 15 MIN TEMPO ! STATUS ;

: ?DO-IT ( n word -- )  OVER IF EXECUTE ELSE 2DROP THEN ;
: WITH-SELECT
  RIGHT LEFT WAY ['] OTHER-SPOT ?DO-IT
  UP DOWN WAY ['] OTHER-CHOICE ?DO-IT
  A-BUTTON B-BUTTON WAY ['] OTHER-TEMPO ?DO-IT
  START HIT? IF SPOT @ LIST@ DUP 255 = IF DROP 0 SPOT ! 0 LIST@ THEN SEE 2 BEGIN-PLAY STATUS THEN ;
: WITH-B
  B-BUTTON HIT? IF 0 B-USED ! THEN
  FRESH-ONES @ 31 AND IF 1 B-USED ! THEN
  UP DOWN WAY ['] OTHER-SOUND ?DO-IT
  RIGHT LEFT WAY ['] OTHER-PATTERN ?DO-IT
  A-BUTTON HIT? IF STOP WRITE THEN ;
: WITH-A
  A-BUTTON HIT? IF PUT-NOTE EXIT THEN
  UP DOWN WAY ['] MOVE-NOTE ?DO-IT
  RIGHT LEFT WAY 12 * ['] MOVE-NOTE ?DO-IT ;
: MOVE
  DOWN UP WAY LINE-AT @ + 15 AND LINE-AT !
  RIGHT LEFT WAY DUP IF VOICE @ + 3 AND VOICE ! STATUS ELSE DROP THEN
  START HIT? IF MODE @ IF 0 MODE ! QUIET ELSE 1 BEGIN-PLAY THEN STATUS THEN ;
VARIABLE B-WAS
: BUTTONS
  READ-BUTTONS  HELD @ B-WAS @ OR 0= IF EXIT THEN
  B-WAS @  B-BUTTON HELD? 0= AND  B-USED @ 0= AND IF TAKE-AWAY THEN
  B-BUTTON HELD? B-WAS !
  SELECT HELD? IF 1 B-USED ! WITH-SELECT EXIT THEN
  B-BUTTON HELD? IF WITH-B EXIT THEN
  A-BUTTON HELD? IF WITH-A EXIT THEN
  MOVE ;

\ --- a first song. Two letters are a step: C4 is a C, c4 a C sharp, == a stop, .. nothing. Drums: K S H O T C ---
VARIABLE WITH   VARIABLE PLACE
BYTES HALF-TONES 9 11 0 2 4 5 7 END                      \ A to G
: NOTE-NAMED ( letter octave -- note )
  48 - 2 - 12 *  SWAP DUP 96 > IF 32 - SWAP 1+ SWAP THEN  65 - HALF-TONES + C@ + 1+ ;
: DRUM-NAMED ( letter -- note )
  DUP 75 = IF DROP 1 EXIT THEN  DUP 83 = IF DROP 2 EXIT THEN  DUP 72 = IF DROP 3 EXIT THEN
  DUP 79 = IF DROP 4 EXIT THEN  84 = IF 5 ELSE 6 THEN ;
: NAMED ( a -- note )
  DUP C@ 46 = IF DROP 0 EXIT THEN   DUP C@ 61 = IF DROP STOP EXIT THEN
  VOICE @ 3 = IF C@ DRUM-NAMED ELSE DUP C@ SWAP 1+ C@ NOTE-NAMED THEN ;
: PART-OF ( text length pattern voice -- )
  VOICE !  SEE  DROP
  16 FOR
    16 R@ - VOICE @ CELL-AT PLACE !
    DUP NAMED PLACE @ SONG!  VOICE @ 3 = IF 0 ELSE WITH @ THEN PLACE @ 1+ SONG!  2 +
  NEXT DROP ;
: BACKING ( -- )              \ patterns 0 to 3
  MINOR WITH !  S" A4....A4....A4......A4......A4.." 0 1 PART-OF
  SUB   WITH !  S" A2....A2....A2..A3..A2..G2..E2.." 0 2 PART-OF
                S" K...H...S...H.K.K...H...S...H.O." 0 3 PART-OF
  MAJOR WITH !  S" F4....F4....F4......F4......F4.." 1 1 PART-OF
  SUB   WITH !  S" F2....F2....F2..F3..F2..E2..C2.." 1 2 PART-OF
                S" K...H...S...H.K.K...H...S...H.O." 1 3 PART-OF
  MAJOR WITH !  S" C5....C5....C5......C5......C5.." 2 1 PART-OF
  SUB   WITH !  S" C3....C3....C3..G2..C3..E3..G3.." 2 2 PART-OF
                S" K...H...S...H.K.K...H...S...H.O." 2 3 PART-OF
  MAJOR WITH !  S" G4....G4....G4......G4......G4.." 3 1 PART-OF
  SUB   WITH !  S" G2....G2....G2..D3..G2..A2..B2.." 3 2 PART-OF
                S" K...H...S...H.K.K...K...S.S.S.C." 3 3 PART-OF
  ;
: COPY-PATTERN ( from to -- )
  128 * PLACE !  128 *  128 FOR DUP R@ 1- + SONG@  PLACE @ R@ 1- + SONG! NEXT DROP ;
: MELODY                      \ patterns 4 to 7: the same with a lead
  4 FOR R@ 1- R@ 3 + COPY-PATTERN NEXT  LEAD WITH !
  S" A5....C6....B5..A5..E5......G5.." 4 0 PART-OF
  S" A5....C6....D6..C6..A5.........." 5 0 PART-OF
  S" G5....E5....G5..C6......B5..G5.." 6 0 PART-OF
  S" B5....D6....B5..G5..A5..B5......" 7 0 PART-OF
  ;
: FIRST-SONG
  3072 BEGIN DUP WHILE 1- 0 OVER SONG! REPEAT DROP
  16 FOR 255 LIST R@ 1- + SONG! NEXT
  BACKING MELODY
  8 FOR R@ 1- LIST R@ 1- + SONG! NEXT                    \ 0 1 2 3 4 5 6 7 4 5 6 7
  4 FOR R@ 3 + LIST 7 + R@ + SONG! NEXT ;

\ --- all of it ---
VARIABLE ROUNDS               \ counts the times round the loop
VARIABLE LATE                 \ counts the pictures that were too short for their work
VARIABLE HEARD-TO             \ the picture that the music has got to
: BEHIND ( -- n )  PICTURES-SEEN C@ HEARD-TO @ - 255 AND ;
: KEEP-TIME                   \ MUSIC once for every picture that went by, however long the drawing took
  BEHIND 8 > IF PICTURES-SEEN C@ 1- HEARD-TO ! THEN        \ after a message from the Mac: go on, don't rush
  BEGIN BEHIND WHILE 1 HEARD-TO +!  MUSIC REPEAT ;
: TRACKER
  FIRST-SONG  0 SEE  0 LINE-AT !  0 VOICE !  6 TEMPO !  255 LIT-STEP !
  4 FOR 34 OLD-NOTES R@ 1- DUP + + ! NEXT  10 OLD-NOTES 4 + !  1 OLD-NOTES 6 + !
  MIXER SCREEN  ['] STATUS AFTER-REPLY !
  BEGIN
    KEEP-TIME LIGHT BUTTONS FOLLOW SHOW-MORE FRAME
    BEHIND LATE +!  KEEP-TIME  PICTURE  1 ROUNDS +!  LISTEN
  AGAIN ;
: BOOT     $C400 VP !  DECIMAL  TRACKER ;
: RECOVER  0 17 AT S" FORTH ERROR" LETTERS  BEGIN AGAIN ;
