\ SURF: a ride through a song, for the Game Boy Color. The track is whatever the tracker holds, so any song made there can be ridden.
\ Each note comes down the road as a block and arrives exactly when it should sound. Catch it, or that note stays silent.
\ Snares and crashes are red spikes: keep out of their lane.
\
\ LEFT RIGHT: steer    START: begin    SELECT: to the notes of the song and back
INCLUDE tracker

176 SHAPE BLOCK  177 SHAPE BLOCK-MIDDLE  178 SHAPE BLOCK-RIGHT
.1111111             11111111             1111111.
13333333             33333333             33333331
11111111             11111111             11111111
11111111             11111111             11111111
11111111             11111111             11111111
22222222             22222222             22222222
22222222             22222222             22222222
.2222222             22222222             2222222.
179 SHAPE BLOCK-8  180 SHAPE BLOCK-6  181 SHAPE BLOCK-4
.111111.             ........             ........
13333331             .111111.             ........
11111111             .133331.             ..1111..
11111111             .111111.             ..1111..
11111111             .222222.             ..2222..
22222222             ........             ........
.222222.             ........             ........
........             ........             ........
182 SHAPE SPIKE  183 SHAPE SPIKE-MIDDLE  184 SHAPE SPIKE-RIGHT
...3....             ...33...             ....3...
...1....             ...11...             ....1...
..311...             ..3111..             ...311..
..111...             ..1111..             ...111..
.31111..             .311111.             ..31111.
.11111..             .111111.             ..11111.
31111113             11111111             31111112
22222222             22222222             22222222
185 SHAPE SPIKE-8  186 SHAPE SPIKE-6  187 SHAPE SPIKE-4
...33...             ........             ........
...11...             ...3....             ........
..3111..             ...11...             ...33...
..1111..             ..3111..             ..1111..
.311111.             ..1111..             ..2222..
.111111.             .222222.             ........
31111112             ........             ........
22222222             ........             ........
188 SHAPE SHIP  189 SHAPE SHIP-2  190 SHAPE SHIP-3
........             ...33...             ........
........             ...11...             ........
........             ..3113..             ........
........             ..1111..             ........
........             .311112.             ........
........             .131112.             ........
........             31331122             ........
........             11331112             ........
191 SHAPE SHIP-4  192 SHAPE SHIP-5  193 SHAPE SHIP-6
.......3             11331112             2.......
......31             11111111             22......
....3111             11111111             11222...
..311111             12222211             1111122.
31111122             ......22             21111112
1111....             ........             ..221112
.33.....             ........             ...33...
.3......             ........             ....3...

\ --- the track: the next 16 steps of the song ---
2 CONSTANT RIDING             \ the VIEW of the game
$C480 CONSTANT TRACK          \ a byte for each step: lane + 4 * voice, voice 3 is a spike, 255 is nothing
VARIABLE FILL-STEP   VARIABLE FILL-SPOT       \ the place in the song that comes onto the track next
VARIABLE LAST-LANE
VARIABLE HERE-NOW             \ the step being looked at, in the song's RAM
: GAME?  VIEW @ RIDING = ;
: AFTER-SPOT ( spot -- spot )  1+ DUP 16 = IF DROP 0 THEN  DUP LIST@ 255 = IF DROP 0 THEN ;
: SOUNDING ( voice -- note )  \ 0 for none
  DUP + HERE-NOW @ + SONG@  DUP STOP = IF DROP 0 THEN ;
: TAMED ( lane -- lane )      \ never two lanes at once from block to block
  DUP LAST-LANE @ XOR 2 = IF DROP 1 THEN  DUP LAST-LANE ! ;
: BLOCK-AT ( step pattern -- block )          \ the highest voice that has a note; else a spike for a snare or a crash
  128 * OVER 8 * + HERE-NOW !
  0 BEGIN DUP 3 < WHILE
    DUP SOUNDING DUP IF  ROT + 3 /MOD-U DROP TAMED  SWAP 4 * +  EXIT THEN  DROP 1+
  REPEAT 2DROP
  3 SOUNDING DUP 2 = SWAP 6 = OR IF LAST-LANE @ 1+ 3 /MOD-U DROP 12 + ELSE 255 THEN ;
