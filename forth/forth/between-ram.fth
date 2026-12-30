\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ between-ram.fth: the RAM of the room between two levels, also that of screens.fth and lines.fth there. The next level is made while the
\ room runs, so all of it is where no generator writes: the hero's (HERO-INIT and VIEW set it anew; what he wears, 7BA0-7BA5, is left alone)
\ and the blocks' (BLOCKS-START).
HEX
HIDE
7AD0 CONSTANT BT_PHASE   \ drawLoot + 2: 0 the level, 1 its time, 2 loot, 3 kills, 4 all
7AD1 CONSTANT BT_EVENT   \ 1 he goes on, 2 a test has set WISH
7AD2 CONSTANT BT_ALOOT   \ alarms: steps to go, 0 = off
7AD3 CONSTANT BT_APHASE
7AD4 CONSTANT BT_AWALK
7AD5 CONSTANT BT_HEART   \ steps for which it is there
7AD6 CONSTANT BT_HURRY
7AD7 CONSTANT BT_SPRITE  \ 0 runs, 1 stands, 2 goes through the door, 3 is not there
7AD8 CONSTANT BT_IMAGE
7AD9 CONSTANT BT_X
7ADA CONSTANT BT_STOPPED
7ADB CONSTANT BT_DAMSEL  \ 0 none, 1 waits, 2 kisses, 3 has kissed
7ADD CONSTANT BT_DIMAGE  \ in halves
7ADE CONSTANT BT_TALK    \ of the tunnel man: FF he is not there, 0 waits, 1 greets, 2 asks, 3 some, 4 nothing, 5 all
7ADF CONSTANT BT_WAIT
7AE0 CONSTANT BT_HELD
7AE1 CONSTANT BT_WAY     \ 1 up, FF down
7AE2 CONSTANT BT_DONATE  \ 3 bytes each
7AE5 CONSTANT BT_OWED
7AE8 CONSTANT BT_COUNTED
7AEB CONSTANT BT_KIND    \ the one that is counted: 0-14 loot, 15-38 kills
7AEC CONSTANT BT_LEVEL
7AED CONSTANT BT_DIRTY   \ lines to be written: time, loot, kills, money, then 25-28
7AEE CONSTANT BT_PAGE    \ of loot, of kills: five kinds have room
7AF0 CONSTANT BT_PAGETIME
7AF2 CONSTANT BT_N       \ kinds so far, of loot, of kills
7AF4 CONSTANT BT_ICON    \ kinds that show: 5 of loot, 5 killed; FF none
7AFE CONSTANT BT_HEARTY
7B01 CONSTANT BT_NUMBER  \ 3
7B04 CONSTANT BT_HOLD    \ picture of what he holds, FF nothing
7B05 CONSTANT BT_CAPE
7B06 CONSTANT BT_PX
7B07 CONSTANT BT_PY
7B08 CONSTANT BT_S       \ 5 for BT_LIST and BT_DRAW
7B0D CONSTANT BT_COL
7B0E CONSTANT BT_DAMS_FRAME
7BA8 CONSTANT BT_LEFT    \ 39 kinds: still to be counted
7BD0 CONSTANT BT_SHOWN   \ and counted
7ADC CONSTANT TL_LEVEL   \ darkness on the screen, 0 none - 4 black
7AF1 CONSTANT TL_LAST    \ tick in which the step began
7B10 CONSTANT TL_OAM     \ for the interrupt: sprites, colours, a line
7B11 CONSTANT TL_PALGO
7B12 CONSTANT TL_ROWGO
7B13 CONSTANT TL_X
7B20 CONSTANT TL_PAL     \ as in the picture
7B40 CONSTANT TL_NOW     \ darkened
7B60 CONSTANT TL_ROW     \ a line of the picture: 32 letters, 32 ExRAM bytes
7D10 CONSTANT TL_NMI     \ up to 7D9F: a copy of the picture's hook, as its bank is not there in every NMI
7AFF CONSTANT LN_RECORD  \ its bank
7B00 CONSTANT LN_PLACE   \ high byte of its place there
7C08 CONSTANT LN_SENDS   \ copy of LN_SEND
7C40 CONSTANT LN_GETS    \ copy of LN_GET
7DA0 CONSTANT BT_BUSY    \ the interrupt makes no pictures now: before the room lives, while one is made, after the last
7DA1 CONSTANT BT_SECOND  \ the step's second picture is next
7DA2 CONSTANT BT_BEGAN   \ low byte of TICKS when this picture was begun
7DA3 CONSTANT BT_PAD     \ PAD of the room
7DA4 CONSTANT BT_KEPT    \ 12, zero page of the generator
7DB0 CONSTANT BT_HOME    \ its MOBS_HOME
7DB1 CONSTANT BT_LIVES   \ address of BT-TURNS for the hook
30 CONSTANT BT_STACK     \ the room's own data stack is below, the generator's goes from 80 to 74
DECIMAL
