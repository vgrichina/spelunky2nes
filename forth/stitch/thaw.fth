\ A caveman comes out of the ice, stunned: X is his slot, its other fields are 0. area-cold.fth
BFIELD OHP  BFIELD OSTATUS
: THAWS
  MT_CAVEMAN OTYPE C!  $0A OFL C!  3 OHP C!  1 OFACE C!
  2 OSTATUS C!  2 OVXH C!  128 OVXL C!           \ 2.5 to the right
  $FF OSOURCE C!
  98 STATUS C!  200 TIMER C! ;
