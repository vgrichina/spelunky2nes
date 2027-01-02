; A small, fast VM for the SM83. BC is the instruction pointer, SP the return stack (C200 to C3FF).
; The data stack is a page at C100, low byte first; dataSP is the low byte of its next free place.
; A cell below 256 is an opcode, else the address of a word. An opcode 5 (NATIVE) body is machine code ending in RET.
; For speed nothing is checked here: the Mac compiles what runs.
SECTION "Picture begins", ROM0[$40]
    push af
    push hl
    ld hl, $C522           ; PICTURES-SEEN in forth/live.fth
    inc [hl]
    jr PictureSeen
SECTION "Picture begins, the rest", ROM0[$68]
PictureSeen:
    pop hl
    pop af
    reti

SECTION "Entry", ROM0[$100]
    nop
    jp Boot
    ds $150 - @, 0

SECTION "State", HRAM
dataSP: ds 1
fault: ds 1

DEF SYS EQU $C000
DEF dataStack EQU $C100
DEF sprites EQU $C700      ; PICTURE copies them to the screen chip
DEF lineBuffer EQU $C800

SECTION "VM", ROM0
Boot:
    di
    ld sp, $C400
    ld a, $30
    ldh [$FF00], a
    ld a, 1
    ld [$2000], a          ; the cartridge's second half is its bank 1: flashing can leave another one there
    ldh a, [$FF4D]
    bit 7, a               ; flashing can leave the chip at full speed already, and this switch goes both ways
    jr nz, .fast
    ld a, 1
    ldh [$FF4D], a
    stop
.fast
    xor a
    ld [$3000], a
    xor a
    ld hl, $C000
.clear
    ld [hli], a
    bit 5, h
    jr z, .clear
    ld hl, TableImage       ; the game's words stay in the ROM; the table says where each one is
    ld de, TableStart
    ld bc, TableEnd - TableStart
.game
    ld a, [hli]
    ld [de], a
    inc de
    dec bc
    ld a, b
    or c
    jr nz, .game
    call VideoInit
    call TransportInit
    xor a
    ldh [$FF0F], a
    inc a
    ldh [$FFFF], a         ; only the interrupt that counts pictures
    ei
    ld hl, Word_BOOT_rom
    jr Reset
Abort:
    ldh [fault], a
    ld hl, Word_RECOVER_rom
Reset:
    ld sp, $C400
    xor a
    ldh [dataSP], a
    ld b, h
    ld c, l
    jr Next

Through:                   ; HL is a word's place in the table: its address, and its RAM bank or 0
    ld a, [hli]
    ld c, a
    ld a, [hli]
    ld b, a
    ld a, [hl]
    and a
    jr z, Next
    ld e, a
    ldh a, [$FF70]
    push af                ; the bank to come back to
    ld hl, BankBackCell
    push hl
    ld a, e
    ldh [$FF70], a
    jr Next
CallWord:
    push bc
    bit 7, h               ; the system's words are in the ROM, the table of the game's words is in RAM
    jr nz, Through
    ld b, h
    ld c, l
Next:
    ld a, [bc]
    inc bc
    ld l, a
    ld a, [bc]
    inc bc
    ld h, a
Dispatch:
    ld a, h
    and a
    jr nz, CallWord
    ld a, l
    add a
    ld l, a
    ld h, HIGH(Opcodes)
    ld a, [hli]
    ld h, [hl]
    ld l, a
    jp hl

MACRO top                  ; HL behind the top cell
    ldh a, [dataSP]
    ld l, a
    ld h, HIGH(dataStack)
ENDM
MACRO pop_de               ; DE = the top cell, taken off; HL behind the next one
    top
    dec l
    ld d, [hl]
    dec l
    ld e, [hl]
    ld a, l
    ldh [dataSP], a
ENDM
MACRO push_de_next
    top
    ld [hl], e
    inc l
    ld [hl], d
    inc l
    ld a, l
    ldh [dataSP], a
    jp Next
ENDM

BankBackCell: dw 24
BankBack:
    pop af
    ldh [$FF70], a
Exit:
    pop bc
    jr Next
Lit:
    top
    ld a, [bc]
    inc bc
    ld [hli], a
    ld a, [bc]
    inc bc
    ld [hli], a
    ld a, l
    ldh [dataSP], a
    jr Next
ZeroBranch:
    pop_de
    ld a, d
    or e
    jr z, Branch
    inc bc
    inc bc
    jp Next
Branch:
    ld a, [bc]
    inc bc
    ld l, a
    ld a, [bc]
    inc bc
    ld h, a
    add hl, bc
    ld b, h
    ld c, l
    jp Next
Execute:
    pop_de
    ld h, d
    ld l, e
    jr Dispatch
Native:                    ; BC is the address of the code; the caller's is on the stack
    ld hl, .back
    push hl
    push bc
    ret
.back
    pop bc
    jp Next
Dup:
    top
    dec l
    ld d, [hl]
    dec l
    ld e, [hl]
    inc l
    inc l
    ld [hl], e
    inc l
    ld [hl], d
    inc l
    ld a, l
    ldh [dataSP], a
    jp Next
Drop:
    ldh a, [dataSP]
    sub 2
    ldh [dataSP], a
    jp Next
