\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ screens-ram.fth: the RAM of screens.fth and lines.fth in the title room, the scores, the ending and the credits: part of 6600-680F.
HEX
HIDE
660C CONSTANT TL_LEVEL   \ darkness on the screen, 0 none - 4 black
6621 CONSTANT TL_LAST    \ tick in which the step began
6640 CONSTANT TL_OAM     \ for the interrupt: sprites, colours, a line
6641 CONSTANT TL_PALGO
6642 CONSTANT TL_ROWGO
6643 CONSTANT TL_X
6650 CONSTANT TL_PAL     \ as in the picture
6670 CONSTANT TL_NOW     \ darkened
6690 CONSTANT TL_ROW     \ a line of the picture: 32 letters, 32 ExRAM bytes
6740 CONSTANT TL_NMI     \ up to 680F: a copy of the picture's hook, as its bank is not there in every NMI
662F CONSTANT LN_RECORD  \ its bank
6630 CONSTANT LN_PLACE   \ high byte of its place there
67B0 CONSTANT LN_SENDS   \ copy of LN_SEND
67E8 CONSTANT LN_GETS    \ copy of LN_GET
DECIMAL
