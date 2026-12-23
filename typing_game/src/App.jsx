import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { RaceScene } from './game/scene.js';
import { VEHICLES } from './game/vehicles.js';
import { loadAssets } from './game/assets.js';
import { BOT_NAMES, TAUNTS, generateText, pick } from './game/words.js';
import { DIFFICULTIES, KMH, LENGTHS, UNIT, accuracyOf, createRace, fireNitro, step, typeChar, wpmOf } from './game/sim.js';
import Menu from './components/Menu.jsx';
import Hud from './components/Hud.jsx';
import Results from './components/Results.jsx';

export const COLORS = [
  { id: 'blue', hex: '#1f7fd6', label: 'Racing Blue' },
  { id: 'orange', hex: '#f0641e', label: 'Sunset Orange' },
  { id: 'green', hex: '#1f9a55', label: 'Forest Green' },
  { id: 'red', hex: '#d92b2b', label: 'Signal Red' },
  { id: 'yellow', hex: '#f2c230', label: 'Taxi Yellow' },
];

const SAVE_KEY = 'nitro-keys.v1';
const DEFAULTS = { name: '', color: 'blue', vehicle: 'sports', difficulty: 'racer', length: 'circuit', mode: 'words', best: 0, wins: 0, races: 0 };

function loadSave() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}

const colorHex = (id) => (COLORS.find((c) => c.id === id) || COLORS[0]).hex;
const rivalHex = (id) => COLORS[(Math.max(0, COLORS.findIndex((c) => c.id === id)) + 1) % COLORS.length].hex;
const vehicleId = (id) => (VEHICLES.find((v) => v.id === id) || VEHICLES[0]).id;
const rivalVehicle = (id) => VEHICLES[(VEHICLES.findIndex((v) => v.id === vehicleId(id)) + 1) % VEHICLES.length].id;

function currentWord(text, i) {
  const start = text.lastIndexOf(' ', i - 1) + 1;
  let end = text.indexOf(' ', start);
  if (end === -1) end = text.length;
  return [text.slice(start, end), Math.min(i, end) - start];
}

