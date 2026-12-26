// Alternate player sprites from characterSprite.gml, and worn equipment
// at the offsets in characterDrawEvent.gml and oCape.gml.
const { image, blit } = require('./art-images');

// Opaque inks in sprite palette 0 when the Tunnel Man is selected.
const TUNNEL_PALETTE = [0x0F, 0x01, 0x17, 0x11];
const TUNNEL_HEAD = [0x0F, 0x0F, 0x2D, 0x37];
const TUNNEL_ICE_HEAD = [0x0F, 0x2D, 0x21, 0x30];
const DAMSEL_PALETTE = [0x0F, 0x06, 0x16, 0x27];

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
  BASIC: { STAND: 'sStandLeft', RUN: 'sRunLeft' },
  JET: {
    STAND: 'sStandLeft', LOOK: 'sLookLeft', CLIMB: 'sClimbUp',
  },
  JETR: { CLIMB: 'sClimbUp' },
  CAPE: {
    STAND: 'sStandLeft', LOOK: 'sLookLeft', CLIMB: 'sClimbUp',
  },
};
const nameOf = (variant, body) => 'sPose' + variant + body.slice(1);
const poseNames = Object.entries(VARIANTS).flatMap(([variant, poses]) =>
  [...new Set(Object.values(poses))].map(body => nameOf(variant, body)));
const extraPoses = ['DAMSEL', 'TUNNEL', 'BASIC'].flatMap(variant =>
  [...new Set(Object.values(VARIANTS[variant]))].map(body => nameOf(variant, body)));
const heroHeads = ['TUNNEL', 'DAMSEL', 'BASIC'].flatMap(variant =>
  [...new Set(Object.values(VARIANTS[variant]))].map(body => nameOf(variant, body) + 'Head'));
const poseTiming = {
  ATTACK: 'sAttackLeft', PUSH: 'sPushLeft', EXIT: 'sPExit', CRAWL: 'sCrawlLeft', STUN: 'sStunL',
  WHOA: 'sWhoaLeft', LOOKRUN: 'sLookRunL', CLIMBROPE: 'sClimbUp2', ROPEDOWN: 'sClimbUp3',
};

function poseSources(src) {
  const sprites = new Map(), pictures = new Map();
  for (const [variant, poses] of Object.entries(VARIANTS)) for (const body of new Set(Object.values(poses))) {
    const name = nameOf(variant, body), base = src.sprites.get(body);
    const jet = variant === 'JET' || variant === 'JETR';
    const back = body === 'sClimbUp' && (jet || variant === 'CAPE');
    const gear = jet ? back ? 'sJetpackBack' : 'sJetpackLeft' : variant === 'CAPE' ? back ? 'sCapeBack' : 'sCapeDL' : null;
    const extra = gear && src.sprites.get(gear);
    const x = back ? 0 : 4, y = jet ? back ? 0 : -1 : back ? 4 : -2;
    const left = Math.min(-base.ox, extra ? x - extra.ox : 0);
    const top = Math.min(-base.oy, extra ? y - extra.oy : 0);
    const right = Math.max(base.w - base.ox, extra ? x - extra.ox + extra.w : 0);
    const bottom = Math.max(base.h - base.oy, extra ? y - extra.oy + extra.h : 0);
    const pose = Object.keys(poses).find(key => poses[key] === body);
    const timing = poseTiming[pose] ?? (/RunL$/.test(body) ? 'sRunLeft' : /Climb$/.test(body) ? 'sClimbUp' : body);
    const dims = { ...base, name, ox: -left, oy: -top, w: right - left, h: bottom - top, variant, timing };
    sprites.set(name, dims);
    if (variant === 'TUNNEL' || variant === 'DAMSEL' || variant === 'BASIC') {
      const head = name + 'Head';
      sprites.set(head, { ...dims, name: head, variant: variant + '_HEAD' });
      pictures.set(head, i => src.sprite(body, i));
    }
    pictures.set(name, i => {
      const player = src.sprite(body, i);
      if (!extra) return player;
      const out = image(dims.w, dims.h), source = src.sprite(gear, 0);
      const layer = variant === 'JETR' ? image(source.w, source.h) : source;
      // The original back of the jetpack keeps its orientation when the body turns.
      if (layer !== source) for (let y = 0; y < source.h; y++) for (let x = 0; x < source.w; x++) {
        const at = (y * source.w + x) * 4;
        source.data.copy(layer.data, (y * source.w + source.w - 1 - x) * 4, at, at + 4);
      }
      if (!back) blit(out, layer, x - extra.ox - left, y - extra.oy - top);
      blit(out, player, -base.ox - left, -base.oy - top);
      if (back) blit(out, layer, x - extra.ox - left, y - extra.oy - top);
      return out;
    });
  }
  return { sprites, pictures };
}
module.exports = { VARIANTS, nameOf, poseNames, extraPoses, heroHeads, poseSources, TUNNEL_PALETTE, TUNNEL_HEAD, TUNNEL_ICE_HEAD, DAMSEL_PALETTE };
