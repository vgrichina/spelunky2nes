\ Standalone H8a2 has no creature AI. The production creature bank supplies
\ these same calls. Inert jar creatures keep their positions and birth order.
DECIMAL
: MOBS-ITEM-SPAWN ( type x y vx vy -- slot|-1 ) IG-NEW ;
CODE MOBS-WHIP-BEGIN
  rts
END-CODE
CODE MOBS-WHIP-BOX
  rts
END-CODE
CODE MOBS-BLAST-BEGIN
  rts
END-CODE
CODE MOBS-BLAST-BOX
  rts
END-CODE
