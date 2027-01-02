DECIMAL
CODE IG_CREATURE_FIND_PROJECTILE \ A=source type, Y=0 or iterator; MP0..MP5 box
  sta H_GEAR_TMP
loop: jsr CREATURE_FIND
  bcc done
  lda OTYPE,x
  cmp #IT_DAMSEL
  bne hit
  lda OXF,x              \ MSTAT for creatures
  cmp #99
  bne hit
  lda H_GEAR_TMP
  cmp #IT_JAR
  beq hit
  cmp #IT_SKULL
  bne loop
hit: sec
done: rts
END-CODE
