\ Front-end state in the halted game map, with initializers.
HEX
6020 CONSTANT FR_MENU       \ selected camp menu row, 0..1
6021 CONSTANT FR_AREA       \ caller supplies report index, 0..3
6022 CONSTANT FR_STATS      \ four u32: elapsed time, finds, hits, total
6032 CONSTANT FR_WALLET     \ three u16 resource balances
6038 CONSTANT FR_RESOURCE   \ resource index 0..2, supplied by caller
6039 CONSTANT FR_COST       \ u16 requested cumulative contribution
603B CONSTANT FR_ACCESS     \ four u16 contribution counters
6043 CONSTANT FR_DIRTY      \ persistent data changed
6044 CONSTANT FR_STAGE      \ report field being counted, 4 = done
6045 CONSTANT FR_TARGET     \ u32
6049 CONSTANT FR_SHOWN      \ u32
604D CONSTANT FR_INCREMENT  \ u32
6051 CONSTANT FR_RECORD_I
6052 CONSTANT FR_RECORDS    \ 5 x 8 bytes: initials[3], reserved, u32 score
607A CONSTANT FR_AMOUNT     \ u16 transfer scratch
607D CONSTANT FR_FINISHED
607E CONSTANT FR_NV_ACTIVE  \ 0 or 128, FF if neither record is valid
607F CONSTANT FR_NV_GEN     \ u16 generation
6081 CONSTANT FR_CRC        \ u16 CRC scratch
6083 CONSTANT FR_NV_CANDIDATE
6084 CONSTANT FR_NV_END
6085 CONSTANT FR_LIFETIME   \ four u32 counters
6095 CONSTANT FR_NAME       \ three initials, caller supplied
6098 CONSTANT FR_RANK
6099 CONSTANT FR_NV_TARGET
0200 CONSTANT FR_NV_COPIES  \ existing CPU OAM page; screen has sprites disabled
HIDE
CODE FR_VALUE_ZERO
  lda #0
  .rep 4
  sta FR_VALUE+I
  .end
  rts
END-CODE
CODE FR_CLEAR_RECORDS
  ldx #39
  lda #0
clear: sta FR_RECORDS,x
  dex
  bpl clear
  ldx #0
record: lda #'-'
  sta FR_RECORDS,x
  sta FR_RECORDS+1,x
  sta FR_RECORDS+2,x
  txa
  clc
  adc #8
  tax
  cpx #40
  bcc record
  rts
END-CODE
SHOW
DECIMAL
