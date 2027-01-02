SECTION "Console state", HRAM
column: ds 1
row: ds 1
topRow: ds 1
spriteCopy: ds 8

SECTION "Console", ROM0
VideoInit:
.wait
    ldh a, [$FF44]
    cp 144
    jr c, .wait
    xor a
    ldh [$FF40], a
    ldh [$FF4F], a
    ldh [column], a
    ldh [row], a
    ldh [topRow], a
    ldh [$FF42], a
    ldh [$FF43], a
    ld hl, Font
    ld de, $8000
.tile
    ld b, 8
.line
    ld a, [hli]
    ld [de], a
    inc de
    push bc
    push hl
    ld bc, 7
    add hl, bc
    ld a, [hl]
    pop hl
    pop bc
    ld [de], a
    inc de
    dec b
    jr nz, .line
    ld bc, 8
    add hl, bc
    ld a, h
    cp HIGH(FontEnd)
    jr nz, .tile
    ld a, 1
    ldh [$FF4F], a
    ld a, 2
    call FillMap
    xor a
    ldh [$FF4F], a
    ld a, 32
    call FillMap
    xor a
    ld hl, $FE00
    ld b, 160
.hide
    ld [hli], a
    dec b
    jr nz, .hide
    ld hl, DmaCode
    ld bc, (DmaEnd - DmaCode) << 8 | LOW(spriteCopy)
.dma
    ld a, [hli]
    ldh [c], a
    inc c
    dec b
    jr nz, .dma
    ld a, $90
    ldh [$FF68], a
    ldh [$FF6A], a
    ld hl, Shades
    ld b, 8
.colors
    ld a, [hli]
    ldh [$FF69], a
    ldh [$FF6B], a
    dec b
    jr nz, .colors
    ld a, $93
    ldh [$FF40], a
    ret
FillMap:
    ld hl, $9800
.loop
    ld [hli], a
    bit 2, h
    jr z, .loop
    ret

Shades: dw $7FFF, $0000, $4210, $0000

; Enter a fresh HBlank, or use the interior of VBlank. The caller
; has enough time for a short palette or OAM burst.
VideoWindow:
    ldh a, [$FF44]
    sub 144
    cp 9
    ret c
.mode3
    ldh a, [$FF41]
    and 3
    cp 3
    jr nz, .mode3
.hblank
    ldh a, [$FF41]
    and 3
    jr nz, .hblank
    ret

VideoByte:
    ld c, a
.wait
    ldh a, [$FF41]
    and 2               ; only in HBlank or VBlank: mode 2 can turn into 3 before the write
    jr nz, .wait
    ld a, c
    ld [hl], a
    ret
MapAddress:
    ld h, 0
    ld l, a
    REPT 5
        add hl, hl
    ENDR
    ld bc, $9800
    add hl, bc
    ret
ScreenByte:
    cp 10
    jr z, NewLine
    cp 32
    ret c
    push af
    ldh a, [row]
    call MapAddress
    ldh a, [column]
    ld c, a
    ld b, 0
    add hl, bc
    pop af
    call VideoByte
    ldh a, [column]
    inc a
    ldh [column], a
    cp 20
    ret c
NewLine:
    xor a
    ldh [column], a
    ldh a, [row]
    inc a
    and 31
    ldh [row], a
    ld b, a
    ldh a, [topRow]
    ld c, a
    ld a, b
    sub c
    and 31
    cp 18
    jr c, .clear
    inc c
    ld a, c
    and 31
    ldh [topRow], a
    rlca
    rlca
    rlca
    ldh [$FF42], a
.clear
    ldh a, [row]
    call MapAddress
    ld b, 20
.space
    ld a, 32
    call VideoByte
    inc hl
    dec b
    jr nz, .space
    ret

; ( tile x y -- ) in the 32x32 map, palette 2.
P_TILE:                    ; rows 0 to 31 are the first screen, 32 to 63 the second
    call PopDE
    ld a, e
    and 63
    call MapAddress
    push hl
    call PopTwo
    pop hl
    ld a, c
    and 31
    ld c, a
    ld b, 0
    add hl, bc
    ld a, e
    jp VideoByte

; ( rgb555 index -- ), visible BG palette 2, index 0..3.
P_COLOR:
    call PopTwo
    call VideoWindow
    ld a, c
    and 3
    add a
    or $90
    ldh [$FF68], a
    ld a, e
    ldh [$FF69], a
    ld a, d
    ldh [$FF69], a
    ret

; ( tile x y slot -- ) with raw OAM coordinates and OBJ palette 2.
P_SPRITE:
    call PopDE
    ld a, d
    or a
    jr nz, .bad
    ld a, e
    cp 40
    jr nc, .bad
    add a
    add a
    ld l, a
    ld h, HIGH(sprites)
    push hl
    call PopTwo
    push bc
    push de
    call PopDE
    ld b, e
    pop de
    ld c, e
    pop de
    pop hl
    ld [hl], e
    inc l
    ld [hl], c
    inc l
    ld [hl], b
    inc l
    ld a, [$C50E]       ; INK
    ld [hl], a
    ret
.bad
    ld a, 3
    jp Abort

; ( period -- ) NR13/NR14 11-bit frequency, fixed envelope and duty.
P_TONE:
    call PopDE
    ld a, $80
    ldh [$FF26], a
    ld a, $77
    ldh [$FF24], a
    ld a, $11
    ldh [$FF25], a
    ld a, $80
    ldh [$FF11], a
    ld a, $F2
    ldh [$FF12], a
    ld a, e
    ldh [$FF13], a
    ld a, d
    and 7
    or $80
    ldh [$FF14], a
    ret

; ( shape y -- ) the next sprite: ACROSS is its x, SLOT its number, INK its palette.
P_PART:
    call PopTwo
    ld hl, $C520            ; SLOT
    ld a, [hl]
    inc [hl]
    cp 40
    ret nc
    add a
    add a
    ld l, a
    ld h, HIGH(sprites)
    ld [hl], c
    inc l
    ld a, [$C51E]           ; ACROSS
    ld [hl], a
    inc l
    ld [hl], e
    inc l
    ld a, [$C50E]           ; INK
    ld [hl], a
    ret

; ( byte -- ) two beats of the sound link, 32 ticks of the clock each: 2 bits choose voice 1's note (left), 2 bits voice 2's (right).
P_SEND:
    call PopDE
    ld d, e
    call .chord
    swap d
.chord
    ld a, d
    rlca
    rlca
    call .note
    ld b, a
    ld a, d
    swap a
    call .note
    ld c, a
    ld hl, $C51A            ; BEAT-NOW
.wait
    ldh a, [$FF04]
    and 32
    cp [hl]
    jr nz, .wait
    xor 32
    ld [hl], a
    ld a, b
    ldh [$FF13], a
    ld a, c
    ldh [$FF18], a
    ret
.note
    and 3
    add LOW(.notes)
    ld l, a
    adc HIGH(.notes)
    sub l
    ld h, a
    ld a, [hl]
    ret
.notes
    db 224, 235, 241, 244   ; 4096, 6242, 8738 and 10923 Hz

P_PICTURE:
.outside
    ldh a, [$FF44]
    cp 144
    jr nc, .outside
.inside
    ldh a, [$FF44]
    cp 144
    jr c, .inside
    ld a, HIGH(sprites)
    jp spriteCopy

SECTION "Font", ROM0, ALIGN[8]
Font: INCBIN "build/font.chr"
FontEnd:
