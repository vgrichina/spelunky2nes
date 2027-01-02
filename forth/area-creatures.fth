\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ What lies in the creatures' banks of levels 5-16; forth/areas-mobs.sh gives it to forth/tools/cross.js --load. See forth/creatures.fth.
\ build/area-mobs/src: tables of compiler/area-mobs.js, and words that compiler/area-mobs-cut.js picks from other files.
INCLUDE build/area-mobs/mines/build/mobs/src/core.fth
INCLUDE build/area-mobs/mines/build/mobs/src/lang.fth
INCLUDE build/area-mobs/mines/build/mobs/src/engine.fth
INCLUDE build/area-mobs/mines/build/mobs/src/collide.fth
INCLUDE build/area-mobs/mines/build/mobs/src/objects.fth
INCLUDE build/area-mobs/mines/build/mobs/hero-names.fth

40 BANK                                   \ frogs, fire frogs, zombies; making, finding and hitting all of them
INCLUDE build/area-mobs/src/tables-40.fth
INCLUDE build/area-mobs/src/base.fth
INCLUDE forth/forth/area-base.fth
INCLUDE forth/forth/area-jump.fth
INCLUDE build/area-mobs/src/finds.fth
INCLUDE build/area-mobs/src/common.fth
$1FC0 LIMIT
$1FE4 DOOR AMEETS
$1FEB DOOR AREA_BODIES
$1FEE DOOR AREA_INIT
$1FF1 DOOR AREA_MAKE
$1FF4 DOOR AREA_NEW
$1FF7 DOOR AREA_HIT
$1FFA DOOR AREA_FIND
$1FFD DOOR AREA_ONE

41 BANK                                   \ monkey
INCLUDE build/area-mobs/src/tables-41.fth
INCLUDE build/area-mobs/src/base.fth
INCLUDE forth/forth/area-base.fth
INCLUDE build/area-mobs/src/more.fth
INCLUDE forth/forth/area-more.fth
INCLUDE forth/forth/area-monkey.fth
INCLUDE forth/forth/area-cells.fth
$1FF7 DOOR AREA_LADY_SPEAR
$1FFA DOOR AMONKEY_LATE
$1FFD DOOR AMONKEY

42 BANK                                   \ man trap
INCLUDE build/area-mobs/src/tables-42.fth
INCLUDE build/area-mobs/src/base.fth
INCLUDE forth/forth/area-base.fth
INCLUDE build/area-mobs/src/more.fth
INCLUDE forth/forth/area-more.fth
INCLUDE build/area-mobs/src/brother.fth
INCLUDE forth/forth/area-mantrap.fth
$1FFA DOOR ATRAP_LATE
$1FFD DOOR AMANTRAP

43 BANK                                   \ vampire
INCLUDE build/area-mobs/src/tables-43.fth
INCLUDE build/area-mobs/src/base.fth
INCLUDE forth/forth/area-base.fth
INCLUDE build/area-mobs/src/more.fth
INCLUDE build/area-mobs/src/slow.fth
INCLUDE build/area-mobs/src/aims.fth
INCLUDE forth/forth/area-more.fth
INCLUDE forth/forth/area-vampire.fth
$1FFA DOOR AVAMPIRE_RESTORE
$1FFD DOOR AVAMPIRE

44 BANK                                   \ fishes and the mega mouth
INCLUDE build/area-mobs/src/tables-44.fth
INCLUDE build/area-mobs/src/base.fth
INCLUDE forth/forth/area-base.fth
INCLUDE build/area-mobs/src/more.fth
INCLUDE build/area-mobs/src/aims.fth
INCLUDE forth/forth/area-more.fth
INCLUDE forth/forth/area-fish.fth
$1FFD DOOR ASWIMMERS

