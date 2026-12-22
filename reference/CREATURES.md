# Mines creature notes for the Forth mod

Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
Unofficial NES mod, not for sale. See [COPYING.txt](../COPYING.txt).

All values below are read from the supplied GML, in px per 1/30-second step, except cycle notes (estimates). References are file and line numbers under `build/orig/objects/` or `build/orig/scripts/`. Position means the sprite origin. For most enemies this is the upper-left corner of their 16x16 sprite. Damsel is centre-origin; giant spider is upper-left of a 32x32 sprite. A timer is in steps unless specified.

## Shared enemy rules

`oEnemy.gml:3-47,68-116,169-189,333-413`. Default gravity .6, maximum falling speed 10, bounce .5, floor friction .3, stun duration 200. Usually active only in the 320x240 logic view expanded 20 left/top and 4 right/bottom. Giant spiders expand 32 left/top only. Check active bounds before running expensive logic. Move horizontally, then vertically, then apply acceleration/gravity. Test solid crush at the creature centre. Whole-block collision can use swept edges. Stunned (98) and dead (99) bodies can be carried, using inherited held offsets and item physics.

Normal whip and rear whip deal 1 HP; ordinary small enemies die at 0. Stomp if player's horizontal distance from creature centre <=12, airborne and above centre, and not swimming. Set player vertical speed to -6 minus .2 times incoming vertical speed; deal 1 + floor(fallTimer/16) (tripled with spike shoes), clear fallTimer. Otherwise ordinary body contact takes 1 life, knocks player horizontally ±6 and grants 30 steps blinking/invincibility. See overrides below. Fast thrown objects damage enemies; explosion deals 30 (`oExplosion.gml:89-109`), while landed spikes at speed >2 and crushing are fatal. Stunned bodies can hit other enemies. Water, lava, sacrifice and cosmetic effects live in inherited events; account for their RNG if implemented.

## Distances (H4 review)

Use collision-mask bounding boxes for GML `distance_to_object`: ordinary and giant spider hang/drop and bounce ranges, caveman group sight range, shopkeeper vision/follow/attack and kiss range, and bomb-to-keeper anger radius. Compute x and y gaps between inclusive bounds, zero if overlapping on that axis; compare squared gaps to squared thresholds. The reference uses integer collision rectangles as approximations of precise sprite masks. For follow speed use integer square root by table comparisons.

Bat and scarab explicitly use `point_distance(x+8,y+8,hero.x,hero.y)`, so compare squared centre-to-player-origin differences. Ghost also reads this point distance but uses point direction for pursuit. Snake uses solid foot points, skeleton's fake bones use separate absolute x/y offsets, damsel exit uses a point in the exit. The stomp and shopkeeper alignment rules use explicit centre offsets and independent x/y comparisons. Do not replace these with a generic radial range.

## Snake

`oSnake.gml:3-129`. HP 1, bounds (2,0,14,16), initial vx 2.5, facing right, counter 0. Default inherited damage/death.

| Status | Test and action |
|---|---|
| Idle (0) | Count to zero, choose random facing, enter walk. |
| Walk (1) | Turn at walls or unsupported next foot (x-1 or x+16, y+16). If blocked on both sides or between ledges, stop; otherwise vx ±1. Per step 1/100 chance idle for random 20–50, vx=0. |
| Attack (2) | Empty branch. |
| End | Ground contact clears vy. If overlapping solid, move up 2. HP<1 destroys and counts kill if eligible. |

Cycles: low, with repeated foot checks and one random draw per walking step.

## Bat

`oBat.gml:3-124`. HP 1; collision (2,2,14,14). Inherited damage and death, no gravity in its own motion.

| Status | Test and action |
|---|---|
| Hang (0) | Wake if player alive/not swimming and distance from centre <90 with player y>y+16, or ceiling at (x+8,y-1) gone. |
| Attack (1) | When target distance <160, aim at player, unit-speed vector. If wall blocks horizontal pursuit, aim vertically according to player y. If ceiling/floor blocks vertical pursuit and horizontal difference >8, aim horizontally. If target beyond 160, dead or swimming, fly up at 1 px/step until ceiling, then hang. |
| Death | Centre inside solid, whip, stomp, bomb, projectile or HP<1 destroys. |

Cycles: high due to direction/trig and contact tests. Use a direction lookup, squared distances for comparisons, preserve unit speed. Test the table approximation independently.

## Spider

`oSpiderHang.gml:3-51`, `oSpider.gml:3-145`. HP 1. Hang box (4,0,12,12); falling box (1,5,15,16); gravity .2.