export default function App() {
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const raceRef = useRef(null);
  const tickRef = useRef(null);
  const timers = useRef([]);
  const live = useRef({ acc: 0, lead: 0, chatAt: -10, clock: 0 });

  const [screen, setScreen] = useState('menu'); // menu | race | results
  const [save, setSave] = useState(loadSave);
  const [chat, setChat] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(0); // 0..1 while assets load, then null
  const [failed, setFailed] = useState(false);
  const [rival, setRival] = useState({ name: BOT_NAMES[0], hex: rivalHex(save.color) });
  const [, bump] = useReducer((x) => x + 1, 0);

  const update = useCallback((patch) => setSave((s) => ({ ...s, ...patch })), []);

  useEffect(() => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  }, [save]);

  // The 3D scene lives for the whole session, behind every screen.
  useEffect(() => {
    let scene = null;
    let gone = false;
    loadAssets((f) => !gone && setLoading((v) => (v == null ? v : Math.max(v, f * 0.98))))
      .then((assets) => {
        if (gone) return;
        scene = new RaceScene(mountRef.current, assets);
        sceneRef.current = scene;
        scene.onTick = (dt) => tickRef.current?.(dt);
        if (import.meta.env.DEV) window.__game = { scene, raceRef };
        setLoading(null);
      })
      .catch((err) => {
        console.error(err);
        if (!gone) setFailed(true);
      });
    return () => {
      gone = true;
      sceneRef.current = null;
      scene?.dispose();
    };
  }, []);

  // Garage preview follows the selected colour.
  useEffect(() => {
    if (screen !== 'menu' || loading != null) return;
    sceneRef.current?.setCars({
      playerColor: colorHex(save.color),
      botColor: rivalHex(save.color),
      playerName: save.name.trim(),
      botName: '',
      playerType: vehicleId(save.vehicle),
      botType: rivalVehicle(save.vehicle),
    });
  }, [save.color, save.vehicle, save.name, screen, loading]);

  const say = useCallback((kind, force = false) => {
    const l = live.current;
    if (!force && l.clock - l.chatAt < 4) return;
    l.chatAt = l.clock;
    setChat({ text: pick(TAUNTS[kind]), id: Math.random() });
  }, []);

  useEffect(() => {
    if (!chat) return;
    const t = setTimeout(() => setChat(null), 3400);
    return () => clearTimeout(t);
  }, [chat]);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const startRace = useCallback(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    clearTimers();
    document.activeElement?.blur();
    const length = LENGTHS.find((l) => l.id === save.length) || LENGTHS[1];
    const difficulty = DIFFICULTIES.find((d) => d.id === save.difficulty) || DIFFICULTIES[1];
    const playerName = save.name.trim() || 'Player One';
    const others = VEHICLES.filter((v) => v.id !== vehicleId(save.vehicle));
    const bot = { name: pick(BOT_NAMES), hex: rivalHex(save.color), type: pick(others).id };
    const race = createRace({
      text: generateText(save.mode, length.chars * 4),
      lengthChars: length.chars,
      difficulty,
      playerName,
      botName: bot.name,
    });
    raceRef.current = race;
    live.current = { acc: 0, lead: 0, chatAt: -10, clock: 0 };
    scene.buildTrack(race.trackLen);
    scene.setCars({ playerColor: colorHex(save.color), botColor: bot.hex, playerName, botName: bot.name, playerType: vehicleId(save.vehicle), botType: bot.type });
    scene.setWord(...currentWord(race.text, 0));
    scene.view = { mode: 'race', p: race.player, b: race.bot, intro: 0, winner: null };
    setRival(bot);
    setChat(null);
    setResult(null);
    setScreen('race');
  }, [save]);

  const goMenu = useCallback(() => {
    clearTimers();
    raceRef.current = null;
    const scene = sceneRef.current;
    if (scene) {
      scene.view = { mode: 'menu', p: scene.idle, b: scene.idle, intro: 1, winner: null };
      scene.snapCamera();
    }
    setChat(null);
    setScreen('menu');
  }, []);

  const finishRace = (race) => {
    const scene = sceneRef.current;
    const won = race.winner === 'player';
    const p = race.player;
    const b = race.bot;
    const wpm = wpmOf(p, race.t);
    scene.view.mode = 'finish';
    scene.view.winner = race.winner;
    say(won ? 'botLose' : 'botWin', true);
    const record = wpm > save.best;
    setResult({
      won,
      record,
      difficulty: race.ai.diff.label,
      player: { name: p.name, wpm, accuracy: accuracyOf(p), time: p.finish, top: Math.round(p.topVel * KMH), combo: p.maxCombo },
      bot: { name: b.name, wpm: wpmOf(b, race.t), accuracy: accuracyOf(b), time: b.finish, top: Math.round(b.topVel * KMH), combo: b.maxCombo },
      gap: b.finish != null ? p.finish - b.finish : null,
      behind: Math.max(0, Math.round(((race.trackLen - b.pos) / race.trackLen) * 100)),
    });
    setSave((s) => ({ ...s, best: Math.max(s.best, wpm), wins: s.wins + (won ? 1 : 0), races: s.races + 1 }));
    timers.current.push(setTimeout(() => setScreen('results'), 2200));
  };

  // Per-frame game tick, called by the scene's render loop.
  tickRef.current = (dt) => {
    const race = raceRef.current;
    const scene = sceneRef.current;
    if (!race || !scene) return;
    const l = live.current;
    l.clock += dt;
    // Fixed-size substeps keep race time tied to the wall clock even when frames are slow.
    let left = dt;
    while (left > 1e-6) {
      const h = Math.min(left, 1 / 30);
      left -= h;
      const wasRacing = race.phase === 'racing';
      for (const e of step(race, h)) {
        if (e.type === 'go') say('start', true);
        else if (e.type === 'botNitro') {
          scene.nitroBurst('bot');
          say('botNitro');
        } else if (e.type === 'botSlip') {
          scene.sparks('bot');
          if (Math.random() < 0.35) say('botSlip');
        } else if (e.type === 'finish' && e.who === 'bot' && race.player.finish == null) {
          say('botWin', true);
        }
      }
      if (wasRacing && race.phase === 'finished') finishRace(race);
    }

    scene.view.intro = race.phase === 'countdown' ? 1 - race.countdown / race.countdownTotal : 1;

    if (race.phase === 'racing') {
      const gap = race.player.pos - race.bot.pos;
      const lead = gap > UNIT * 3 ? 1 : gap < -UNIT * 3 ? -1 : l.lead;
      if (lead !== l.lead) {
        if (l.lead !== 0 || race.t > 4) say(lead > 0 ? 'playerLead' : 'botLead');
        l.lead = lead;
      }
    }

    l.acc += dt;
    if (l.acc > 0.07) {
      l.acc = 0;
      bump();
    }
  };

  // Keyboard
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (screen === 'race') {
        const race = raceRef.current;
        const scene = sceneRef.current;
        if (e.key === 'Escape') return goMenu();
        if (!race) return;
        if (e.key === 'Enter' || e.key === 'Tab') {
          e.preventDefault();
          if (race.phase === 'racing' && fireNitro(race.player)) {
            scene.nitroBurst('player');
            say('playerNitro');
            bump();
          }
          return;
        }
        if (e.key.length !== 1) return;
        e.preventDefault();
        const res = typeChar(race, e.key);
        if (!res) return;
        if (res === 'miss') scene.sparks('player');
        else {
          if (res === 'word') scene.popWord();
          scene.setWord(...currentWord(race.text, race.i));
        }
        bump();
      } else if (e.target.closest?.('button, input')) {
        // focused controls handle their own Enter (click / form submit)
      } else if (screen === 'results') {
        if (e.key === 'Enter') startRace();
        else if (e.key === 'Escape') goMenu();
      } else if (screen === 'menu' && e.key === 'Enter') {
        startRace();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, startRace, goMenu, say]);

  const race = raceRef.current;
  return (
    <div className="app" style={{ '--me': colorHex(save.color), '--rival': rival.hex }}>
      <div className="stage" ref={mountRef} />
      <div className="vignette" />
      {screen === 'menu' && loading == null && <Menu save={save} update={update} onStart={startRace} colors={COLORS} />}
      {screen === 'race' && race && <Hud race={race} chat={chat} onQuit={goMenu} />}
      {screen === 'results' && result && <Results result={result} best={save.best} onAgain={startRace} onMenu={goMenu} />}
      {loading != null && (
        <div className="loading">
          <b>NITRO KEYS</b>
          {failed ? (
            <span>Could not load the game assets. Check that the dev server is running, then reload.</span>
          ) : (
            <>
              <div className="bar">
                <i style={{ width: `${Math.round(loading * 100)}%` }} />
              </div>
              <span>Loading Sindhu Bhavan Road… {Math.round(loading * 100)}%</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
