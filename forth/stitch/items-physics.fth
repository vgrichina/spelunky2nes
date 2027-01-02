\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.

\ Signed 8.8 velocities and whole-pixel deltas used by item motion.
WVAR ITEM_VX  WVAR ITEM_VY
: REVERSE-X  ITEM_VX @ NEGATE ITEM_VX ! ;
: REVERSE-Y  ITEM_VY @ NEGATE ITEM_VY ! ;

PAIR SLOT-VX OVXL OVXH  PAIR SLOT-VY OVYL OVYH
: READ-VELOCITY  SLOT-VX @ ITEM_VX !  SLOT-VY @ ITEM_VY ! ;
: WRITE-VELOCITY  ITEM_VX @ SLOT-VX !  ITEM_VY @ SLOT-VY ! ;

WVAR ITEM_GRAVITY  WVAR ITEM_MAX_FALL
: FALL-VELOCITY
  ITEM_VY @ ITEM_GRAVITY @ + ITEM_VY !
  ITEM_VY @ 0< 0= IF
    ITEM_VY @ ITEM_MAX_FALL @ U< 0= IF ITEM_MAX_FALL @ ITEM_VY ! THEN
  THEN ;
