\ gen-plants.fth: rules that the jungle and the temple share, after gen-shared.fth: trees, treasure, the look of their walls.
FAST-WORDS ../forth/gen-words.fth
FAST-WORDS ../forth/gen-area-words.fth
DECIMAL
\ --- trees and branches, of jungle and temple ---
FAST: LEAF?  ( place -- f ) KIND DUP Q_leaves = SWAP Q_leavesRight = OR ;
FAST: BEHIND? ( -- f ) Q_leaves 0 SEEK IF -1 ELSE Q_leavesRight 0 SEEK THEN ;     \ leaves here, behind something else?
FAST: HELD?  ( -- f ) \ a tree or other leaves on the left
  LEFT KIND Q_tree = LEFT LEAF? OR IF -1 EXIT THEN
  LEFT MARKS 2 AND 0= IF 0 EXIT THEN
  COL C@ 1- COL C!  BEHIND?  COL C@ 1+ COL C! ;
FAST: LEAVES
  HELD? IF CEM C@ IF L_sLeavesDeadR ELSE L_sLeavesRight THEN Q_leavesRight SOFTPUT
  ELSE CEM C@ IF L_sLeavesDead ELSE L_sLeaves THEN Q_leaves SOFTPUT THEN ;
PRIM LEAVES -
FAST: BRANCH  AIM  CEM C@ IF L_sTreeBranchDeadR ELSE L_sTreeBranchRight THEN Q_treeBranch SOFTPUT ;
PRIM BRANCH -
FAST: ROOM-ABOVE? ( -- f ) ABV2 1- SOLID? ABV2 SOLID? OR ABV2 1+ SOLID? OR 0= ;
FAST: TREE \ a trunk, up to 5 more on it, each with or without a branch on both sides, and leaves on top
  COL C@ CC C!  ROW C@ CR C!
  0 PX C!  0 PY C!                                  \ had the last trunk a branch on the right, on the left?
  L_sTreeTrunk Q_tree SOLIDPUT
  0 TRIES C!
  BEGIN  TRIES C@ 5 U< IF TRIES C@ 1+ BELOW TRUNK U< IF ROOM-ABOVE? ELSE 0 THEN ELSE 0 THEN  WHILE
    UP  L_sTreeTrunk Q_tree SOLIDPUT
    TRIES C@ 4 U< IF
      O_right CHANCE PX C@ 0= AND DUP PX C! IF COL C@ 1+ COL C!  BRANCH  COL C@ 1- COL C!  AIM THEN
      O_left  CHANCE PY C@ 0= AND DUP PY C! IF COL C@ 1- COL C!  BRANCH  COL C@ 1+ COL C!  AIM THEN
    THEN
    TRIES C@ 1+ TRIES C!
  REPEAT
  COL C@ 1- COL C!  AIM LEAVES  COL C@ 2 + COL C!  AIM LEAVES
  CC C@ COL C!  CR C@ ROW C!  AIM ;
FAST: LEAVES-ABOVE? ( -- f )
  ABV LEAF? IF -1 EXIT THEN
  ABV MARKS 2 AND 0= IF 0 EXIT THEN
  ROW C@ 1- ROW C!  BEHIND?  ROW C@ 1+ ROW C! ;
FAST: PRUNE \ a branch right below leaves falls off before one sees it: scrSetupWalls, but nothing asks for branches till then
  LEAVES-ABOVE? 0= IF EXIT THEN
  CEM C@ 0= IF BROKEN C@ 1+ BROKEN C! THEN
  SELF KIND Q_treeBranch = IF
    SELF WET? IF Q_water SELF KIND!
    ELSE 0 SELF KIND!  ROW C@ 3 AND DUP + DUP + COL C@ 3 AND + CAVE OF SELF LOOK! THEN THEN
  GONE ;