: FILL
  FILL-STEP @ DUP FILL-SPOT @ LIST@ BLOCK-AT  FILL-STEP @ TRACK + C!  DROP
  FILL-STEP @ 1+ 15 AND DUP FILL-STEP !  0= IF FILL-SPOT @ AFTER-SPOT FILL-SPOT ! THEN ;
: REFILL  PICTURES @ 1 >  FILL-STEP @ STEP-NOW @ XOR AND IF FILL THEN ;        \ a step that is over makes room for the same one of the next pattern

\ --- points and energy ---
$C490 CONSTANT DIGITS         \ of the score, 5 letters
VARIABLE ENERGY               \ 0 to 24: a miss costs 1, a spike 4, a catch brings back 1
VARIABLE STREAK   VARIABLE TIMES
VARIABLE NEWS                 \ of the top line, 1: the points have changed, 2: all of it
VARIABLE JOLT                 \ a spike was hit: the picture shakes
VARIABLE AUTO                 \ the ship steers itself: before the game begins
VARIABLE LANE-NOW   VARIABLE SHIP-X
VARIABLE OWN-TEMPO
: CARRY ( n -- )  DIGITS + DUP C@ 57 > IF DUP C@ 10 - OVER C!  1- DUP C@ 1+ SWAP C! ELSE DROP THEN ;
: POINTS ( tens -- )  DIGITS 3 + C@ + DIGITS 3 + C!  3 CARRY 2 CARRY 1 CARRY ;
: SAY ( text length -- )  0 33 AT LETTERS ;
: GAME-OVER  0 MODE !  QUIET  S"  GAME OVER    START " SAY ;
: HURT ( n -- )
  2 NEWS !  0 STREAK !  1 TIMES !
  AUTO @ IF DROP EXIT THEN
  ENERGY @ SWAP -  0 MAX  DUP ENERGY !  0= IF GAME-OVER THEN ;
: CAUGHT
  NEWS @ 1 MAX NEWS !  1 STREAK +!  TIMES @ POINTS
  STREAK @ 7 AND 0= IF TIMES @ 1+ 4 MIN TIMES !  2 NEWS ! THEN
  ENERGY @ 24 < IF 1 ENERGY +!  ENERGY @ 3 /MOD-U DROP 1 = IF 2 NEWS ! THEN THEN ;
VARIABLE MUTED                \ the voice whose note was missed, or 255
: JUDGE ( block -- )
  DUP 3 AND LANE-NOW @ =  SWAP 4 /MOD-U NIP
  DUP 3 = IF DROP IF 10 SHAKE !  10 JOLT !  4 HURT THEN EXIT THEN
  SWAP IF DROP CAUGHT ELSE MUTED !  1 HURT THEN ;
: AIM                         \ the ship that steers itself looks for the next block
  0 BEGIN 1+ DUP 6 < WHILE
    DUP STEP-NOW @ + 15 AND TRACK + C@  DUP 12 < IF 3 AND LANE-NOW ! DROP EXIT THEN  DROP
  REPEAT DROP ;
: ARRIVE                      \ this step has reached the ship
  TRACK STEP-NOW @ +  DUP C@  255 ROT C!
  DUP 255 = IF DROP ELSE JUDGE THEN
  AUTO @ IF AIM THEN ;
: PLAY-STEP                   \ in place of the tracker's: a missed note is not played
  MIXER  255 MUTED !  GAME? IF ARRIVE  MODE @ 0= IF EXIT THEN THEN
  STEP-NOW @ STEP-AT 8 +
  4 FOR
    2 - DUP SONG@  R@ 1- MUTED @ = IF DROP 0 THEN
    DUP IF OVER 1+ SONG@ R@ 1- STRIKE  VIEW @ IF SPLASH THEN ELSE DROP THEN
  NEXT DROP ;
: NEXT-SPOT                   \ every time round the song is faster
  SPOT @ AFTER-SPOT DUP SPOT !  LIST@ SEE
  GAME? SPOT @ 0= AND IF TEMPO @ 1- 4 MAX TEMPO ! THEN ;

\ --- drawing ---
BYTES DISTANCES               \ the line on the screen for something 0 to 95 pictures away: 40 + 84 * 16 / (16 + n)
  124 119 115 111 107 104 101 98 96 94 92 90 88 86 85 83
  82 81 80 78 77 76 75 74 74 73 72 71 71 70 69 69
  68 67 67 66 66 65 65 64 64 64 63 63 62 62 62 61
  61 61 60 60 60 59 59 59 59 58 58 58 58 57 57 57
  57 57 56 56 56 56 56 55 55 55 55 55 55 54 54 54
  54 54 54 54 53 53 53 53 53 53 53 53 52 52 52 52
