\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ What lies in the creatures' banks of the mines; forth/mobs.sh gives it to forth/tools/cross.js --load. A bank takes only the
\ words that its doors need, so a file may be in several of them. The tables are made by compiler/mobs-tables.js.
INCLUDE build/mobs/src/core.fth
INCLUDE build/mobs/src/lang.fth
INCLUDE build/mobs/src/engine.fth
INCLUDE build/mobs/src/collide.fth
INCLUDE build/mobs/src/objects.fth
INCLUDE build/mobs/hero-names.fth

15 BANK                                   \ the loop over all creatures, and the small ones
INCLUDE build/mobs/mobs-tables-15.fth
INCLUDE forth/forth/mobs.fth
INCLUDE forth/forth/mobs-common.fth
INCLUDE forth/forth/mobs-loop.fth
KEEP MTABLES
$1FEB DOOR MCHANGED
$1FEE DOOR MSTOMP
$1FF1 DOOR MHURT
$1FF4 DOOR MOBS_NEW
$1FF7 DOOR MOBS_STEP+3
$1FFA DOOR MOBS_INIT
$1FFD DOOR MOBS_STEP

16 BANK                                   \ cavemen, skeletons, arrow traps
INCLUDE build/mobs/mobs-tables-16.fth
INCLUDE forth/forth/mobs.fth
INCLUDE forth/forth/mobs-common.fth
INCLUDE forth/forth/mobs-big.fth
INCLUDE forth/forth/mobs-traps.fth
KEEP MTABLES
$1FF0 LIMIT
$1FF7 DOOR TRAPS_INIT
$1FFA DOOR TRAPS_STEP
$1FFD DOOR MOBS_ONE

17 BANK                                   \ giant spider, damsel, ghost
INCLUDE build/mobs/mobs-tables-17.fth
INCLUDE forth/forth/mobs.fth
INCLUDE forth/forth/mobs-common.fth
INCLUDE forth/forth/mobs-big.fth
INCLUDE forth/forth/mobs-drop.fth
INCLUDE forth/forth/mobs-giant.fth
KEEP MTABLES
$1FF4 DOOR MGIANT_MEETS
$1FF7 DOOR MGHOST_MEETS
$1FFA DOOR MOBS_MAKE
$1FFD DOOR MOBS_ONE

23 BANK                                   \ shopkeeper, blows to all creatures
INCLUDE build/mobs/mobs-tables-23.fth
INCLUDE forth/forth/mobs.fth
INCLUDE forth/forth/mobs-common.fth
INCLUDE forth/forth/mobs-big.fth
INCLUDE forth/forth/mobs-drop.fth
INCLUDE forth/forth/mobs-shop.fth
KEEP MTABLES
$1FAC LIMIT             \ FX_LAVA_KEEPER: forks() of compiler/area-beasts.js
$1FB5 DOOR MKTOUCH
$1FF1 DOOR MANGER
$1FF4 DOOR MBODIES
$1FF7 DOOR MOBS_HIT
$1FFA DOOR MOBS_FIND
$1FFD DOOR MOBS_ONE

24 BANK                                   \ boulder, and rare ends of what bank 23 does
INCLUDE build/mobs/mobs-tables-24.fth
INCLUDE forth/forth/mobs.fth
INCLUDE forth/forth/mobs-common.fth
INCLUDE forth/forth/mobs-boulder.fth
INCLUDE forth/forth/mobs-drop.fth
INCLUDE forth/forth/mobs-giant.fth
INCLUDE forth/forth/mobs-far.fth
$1FEE DOOR MANGER
$1FF1 DOOR MGHOST_HIT
$1FF4 DOOR MKCONTACT_LOAD
$1FF7 DOOR BOULDER_MOVE
$1FFA DOOR BOULDER_BIRTH
$1FFD DOOR MOBS_ONE
