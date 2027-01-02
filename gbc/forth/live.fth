\ LIVE: new code for a running game. The Mac "presses" the Chromatic's buttons over USB; see tools/repl.py.
\ It starts with UP, A, B and SELECT at once. (The Chromatic cancels opposite directions.) After that each press carries 4 bits in
\ A B SELECT START, while RIGHT and LEFT take turns to tell one press from the next.
\ A message: address (2 bytes), length, the bytes, and the sum of all that. Address 0 means: run the word at the
\ address in the bytes. Address 1: new places in the table of words. A message that is broken or stops half way changes nothing.
$C500 CONSTANT TURN-NOW     $C502 CONSTANT SUM     $C504 CONSTANT LOST
$C506 CONSTANT WHERE        $C508 CONSTANT SIZE    $C50A CONSTANT GOT
$C600 CONSTANT MESSAGE
$C50E CONSTANT INK            \ the palette of the next SPRITE
$C51E CONSTANT ACROSS         \ where PART puts the next sprite, and
$C520 CONSTANT SLOT           \ its number
$C510 CONSTANT REPLY          \ how much of the bottom line an answer has filled
$C512 CONSTANT REPLY-AGE
$C522 CONSTANT PICTURES-SEEN  \ one byte that the chip's interrupt counts up at the end of every picture
$C514 CONSTANT AFTER-REPLY    \ a word of the game that draws the bottom line again, or 0

$C516 CONSTANT LINK           \ 0: answers go to the screen's bottom line, 1: they go out as sound
$C518 CONSTANT FRESH          \ messages since the last line that ran
$C51A CONSTANT BEAT-NOW       $C51C CONSTANT CHECK
$C7A0 CONSTANT ANSWER         \ up to 64 letters, for the sound link

\ --- the sound link: a modem. Left and right each play one of 4 notes, so every beat (about 1 ms) carries 4 bits ---
: BEAT   BEGIN $FF04 C@ 32 AND BEAT-NOW @ = UNTIL  32 BEAT-NOW @ - BEAT-NOW ! ;
: PUT ( byte -- )  DUP CHECK +!  SEND ;             \ SEND is in src/console.asm: this loop has no time to lose
: CARRIER
  0 $FF10 C!  $77 $FF24 C!  $12 $FF25 C!            \ voice 1 left, voice 2 right, the others silent
  $80 $FF11 C!  $80 $FF12 C!  224 $FF13 C!  $87 $FF14 C!
  $80 $FF16 C!  $80 $FF17 C!  224 $FF18 C!  $87 $FF19 C!
  $FF04 C@ 32 AND 32 SWAP - BEAT-NOW ! ;
: HANG-UP  BEAT  0 $FF12 C!  0 $FF17 C!  $FF $FF25 C! ;
: SIGNAL ( state -- )         \ state, lines run so far, length, the answer, sum
  CARRIER  4 FOR 0 SEND NEXT  15 SEND  90 CHECK !
  PUT  GOT @ PUT  REPLY @ PUT
  0 BEGIN DUP REPLY @ < WHILE DUP ANSWER + C@ PUT 1+ REPEAT DROP
  CHECK @ 255 AND SEND  HANG-UP ;

\ --- answers: . .S TYPE and EMIT ---
: END-REPLY  REPLY @ IF 0 REPLY !  AFTER-REPLY @ IF AFTER-REPLY @ EXECUTE THEN THEN ;
: NEW-REPLY  END-REPLY 0 REPLY-AGE ! ;
: BOTTOM ( c column -- )      \ the line is the same on both screens, whichever the program shows
  2DUP 17 TILE  49 TILE ;
: SHOW ( c -- )
  REPLY @ 0= IF 19 FOR 32 R@ 1- BOTTOM NEXT THEN
  REPLY @ 19 U< IF REPLY @ BOTTOM  1 REPLY +! ELSE DROP THEN ;
