// Race simulation. Both racers obey the same physics:
// every correct keystroke is an impulse of speed, drag bleeds it off.
// One keystroke is worth exactly UNIT of track over its lifetime, so
// steady-state speed is proportional to typing rate.

export const UNIT = 6; // world units of track per keystroke
const DRAG = 1.15;
export const NITRO_TIME = 3.5;
const NITRO_MULT = 1.75;
const CHARGE_PER_CHAR = 1 / 26;
const COUNTDOWN = 3.6;

export const KMH = 3.6; // metres per second -> km/h

export const DIFFICULTIES = [
  { id: 'rookie', label: 'Rookie', wpm: 26, typo: 0.04, blurb: 'Still hunting for the home row' },
  { id: 'racer', label: 'Racer', wpm: 45, typo: 0.03, blurb: 'A solid weekend typist' },
  { id: 'pro', label: 'Pro', wpm: 68, typo: 0.02, blurb: 'Quick, clean and relentless' },
  { id: 'legend', label: 'Legend', wpm: 95, typo: 0.01, blurb: 'Blink and it is gone' },
];

export const LENGTHS = [
  { id: 'sprint', label: 'Sprint', chars: 140, blurb: '~30 words' },
  { id: 'circuit', label: 'Circuit', chars: 260, blurb: '~55 words' },
  { id: 'marathon', label: 'Marathon', chars: 450, blurb: '~95 words' },
];

function makeRacer(name) {
  return {
    name,
    pos: 0,
    vel: 0,
    charge: 0, // nitro tank 0..1
    nitro: 0, // seconds of boost remaining
    combo: 0,
    maxCombo: 0,
    typed: 0,
    errors: 0,
    topVel: 0,
    wobble: 0,
    finish: null, // finish time in seconds
  };
}

// With `remote`, the rival is a friend's car driven by the states their browser sends.
export function createRace({ text, lengthChars, difficulty, playerName, botName, remote = false }) {
  return {
    remote,
    net: null, // last state received from the friend
    phase: 'countdown', // countdown | racing | finished
    countdown: COUNTDOWN,
    countdownTotal: COUNTDOWN,
    lastCount: 4,
    t: 0,
    text,
    i: 0,
    missAt: 0,
    lengthChars,
    trackLen: lengthChars * UNIT,
    player: makeRacer(playerName),
    bot: makeRacer(botName),
    ai: {
      diff: difficulty,
      next: 0.3 + Math.random() * 0.3,
      mood: Math.random() * Math.PI * 2,
      nitroDelay: null,
    },
    winner: null,
  };
}

function push(r) {
  r.vel += UNIT * DRAG * (r.nitro > 0 ? NITRO_MULT : 1);
  r.typed++;
  r.combo++;
  if (r.combo > r.maxCombo) r.maxCombo = r.combo;
  if (r.nitro <= 0) r.charge = Math.min(1, r.charge + CHARGE_PER_CHAR);
}

function slip(r) {
  r.vel *= 0.78;
  r.combo = 0;
  r.errors++;
  r.charge = Math.max(0, r.charge - 0.15);
  r.wobble = 1;
}

export function fireNitro(r) {
  if (r.charge < 1 || r.nitro > 0 || r.finish != null) return false;
  r.charge = 0;
  r.nitro = NITRO_TIME;
  r.vel += UNIT * 2;
  return true;
}

// Returns 'ok' | 'word' (finished a word) | 'miss' | null (input ignored)
export function typeChar(race, ch) {
  if (race.phase !== 'racing' || race.player.finish != null) return null;
  const want = race.text[race.i];
  if (ch === want) {
    race.i++;
    push(race.player);
    return want !== ' ' && race.text[race.i] === ' ' ? 'word' : 'ok';
  }
  slip(race.player);
  race.missAt = performance.now();
  return 'miss';
}

function integrate(r, dt, race, events, who) {
  r.pos += r.vel * dt;
  r.vel *= Math.exp(-DRAG * dt);
  if (r.vel > r.topVel) r.topVel = r.vel;
  if (r.nitro > 0) r.nitro = Math.max(0, r.nitro - dt);
  if (r.wobble > 0) r.wobble = Math.max(0, r.wobble - dt * 2.4);
  if (r.finish == null && r.pos >= race.trackLen) {
    // the line was crossed part-way through this step
    r.finish = Math.max(0.01, race.t - (r.pos - race.trackLen) / Math.max(r.vel, 1));
    if (!race.winner && !race.remote) race.winner = who;
    events.push({ type: 'finish', who });
  }
}

