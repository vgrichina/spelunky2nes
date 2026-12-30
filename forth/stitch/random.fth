\ The random numbers of the game, `random` in reference/: a 16-bit number that is shifted over itself, and one that goes up by $6487. Their sum is
\ the next number. Every bank that rolls has its own code, from this text. A creature's MROLL in forth/forth/mobs.fth draws from the same row.
\ These words work on the registers: nothing is on a stack. X and Y stay.
INLINE STIRRED -      \ the two go on
NES: lda IG_RANDOM+1 | lsr a | lda IG_RANDOM | ror a | eor IG_RANDOM+1 | sta IG_RANDOM+1 | ror a | eor IG_RANDOM | sta IG_RANDOM | eor IG_RANDOM+1 | sta IG_RANDOM+1 | clc | lda IG_RANDOM+2 | adc #$87 | sta IG_RANDOM+2 | lda IG_RANDOM+3 | adc #$64 | sta IG_RANDOM+3
GBC: -
INLINE ADDED -        \ IG_R and A: low and high byte of the sum
NES: clc | lda IG_RANDOM | adc IG_RANDOM+2 | sta IG_R | lda IG_RANDOM+1 | adc IG_RANDOM+3
GBC: -
INLINE SHARE -        \ A = 0 .. n-1, the high part of n times that. n is in $5205, the multiplier, which gives the product there and in $5206
NES: sta IG_R+1 | lda IG_R | sta $5206 | lda $5206 | sta IG_R | lda IG_R+1 | sta $5206 | clc | lda $5205 | adc IG_R | lda $5206 | adc #0
GBC: -
: RANDOM-NUMBER  STIRRED ADDED ;
: SHARED         SHARE ;
: ROLLED         RANDOM-NUMBER SHARE ;