| Status | Test and action |
|---|---|
| Hanging | Drop if ceiling at (x,y-16) lost or distance <90, player below, and horizontal centre distance <8. Replace with grounded spider preserving HP. |
| Idle (0) | Set alarm0 to random 5–20 and enter recover. |
| Recover (2) | Stop vx on ground. Alarm0 sets bounce, if on ground vy=-rand(2,5), vx ±2.5 toward player. |
| Bounce (1) | While distance <90, on landing jump with same speeds (aim from centre). Each landing 1/4 chance stop and idle. Outside range return idle. On contact at right vx=+1, left vx=-1 as written; ceiling vy=1. |
| Drowned (4) | Water at centre, vx=0, vy=.2, destroy after 30. |

Inherited contact 1, stomp and whip damage, fatal crush or HP=0. Cycles: medium, distance and several floor/side checks. Most work on landing.

## Giant spider

`oGiantSpiderHang.gml:3-72`, `oGiantSpider.gml:3-250`. Hanging hp10; falling constructor sets hp1 but hanging transition copies current hp. Creates two webs under hang at y+16. Hang box (0,0,32,16), ground (2,16,30,32). Gravity .3, cooldown whipped=10, squirtTimer random 100–1000.

| Status | Test and action |
|---|---|
| Hanging | Same as small spider with centre x+16, also drop immediately when hp<10. |
| Idle (0) | Alarm0 random 5–20. Squirt if timer expired, otherwise recover. |
| Recover (2) | Ground vx=0. Alarm0 enters bounce unless squirt sprite, first grounded jump vy=-rand(2,5), vx ±2.5. |
| Bounce (1) | Range <120. On landing vx ±2.5 toward centre target and vy=-rand(3,6), 1/4 chance idle and stop. Far away idle. |
| Crawl (3) | Enter if ceiling and floor both touch; speed 1 toward player. Reverse at sides. Leave if either vertical edge opens. |
| Squirt (5) | At animation frame >=5 and timer=0, emit web ball, reset timer random 100–1000. Return idle at animation end. |
| Death | HP=0 or crush. Spawn 1–3 random big gems plus paste; gems vx=rand(0,3)-rand(0,3), vy=-2. |

Whip only accepted when cooldown zero, sets it to 10. Stomp within 16px of centre, player y<y+16, usual damage/bounce. Side contact costs 2 lives and knocks ±6, if player above also vy=-6. Cycles: higher than small spider, wide body, webs, drop burst and sprite budget.

## Caveman

`oCaveman.gml:3-332`, `oEnemySight.gml:3-26`. HP3, bounds (2,0,14,16), initial vx2.5. 200-step stun.

| Status | Test and action |
|---|---|
| Idle (0) | On ground next to side solid hop vy=-6, vx ±1 and counter-=10. Decrement idle counter grounded; when <1 choose random facing, walk. |
| Walk (1) | Reverse at walls; unsupported forward foot or 1/100 random chance idle 20–50. Note source assigns ±1.5 after edge transition even if counter was reset. |
| Sight | Every 6 active idle/walk steps send horizontal sight particle, speed10; solid destroys. If particle touches player, *all* cavemen within distance100 with status<98 attack. |
| Attack (2) | Run vx ±3, reverse at walls. |
| Stunned (98) | Bounce and settle with collision routine; counter decrements when grounded or held. Alive at expiry goes idle, releases holder. |
| Dead (99) | Count death once, persistent body; if moving return stunned until settled. |

At end subtract .1 toward zero from vx; snap to zero if abs<.5 (effective speeds 1.4/2.9). Whip while status<98 deals 1, stun, vy=-3, vx ±2 away. Stomp within 8 of centre and y<y+5 while active gives common damage, stun, vy=-6, vx nudged ±1. Active side contact deals 1 and knocks player. Inactive body harmless to contact. Cycles: medium-high, sight particles can multiply; substitute a swept short ray with preserved sight travel delay, verify group alert.

## Skeleton

`oFakeBones.gml:3-34`, `oSkeleton.gml:3-133`. Fake bones fall with acceleration .2; approach activation abs(player.y-(y+8))<8 and abs(player.x-(x+8))<64, rise animation completes to skeleton. HP1, bounds (2,0,14,16).

| Status | Test and action |
|---|---|
| Idle (0) | Counter20 then walk, facing initial direction of player. |
| Walk (1) | vx ±1. Turn at side collision unless both sides within4px are solid. Walk off ledges. Move up2 if inside solid. |
| Death | Crush/HP<1; spawn three bones plus skull, skull vy=-rand(1,3), vx=rand(0,3)-rand(0,3). |

