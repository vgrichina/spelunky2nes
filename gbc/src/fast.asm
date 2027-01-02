; Words that core.fth has in Forth, in SM83 for speed. Same results.
P_XOR:
    call PopTwo
    ld a, e
    xor c
    ld e, a
    ld a, d
    xor b
    ld d, a
    jp PushDE
P_LESS:                 ; ( a b -- f ) signed
    call PopTwo
    ld a, d
    xor $80
    ld d, a
    ld a, b
    xor $80
    ld b, a
    ld a, e
    sub c
    ld a, d
    sbc b
    sbc a               ; FF if a < b
    ld e, a
    ld d, a
    jp PushDE
P_INC:
    call PopDE
    inc de
    jp PushDE
P_DEC:
    call PopDE
    dec de
    jp PushDE
P_ZERO:
    call PopDE
    ld a, d
    or e
    ld de, 0
    jp nz, PushDE
    dec de
    jp PushDE
P_ADDTO:                ; ( n a -- )
    call PopTwo
    ld a, [bc]
    add e
    ld [bc], a
    inc bc
    ld a, [bc]
    adc d
    ld [bc], a
    ret
DmaCode:                ; runs in HRAM: the ROM is out of reach while sprites are copied
    ldh [$FF46], a
    ld a, 40
.w  dec a
    jr nz, .w
    ret
DmaEnd:
