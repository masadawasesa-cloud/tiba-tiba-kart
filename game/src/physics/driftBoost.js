// Drift hop + mini-turbo: pressing drift hops the kart; holding it
// while steering slides the kart and charges a 3-tier boost that
// fires on release. Tier thresholds scale with the racer's
// driftCharge stat, so nimble racers charge faster.
window.TTK = window.TTK || {};

(function () {
  const MIN_DRIFT_SPEED = 95;   // below this a drift just fizzles out
  const HOP_VY = 430;           // ~62 units of hop height under gravity
  const TIER_AT = [0.55, 1.3, 2.2];        // charge seconds per tier
  const TIER_DURATION = [0, 0.8, 1.3, 2.0]; // boost seconds per tier

  function tierFor(charge) {
    if (charge >= TIER_AT[2]) return 3;
    if (charge >= TIER_AT[1]) return 2;
    if (charge >= TIER_AT[0]) return 1;
    return 0;
  }

  function endDrift(kart) {
    kart.drifting = false;
    kart.driftDir = 0;
    kart.driftCharge = 0;
    kart.driftTier = 0;
  }

  window.TTK.driftBoost = {
    // Returns { hopped, releasedTier } for sound/callout feedback.
    step(kart, input, dt) {
      const result = { hopped: false, releasedTier: 0 };
      const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);

      if (kart.hopCooldown > 0) {
        kart.hopCooldown = Math.max(0, kart.hopCooldown - dt);
      }

      if (kart.spinTimer > 0) {
        endDrift(kart);
        return result;
      }

      const fastEnough = kart.speed >= MIN_DRIFT_SPEED;

      // Hop: drift pressed while grounded and rolling. The hop is the
      // tell that a drift is starting; steering during the hop (or
      // already holding a direction) engages the slide.
      if (input.drift && !kart.drifting && kart.hopY === 0 &&
          kart.hopCooldown <= 0 && kart.speed > 40) {
        kart.hopVy = HOP_VY;
        kart.hopY = 0.01;
        kart.hopCooldown = 0.38;
        result.hopped = true;
        if (steer !== 0 && fastEnough) {
          kart.drifting = true;
          kart.driftDir = steer;
          kart.driftCharge = 0;
          kart.driftTier = 0;
        }
      } else if (input.drift && !kart.drifting && kart.hopY > 0 &&
                 steer !== 0 && fastEnough) {
        // Steer input arrived mid-hop: engage the slide in the air.
        kart.drifting = true;
        kart.driftDir = steer;
        kart.driftCharge = 0;
        kart.driftTier = 0;
      }

      if (kart.drifting) {
        if (!input.drift || kart.speed < MIN_DRIFT_SPEED * 0.72) {
          // Release (or scrubbed off too much speed): cash the charge.
          const tier = tierFor(kart.driftCharge);
          if (tier > 0 && input.drift === false) {
            window.TTK.kartPhysics.applyBoost(kart, tier, TIER_DURATION[tier]);
            result.releasedTier = tier;
          }
          endDrift(kart);
        } else {
          // Charge faster when steering into the slide, slower when
          // counter-steering to widen the line.
          const into = steer === kart.driftDir ? 1.25 : steer === 0 ? 1 : 0.7;
          kart.driftCharge += dt * (kart.racer.stats.driftCharge || 1) * into;
          kart.driftTier = tierFor(kart.driftCharge);
        }
      }

      return result;
    }
  };
})();
