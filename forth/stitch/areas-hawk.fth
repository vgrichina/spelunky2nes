\ A hawkman thrown off Olmec.
INLINE HIGH-NIBBLE A-A
NES: lsr a | lsr a | lsr a | lsr a
GBC: -
INLINE SET-RECORD-BITS AB-
NES: tay | lda AR2,y | ora @2 | sta AR2,y
GBC: -
: RISES
  APIC C@ HIGH-NIBBLE 8 SET-RECORD-BITS
  44 TIMER C!  98 STATUS C!  1 LIVES C!
  0 OVXL C! 0 OVYL C! 253 OVXH C! 251 OVYH C! ;