45 BANK                                   \ cells: what breaks, freezes and thaws
INCLUDE build/area-mobs/src/tables-45.fth
INCLUDE build/area-mobs/src/base.fth
INCLUDE forth/forth/area-base.fth
INCLUDE build/area-mobs/src/comes.fth
INCLUDE build/area-mobs/src/finds.fth
INCLUDE forth/forth/area-cells.fth
INCLUDE forth/forth/area-cold.fth
$1FE2 DOOR AREA_UNDER
$1FE5 DOOR ATHAWS
$1FE8 DOOR ACOLD
$1FEB DOOR ACOLDNEW
$1FEE DOOR AREA_LEVEL
$1FF1 DOOR AREA_LEFT
$1FF4 DOOR AREA_BEFORE
$1FF7 DOOR AREA_STRUCK
$1FFA DOOR AREA_LATE
$1FFD DOOR AREA_SPEARED

46 BANK                                   \ yeti, alien
INCLUDE build/area-mobs/src/tables-46.fth
INCLUDE build/area-mobs/src/base.fth
INCLUDE forth/forth/area-base.fth
INCLUDE build/area-mobs/src/more.fth
INCLUDE build/area-mobs/src/slow.fth
INCLUDE forth/forth/area-more.fth
INCLUDE forth/forth/area-ice.fth
$1FFA DOOR AYETI_RESTORE
$1FFD DOOR AICE

47 BANK                                   \ UFO, its ray and wreck
INCLUDE build/area-mobs/src/tables-47.fth
INCLUDE build/area-mobs/src/base.fth
INCLUDE forth/forth/area-base.fth
INCLUDE build/area-mobs/src/more.fth
INCLUDE build/area-mobs/src/aims.fth
INCLUDE build/area-mobs/src/finds.fth
INCLUDE forth/forth/area-more.fth
INCLUDE build/area-mobs/src/toward.fth
INCLUDE forth/forth/area-ufo.fth
$1FFD DOOR ASAUCERS

48 BANK                                   \ yeti king, alien boss
INCLUDE build/area-mobs/src/tables-48.fth
INCLUDE build/area-mobs/src/base.fth
INCLUDE forth/forth/area-base.fth
INCLUDE build/area-mobs/src/more.fth
INCLUDE build/area-mobs/src/slow.fth
INCLUDE forth/forth/area-more.fth
INCLUDE build/area-mobs/src/born.fth
INCLUDE forth/forth/area-eject.fth
INCLUDE forth/forth/area-king.fth
$1FFA DOOR AWAVES
$1FFD DOOR AKINGS

50 BANK                                   \ hawkman
INCLUDE build/area-mobs/src/tables-50.fth
INCLUDE build/area-mobs/src/base.fth
INCLUDE forth/forth/area-base.fth
INCLUDE build/area-mobs/src/more.fth
INCLUDE build/area-mobs/src/slow.fth
INCLUDE forth/forth/area-more.fth
INCLUDE build/area-mobs/src/brother.fth
INCLUDE forth/forth/area-hawk.fth
$1FF7 DOOR ARISES
$1FFA DOOR AHAWK_RESTORE
$1FFD DOOR AHAWKMAN

51 BANK                                   \ tomb lord and his flies
INCLUDE build/area-mobs/src/tables-51.fth
INCLUDE build/area-mobs/src/base.fth
INCLUDE forth/forth/area-base.fth
INCLUDE build/area-mobs/src/more.fth
INCLUDE build/area-mobs/src/finds-lord.fth
INCLUDE forth/forth/area-more.fth
INCLUDE build/area-mobs/src/lord.fth
INCLUDE forth/forth/area-lord.fth
$1FFD DOOR ALORDS

52 BANK                                   \ lava, magma men
INCLUDE build/area-mobs/src/tables-52.fth
INCLUDE build/area-mobs/src/base.fth
INCLUDE forth/forth/area-base.fth
INCLUDE build/area-mobs/src/more.fth
INCLUDE build/area-mobs/src/finds.fth
INCLUDE build/area-mobs/src/comes.fth
INCLUDE forth/forth/area-more.fth
INCLUDE forth/forth/area-magma.fth
INCLUDE forth/forth/area-spurts.fth
$1FCC LIMIT
$1FF1 DOOR ALAVA
$1FF4 DOOR ASPURTS
$1FF7 DOOR AFIREHIT
$1FFA DOOR AMAGMAS
$1FFD DOOR AFIRES
