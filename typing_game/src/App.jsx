import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { RaceScene } from './game/scene.js';
import { VEHICLES } from './game/vehicles.js';
import { loadAssets } from './game/assets.js';
import { BOT_NAMES, TAUNTS, generateText, pick } from './game/words.js';
import { DIFFICULTIES, KMH, LENGTHS, UNIT, accuracyOf, applyRemote, createRace, fireNitro, step, typeChar, wpmOf } from './game/sim.js';
import { Room, cleanCode, readDriver, readStart, readState } from './game/net.js';
import Lobby from './components/Lobby.jsx';
import Menu from './components/Menu.jsx';
import Hud from './components/Hud.jsx';
import Results from './components/Results.jsx';

export const COLORS = [
  { id: 'blue', hex: '#1d4f86', label: 'Racing Blue' },
  { id: 'orange', hex: '#b9481c', label: 'Sunset Orange' },
  { id: 'green', hex: '#23513a', label: 'Forest Green' },
  { id: 'red', hex: '#9c1c1f', label: 'Signal Red' },
  { id: 'yellow', hex: '#d3a127', label: 'Taxi Yellow' },
];

const INVITE = cleanCode(new URLSearchParams(window.location.search).get('room'));
const SAVE_KEY = 'nitro-keys.v1';
const DEFAULTS = { name: '', color: 'blue', vehicle: 'sports', difficulty: 'racer', length: 'circuit', mode: 'words', against: 'computer', best: 0, wins: 0, races: 0 };

function loadSave() {
  try {
    const saved = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') };
    return INVITE ? { ...saved, against: 'friend' } : saved;
  } catch {
    return { ...DEFAULTS };
  }
}

const colorHex = (id) => (COLORS.find((c) => c.id === id) || COLORS[0]).hex;
const rivalHex = (id) => COLORS[(Math.max(0, COLORS.findIndex((c) => c.id === id)) + 1) % COLORS.length].hex;
// Two cars in the same paint are hard to tell apart, so repaint the friend's if they match.
const friendHex = (mine, theirs) => (colorHex(mine) === colorHex(theirs) ? rivalHex(mine) : colorHex(theirs));
const vehicleId = (id) => (VEHICLES.find((v) => v.id === id) || VEHICLES[0]).id;
const rivalVehicle = (id) => VEHICLES[(VEHICLES.findIndex((v) => v.id === vehicleId(id)) + 1) % VEHICLES.length].id;

