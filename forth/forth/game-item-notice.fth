DECIMAL
CODE ITEM_GET_NOTICE ( slot -- slot ) \ presentation of an acquired supply or item
  lda #$FC
  ldy #$FC             \ FX_ITEMS_GET in bank 124
  jmp IG_FAR
END-CODE
: ITEMS_GET ( slot -- ) ITEM_GET_NOTICE IG-MARK-DEAD ;
