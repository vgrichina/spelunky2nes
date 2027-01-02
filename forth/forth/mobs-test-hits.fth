\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ For the ROMs that only step creatures: names that the game has in game-gone.fth and game-touch.fth. Nothing waits for the end of a step here.
HEX
VARIABLE CONTACT_HEAD
CODE CREATURE_HIT
  jmp CREATURE_HIT_BODY
END-CODE
CODE HIT_GONE
  rts
END-CODE
CODE MADE
  rts
END-CODE
