/** A pretend micro:bit pair for the offline preview. Replaces the official USB library here only. */
const on = {};
let board = 0; // each Connect swaps boards: 1st is the robot's micro:bit, 2nd is the link
let armed = false;
let timer = null;
const say = (line) => setTimeout(() => on.serialdata?.({ data: `${line}\r\n` }), 30);
if (!navigator.usb) Object.defineProperty(navigator, 'usb', { value: {}, configurable: true });

export const createUSBConnection = () => ({
  addEventListener: (k, f) => { on[k] = f; },
  initialize: async () => {},
  connect: async () => { board += 1; on.status({ status: 'Connected' }); },
  disconnect: async () => { armed = false; on.status({ status: 'Disconnected' }); },
  getBoardVersion: () => 'V2',
  flash: async (source, { progress }) => {
    await source('V2');
    for (let i = 1; i <= 5; i++) { progress('FullFlashing', i / 5); await new Promise((r) => setTimeout(r, 120)); }
    window.sentHexes = (window.sentHexes || 0) + 1;
  },
  serialWrite: async (text) => {
    const msg = text.trim().slice(4);
    (window.robotLines ||= []).push(msg);
    if (board % 2) return; // the robot's own board has no link program
    if (msg === 'WHO') say('RB2,LINK,23');
    else if (msg === 'H') say(`RB2,PONG,live,${armed ? 1 : 0}`);
    else if (msg === 'ARM') { armed = true; say('RB2,ARMED'); }
    else if (msg === 'STOP') { clearTimeout(timer); armed = false; say('RB2,STOPPED,app'); }
    else if (armed && msg === 'A') timer = setTimeout(() => say('RB2,ALARM,touch'), 900);
    else if (armed && msg === 'K') timer = setTimeout(() => say('RB2,CARE,touch'), 900);
    else if (armed && msg.startsWith('G,')) { say(`RB2,SAY,moving ${msg.split(',')[1]}`); timer = setTimeout(() => say(`RB2,DONE,${msg.split(',')[1]}`), 900); }
  }
});
