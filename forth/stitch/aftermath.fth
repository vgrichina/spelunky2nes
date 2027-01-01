\ What the creatures did to him in this step: the sound, the blinking. game-mobs.fth.
BVAR MOBHP  BVAR H_HP  BVAR H_HP_HI  BVAR AREA_NUMBER  BVAR BLINK  BVAR H_INVINCIBLE
BVAR H_VY_HI  BVAR MOBVY  BVAR OLDNOISE  BVAR HELDWAS  BVAR HELD_HI
PRIM LETS_GO -         \ nobody holds thing HELDWAS any more; then KEEPER_SHOT
PRIM KEEPER_SHOT -     \ the sound of a shopkeeper who has just fired
: LOST     ( -- n ) MOBHP C@ H_HP C@ - $FF AND ;
: BLINKS   H_INVINCIBLE C@ 30 = IF  H_INVINCIBLE C@ BLINK C!  THEN ;       \ who touches him sets 30; a bullet does not
CALLED BLINKS
PRIM HEARD A-          \ this effect, unless the flame says already what magma did
: BITTEN               \ creatures of levels 5-15 bite a dead one too: he loses nothing, but blinks
  AREA_NUMBER C@ 0= IF EXIT THEN
  H_HP_HI C@ C>S 0< 0= IF  H_HP_HI C@ H_HP C@ OR IF EXIT THEN  THEN
  BLINK C@ C>S 0< 0= IF  BLINKS  THEN ;       \ whom the ghost has hidden stays hidden
: BOUNCES              \ he flies up with speed 6 from the one he jumped on
  H_VY_HI C@ C>S 0< 0= IF EXIT THEN
  H_VY_HI C@ $FC U< 0= IF EXIT THEN
  H_VY_HI C@ MOBVY C@ = IF EXIT THEN
  8 HEARD ;
: AFTERMATH
  MOBHP C@ H_HP C@ = 0= IF
    LOST 99 U< IF BLINKS THEN                  \ 99: the ghost, or a thing that hit him. He does not blink
    9 HEARD
  ELSE  BITTEN BOUNCES  THEN
  HELDWAS C@ C>S 0< 0= IF  HELD_HI C@ C>S 0< IF  LETS_GO EXIT  THEN THEN     \ the shopkeeper has taken him
  KEEPER_SHOT ;
