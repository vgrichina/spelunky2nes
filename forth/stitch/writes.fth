\ A message takes the place of the status bar, a piece in each step, and the bar comes back: game-say.fth, bank 7.
\ TALKPOS: 0 the bar stands, 1 the message's colours, 2-5 its pieces, 6 it stands, 7-10 pieces of the bar, 11 the bar's colours
BVAR TALKPOS  BVAR PAUSED
PRIM HUD_EXTRAS -      \ what is new in the bar
PRIM BAR_INKS A-       \ this colour for both lines
PRIM TEXT_PIECE A-     PRIM BAR_PIECE A-      \ piece 0 to 3
PRIM BAR_RETURNS -     \ its colours; the bar stands, all its numbers are new
: WRITES-ON
  TALKPOS C@ 0= IF  HUD_EXTRAS EXIT  THEN
  PAUSED C@ 1 AND IF  TALKPOS C@ 7 U< IF  7 TALKPOS C!  THEN THEN    \ the bar says PAUSED
  TALKPOS C@ 6 = IF EXIT THEN
  TALKPOS C@ 1+ TALKPOS C!
  TALKPOS C@ 2 = IF  $5A BAR_INKS EXIT  THEN
  TALKPOS C@ 7 U< IF  TALKPOS C@ 3 - TEXT_PIECE EXIT  THEN
  TALKPOS C@ 12 = IF  BAR_RETURNS EXIT  THEN
  TALKPOS C@ 8 - BAR_PIECE ;
