DECIMAL
CODE IG-QUEUE-INIT
  stx IG_TMP
  .fast EMPTY-DEBRIS rare-items-events.fth lda #<THINGS
  sta H_PTR
  lda #>THINGS
  sta H_PTR+1
  ldx #159
  ldy #0
loop: lda (H_PTR),y
  beq found
  lda H_PTR
  clc
  adc #4
  sta H_PTR
  bcc next
  inc H_PTR+1
next: dex
  cpx #255
  bne loop
  beq done
found: txa
  lsr a
  sta IG_QUEUE_LIMIT
 done: ldx IG_TMP
  rts
END-CODE
CODE IG_ALTAR_OFF \ see item-altar.fth. What Kali has given and punished stays
  .fast ALTAR-OFF items-init.fth rts
END-CODE
CODE IG_FRESH \ what a level starts with
  .fast FRESH-ITEMS items-init.fth lda #0
  rts
END-CODE
CODE IG_FRESH_VIEW \ the picture and the map as they are now, the area is set after this
  .fast FRESH-VIEW items-init.fth rts
END-CODE
: IG-INIT IG_ALTAR_OFF SHOP-INIT IG_FRESH IG-QUEUE-INIT IG_FRESH_VIEW IG_KNOW_BLOCKS IG_ADOPT ;
