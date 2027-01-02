SECTION "Transport state", HRAM
inFull: ds 1
inByte: ds 1
outFull: ds 1
outByte: ds 1
linkState: ds 1
linkFlags: ds 1
padPhase: ds 1
padLow: ds 1
padSeq: ds 1
padDirty: ds 1

SECTION "Transport", ROM0
TransportInit:
    xor a
    ld hl, inFull
    ld b, padDirty - inFull + 1
.clear
    ld [hli], a
    dec b
    jr nz, .clear
IF PAD_DRIVER
    jp Publish
ELSE
    jp LinkArm
ENDC

P_KEYQ:
    call Service
    ldh a, [inFull]
    and a
    ld de, 0
    jp z, PushDE
    dec de
    jp PushDE

P_KEY:
    call Service
    ldh a, [inFull]
    and a
    jr z, P_KEY
    xor a
    ldh [inFull], a
    ldh a, [inByte]
    ld e, a
    ld d, 0
    jp PushDE

P_EMIT:
    call PopDE
    push de
    ld a, e
    call ScreenByte
    pop de
    jr QueueByte
P_EMITBYTE:
    call PopDE
QueueByte:
    push de
.wait
    call Service
    ldh a, [outFull]
    and a
    jr nz, .wait
    pop de
    ld a, e
    ldh [outByte], a
    ld a, 1
    ldh [outFull], a
IF PAD_DRIVER
    ldh [padDirty], a
ENDC
    ret

; D-pad sampled before and after the action group, then require
; two matching complete observations. Selection settling uses two reads.
SamplePad:
.again
    call ReadPad
    jr c, .again
    ld b, a
    call ReadPad
    jr c, .again
    cp b
    jr nz, .again
    ret
ReadPad:
    ld a, $20
    ldh [$FF00], a
    ldh a, [$FF00]
    ldh a, [$FF00]
    and 15
    ld c, a
    ld a, $10
    ldh [$FF00], a
    ldh a, [$FF00]
    ldh a, [$FF00]
    cpl
    and 15
    swap a
    ld d, a
    ld a, $20
    ldh [$FF00], a
    ldh a, [$FF00]
    ldh a, [$FF00]
    and 15
    sub c
    jr nz, .changed
    ld a, c
    xor 15
    or d
    ret
.changed
    scf
    ret
P_PAD:
    call SamplePad
    ld e, a
    ld d, 0
    jp PushDE

IF PAD_DRIVER
Service:
    call SamplePad
    ld b, a
    and 15
    cp 1
    jr z, .low
    cp 2
    jr z, .high
    cp 8
    jr z, .ack
    ; Up and neutral can repeat without changing either stream.
    jr .flush
.low
    ldh a, [padPhase]
    cp 1
    jr z, .flush
    ldh a, [inFull]
    and a
    jr nz, .flush
    ld a, b
    swap a
    and 15
    ldh [padLow], a
    ld a, 1
    jr .phase
.high
    ldh a, [padPhase]
    cp 1
    jr nz, .flush
    ld a, b
    and $F0
    ld b, a
    ldh a, [padLow]
    or b
    ldh [inByte], a
    ld a, 1
    ldh [inFull], a
    ld a, 2
.phase
    ldh [padPhase], a
    jr .dirty
.ack
    ldh a, [outFull]
    and a
    jr z, .flush
    ld a, b
    swap a
    and 15
    ld b, a
    ldh a, [padSeq]
    cp b
    jr nz, .flush
    inc a
    and 15
    ldh [padSeq], a
    xor a
    ldh [outFull], a
.dirty
    ld a, 1
    ldh [padDirty], a
.flush
    ldh a, [padDirty]
    and a
    ret z
Publish:
    call VideoWindow
    ; Invalidate first and commit last. Only a committed frame is readable.
    ld a, $82
    ldh [$FF68], a
    xor a
    ldh [$FF69], a
    ldh a, [padPhase]
    ldh [$FF69], a
    ld b, a
    ldh a, [padSeq]
    ldh [$FF69], a
    xor b
    ld b, a
    ldh a, [outFull]
    ldh [$FF69], a
    xor b
    ld b, a
    ld a, $8A
    ldh [$FF6A], a
    ldh a, [outByte]
    ldh [$FF6B], a
    xor b
    ld b, a
    xor a
    ldh [$FF6B], a
    ldh [$FF6B], a
    ld a, b
    xor $A5
    ldh [$FF6B], a
    ld a, 2
    ldh [$FF68], a
    ld a, $A5
    ldh [$FF69], a
    xor a
    ldh [padDirty], a
    ret
ELSE
; Two CGB fast internal-clock transfers: exchange flags, then exchange payloads.
Service:
    ldh a, [$FF02]
    bit 7, a
    ret nz
    ldh a, [linkState]
    and a
    jr nz, .payload
    ldh a, [$FF01]
    and 1
    ld b, a
    ldh a, [linkFlags]
    and 1
    and b
    ld b, a
    ldh a, [linkFlags]
    and 2
    or b
    ldh [linkFlags], a
    ld a, 1
    ldh [linkState], a
    ldh a, [outByte]
    jr LinkStart
.payload
    ldh a, [linkFlags]
    bit 0, a
    jr z, .out
    ldh a, [$FF01]
    ldh [inByte], a
    ld a, 1
    ldh [inFull], a
.out
    ldh a, [linkFlags]
    bit 1, a
    jr z, LinkArm
    xor a
    ldh [outFull], a
LinkArm:
    xor a
    ldh [linkState], a
    ldh a, [outFull]
    add a
    ld b, a
    ldh a, [inFull]
    xor 1
    or b
    ldh [linkFlags], a
LinkStart:
    ldh [$FF01], a
    ld a, $83
    ldh [$FF02], a
    ret
ENDC
