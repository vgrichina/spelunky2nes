\ Open the door when the actor dies and publish the changed map.
BVAR CR
PRIM OLKIND A-  PRIM OLSHOW A-  PRIM OLMAPNEW -
PRIM OLSOUND A-  PRIM draw_exit_support -  PRIM impact_changed -

: OPEN-DOOR
  OPEN-EXIT
  OLK_EXIT OLKIND  OLL_EXIT OLSHOW
  CR C@ 1+ CR C!
  draw_exit_support ;

: FINISH-DOOR  OLMAPNEW 33 OLSOUND ;

: APPLY-SLAMS
  OLSLAMS C@ 0= IF EXIT THEN
  CRASH
  OLCUT C@ IF OLMAPNEW impact_changed THEN ;
