\ A new level has no liquid flags or suspended body search.
BVAR ABODY  BVAR MP
: RESET-LIQUID  0 AWET C!  0 ASWIM C! ;
: RESET-SCAN  ABODY C@ 1- ABODY C!  0 MP C!  0 MT C! ;
