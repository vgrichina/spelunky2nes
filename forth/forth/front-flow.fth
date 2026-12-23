\ Generic front-end flow, entirely in bank 80. Frames are polled while halted.
HEX
HIDE
CODE FR_CAMP_MARK
  lda #32
  sta FR_TEXT
  lda FR_MENU
  eor #1
  jsr FR_TEXT_FIELD
  lda #'>'
  sta FR_TEXT
  lda FR_MENU
  jmp FR_TEXT_FIELD
END-CODE
CODE FR_CAMP
  lda #1
  jsr FR_LOAD
  lda #0
  sta FR_MENU
  jmp FR_CAMP_MARK
END-CODE
CODE FR_RECORD_SCREEN
  lda #2
  jsr FR_LOAD
  lda #0
  sta FR_RECORD_I
loop: lda FR_RECORD_I
  asl a
  asl a
  asl a
  tax
  .rep 3
  lda FR_RECORDS+I,x
  sta FR_TEXT+I
  .end
  lda FR_RECORD_I
  asl a
  jsr FR_TEXT_FIELD
  lda FR_RECORD_I
  asl a
  asl a
  asl a
  tax
  .rep 4
  lda FR_RECORDS+4+I,x
  sta FR_VALUE+I
  .end
  lda FR_RECORD_I
  asl a
  ora #1
  jsr FR_NUMBER_FIELD
  inc FR_RECORD_I
  lda FR_RECORD_I
  cmp #5
  bcc loop
  lda #0
  sta FR_RECORD_I
stats: lda FR_RECORD_I
  asl a
  asl a
  tax
  .rep 4
  lda FR_LIFETIME+I,x
  sta FR_VALUE+I
  .end
  lda FR_RECORD_I
  clc
  adc #10
  jsr FR_NUMBER_FIELD
  inc FR_RECORD_I
  lda FR_RECORD_I
  cmp #4
  bcc stats
  sec
  rts
END-CODE
CODE FR_COUNTER_PREP
  lda FR_STAGE
  asl a
  asl a
  tax
  .rep 4
  lda FR_STATS+I,x
  sta FR_TARGET+I
  sta FR_INCREMENT+I
  .end
  ldx #4
shift: lsr FR_INCREMENT+3
  ror FR_INCREMENT+2
  ror FR_INCREMENT+1
  ror FR_INCREMENT
  dex
  bne shift
  inc FR_INCREMENT
  bne clear
  inc FR_INCREMENT+1
  bne clear
  inc FR_INCREMENT+2
  bne clear
  inc FR_INCREMENT+3
clear: lda #0
  .rep 4
  sta FR_SHOWN+I
  .end
  rts
END-CODE
CODE FR_DRAW_COUNTER
  .rep 4
  lda FR_SHOWN+I
  sta FR_VALUE+I
  .end
  lda FR_STAGE
  jmp FR_NUMBER_FIELD
END-CODE
CODE FR_REPORT_COUNTER \ at most 16 additions per field, exact saturation
  lda #0
  sta FR_FINISHED
  clc
  .rep 4
  lda FR_SHOWN+I
  adc FR_INCREMENT+I
  sta FR_SHOWN+I
  .end
  bcs capped
  ldx #3
compare: lda FR_SHOWN,x
  cmp FR_TARGET,x
  bcc draw
  bne capped
  dex
  bpl compare
capped:
  .rep 4
  lda FR_TARGET+I
  sta FR_SHOWN+I
  .end
  inc FR_FINISHED
draw: jsr FR_DRAW_COUNTER
  lda FR_FINISHED
  beq done
  inc FR_STAGE
  lda FR_STAGE
  cmp #4
  bcs done
  jsr FR_COUNTER_PREP
done: rts
END-CODE
CODE FR_REPORT_SKIP
  lda #0
  sta FR_STAGE
loop: lda FR_STAGE
  asl a
  asl a
  tax
  .rep 4
  lda FR_STATS+I,x
  sta FR_VALUE+I
  .end
  lda FR_STAGE
  jsr FR_NUMBER_FIELD
  inc FR_STAGE
  lda FR_STAGE
  cmp #4
  bcc loop
  rts
END-CODE
CODE FR_RESOURCE_FIELDS
  jsr FR_VALUE_ZERO
  lda FR_RESOURCE
  asl a
  tax
  lda FR_WALLET,x
  sta FR_VALUE
  lda FR_WALLET+1,x
  sta FR_VALUE+1
  lda #4
  jsr FR_NUMBER_FIELD
  jsr FR_VALUE_ZERO
  lda FR_AREA
  asl a
  tax
  lda FR_ACCESS,x
  sta FR_VALUE
  lda FR_ACCESS+1,x
  sta FR_VALUE+1
  lda #5
  jmp FR_NUMBER_FIELD
