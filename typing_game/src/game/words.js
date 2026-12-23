const WORDS = `the of and to in is you that it he was for on are as with his they at be this have from or one had by word but not what all were we when your can said there use an each which she do how their if will up other about out many then them these so some her would make like him into time has look two more write go see number no way could people my than first water been call who oil its now find long down day did get come made may part over new sound take only little work know place year live me back give most very after thing our just name good sentence man think say great where help through much before line right too mean old any same tell boy follow came want show also around form three small set put end does another well large must big even such because turn here why ask went men read need land different home us move try kind hand picture again change off play spell air away animal house point page letter mother answer found study still learn should world high every near add food between own below country plant last school father keep tree never start city earth eye light thought head under story saw left few while along might close something seem next hard open example begin life always those both paper together got group often run important until children side feet car mile night walk white sea began grow took river four carry state once book hear stop without second later miss idea enough eat face watch far real almost let above girl sometimes mountain cut young talk soon list song being leave family speed race fast road drive engine turbo track wheel finish`.split(
  /\s+/
);

const SENTENCES = [
  'The green light drops and every key becomes a throttle.',
  'Fast fingers win races, but calm fingers win championships.',
  'She shifted gears, leaned into the curve, and never looked back.',
  'A quiet engine hums beneath the hood, waiting for the next word.',
  'Rain on the highway turns the city lights into long ribbons of color.',
  'Keep your eyes ahead of your hands, and the road will open up.',
  'Every mistake costs a little speed, so breathe, reset, and go again.',
  'The rival in the next lane never sleeps, never blinks, never brakes.',
  'Midnight traffic fades away once you pass the last exit sign.',
  'Rhythm beats raw speed; find the beat and the letters fall in line.',
  'Neon signs flicker over empty streets while the tires sing below.',
  'He typed the final line, hit the boost, and crossed in a blur.',
  'Small steady gains add up to a lead nobody can close.',
  'The finish gate glows in the distance like a second moon.',
  'Warm tires, clear head, light touch; that is the whole secret.',
  'Somewhere past the skyline, the road keeps going without us.',
  'Practice makes the home row feel like the driver seat.',
  'Hold the streak, fill the tank, and save the nitro for the end.',
  'A clean run feels better than a lucky win, most of the time.',
  'Check the mirror, smile at the headlights, then leave them behind.',
  'Words are just corners; take each one smoothly and stay on line.',
  'The crowd cannot hear the keyboard, but they can see the speed.',
  'Under the bridge, over the river, and straight on to the flag.',
  'Nobody remembers the typo if you still take the checkered flag.',
];

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function generateText(mode, minChars) {
  const parts = [];
  let len = 0;
  if (mode === 'sentences') {
    while (len < minChars) {
      for (const s of shuffle(SENTENCES)) {
        parts.push(s);
        len += s.length + 1;
        if (len >= minChars) break;
      }
    }
  } else {
    let last = '';
    while (len < minChars) {
      const w = WORDS[Math.floor(Math.random() * WORDS.length)];
      if (w === last) continue;
      last = w;
      parts.push(w);
      len += w.length + 1;
    }
  }
  return parts.join(' ');
}

export const BOT_NAMES = [
  'Clackbot 3000',
  'Qwerty Quinn',
  'Sir Tapsalot',
  'Vexa Mk-II',
  'Turbo Tabby',
  'Caps Lockhart',
  'Ctrl Freak',
  'Zed Shift',
];

export const TAUNTS = {
  start: ['Try to keep up, human.', 'Warm fingers? You will need them.', 'My keys are already hot.', 'See you at the finish. Eventually.'],
  botLead: ['Objects in mirror are losing.', 'Is your keyboard plugged in?', 'I can slow down if you ask nicely.', 'Enjoy the view of my taillights.'],
  playerLead: ['Hey! No fair, you practiced.', 'Recalculating... this is not ideal.', 'Okay, okay. Nice hands.', 'Do not get comfortable up there.'],
  botNitro: ['NITRO! Bye bye!', 'Boosters online.', 'Hold my coolant.'],
  playerNitro: ['Whoa, where did you get that?!', 'That boost should be illegal.'],
  botSlip: ['Ugh. Sticky key.', 'Typo. Blame the firmware.'],
  botWin: ['GG. Better luck next lap.', 'Flawless. As computed.', 'Winner: me. Shocking.'],
  botLose: ['Impossible... rematch. Now.', 'I let you win. Obviously.', 'Respect. Those fingers fly.'],
};

export function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}