Common contact/stomp/whip. Bloodless. Cycles: low in walk; burst on death. Note source death uses `other.x`/ `other.y` in step, uncertain behaviour; use own centre provisionally.

## Scarab

`oScarab.gml:3-110`. HP1, bloodless, bounds (4,4,12,12), value 4000 mines. Starts idle with counter random 10–30. No body damage; any player collision adds value, increases collection timer by20 (cap100), destroys.

| Status | Test and action |
|---|---|
| Idle (0) | Brake each axis by .5 toward zero; snap abs<1 to zero. When stationary decrement counter. At expiry within distance64, choose direction away from player; otherwise random angle 0–360. Set velocity length4 and reset timer10–30. Reverse colliding velocity components at walls/floor/ceiling. |
| Death | Crush or HP<1 (ordinary weapon damage); destroy and make sparks. |

Cycles: high at new flight vector, low otherwise. Same direction table as bat.

## Shopkeeper

`oShopkeeper.gml:3-755`, `scrShopkeeperAnger.gml:7-24`, `oPlayer1.gml:825-830,1650-1740`, `oItem.gml:52-80`. HP20, gun true, facing left, stunTime5, throwCount0, firingMax30, gravity .6 cap8, bounds (2,0,14,16). Shop style is independent of status. Theft/murder persist between levels.

| Status | Test and action |
|---|---|
| Calm (0) | Face hero, nudge away from contacted side. Both sides solid -> attack. Global murderer/thiefLevel>0 -> patrol. First hero entry in matching room -> welcome. Holding unpaid goods inside same room -> follow unless dice style. |
| Follow (5) | Reverse at wall, retarget on ground if abs(dy)<8, dist>16 and turnTimer0; set timer10. vx=±min(3,dist*1.5/16), stop if dist<12 or hero above shopkeeper. Back idle on payment or empty hands. |
| Patrol (4) | Ground countdown, choose random facing on expiry and walk. |
| Walk (1) | vx ±1.5, wall turn; 1/100 chance idle patrol20–50. Source checks missing forward point at y, *not* y+16, so patrol timer often resets. In patrol/walk, pursue alive hero if distance<64 and hero.y-(y+8)<16, or aligned abs(dx)<4. |
| Attack (2) | First frame clears all item prices, angered=true. Retarget every20 steps if on ground, abs(dy)<8 and dist>16; reverse at side collision, vx±3. Ground plus obstacle 16px ahead or missing floor 16px ahead with hero not below: jump vy=-rand(7,8) if ceiling clear4. Airborne with hero below centre vx±1.5. |
| Attack firing | If gun and cooldown0, hero within distance96, abs(dy)<32 and in facing direction: 6 bullets each speed ±rand(6,8)+vx with magnitude at least6, vertical random(1)-random(1). Fire recoil vx±3 opposite and vy-=1. Cooldown30. |
| Throw (3) | Angry non-stomp collision outside low ceiling: stop, reposition player to opposite edge, launch vx±6, vy=-6, stun, set wallHurt=1, drop held item. Animation end -> attack. |
| Stunned (98) | Drop gun, bounce; decrement counter when held or on ground, alive expiry -> attack and release holder. |
| Dead (99) | Global murderer true; 1–4 gold nuggets, vx=rand(1,3)-rand(1,3), vy=-1; drop gun if still held; body remains. |

Whip and rear whip only knock vx ±1, vy=-2 with 10-step cooldown, trigger attack. Machete in same handler also damages. Stomp hostile active within8px, hero y<y+5: damage ceil(fallTimer/16), spike shoes triple, stun5, vy=-6. Under low ceiling y-4 body impact does 1 damage with knockback and invincibility30, otherwise throw. Calm/follow/stunned/dead safe. Stunned/angry unarmed can pick up a shotgun when attacking. Horizontal end friction .1, snap <.5.

| Shop rule | Test and action |
|---|---|
| Payment | Select/pay with unpaid held item in shop: subtract price if enough funds, clear ownership. Insufficient funds drop goods. |
| Theft | Leaving shop with unpaid goods, dice outside shop, damaging property, armed bomb in shop near keeper, or harming for-sale damsel calls anger. Nearest nondead nonangered keeper sets attack; thiefLevel +=2 if zero, else +=3. Murder sets global murderer. |
| Dice (Craps) | Pay bet=1000+500*level if sufficient funds and no active bet. With 2 dice both rolled, total7 wins prize and replaces prize with new random item; >7 adds twice bet; <7 loses. Reset bet and rolled flags. Die physics uses item bounce; choose die value on rolls. |
| Kissing | If for-sale damsel within16, not held, no wanted status, enough money and payment valid: deduct getKissValue()=10000+5000*(level-2), +1 player life, set damsel KISS (6). End animation returns slave (5). |