: KEEP ( c -- )  REPLY @ 64 U< IF REPLY @ ANSWER + C!  1 REPLY +! ELSE DROP THEN ;
: EMIT ( c -- )  DUP 32 U< IF DROP 32 THEN  LINK @ IF KEEP ELSE SHOW THEN ;
: FADE-REPLY  REPLY @ IF 1 REPLY-AGE +!  REPLY-AGE @ 240 = IF END-REPLY THEN THEN ;

: PRESS ( -- bits )           \ the next press, or LOST
  0 BEGIN
    1+ DUP 4000 = IF 1 LOST ! THEN
    PAD DUP 15 AND TURN-NOW @ = LOST @ OR IF NIP 3 TURN-NOW @ - TURN-NOW ! EXIT THEN
  DROP AGAIN ;
: HEARD ( -- byte )
  LOST @ IF 0 EXIT THEN
  PRESS 240 AND  PRESS 16 /MOD-U NIP +
  DUP SUM @ + 255 AND SUM ! ;
: CORNER ( c -- )  19 BOTTOM ;
: STARTED  LINK @ IF 0 REPLY !  2 SIGNAL ELSE 42 CORNER THEN ;
: DONE     LINK @ IF 1 SIGNAL  0 REPLY ! ELSE GOT @ 10 /MOD-U DROP 48 + CORNER THEN ;
: RUN-LINE                    \ word, messages before it, link, lines run before it
  MESSAGE @ 0= IF 0 REPLY !  FRESH @ KEEP  3 SIGNAL  0 REPLY !  EXIT THEN    \ only asks what has arrived
  MESSAGE 3 + C@ LINK !
  MESSAGE 2 + C@ FRESH @ =  0 FRESH !  0= IF LINK @ IF 0 REPLY ! 0 SIGNAL THEN EXIT THEN   \ one got lost: again, please
  MESSAGE 4 + C@ GOT @ = IF STARTED  MESSAGE @ EXECUTE  GOT @ 1+ 255 AND GOT ! THEN        \ never twice
  DONE ;
: SWITCH                      \ parts before it, then for each changed word: its place in the table, its new address and bank
  MESSAGE C@ FRESH @ = 0= IF EXIT THEN             \ some of the new code got lost: the old words stay
  1 BEGIN DUP SIZE @ U< WHILE
    DUP MESSAGE + @  3 FOR OVER MESSAGE + R@ + 1+ C@  OVER R@ 1- + C! NEXT DROP  5 +
  REPEAT DROP  FRESH @ 1+ 255 AND FRESH ! ;
: HEED                        \ do what the message says
  WHERE @ 0= IF RUN-LINE EXIT THEN
  WHERE @ 1 = IF SWITCH EXIT THEN
  WHERE @ $8000 U< IF WHERE @ 4096 /MOD-U $FF70 C!  $D000 + WHERE ! THEN      \ $1000 to $7FFF: RAM banks 1 to 7
  WHERE @ $A000 U< IF PICTURE 0 $FF40 C! THEN     \ shapes: the screen is off for a moment
  SIZE @ FOR MESSAGE R@ 1- + C@  WHERE @ R@ 1- + C! NEXT
  $93 $FF40 C!  FRESH @ 1+ 255 AND FRESH ! ;
: MESSAGE? ( -- f )
  0 SUM !  HEARD WHERE C!  HEARD WHERE 1+ C!  HEARD SIZE !
  0 BEGIN DUP SIZE @ = LOST @ OR 0= WHILE HEARD OVER MESSAGE + C! 1+ REPEAT DROP
  SUM @ HEARD = LOST @ 0= AND ;
: LISTEN
  FADE-REPLY
  PAD 116 = IF
    0 LOST !  1 TURN-NOW !
    MESSAGE? IF HEED THEN
    BEGIN PAD 0= UNTIL        \ the game must not take the last press for the player's
  THEN ;