export default function App() {
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const raceRef = useRef(null);
  const tickRef = useRef(null);
  const timers = useRef([]);
  const live = useRef({ acc: 0, lead: 0, chatAt: -10, clock: 0 });

  const netRef = useRef(null); // the open Room, when playing with a friend
  const [room, setRoom] = useState(null); // { role, code, peer, settings, waiting, error }
  const [screen, setScreen] = useState('menu'); // menu | lobby | race | results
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
        if (import.meta.env.DEV) window.__game = { scene, raceRef, netRef };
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

  const peerDriver = room?.peer?.driver;

  // Garage preview follows the selected colour.
  useEffect(() => {
    if ((screen !== 'menu' && screen !== 'lobby') || loading != null) return;
    sceneRef.current?.setCars({
      playerColor: colorHex(save.color),
      botColor: peerDriver ? friendHex(save.color, peerDriver.color) : rivalHex(save.color),
      playerName: save.name.trim(),
      botName: peerDriver ? peerDriver.name : '',
      playerType: vehicleId(save.vehicle),
      botType: peerDriver ? vehicleId(peerDriver.vehicle) : rivalVehicle(save.vehicle),
    });
  }, [save.color, save.vehicle, save.name, screen, loading, peerDriver]);

  const say = useCallback((kind, force = false) => {
    const l = live.current;
    if (raceRef.current?.remote) return; // never put words in a friend's mouth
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

  // Both kinds of race start here. `bot` is the other car: { name, hex, type }.
  const beginRace = (race, bot) => {
    const scene = sceneRef.current;
    clearTimers();
    document.activeElement?.blur();
    raceRef.current = race;
    live.current = { acc: 0, lead: 0, chatAt: -10, clock: 0, sent: 0, wall: performance.now() };
    scene.buildTrack(race.trackLen);
    scene.setCars({ playerColor: colorHex(save.color), botColor: bot.hex, playerName: race.player.name, botName: bot.name, playerType: vehicleId(save.vehicle), botType: bot.type });
    scene.view = { mode: 'race', p: race.player, b: race.bot, intro: 0, winner: null };
    setRival(bot);
    setChat(null);
    setResult(null);
    setScreen('race');
  };
  const myName = save.name.trim() || 'Player One';
  const lengthOf = (id) => LENGTHS.find((l) => l.id === id) || LENGTHS[1];

  const startRace = useCallback(() => {
    if (!sceneRef.current) return;
    const { chars } = lengthOf(save.length);
    const others = VEHICLES.filter((v) => v.id !== vehicleId(save.vehicle));
    const bot = { name: pick(BOT_NAMES), hex: rivalHex(save.color), type: pick(others).id };
    const difficulty = DIFFICULTIES.find((d) => d.id === save.difficulty) || DIFFICULTIES[1];
    beginRace(createRace({ text: generateText(save.mode, chars * 4), lengthChars: chars, difficulty, playerName: myName, botName: bot.name }), bot);
  }, [save]);

  // ---------- playing with a friend ----------

  const patchRoom = (patch) => setRoom((r) => (r ? { ...r, ...(typeof patch === 'function' ? patch(r) : patch) } : r));
  const sendMe = (status) => {
    const net = netRef.current;
    if (!net) return;
    if (status) net.status = status;
    net.send({ type: 'driver', name: myName, color: save.color, vehicle: save.vehicle, status: net.status });
    if (net.role === 'host') net.send({ type: 'settings', length: save.length, mode: save.mode });
  };

  const beginFriendRace = ({ text, lengthChars }) => {
    const net = netRef.current;
    const d = net.driver;
    sendMe('race');
    patchRoom({ waiting: false });
    beginRace(createRace({ text, lengthChars, difficulty: DIFFICULTIES[1], playerName: myName, botName: d.name, remote: true }), {
      name: d.name,
      hex: friendHex(save.color, d.color),
      type: vehicleId(d.vehicle),
    });
  };

  // The host picks the words. It waits half a round trip so both countdowns run together.
  const hostStart = () => {
    const net = netRef.current;
    if (!sceneRef.current || net?.role !== 'host' || !net.ready || !net.driver || net.starting) return;
    const { chars } = lengthOf(save.length);
    const start = { text: generateText(save.mode, chars * 4).slice(0, 8000), lengthChars: chars };
    net.starting = true;
    net.send({ type: 'start', ...start });
    setTimeout(() => {
      net.starting = false;
      if (netRef.current === net && net.ready) beginFriendRace(start);
    }, Math.min(400, net.rtt / 2));
  };

  // Replaced every render, so a message always sees the current state.
  const netOn = useRef({});
  netOn.current = {
    onOpen: (code) => patchRoom({ code }),
    onPeer: () => sendMe('lobby'),
    onMessage: (m) => {
      const net = netRef.current;
      const race = raceRef.current;
      if (m.type === 'driver') {
        const d = readDriver(m);
        const same = net.driver && net.driver.name === d.name && net.driver.color === d.color && net.driver.vehicle === d.vehicle;
        if (!same) net.driver = d;
        const was = net.peerStatus;
        net.peerStatus = ['lobby', 'race', 'results', 'ready'].includes(m.status) ? m.status : 'lobby';
        // Going back to the room mid-race gives it up.
        if (net.peerStatus === 'lobby' && was === 'race' && race?.remote && race.bot.finish == null) race.bot.left = true;
        patchRoom({ peer: { ...net.driver, driver: net.driver, status: net.peerStatus } });
        if (net.role === 'host' && net.status === 'ready' && ['lobby', 'ready'].includes(net.peerStatus)) hostStart();
      } else if (m.type === 'settings') {
        patchRoom({ settings: { length: String(m.length), mode: String(m.mode) } });
      } else if (m.type === 'start' && net.role === 'guest' && net.driver) {
        const start = readStart(m);
        if (start && sceneRef.current) beginFriendRace(start);
      } else if (m.type === 'state' && race?.remote && race.phase !== 'countdown') {
        const scene = sceneRef.current;
        for (const e of applyRemote(race, readState(m))) {
          if (e === 'nitro') scene.launch('bot');
          else if (e === 'slip') scene.skid('bot');
          else if (e === 'finish' && race.phase === 'finished') setResult((r) => r && { ...r, ...friendResult(race) });
        }
      }
    },
    onPeerGone: () => {
      const net = netRef.current;
      net.driver = null;
      net.starting = false;
      const race = raceRef.current;
      if (race?.remote && race.bot.finish == null) race.bot.left = true;
      if (race?.phase === 'finished') setResult((r) => r && { ...r, left: r.bot.time == null });
      patchRoom({ peer: null, waiting: false, ...(net.role === 'guest' && !race ? { error: 'Your friend closed the room.' } : {}) });
      if (net.role === 'guest') {
        net.close();
        net.over = true;
      }
    },
    onError: (error) => patchRoom({ error, peer: null }),
  };

  const openRoom = (role, code) => {
    netRef.current?.close();
    const call = (name) => (...a) => netRef.current === net && netOn.current[name](...a);
    const net = new Room(role, Object.fromEntries(['onOpen', 'onPeer', 'onMessage', 'onPeerGone', 'onError'].map((k) => [k, call(k)])));
    net.status = 'lobby';
    netRef.current = net;
    setRoom({ role, code: role === 'guest' ? code : '', peer: null, settings: null, waiting: false, error: '' });
    setScreen('lobby');
    net.open(code);
  };

  const leaveRoom = () => {
    netRef.current?.close();
    netRef.current = null;
    setRoom(null);
    // A used invite should not pull a later reload back into an old room.
    if (window.location.search) window.history.replaceState(null, '', window.location.pathname);
    goMenu();
  };

  // From a race or the results back to the lobby, keeping the connection.
  const goLobby = () => {
    const over = netRef.current?.over;
    goMenu();
    if (over) patchRoom({ error: 'Your friend closed the room.' });
    setScreen('lobby');
    patchRoom({ waiting: false });
    sendMe('lobby');
  };

  const rematch = () => {
    const net = netRef.current;
    if (!net?.ready || net.status === 'ready') return;
    sendMe('ready');
    patchRoom({ waiting: true });
    if (net.role === 'host' && ['lobby', 'ready'].includes(net.peerStatus)) hostStart();
  };

  useEffect(() => {
    if (screen === 'lobby') sendMe();
  }, [save.length, save.mode]);
  useEffect(() => () => netRef.current?.close(), []);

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

  const friendResult = (race) => {
    const { player: p, bot: b } = race;
    return {
      left: !!b.left && b.finish == null,
      bot: { name: b.name, wpm: wpmOf(b, race.t), accuracy: accuracyOf(b), time: b.finish, top: Math.round(b.topVel * KMH), combo: b.maxCombo },
      gap: b.finish != null ? p.finish - b.finish : null,
    };
  };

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
    if (race.remote) setResult((r) => ({ ...r, ...friendResult(race) }));
    timers.current.push(
      setTimeout(() => {
        setScreen('results');
        if (race.remote) sendMe('results');
      }, 2200)
    );
  };

  // Per-frame game tick, called by the scene's render loop.
  tickRef.current = (dt) => {
    const race = raceRef.current;
    const scene = sceneRef.current;
    if (!race || !scene) return;
    const l = live.current;
    if (race.remote) {
      // Race on the wall clock: a hidden tab must not stop one driver's watch.
      const now = performance.now();
      dt = Math.min(120, (now - l.wall) / 1000);
      l.wall = now;
      l.sent += dt;
      if (l.sent > 0.066 && race.phase !== 'countdown') {
        l.sent = 0;
        const p = race.player;
        netRef.current?.send({ type: 'state', t: race.t, pos: p.pos, vel: p.vel, nitro: p.nitro, typed: p.typed, errors: p.errors, topVel: p.topVel, maxCombo: p.maxCombo, finish: p.finish });
      }
    }
    l.clock += dt;
    // Fixed-size substeps keep race time tied to the wall clock even when frames are slow.
    let left = dt;
    while (left > 1e-6) {
      const h = Math.min(left, 1 / 30);
      left -= h;
      const wasRacing = race.phase === 'racing';
      for (const e of step(race, h)) {
        if (e.type === 'go') {
          say('start', true);
          scene.launch('player');
          scene.launch('bot');
        }
        else if (e.type === 'botNitro') {
          scene.launch('bot');
          say('botNitro');
        } else if (e.type === 'botSlip') {
          scene.skid('bot');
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
        if (e.key === 'Escape') return race?.remote ? goLobby() : goMenu();
        if (!race) return;
        if (e.key === 'Enter' || e.key === 'Tab') {
          e.preventDefault();
          if (race.phase === 'racing' && fireNitro(race.player)) {
            scene.launch('player');
            say('playerNitro');
            bump();
          }
          return;
        }
        if (e.key.length !== 1) return;
        e.preventDefault();
        const res = typeChar(race, e.key);
        if (!res) return;
        if (res === 'miss') scene.skid('player');
        bump();
      } else if (e.target.closest?.('button, input')) {
        // focused controls handle their own Enter (click / form submit)
      } else if (screen === 'results') {
        if (e.key === 'Enter') room ? rematch() : startRace();
        else if (e.key === 'Escape') room ? goLobby() : goMenu();
      } else if (screen === 'menu' && e.key === 'Enter' && save.against !== 'friend') {
        startRace();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, startRace, goMenu, say, room, save]);

  const race = raceRef.current;
  return (
    <div className="app" style={{ '--me': colorHex(save.color), '--rival': rival.hex }}>
      <div className="stage" ref={mountRef} />
      <div className="vignette" />
      {screen === 'menu' && loading == null && <Menu save={save} update={update} onStart={startRace} onHost={() => openRoom('host')} onJoin={(code) => openRoom('guest', code)} invite={INVITE} colors={COLORS} />}
      {screen === 'lobby' && room && <Lobby room={room} me={myName} save={save} update={update} colors={COLORS} onStart={hostStart} onLeave={leaveRoom} />}
      {screen === 'race' && race && <Hud race={race} chat={chat} onQuit={race.remote ? goLobby : goMenu} />}
      {screen === 'results' && result && <Results result={result} best={save.best} online={room} onAgain={room ? rematch : startRace} onMenu={room ? goLobby : goMenu} />}
      {loading != null && (
        <div className="loading">
          <b>Nitro Keys</b>
          {failed ? (
            <span>Could not load the game assets. Check that the dev server is running, then reload.</span>
          ) : (
            <>
              <div className="bar">
                <i style={{ width: `${Math.round(loading * 100)}%` }} />
              </div>
              <span>Loading the highway… {Math.round(loading * 100)}%</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