function runBot(race, dt, events) {
  const { ai, bot } = race;
  if (bot.finish != null) return;
  ai.next -= dt;
  while (ai.next <= 0) {
    if (Math.random() < ai.diff.typo) {
      slip(bot);
      ai.next += 0.25 + Math.random() * 0.3;
      events.push({ type: 'botSlip' });
    } else {
      push(bot);
    }
    const base = 60 / (ai.diff.wpm * 5);
    const mood = 1 + 0.14 * Math.sin(race.t * 0.5 + ai.mood);
    ai.next += base * mood * (0.55 + Math.random() * 0.9);
  }
  if (bot.charge >= 1 && bot.nitro <= 0) {
    if (ai.nitroDelay == null) ai.nitroDelay = 0.4 + Math.random() * 2.5;
    ai.nitroDelay -= dt;
    if (ai.nitroDelay <= 0) {
      ai.nitroDelay = null;
      if (fireNitro(bot)) events.push({ type: 'botNitro' });
    }
  }
}

// Takes a state from the friend's browser. Returns what changed, for effects.
export function applyRemote(race, s) {
  const b = race.bot;
  const events = [];
  if (s.nitro > 0 && b.nitro <= 0) events.push('nitro');
  if (s.errors > b.errors) {
    events.push('slip');
    b.wobble = 1;
  }
  if (s.finish != null && b.finish == null) events.push('finish');
  Object.assign(b, { nitro: s.nitro, typed: s.typed, errors: s.errors, topVel: s.topVel, maxCombo: s.maxCombo, finish: s.finish });
  race.net = { t: s.t, pos: s.pos, vel: s.vel, age: 0 };
  return events;
}

function stepRemote(race, dt, events) {
  const { player, bot, net } = race;
  race.t += dt;
  integrate(player, dt, race, events, 'player');
  // Between states the friend's car coasts on, and eases onto where they really are.
  if (net) {
    net.age += dt;
    const ahead = Math.min(net.age, 0.6);
    const target = net.pos + (net.vel * (1 - Math.exp(-DRAG * ahead))) / DRAG;
    bot.vel += (net.vel * Math.exp(-DRAG * net.age) - bot.vel) * Math.min(1, dt * 10);
    bot.pos = Math.max(bot.pos, bot.pos + bot.vel * dt + (target - bot.pos) * Math.min(1, dt * 5));
  }
  if (bot.wobble > 0) bot.wobble = Math.max(0, bot.wobble - dt * 2.4);
  // Both cars are timed on their own clocks, so a win only counts once the friend is known
  // to have been still driving at that moment.
  if (race.phase === 'racing' && player.finish != null) {
    if (bot.finish != null) race.winner = player.finish <= bot.finish ? 'player' : 'bot';
    else if (bot.left || (net && net.t > player.finish)) race.winner = 'player';
    if (race.winner) race.phase = 'finished';
  }
  return events;
}

export function step(race, dt) {
  const events = [];
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    const n = Math.ceil(race.countdown);
    if (n < race.lastCount && n >= 1 && n <= 3) {
      race.lastCount = n;
      events.push({ type: 'count', n });
    }
    if (race.countdown <= 0) {
      race.phase = 'racing';
      events.push({ type: 'go' });
    }
    return events;
  }
  if (race.remote) return stepRemote(race, dt, events);
  if (race.phase === 'racing') {
    race.t += dt;
    runBot(race, dt, events);
  }
  integrate(race.player, dt, race, events, 'player');
  integrate(race.bot, dt, race, events, 'bot');
  if (race.phase === 'racing' && race.player.finish != null) race.phase = 'finished';
  return events;
}

export function wpmOf(r, t) {
  const time = r.finish ?? t;
  return time > 0.5 ? Math.round(r.typed / 5 / (time / 60)) : 0;
}

export function accuracyOf(r) {
  const total = r.typed + r.errors;
  return total ? Math.round((r.typed / total) * 100) : 100;
}
