\ The row of what he wears, a piece of it in a step: game-hud-gear.fth, bank 7.
BVAR PAUSED  BVAR HUDLEN  BVAR GTMP  BVAR GPX  BVAR HELD_NONE  WVAR IG_ARROWS  WVAR LTIME
BVAR H_GEAR_LO  BVAR H_GEAR_HI  BVAR HUD_RELICS  BVAR WORN0  BVAR WORN1  BVAR WORN2
BVAR KEYS0  BVAR KEYS1  BVAR KEYS2  BVAR KEYS3          \ what the row shows now
BVAR HUD_ROLL  BVAR HUD_ROLL_N  BVAR HUD_ROLL_AT
PRIM HUD_SEED -        \ the level's number, while the game stands still
PRIM HUD_KIT -         \ the pictures for WORN0 to 2 and the bow's tile GTMP
PRIM GEAR_ROW -        \ the first cells that differ go out, HUDLEN of them
PRIM GEAR_INKS -       \ the same for their colours
PRIM HELD_TYPE -A      PRIM AMMO_TILE A-A
: PAUSED?  ( -- f ) PAUSED C@ 1 AND ;
: BOW      \ GTMP = the tile for the bow's arrows, 0: no bow in his hand
  0 GTMP C!
  HELD_NONE C@ IF EXIT THEN
  HELD_TYPE IT_BOW = IF
    IG_ARROWS @ 10 U< IF  IG_ARROWS @ AMMO_TILE  ELSE  10 AMMO_TILE  THEN GTMP C!
  THEN ;
: COMPARE  \ GPX = 0: the row shows this already
  0 GPX C!
  GTMP C@ KEYS3 C@ = 0= IF  1 GPX C!  THEN
  WORN0 C@ KEYS0 C@ = 0= IF  1 GPX C!  THEN
  WORN1 C@ KEYS1 C@ = 0= IF  1 GPX C!  THEN
  WORN2 C@ KEYS2 C@ = 0= IF  1 GPX C!  THEN ;
: GEAR-STEP
  PAUSED? IF
    KEYS1 C@ 128 = IF EXIT THEN
    HUD_SEED
  ELSE
    H_GEAR_LO C@ WORN0 C!  H_GEAR_HI C@ 15 AND WORN1 C!  HUD_RELICS C@ WORN2 C!
    BOW
    COMPARE  GPX C@ 0= IF                                     \ too many for the row: they take turns in the last place
      HUD_ROLL_N C@ 2 U< IF EXIT THEN
      LTIME @ HUD_ROLL_AT C@ - 255 AND 30 U< IF EXIT THEN
      LTIME @ HUD_ROLL_AT C!
      HUD_ROLL C@ 1+ HUD_ROLL C!
      HUD_ROLL C@ HUD_ROLL_N C@ U< 0= IF  0 HUD_ROLL C!  THEN
      255 KEYS1 C!
    THEN
    HUD_KIT
  THEN
  GEAR_ROW   HUDLEN C@ IF EXIT THEN
  GEAR_INKS  HUDLEN C@ IF EXIT THEN
  PAUSED? IF  128 KEYS1 C! EXIT  THEN
  WORN0 C@ KEYS0 C!  WORN1 C@ KEYS1 C!  WORN2 C@ KEYS2 C!  GTMP C@ KEYS3 C! ;
