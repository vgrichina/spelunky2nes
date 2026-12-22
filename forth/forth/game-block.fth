\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-block.fth: what the items' code asks of the push blocks. In bank 21.
HEX
CODE LEVEL-BLOCK-REMOVE ( index -- ) \ an explosion has broken push block index
  inx
  inx
  rts
END-CODE
DECIMAL