END
CODE DRAW-TRACK \ ( distances -- ) the blocks, near ones first; $C4A0 on is scratch
    call PopDE
    ld a, e
    ld [$C4A0], a
    ld a, d
    ld [$C4A1], a
    ld a, [PICTURES]
    ld b, a
    ld a, [DELAY]
    sub b
    ld b, a                ; how many pictures away
    ld a, [STEP-NOW]
    ld c, a
    ld hl, sprites + 24    ; the ship has the first six
    ld e, 16
.step
    ld a, b
    cp $F0
    jr nc, .next           ; just gone by
    cp 96
    jr nc, .rest           ; too far, and so are all that follow
    push de
    push hl
    ld a, c
    add $80                ; TRACK
    ld l, a
    ld h, $C4
    ld d, [hl]
    ld a, [$C4A0]
    add b
    ld l, a
    ld a, [$C4A1]
    adc 0
    ld h, a
    ld e, [hl]
    pop hl
    ld a, d
    inc a
    call nz, .block
    pop de
.next
    ld a, [TEMPO]
    add b
    ld b, a
    ld a, c
    inc a
    and 15
    ld c, a
    dec e
    jr nz, .step
.rest
    ld a, l
    cp 160
    ret nc
    ld [hl], 0
    add 4
    ld l, a
    jr .rest
.block                     ; D: what, E: its line
    ld a, l
    cp 148
    ret nc
    push bc
    ld a, e
    sub 40
    srl a
    ld b, a                ; from lane to lane
    ld a, d
    and 3
    ld a, 80
    jr z, .left
    bit 1, d
    jr z, .placed
    add b
    jr .placed
.left
    sub b
.placed
    ld c, a
    ld a, d
    srl a
    srl a
    add 3
    ld b, a                ; its colours
    ld a, d
    cp 12
    ld d, BLOCK
    jr c, .kind
    ld d, SPIKE
.kind
    ld a, e
    cp 100
    jr nc, .three
    cp 78
    jr nc, .two
    inc d
    inc d
    inc d
    cp 62
    jr nc, .one
    inc d
    cp 52
    jr nc, .one
    inc d
.one
    ld a, c
    add 4
    call .put
    pop bc
    ret
.two
    ld a, c
    call .put
    inc d
    inc d
    ld a, c
    add 8
    call .put
    pop bc
    ret
.three
    ld a, c
    sub 4
    call .put
    inc d
    ld a, c
    add 4
    call .put
    inc d
    ld a, c
    add 12
    call .put
    pop bc
    ret
.put
    push af
    ld a, e
    add 8
    ld [hli], a
    pop af
    ld [hli], a
    ld a, d
    ld [hli], a
    ld a, b
    ld [hli], a
    ret
END-CODE
CODE DRAW-SHIP \ ( x -- ) its middle
    call PopDE
    ld hl, sprites
    ld d, SHIP
    ld b, 128              ; line
.row
    ld a, e
    sub 4
    ld c, a
.part
    ld a, b
    ld [hli], a
    ld a, c
    ld [hli], a
    add 8
    ld c, a
    ld a, d
    ld [hli], a
    inc d
    ld a, 2
    ld [hli], a
    ld a, d
    cp SHIP-4
    jr z, .second
    cp SHIP-6 + 1
    jr nz, .part
    ret
.second
    ld b, 136
    jr .row
END-CODE
CODE PAINT-LINE \ ( line colour -- ) one line of the road: three lanes that run together at the top; into VRAM bank 1, with the screen off
    call PopTwo
    ld a, c
    ld [$C4A2], a
    ld a, e
    srl a
    srl a
    ld [$C4A3], a          ; from the middle to the first gap, a quarter of the line's number
    ld b, a
    add a
    add b
    ld [$C4A4], a          ; and to the edge, three quarters
    ld a, e
    and 7
    add a
    ld l, a
    ld h, $80
    ld a, e
    srl a
    srl a
    srl a
    inc a
    ld b, a
    ld de, 320             ; bytes in a row of 20 tiles
    jr .down
