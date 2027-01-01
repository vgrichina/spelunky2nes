\ Olmec's clock has run out: what comes now, by OLNEXT. reference/area-olmec.js clockwork, olmec.fth.
\ 1 .. 3 the stone falls off him, 4 he jumps for the first time, 5 all wake up, 6 the cavemen stop kneeling.
BVAR OLNEXT  BVAR OLPIC  BVAR OLFLAGS  BVAR OLTOGGLE  BVAR OLSTATE  BVAR OLVIEW  BVAR OLCOUNT
PRIM OLNEXTS AY-      \ the next event, in so many steps
PRIM OLSOUND A-
PRIM OLHAWKS -        \ the kneeling hawkmen are thrown up
PRIM OLCAVES -        \ the kneeling cavemen get up
PRIM OLVIEWS -        \ the view is the hero's again
: STONE-FALLS
  OLNEXT C@ OLPIC C!  OLPIC C@ 1+ 50 OLNEXTS  33 OLSOUND
  OLPIC C@ 1 = IF
    OLFLAGS C@ 128 AND IF  OLFLAGS C@ 64 OR OLFLAGS C!  THEN      \ the cavemen hold their first picture
    OLHAWKS
  THEN ;
: FIRST-JUMP    1 OLTOGGLE C!  1 OLSTATE C!  6 20 OLNEXTS  50 OLSOUND  36 OLSOUND ;
: ALL-WAKE      OLFLAGS C@ 252 AND 8 OR OLFLAGS C!  0 OLVIEW C!  0 OLSTATE C!  OLVIEWS  100 OLCOUNT C! ;
: RINGS
  OLNEXT C@ 4 U< IF STONE-FALLS EXIT THEN
  OLNEXT C@ 4 = IF FIRST-JUMP EXIT THEN
  OLNEXT C@ 5 = IF ALL-WAKE EXIT THEN
  OLFLAGS C@ 63 AND OLFLAGS C!  OLCAVES ;