END-CODE
CODE FR_DONATE \ contribute up to remaining cost; never overdraw or overflow
  lda FR_AREA
  asl a
  tay
  sec
  lda FR_COST
  sbc FR_ACCESS,y
  sta FR_AMOUNT
  lda FR_COST+1
  sbc FR_ACCESS+1,y
  sta FR_AMOUNT+1
  bcc done
  ora FR_AMOUNT
  beq done
  lda FR_RESOURCE
  asl a
  tax
  lda FR_WALLET+1,x
  cmp FR_AMOUNT+1
  bcc funds
  bne transfer
  lda FR_WALLET,x
  cmp FR_AMOUNT
  bcs transfer
funds: lda FR_WALLET,x
  sta FR_AMOUNT
  lda FR_WALLET+1,x
  sta FR_AMOUNT+1
  ora FR_AMOUNT
  beq done
transfer: sec
  lda FR_WALLET,x
  sbc FR_AMOUNT
  sta FR_WALLET,x
  lda FR_WALLET+1,x
  sbc FR_AMOUNT+1
  sta FR_WALLET+1,x
  clc
  lda FR_ACCESS,y
  adc FR_AMOUNT
  sta FR_ACCESS,y
  lda FR_ACCESS+1,y
  adc FR_AMOUNT+1
  sta FR_ACCESS+1,y
  lda #1
  sta FR_DIRTY
  jsr FR_NV_SAVE
  jsr FR_RESOURCE_FIELDS
done: rts
END-CODE
CODE FR_REPORT_SCREEN
  lda FR_AREA
  clc
  adc #3
  jsr FR_LOAD
  lda #0
  sta FR_STAGE
zero: jsr FR_VALUE_ZERO
  lda FR_STAGE
  jsr FR_NUMBER_FIELD
  inc FR_STAGE
  lda FR_STAGE
  cmp #4
  bcc zero
  lda #0
  sta FR_STAGE
  jsr FR_COUNTER_PREP
  jmp FR_RESOURCE_FIELDS
END-CODE
CODE FR_LOSS_SCREEN
  lda #7
  jsr FR_LOAD
  .rep 4
  lda FR_STATS+12+I
  sta FR_VALUE+I
  .end
  lda #0
  jmp FR_NUMBER_FIELD
END-CODE
CODE FR_BEGIN \ A = 0 boot, 1 camp, 2 report, 3 run ended, 4 ending
  cmp #5
  bcs invalid
  cmp #2
  bne ready
  lda FR_AREA
  cmp #4
  bcs invalid
  lda FR_RESOURCE
  cmp #3
  bcs invalid
  lda #2
ready: pha
  sei
  lda #0
  sta $2000
  sta $5204
  lda #1
  sta FR_MODE
  lda #0
  sta FR_EVENT
  sta FR_PAD
  sta FR_EDGE
  jsr FR_SAMPLE_PAD
  lda #3
  sta FR_MUSIC_CUE
  jsr FR_NV_LOAD
  pla
  cmp #1
  beq camp
  cmp #2
  beq report
  cmp #3
  beq loss
  cmp #4
  beq ending
  lda #0
  jmp FR_LOAD
camp: jmp FR_CAMP
report: jmp FR_REPORT_SCREEN
loss: jmp FR_LOSS_SCREEN
ending: jmp FR_END_START
invalid: clc
  rts
END-CODE
CODE FR_TICK \ A = 0 still in front end, 1 start run, 2 continue run, 3 ending done
  lda FR_EVENT
  bne done
  jsr FR_WAIT
  jsr FR_SAMPLE_PAD
  lda FR_SCREEN
  beq welcome
  cmp #1
  beq camp
  cmp #2
  beq records
  cmp #7
  beq loss
  bcc report
  jsr FR_END_TICK
  jmp done
welcome: lda FR_EDGE
  and #$90
  beq done
  jsr FR_CAMP
  jmp done
camp: lda FR_EDGE
  and #12
  cmp #12
  beq choose
  and #12
  beq choose
  lda FR_MENU
  eor #1
  sta FR_MENU
  jsr FR_CAMP_MARK
choose: lda FR_EDGE
  and #$90
  beq done
  lda FR_MENU
  bne scores
  lda #1
  sta FR_EVENT
  bne done
scores: jsr FR_RECORD_SCREEN
  jmp done
records: lda FR_EDGE
  and #$50
  beq done
  jsr FR_CAMP
  jmp done
report: lda FR_STAGE
  cmp #4
  bcs reportdone
  lda FR_EDGE
  and #$C0
  beq count
  jsr FR_REPORT_SKIP
  jmp done
count: jsr FR_REPORT_COUNTER
  jmp done
reportdone: lda FR_EDGE
  and #$20
  beq onward
  jsr FR_DONATE
onward: lda FR_EDGE
  and #$90
  beq done
  lda #2
  sta FR_EVENT
  bne done
loss: lda FR_EDGE
  and #$90
  beq done
  jsr FR_CAMP
done: lda FR_EVENT
  rts
END-CODE
SHOW
DECIMAL