.row
    add hl, de
.down
    dec b
    jr nz, .row
    ld b, 176              ; 80 dots left of the middle
    ld a, 20
    ld [$C4A5], a
.tile
    ld c, 8
.dot
    ld a, b
    bit 7, a
    jr z, .right
    cpl
    inc a
.right
    ld e, a
    ld a, [$C4A4]
    cp e
    jr c, .dark
    ld a, [$C4A3]
    sub e
    inc a
    cp 2
    jr c, .dark
    scf
    jr .roll
.dark
    and a
.roll
    rl d
    inc b
    dec c
    jr nz, .dot
    ld a, [$C4A2]
    ld e, a
    xor a
    bit 0, e
    jr z, .low
    ld a, d
.low
    ld [hli], a
    xor a
    bit 1, e
    jr z, .high
    ld a, d
.high
    ld [hl], a
    ld de, 15
    add hl, de
    ld a, [$C4A5]
    dec a
    ld [$C4A5], a
    jr nz, .tile
    ret
END-CODE
CODE HUES \ ( cells index -- ) three colours from there on, while the screen shows
    call PopTwo
    ld a, c
    or $80
    ldh [$FF68], a
    ld b, 6
.byte
    ld a, [de]
    ld c, a
.wait
    ldh a, [$FF41]
    and 2
    jr nz, .wait
    ld a, c
    ldh [$FF69], a
    inc de
    dec b
    jr nz, .byte
    ret
END-CODE
CODE HORIZON \ ( -- ) the show's bars, small, behind the road; every other one in a picture
    ld a, [PICTURES-SEEN]
    and 1
    ld b, a
.bar
    ld h, $C4
    ld a, b
    add $40                ; HEIGHTS
    ld l, a
    ld a, [hl]
    ld c, a
    sub 3
    jr nc, .sunk
    xor a
.sunk
    ld [hl], a
    srl c
    srl c
    ld a, l
    add $18                ; TINTS
    ld l, a
    ld a, [hl]
    and 7
    ld d, a
    ld a, b
    add $80                ; row 4 of the second screen
    ld l, a
    ld h, $9C
    ld e, 3
.up
    ld a, c
    sub 8
    jr nc, .full
    ld a, c
    ld c, 0
    jr .have
.full
    ld c, a
    ld a, 8
.have
    add 144
    push bc
    ld b, a
.wait
    ldh a, [$FF41]
    and 2
    jr nz, .wait
    ld [hl], b
    inc a
    ldh [$FF4F], a
    ld [hl], d
    xor a
    ldh [$FF4F], a
    pop bc
    ld a, l
    sub 32
    ld l, a
    dec e
    jr nz, .up
    inc b
    inc b
    ld a, b
    cp 20
    jr c, .bar
    ret
END-CODE
: BAND ( line -- colour )     \ rungs across the road, 2 pictures long, in three colours that take turns; far away they would only flicker
  DUP 18 < IF DROP 2 EXIT THEN
  1344 SWAP /MOD-U NIP 12 -  2 /MOD-U NIP  3 /MOD-U DROP 1+ ;
VARIABLE ROAD-MADE
: MAKE-ROAD
  ROAD-MADE @ IF EXIT THEN  1 ROAD-MADE !
  1 $FF4F C!  96 FOR R@ 1- DUP BAND PAINT-LINE NEXT  0 $FF4F C! ;
: LAY-ROAD                    \ rows 5 to 16: tiles 0 to 239 of bank 1, in the colours of pair 0
  12 FOR 20 FOR
    R@ 1- HERE-NOW @ +  DUP 20 /MOD-U 32 * + $9CA0 +
    2DUP C!  1 $FF4F C!  8 OVER C!  0 $FF4F C!  2DROP
  NEXT  20 HERE-NOW +! NEXT ;
CELLS RUNGS $7229 $30C3 $3D04 $7229 $30C3 END
CELLS FLASHES $7F78 $5127 $6188 $7F78 $5127 END     \ when the kick or a spike hits
: ROLL                        \ the rungs come nearer by changing colours, in time with the blocks
  DELAY @ 96 + PICTURES @ -  2 /MOD-U NIP 3 /MOD-U DROP DUP +
  SHAKE @ IF FLASHES ELSE RUNGS THEN +  2 HUES ;