: PRUNE-ALL  ['] PRUNE Q_treeBranch EACH-OF ;

\ --- treasure and walls of jungle and temple ---
FAST: WEBUP  UP L_sWeb Q_web SOFTPUT DOWN ;
FAST: ALCOVE  IN5 CHANCE IF WEBUP ELSE IN_ALCOVE CHAIN THEN ;                     \ closed on three sides
FAST: TREASURES \ on the solid here, unless there are a solid, spikes or a door above
  SELF MARKS 1 AND ABV SOLID? OR IF EXIT THEN
  ABV KIND Q_spikes = IF EXIT THEN
  ABV KIND 1- 255 AND Q_exit U< IF EXIT THEN
  SELF MARKS 32 AND IF IN_OPEN CHAIN EXIT THEN                                    \ gold bars lie there already
  HOARD ;
FAST: SPEARS \ the block becomes a spear trap, two cells high
  0 ENTRY  Q_spearBottom SELF KIND!  L_sSpearTrap2 SELF LOOK!
  UP  SELF KIND WHAT C!
  DARK C@ IF L_sSpearTrapLit ELSE L_sSpearTrap1 THEN Q_spearTop SOLIDPUT
  GONE                                                                            \ the block
  WHAT C@ Q_spikes = IF Q_spikes 1 SEEK DROP THEN                                 \ J7: spikes on it go
  SK C@ Q_grave = IF RUBBLE THEN
  DOWN ;
FAST: LUSH?  ( place -- f ) KIND Q_lush - 255 AND LUSHES U< ;
FAST: STONE? ( place -- f ) KIND Q_temple - 255 AND STONES U< ;
FAST: FAKE?  ( place -- f ) KIND DUP Q_stoneDoor = SWAP Q_stoneDoorLow = OR ;     \ a stone door behind a false wall, oTempleFake
FAST: MASONRY? ( place -- f ) DUP STONE? SWAP FAKE? OR ;
FAST: GOLDCITY? ( -- f ) HFLAGS3 C@ 2 AND ;
FAST: TREETOP
  SELF KIND Q_tree =  ABV KIND Q_tree = 0= AND IF CEM C@ IF L_sTreeTopDead ELSE L_sTreeTop THEN SELF LOOK! THEN ;
FAST: LUSHWALL \ and the tops of trees
  SELF LUSH? 0= IF TREETOP EXIT THEN
  0 ODDS C!                                                                       \ 1: none above
  ROW C@ 0= ABV LUSH? OR 0= IF
    1 ODDS C!  L_sLushUp SELF LOOK!
    O_W87 CHANCE IF 2 ELSE O_W88 CHANCE IF 0 ELSE 1 THEN THEN COVER_LUSH OF ABV COVERUP THEN
  ROW C@ BOTTOM C@ U< 0= BLW LUSH? OR IF EXIT THEN
  ODDS C@ IF L_sLushUp2 ELSE L_sLushDown THEN SELF LOOK!
  BLW SOLID? IF EXIT THEN
  O_W100 CHANCE IF 3 COVER_LUSH OF BLW COVERUP EXIT THEN
  O_W101 CHANCE IF 4 COVER_LUSH OF BLW COVERUP THEN ;
FAST: COVERED? ( -- f ) \ is there more of the wall above? PN = 1 for a false wall
  ROW C@ 0= IF -1 EXIT THEN
  PN C@ IF ABV MASONRY? ELSE ABV STONE? BLW FAKE? OR THEN ;                       \ J5
FAST: STONEPLANT \ on false walls plants grow in the City of Gold only
  PN C@ GOLDCITY? 0= AND IF EXIT THEN
  O_W250 CHANCE IF 0 COVER_TEMPLE OF ABV COVERUP EXIT THEN
  O_W251 CHANCE IF 1 COVER_TEMPLE OF ABV COVERUP THEN ;
FAST: STONELOOK
  0 ODDS C!                                                                       \ 1 none below, 2 on the right, 4 on the left
  ROW C@ BOTTOM C@ U< IF BLW MASONRY? 0= IF 1 ODDS C! THEN THEN
  COVERED? IF
    ODDS C@ IF GOLDCITY? IF 1 ELSE 0 THEN TEMPLE_DOWN OF SELF LOOK! THEN EXIT THEN
  STONEPLANT
  RIGHT MASONRY? 0= IF ODDS C@ 2 OR ODDS C! THEN
  LEFT MASONRY? 0= IF ODDS C@ 4 OR ODDS C! THEN
  GOLDCITY? IF ODDS C@ 8 OR ODDS C! THEN
  ODDS C@ TEMPLE_UP OF SELF LOOK! ;
FAST: TEMPLEWALL  SELF STONE? IF 0 PN C!  STONELOOK THEN ;
FAST: BRANCHLOOK \ a branch on the left of its tree
  SELF KIND Q_treeBranch =  RIGHT KIND Q_tree = AND IF
    CEM C@ IF L_sTreeBranchDeadL ELSE L_sTreeBranchLeft THEN SELF LOOK! THEN ;
FAST: TWIGS \ bits of the branches fly off: 4 rolls each
  BROKEN C@ DUP + DUP + TK C!  BEGIN TK C@ WHILE RANDOM TK C@ 1- TK C! REPEAT ;
