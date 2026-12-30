\ gen-cells.fth: the cells of the mines, three planes 42 wide. Levels 5-15 have their own, gen-areas.fth: the same words.
\ RAM, all of it free again afterwards: 6600-664F room, 6650-66B5 stand-in rows, 66B6-66B8 in the unused end of the KIND
\ plane; 74CC-7A5F a third plane of marks, where the live objects will be.
FAST-WORDS ../forth/gen-words.fth
HEX
6000 CONSTANT KPLANE
6910 CONSTANT LPLANE
74CC CONSTANT MPLANE  \ marks: 1 too near to a door or the idol, 2 a giant spider's right half, 4 a gem inside
7220 CONSTANT GLIST
PN CONSTANT LETTER    \ of the template
7A60 CONSTANT LISTEND
2B CONSTANT THINGCOLS \ one block outside has inhabitants too, until SIFT
6600 CONSTANT BUF     \ template of a room
6650 CONSTANT FAKE
66B6 CONSTANT HROWS   \ rows of the level, for PUTAT
66B6 CONSTANT BOTTOM  \ gems are in all rows
DECIMAL
\ KB, LB, MB point 85 bytes before the current cell
85 CONSTANT SELF    84 CONSTANT LEFT    86 CONSTANT RIGHT
43 CONSTANT ABV     42 CONSTANT ABVL    44 CONSTANT ABVR    1 CONSTANT ABV2
127 CONSTANT BLW    128 CONSTANT BLWR   169 CONSTANT BLW2   170 CONSTANT BLW2R
33 CONSTANT ROWSTEP   \ from the last cell of a row of a room to the first of the next

CODE AIM \ point at COL, ROW
  lda ROW
  sta $5205
  lda #42
  sta $5206
  clc
  lda $5205
  adc COL
  tay
  lda $5206
  adc #0
  sta T
  clc
  tya
  adc #<KPLANE-85
  sta KB
  lda T
  adc #>KPLANE-85
  sta KB+1
  clc
  tya
  adc #<LPLANE-85
  sta LB
  lda T
  adc #>LPLANE-85
  sta LB+1
  clc
  tya
  adc #<MPLANE-85
  sta MB
  lda T
  adc #>MPLANE-85
  sta MB+1
  rts
END-CODE
CODE SHIFT \ A = 0-255 cells ahead
  tay
  clc
  adc KB
  sta KB
  bcc a1
  inc KB+1
a1: tya
  clc
  adc LB
  sta LB
  bcc a2
  inc LB+1
a2: tya
  clc
  adc MB
  sta MB
  bcc a3
  inc MB+1
a3: rts
END-CODE
CODE STEP \ one cell to the right
  inc COL
  inc KB
  bne a1
  inc KB+1
a1: inc LB
  bne a2
  inc LB+1
a2: inc MB
  bne a3
  inc MB+1
a3: rts
END-CODE
CODE DOWN
  inc ROW
  lda #42
  jmp SHIFT
END-CODE
CODE UP
  dec ROW
  jmp AIM
END-CODE

CODE SOLIDPUT \ A = kind, P0 = look
  ldy #SELF
  sta (KB),y
  lda P0
  sta (LB),y
  rts
END-CODE
CODE SOFTPUT \ A = kind, P0 = look: only where nothing is yet
  sta TK
  ldy #SELF
  lda (KB),y
  bne out
  lda TK
  jmp SOLIDPUT
out: rts
END-CODE
CODE BREAKS \ zero flag: the solid block here is one that nothing breaks
  ldy #SELF
  lda (KB),y
  eor #K_border
  rts
END-CODE