CELLS SHIP-COLOURS 0 $1B5F $1154 $7FFF END
CELLS SPIKE-COLOURS 0 $18DF $144E $5B1F END
: SPRITE-COLOURS ( cells pair -- )  8 * 128 + $FF6A C!  8 FOR DUP C@ $FF6B C! 1+ NEXT DROP ;
: TOP-LINE
  0 32 AT  DIGITS 5 LETTERS  NEWS @ 1 = IF EXIT THEN
  S"  X" LETTERS  TIMES @ 48 + MARK  32 MARK
  8 FOR 8 R@ - DUP DUP + + ENERGY @ < IF BARS 6 + ELSE DOT THEN MARK NEXT ;
: RIDE
  $9B $FF40 C!  REFILL HORIZON ROLL  DISTANCES DRAW-TRACK
  LANE-NOW @ 1- 42 * 80 +  SHIP-X @ -  -14 MAX 14 MIN  SHIP-X +!  SHIP-X @ DRAW-SHIP
  NEWS @ IF TOP-LINE 0 NEWS ! THEN
  SHAKE @ IF -1 SHAKE +! THEN
  JOLT @ IF -1 JOLT +!  JOLT @ 1 AND  REPLY @ 0= AND  DUP + $FF42 C! THEN ;
: DANCE                       \ the tracker's show, unless there is a game
  GAME? IF RIDE EXIT THEN
  $9B $FF40 C!  SKYLINE FLY
  SHAKE @ IF -1 SHAKE +!  SHAKE @ 1 AND  REPLY @ 0= AND  DUP + $FF42 C! THEN ;

\ --- the game ---
: BEGIN-RIDE ( auto -- )
  AUTO !  5 FOR 48 DIGITS R@ 1- + C! NEXT
  24 ENERGY !  0 STREAK !  1 TIMES !  2 NEWS !  1 LANE-NOW !  1 LAST-LANE !
  OWN-TEMPO @ TEMPO !  0 SPOT !  0 LIST@ SEE
  0 FILL-STEP !  0 FILL-SPOT !  16 FOR FILL NEXT
  QUIET  90 DELAY !  2 BEGIN-PLAY
  AUTO @ IF S" SURF    PRESS START " ELSE S"                     " THEN SAY ;
: OPEN-GAME
  PICTURE 0 $FF40 C!
  18 FOR 0 R@ 31 + AT  S"                     " LETTERS  0 20 0 R@ 31 + TINT NEXT
  7 20 0 32 TINT  5 20 0 33 TINT
  MAKE-ROAD  0 HERE-NOW ! LAY-ROAD
  3 FOR R@ 8 * PAPERS +  R@ 2 + SPRITE-COLOURS NEXT
  SHIP-COLOURS 2 SPRITE-COLOURS  SPIKE-COLOURS 6 SPRITE-COLOURS
  80 SHIP-X !  TEMPO @ OWN-TEMPO !  RIDING VIEW !  SHOW-PLACES  1 BEGIN-RIDE  $9B $FF40 C! ;
: CLOSE-GAME  0 MODE !  0 DELAY !  QUIET  OWN-TEMPO @ TEMPO !  0 VIEW !  0 JOLT !  0 $FF42 C!
  39 FOR 0 $C700 R@ 4 * + C! NEXT  SCREEN ;      \ no block or ship stays over the notes
: OTHER-VIEW  GAME? IF CLOSE-GAME EXIT THEN  VIEW @ IF CLOSE-SHOW ELSE OPEN-GAME THEN ;
: STEER
  START HIT? IF AUTO @ MODE @ 0= OR IF 0 BEGIN-RIDE THEN THEN
  AUTO @ IF EXIT THEN
  RIGHT LEFT WAY LANE-NOW @ +  0 MAX 2 MIN  LANE-NOW ! ;
: WATCHING
  GAME? IF STEER EXIT THEN
  START HIT? IF MODE @ IF 0 MODE ! QUIET ELSE 2 BEGIN-PLAY THEN THEN
  RIGHT LEFT WAY ['] OTHER-SPOT ?DO-IT
  A-BUTTON B-BUTTON OR HIT? IF 1 B-USED ! CLOSE-SHOW THEN ;
: BOOT  $C400 VP !  DECIMAL  READY OPEN-GAME BEGIN ROUND AGAIN ;