OpSwap:
    top
    dec l
    ld d, [hl]
    dec l
    ld e, [hl]
    dec l
    ld a, [hl]
    ld [hl], d
    inc l
    inc l
    ld [hl], a
    dec l
    dec l
    dec l
    ld a, [hl]
    ld [hl], e
    inc l
    inc l
    ld [hl], a
    jp Next
Over:
    ldh a, [dataSP]
    sub 4
    ld l, a
    ld h, HIGH(dataStack)
    ld a, [hli]
    ld e, a
    ld d, [hl]
    push_de_next
ToR:
    pop_de
    push de
    jp Next
FromR:
    pop de
    push_de_next
FetchR:
    pop de
    push de
    push_de_next

MACRO in_place             ; second cell op top cell
    pop_de
    dec l
    dec l
    ld a, [hl]
    \1 e
    ld [hli], a
    ld a, [hl]
    \2 d
    ld [hl], a
    jp Next
ENDM
Plus:
    in_place add, adc
Minus:
    in_place sub, sbc
OpAnd:
    in_place and, and
OpOr:
    in_place or, or
Equal:
    pop_de
    dec l
    ld a, [hl]
    xor d
    ld d, a
    dec l
    ld a, [hl]
    xor e
    or d
    jr nz, False
True:
    ld a, $FF
    ld [hli], a
    ld [hl], a
    jp Next
False:
    xor a
    ld [hli], a
    ld [hl], a
    jp Next
UnsignedLess:
    pop_de
    dec l
    dec l
    ld a, [hli]
    sub e
    ld a, [hld]
    sbc d
    jr c, True
    jr False

Fetch:
    top
    dec l
    ld d, [hl]
    dec l
    ld e, [hl]
    ld a, [de]
    ld [hli], a
    inc de
    ld a, [de]
    ld [hl], a
    jp Next
FetchByte:
    top
    dec l
    ld d, [hl]
    dec l
    ld e, [hl]
    ld a, [de]
    ld [hli], a
    ld [hl], 0
    jp Next
Store:
    pop_de
    dec l
    dec l
    ld a, l
    ldh [dataSP], a
    ld a, [hli]
    ld [de], a
    inc de
    ld a, [hl]
    ld [de], a
    jp Next
StoreByte:
    pop_de
    dec l
    dec l
    ld a, l
    ldh [dataSP], a
    ld a, [hl]
    ld [de], a
    jp Next

; For machine code words.
PushDE:
    top
    ld [hl], e
    inc l
    ld [hl], d
    inc l
    ld a, l
    ldh [dataSP], a
    ret
PopDE:
    pop_de
    ret
PopTwo:
    call PopDE
    ld b, d
    ld c, e
    jr PopDE

Multiply:
    push bc
    call PopTwo
    ld hl, 0
    ld a, 16
.loop
    bit 0, e
    jr z, .shift
    add hl, bc
    jr .rotate
.shift
    and a
.rotate
    rr h
    rr l
    rr d
    rr e
    dec a
    jr nz, .loop
    push hl
    call PushDE
    pop de
    pop bc
    push_de_next

StackEmpty:
    ld a, 1
    jp Abort
BadXT:
    ld a, 3
    jp Abort

SECTION "Opcodes", ROM0, ALIGN[8]
Opcodes:
    dw Exit, Lit, Branch, ZeroBranch, Execute, Native
    dw Dup, Drop, OpSwap, Over, ToR, FromR, FetchR
    dw Plus, Minus, Multiply, OpAnd, OpOr, Equal, UnsignedLess
    dw Fetch, Store, FetchByte, StoreByte, BankBack

INCLUDE "src/console.asm"
INCLUDE "src/transport.asm"
SECTION "Fast words", ROM0
INCLUDE "src/fast.asm"
INCLUDE "build/forth.inc"

SECTION "Console primitives", ROM0
P_DEPTH:
    ldh a, [dataSP]
    srl a
    ld e, a
    ld d, 0
    jp PushDE
P_PICK:
    call PopDE
    ld a, d
    and a
    jp nz, StackEmpty
    ld a, e
    add a
    jp c, StackEmpty
    ld e, a
    ldh a, [dataSP]
    sub 2
    jp c, StackEmpty
    sub e
    jp c, StackEmpty
    ld l, a
    ld h, HIGH(dataStack)
    ld e, [hl]
    inc l
    ld d, [hl]
    jp PushDE
P_FAIL:
    call PopDE
    ld a, e
    jp Abort
P_BADCONTROL:
    ld a, 5
    jp Abort
P_NOROOM:
    ld a, 6
    jp Abort

; Unsigned restoring division. Shift numerator into remainder one bit at a time.
P_DIVIDE:
    call PopTwo
    ld a, b
    or c
    jp z, BadXT
    ld hl, 0
    ld a, 16
.loop
    push af
    sla e
    rl d
    rl l
    rl h
    jr c, .subtract
    ld a, l
    sub c
    ld a, h
    sbc b
    jr c, .next
.subtract
    ld a, l
    sub c
    ld l, a
    ld a, h
    sbc b
    ld h, a
    inc e
.next
    pop af
    dec a
    jr nz, .loop
    push de
    ld d, h
    ld e, l
    call PushDE
    pop de
    jp PushDE
