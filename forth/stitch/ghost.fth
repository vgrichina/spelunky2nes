\ The ghost's rules: oGhost.gml, reference/creatures.js. STATUS: 1 hunts, 0 has caught him and fades.
PRIM GHOST_FLIES -  PRIM MGREEDY -  PRIM MGHOST_MEETS -C  PRIM GHOST_CATCHES -
: GHOST
  11 OFL C!                                     \ awake wherever it is: it moves, and traps see that
  STATUS C@ 0= IF  TICK IF DIES THEN  EXIT  THEN
  GHOST_FLIES                                   \ straight at him, through walls
  FIND-HERO  HERO-RIGHT? YES FACING C!
  MGREEDY                                       \ gold that it touches turns into diamonds
  MGHOST_MEETS IF GHOST_CATCHES THEN ;
