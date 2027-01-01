CODE IG-OPEN-FLARES ( slot -- ) \ FLARES-OUT in game-cold.fth
  lda #$FC
  ldy #$F0
  jmp IG_FAR
END-CODE
: KEY-WORK \ IG_R = the locked chest that the key touches: objects/oLockedChest.gml
  \ What a shopkeeper left in this step comes before the eye: the chest opens in a collision event.
  \ Creatures' drops are announced only in the next step, so the list is called out of date here.
  0 IG_AGE_PHASE C!  IG_R C@  ITEM_EPOCH C@ 1- IG_ITEM_EPOCH C! IG_ADOPT
  23 OLDNOISE C! IG_SHOWS
  IG_HELD @ IG-MARK-DEAD DUP IG-MARK-DEAD IT_UDJATEYE SWAP IG-SCATTER ;
