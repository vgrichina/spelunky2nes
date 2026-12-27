// Alternate player sprites from characterSprite.gml, and worn equipment
// at the offsets in characterDrawEvent.gml and oCape.gml.
// Opaque inks in sprite palette 0 when the Tunnel Man is selected.
const TUNNEL_PALETTE = [0x0F, 0x0F, 0x17, 0x11];
const TUNNEL_HEAD = [0x0F, 0x0F, 0x2D, 0x37];
const TUNNEL_ICE_HEAD = [0x0F, 0x2D, 0x21, 0x30];
const DAMSEL_PALETTE = [0x0F, 0x06, 0x28, 0x38];

const VARIANTS = {
  DAMSEL: {
    STAND: 'sDamselLeft', RUN: 'sDamselRunL', LOOKRUN: 'sDamselRunL',
    LOOK: 'sDamselLookL', DUCK: 'sDamselDuckL', JUMP: 'sDamselDieLR',
    FALL: 'sDamselFallL', HANG: 'sDamselHangL', CLIMB: 'sDamselClimb', DEAD: 'sDamselDieL',
    ATTACK: 'sDamselAttackL', PUSH: 'sDamselPushL', EXIT: 'sDamselExit', CRAWL: 'sDamselCrawlL', STUN: 'sDamselStunL',
    WHOA: 'sDamselWhoaL', CLIMBROPE: 'sDamselClimb2', ROPEDOWN: 'sDamselClimb3', FLIP: 'sDamselHangL',
    DIELEFT: 'sDamselDieLL', DIERIGHT: 'sDamselDieLR', BOUNCE: 'sDamselBounceL', DROP: 'sDamselFallL',
  },
  TUNNEL: {
    STAND: 'sTunnelLeft', RUN: 'sTunnelRunL',
    LOOK: 'sTunnelLookL', DUCK: 'sTunnelDuckL', JUMP: 'sTunnelJumpL',
    FALL: 'sTunnelFallL', HANG: 'sTunnelHangL', CLIMB: 'sTunnelClimb', DEAD: 'sTunnelDieL',
    ATTACK: 'sTunnelAttackL', PUSH: 'sTunnelPushL', EXIT: 'sTunnelExit', CRAWL: 'sTunnelCrawlL', STUN: 'sTunnelStunL',
    WHOA: 'sTunnelWhoaL', LOOKRUN: 'sTunnelLookRunL', CLIMBROPE: 'sTunnelClimb2', ROPEDOWN: 'sTunnelClimb3', FLIP: 'sTunnelHangL',
    DIELEFT: 'sTunnelDieLL', DIERIGHT: 'sTunnelDieLR', BOUNCE: 'sTunnelLBounce', DROP: 'sTunnelLFall',
  },
};
// Source offsets from oCape.gml and characterDrawEvent.gml. Each side-facing
// source frame has an exact horizontal mirror, including its origin.
const WORN = {
  CAPE_DOWN: ['sCapeDL', 4, -2], CAPE_RUN: ['sCapeLeft', 4, -2],
  CAPE_OPEN: ['sCapeUL', 4, -2], CAPE_BACK: ['sCapeBack', 0, 4],
  JET_SIDE: ['sJetpackLeft', 4, -1], JET_BACK: ['sJetpackBack', 0, 0],
};
const wearName = source => 'sWear' + source.slice(1);
const nameOf = (variant, body) => 'sPose' + variant + body.slice(1);
const poseNames = Object.entries(VARIANTS).flatMap(([variant, poses]) =>
  [...new Set(Object.values(poses))].map(body => nameOf(variant, body)));
const extraPoses = ['DAMSEL', 'TUNNEL'].flatMap(variant =>
  [...new Set(Object.values(VARIANTS[variant]))].map(body => nameOf(variant, body)));
const basicBodies = 'sStandLeft sWhoaLeft sRunLeft sLookRunL sLookLeft sDuckLeft sCrawlLeft sJumpLeft sFallLeft sHangLeft sPushLeft sClimbUp sClimbUp2 sClimbUp3 sDuckToHangL sStunL sDieL sDieLL sDieLR sDieLBounce sDieLFall sPExit sAttackLeft'.split(' ');
const heroHeads = ['TUNNEL', 'DAMSEL'].flatMap(variant =>
  [...new Set(Object.values(VARIANTS[variant]))].map(body => nameOf(variant, body) + 'Head'));
heroHeads.push(...basicBodies.map(body => body + 'Head'));
const poseTiming = {
  ATTACK: 'sAttackLeft', PUSH: 'sPushLeft', EXIT: 'sPExit', CRAWL: 'sCrawlLeft', STUN: 'sStunL',
  WHOA: 'sWhoaLeft', LOOKRUN: 'sLookRunL', CLIMBROPE: 'sClimbUp2', ROPEDOWN: 'sClimbUp3',
};

function poseSources(src) {
  const sprites = new Map(), pictures = new Map();
  for (const [variant, poses] of Object.entries(VARIANTS)) for (const body of new Set(Object.values(poses))) {
    const name = nameOf(variant, body), base = src.sprites.get(body);
    const pose = Object.keys(poses).find(key => poses[key] === body);
    const timing = poseTiming[pose] ?? (/RunL$/.test(body) ? 'sRunLeft' : /Climb$/.test(body) ? 'sClimbUp' : body);
    const dims = { ...base, name, variant, timing };
    sprites.set(name, dims);
    if (variant === 'TUNNEL' || variant === 'DAMSEL') {
      const head = name + 'Head';
      sprites.set(head, { ...dims, name: head, variant: variant + '_HEAD' });
      pictures.set(head, i => src.sprite(body, i));
    }
    pictures.set(name, i => src.sprite(body, i));
  }
  for (const [body] of Object.values(WORN)) {
    const name = wearName(body);
    sprites.set(name, { ...src.sprites.get(body), name, timing: body });
    pictures.set(name, i => src.sprite(body, i));
  }
  for (const body of basicBodies) {
    const name = body + 'Head';
    sprites.set(name, { ...src.sprites.get(body), name, variant: 'BASIC_HEAD', timing: body });
    pictures.set(name, i => src.sprite(body, i));
  }
  return { sprites, pictures };
}
module.exports = { VARIANTS, WORN, wearName, nameOf, poseNames, extraPoses, heroHeads, basicBodies, poseSources, TUNNEL_PALETTE, TUNNEL_HEAD, TUNNEL_ICE_HEAD, DAMSEL_PALETTE };
