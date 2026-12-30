\ The alien's rules: oAlien.gml, `alien` in reference/area-ice.js. Bank 46. STATUS: 0 stands, 1 walks.
: OFF-WALLS      WALL-AT-RIGHT? IF 0 FACING C! THEN  WALL-AT-LEFT? IF 1 FACING C! THEN ;
: ALIEN
  16 MBOX C!  FAR-ONES-TURN? 0= IF EXIT THEN
  16 LOOK-AROUND  154 FEELS  WALL-MOVES
  CRUSHED? HAS-LIVES? 0= OR IF DIES EXIT THEN
  ON-FLOOR? IF 0 Y-SPEED! ELSE 154 FALLS THEN                         \ always the full weight, also in water
  STATUS C@ IF OFF-WALLS PACES ELSE STANDS THEN  MEETS-HERO ;
