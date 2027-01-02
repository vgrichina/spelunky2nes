\ Show the animals in alternating order, with the plants between them.
BVAR EN_NT
PRIM CR_SHOW_PLANTS -

INLINE SHOW-ANIMAL a-
NES: tax | jsr EN_ANIMAL
GBC: -

: SHOW-CROWD
  EN_NT C@ SHOW-ANIMAL
  CR_SHOW_PLANTS
  EN_NT C@ 1 XOR SHOW-ANIMAL ;
