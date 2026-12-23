\ gen-areas-sound.fth: a level is made while the engine's NMI runs and a song plays, as in the game.
HEX
VARIABLE SONG
: MAIN
  COLD  1 LOADING !  0 LOADMASK !  SOUND_INIT MUSIC_INIT  ['] SOUND_TICK NMI-HOOK!  NMI-ON
  BEGIN
    SONG C@ IF SONG C@ MUSIC_START 0 SONG C! THEN
    TESTOP @ IF MAKE-AREA 0 TESTOP ! THEN
  AGAIN ;
DECIMAL
