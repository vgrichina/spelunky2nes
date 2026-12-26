CODE IG-OPEN-FLARES ( slot -- ) \ FLARES-OUT in game-cold.fth
  lda #$9B
  ldy #$F0
  jmp IG_FAR
END-CODE
: KEY-WORK \ IG_R = the locked chest that the key touches: objects/oLockedChest.gml
  0 IG_AGE_PHASE C!  IG_R C@ 23 OLDNOISE C! IG_SHOWS
  IG_HELD @ IG-MARK-DEAD DUP IG-MARK-DEAD IT_UDJATEYE SWAP IG-SCATTER ;