Most expensive creature. Attack bullets, terrain probes, group price clearing and shop inventory scans may dominate a step. Store shop bounds, keeper id and unpaid item count; scan goods once on anger. Reserve six bullet slots or measure overflow. No cycle measurement yet.

## Damsel

`oDamsel.gml:3-480`, `oPlayer1.gml:1045-1065,1700-1740`, `oTransition.gml:169-173`. HP4, heavy item, centre-origin collision (-4,-4,4,8), facing left, idle counter200, stunMax120, hit cooldown10, favor8. Item gravity .6. For-sale cost three kisses (normal found damsel free).

| Status | Test and action |
|---|---|
| Idle (0) | Count down200; start yell animation. |
| Yell (3) | At frame4 spawn help effect. Animation ends idle and reset200. |
| Run (1) | After recovered throw, vx±1.5, turn at walls within2. Walk over edges. |
| Held | Follow carrier, facing same. No body contact damage. |
| Thrown (2) | Enter on throw or unheld fall vy>2, bounce item physics. On ground within2 or web overlap, decrement counter, alive at expiry -> run; hp<=0 -> dead. |
| Exit (4) | Alive, active, unheld, not thrown and centre in exit -> snap to door, counts rescued, active=false, no pickup, invincible during exit. Remove on animation end. Held rescues also count on hero exit. Each rescued damsel adds a life during transition. |
| Slave (5) | Kissing shop, face hero, stationary. |
| Kiss (6) | Animation frame7 heart; animation end returns slave. |
| Dead (99) | Fatal crush, lava/spikes (vy>2), or HP depletion. Body can remain. |

Ordinary whip only pops vy=-2 (no HP), hit10. Machete uses weapon damage with same cooldown. Spear 2 HP, stun120, knock ±4,-6. Explosion 100 HP (`oExplosion.gml:15-24`). Dropped/fast objects and thrown enemy collisions use inherited item damage/physics. Cycles: low normally, medium thrown with other object checks; avoid unnecessary speech sprites.

## Ghost

`oGame.gml:71-94`, `oGhost.gml:3-115`. Warning after source time>120000, spawn after >150000 (approximately 3600/4500 steps). Only level>1, no crown, no exit animation, one per level. Spawn at logic view's right+8 if hero on right half of level, else left-32; y=mid-view. HP1 but invincible. No solid collision.

| Status | Test and action |
|---|---|
| Attack (1) | Move directly toward hero from (x+8,y+8) at unit speed, fractional position in original. Turn sprite when changing direction. |
| Idle (0) | After contact with noninvincible hero, set hero life=-99, hide hero, invincible9999, drop held item, stop ghost, disappear animation. Destroy ghost after animation. |

Whip event empty; no normal way to kill. Cycles: direction table as for bat, no terrain probes, no sleeping. Keep fractional position residual to preserve slow diagonal pursuit.


## H7 runtime changes

The world uses `collectMoney(amount, statName)` for scarabs and dice payout, a 20-step collection delay (capped at 100) followed by 100 dollars per step. `rescueDamsel(o)` snaps an eligible damsel to the door, clears the held item and counts the save once. The hero receives transition lives and pending money on exit. `blood(o, count)` emits collectible blood with Kapala equipped. These callbacks and `world.stats` are part of the reference world used by creature tests.

For shop behavior, `sameShop(hero, keeper)` checks the shop room and `anger(o)` advances wanted level and clears stock. Source whip and thrown-item collisions set keeper ATTACK directly without calling `scrShopkeeperAnger`; the source ATTACK event clears prices globally. A shop-wall destruction or actual theft does call anger. Bullets fired by a keeper have `enemyRound` set and bypass ordinary enemies while remaining capable of hurting the hero and damsel. Player bullets sweep the traveled box and use four damage, with 20-step stun for caveman/keeper. A seven pays a prize, moves it 32 pixels toward the hero and generates the replacement from the original ordered high-end set. Larger rolls enter the money collection queue.

H7 sacrifice uses a 20-step stationary timer on either half of the sacrificial altar. Damsel's eligible source states 2 and 99 both earn 8 because the nested source condition checks 98; enemy status 98 earns the full favor and 99 earns half. Shopkeeper contributes 12, caveman 2, default enemy 1. Rewards at 8, 16, 32 and later thresholds and altar destruction curses are performed in world.js. Favour can be a half point. Moving stunned bodies now hit other creatures, and ghosts convert touched big gems to diamonds. See build/hero/CHANGES.md for the port groups and GAPS.md for residual approximations.
