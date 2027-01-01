\ What the status line shows of his equipment, in the original's order: scrDrawHUD.gml 99-174. game-hud-gear.fth, HUD_KIT
\ X = how many pictures there are so far; only KIT_PUT and the native words count it
BVAR KIT_LO  BVAR KIT_HI  BVAR KIT_RELICS  BVAR GTMP
PRIM KIT_PUT A-        \ ( picture -- ) one more
PRIM KIT_WORN -        \ gloves, mitt, spring shoes, spike shoes, cape, jetpack
INLINE CUPS A-A
NES: lsr a | lsr a | lsr a | lsr a
GBC: -
: HI? ( bits -- f ) KIT_HI C@ AND ;
: RELIC? ( bits -- f ) KIT_RELICS C@ AND ;
: KIT-LINE
  8 HI? IF  KIT_RELICS C@ 1 AND HUD_EYE + KIT_PUT  THEN
  2 RELIC? IF HUD_ANKH KIT_PUT THEN
  4 RELIC? IF HUD_CROWN KIT_PUT THEN
  4 HI? IF  KIT_RELICS C@ 80 U< IF  KIT_RELICS C@ CUPS HUD_CUP0 + KIT_PUT  ELSE  HUD_CUP0 4 + KIT_PUT  THEN THEN
  2 HI? IF HUD_GLASSES KIT_PUT THEN
  KIT_WORN
  1 HI? IF HUD_COMPASS KIT_PUT THEN
  KIT_LO C@ HG_PARA AND IF HUD_CHUTE KIT_PUT THEN
  GTMP C@ IF GTMP C@ KIT_PUT THEN ;                          \ what his weapon has left
