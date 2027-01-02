\ Use the waking vines only while the stone picture is at the right height.
BVAR L_BODY_PICTURE  BVAR L_BODY_Y_H  BVAR VINE_RESTORE_SLOT
PRIM OLMEC_VINES -  PRIM L_WAIT_SPARE -  PRIM restore_vine_page -

: WAIT-VINES
  L_BODY_PICTURE C@ 3 = L_BODY_PICTURE C@ 3 U< L_BODY_Y_H C@ 1 = AND OR 0= IF
    L_WAIT_SPARE EXIT
  THEN
  255 VINE_RESTORE_SLOT C!
  OLMEC_VINES L_WAIT_SPARE
  VINE_RESTORE_SLOT C@ C>S 0< 0= IF restore_vine_page THEN ;

\ Build the overlay and arm it only when its tile program is ready.
PRIM begin_body -T  PRIM prepare_body -T  PRIM arm_body -

: BODY-PICTURE
  begin_body IF prepare_body IF arm_body THEN THEN ;

\ The whole-page copy starts at KIND in both RAM banks.
WVAR PTR  BVAR PTR_H  WVAR DEST  BVAR DEST_H
: MIRROR-POINTERS
  0 PTR C! 0 DEST C! $60 PTR_H C! $A0 DEST_H C! ;

\ Mirror the queued cell's KIND and LOOK to the tall map.
PRIM copy_cell -

: SYNC-CELL
  PTR C@ DEST C!
  PTR_H C@ $C0 XOR DEST_H C!
  copy_cell
  $0910 PTR +!
  PTR C@ DEST C!  PTR_H C@ $C0 XOR DEST_H C!
  PTR_H C@ $70 U< 0= IF $037C PTR +! THEN
  copy_cell ;
