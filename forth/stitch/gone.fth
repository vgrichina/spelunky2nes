\ A creature has gone: under which heading does its death count? GTMP = the list of pictures it had. game-gone.fth
BVAR GTMP  BVAR ITEM_EPOCH  BFIELD OTIMERH
PRIM TALLY A-          \ one more in KILLS, up to 255
: LIST ( -- n ) GTMP C@ ;
: GONE-COUNTS
  LIST 64 - $FF AND 6 U< 0= IF                   \ 64-69: the giant spider
    LIST 9 - $FF AND 10 U< IF EXIT THEN          \ those that keep the slot when they die are counted elsewhere
    LIST 25 U< 0= IF EXIT THEN  THEN
  OFL C@ 16 AND IF EXIT THEN                     \ the items' code has its own use for this field
  LIST 19 U< 0= IF  ITEM_EPOCH C@ 1+ ITEM_EPOCH C!  THEN   \ its skull, or what a giant spider leaves: if the whip did it, the items' code moves it in this very step
  OTIMERH C@ C>S 0< IF EXIT THEN                 \ CWAIT bit 7: the spikes killed it
  LIST 64 U< 0= IF  5 TALLY EXIT  THEN
  LIST 19 U< 0= IF  3 TALLY EXIT  THEN
  LIST 6 U< 0= IF  2 TALLY EXIT  THEN
  LIST 3 U< 0= IF  0 TALLY EXIT  THEN
  1 TALLY ;
