import { FileBox, ExternalLink, TriangleAlert } from 'lucide-react';
import { Check } from '../tools/ToolBits.jsx';
import { PARTS, PRINT_FILES, PRINT_PARTS, STEPS, WIRING, cleanGuide } from './guide.js';
import { BOARD_PDF, cleanSetup, coachReady } from './setup.js';
import './roboBuddy.css';

const PORTS = ['8', '12', '13', '14'];
const WIRES = [['#8a5a33', '⊖', 'brown'], ['#d92d20', '+V', 'red'], ['#f08c00', 'SV', 'orange']];

/** The PROJECT:BIT seen from above, laid out like the photo in INEX's sheet. */
function Board({ show = [], children }) {
  const on = (k) => show.includes(k);
  return (
    <g>
      <rect x="20" y="20" width="250" height="170" rx="10" fill="#1b1f27" stroke="#64748b" />
      <circle cx="62" cy="52" r="19" fill={on('jack') ? '#475569' : '#2c333f'} stroke="#64748b" />
      <text x="62" y="82" className="rb-b">adapter</text>
      <rect x="92" y="24" width="46" height="28" rx="3" fill="#1d6fd6" stroke={on('battery') ? '#ffd35a' : 'none'} strokeWidth="3" />
      <circle cx="104" cy="38" r="7" fill="#cbd5e1" /><circle cx="126" cy="38" r="7" fill="#cbd5e1" />
      <text x="104" y="64" className="rb-b">+</text><text x="126" y="64" className="rb-b">−</text>
      <rect x="30" y="104" width="230" height="17" rx="3" fill={on('slot') ? '#ffd35a' : '#3a4250'} />
      <text x="145" y="116" className="rb-b" style={on('slot') ? { fill: '#1b1f27' } : undefined}>micro:bit slot</text>
      <rect x="34" y="136" width="18" height="32" rx="3" fill={on('switch') ? '#ffd35a' : '#94a3b8'} /><text x="43" y="182" className="rb-b">switch</text>
      {[0, 1, 2].map((i) => <g key={i}><rect x={76 + i * 14} y="140" width="10" height="28" fill="#3a4250" /><text x={81 + i * 14} y="181" className="rb-b">{i}</text></g>)}
      {['8', '12', '13', '14', '15', '16'].map((n, i) => <g key={n}><rect x={166 + i * 16} y="140" width="10" height="28" fill="#3a4250" /><text x={171 + i * 16} y="181" className="rb-b">{n}</text></g>)}
      {PORTS.map((n, c) => (
        <g key={n}>
          {WIRES.map(([color], row) => <rect key={color} x={184 + c * 18} y={38 + row * 15} width="11" height="11" rx="2" fill={on('ports') ? color : '#3a4250'} />)}
          <text x={189.5 + c * 18} y="97" className="rb-b rb-b-lg">{n}</text>
        </g>
      ))}
      <text x="217" y="33" className="rb-b">SERVO</text>
      {WIRES.map(([, label], row) => <text key={label} x="170" y={47 + row * 15} className="rb-b">{label}</text>)}
      {children}
    </g>
  );
}

export function WiringDiagram() {
  return (
    <svg className="rb-wiring" viewBox="0 0 470 262" role="img" aria-label="Wiring diagram. Left hip servo to port 8, right hip to 12, left foot to 13, right foot to 14. Brown wires to the minus row, red to plus V, orange to S V. The 4 AA battery holder goes to the blue screw terminal.">
      <g transform="translate(0 62)"><Board show={['battery', 'ports']} /></g>
      {WIRING.map(([name, port], i) => {
        const y = 24 + i * 62;
        const px = 189.5 + PORTS.indexOf(port) * 18;
        const bend = 284 + (3 - i) * 7;
        return (
          <g key={port}>
            <path d={`M${px} 98 V${90 - i * 9} H${bend} V${y + 12} H340`} fill="none" stroke="#f08c00" strokeWidth="2.5" />
            <rect x="340" y={y - 8} width="118" height="42" rx="7" className="rb-box" />
            <text x="399" y={y + 8} className="rb-t">{name}</text><text x="399" y={y + 25} className="rb-t rb-t-s">port {port}</text>
          </g>
        );
      })}
      <rect x="70" y="4" width="108" height="36" rx="6" className="rb-box" /><text x="124" y="19" className="rb-t">4×AA battery</text><text x="124" y="33" className="rb-t rb-t-s">about 6 V</text>
      <path d="M104 40 V98" stroke="#d92d20" strokeWidth="3" /><path d="M126 40 V98" stroke="currentColor" strokeWidth="3" />
    </svg>
  );
}

const servo = (x, y, horn = 0) => (
  <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
    <rect x="-24" y="-13" width="48" height="26" rx="3" fill="#2f6fde" /><rect x="-32" y="-4" width="64" height="8" rx="2" fill="#2f6fde" opacity="0.6" />
    <circle cx="10" cy="0" r="7" fill="#e2e8f0" />
    {horn !== null && <rect x="7" y="-26" width="6" height="28" rx="3" fill="#f8fafc" stroke="#64748b" transform={`rotate(${horn} 10 0)`} />}
  </g>
);
const robot = ({ legs = true, feet = true, cables = false, arcs = false }) => (
  <g>
    <rect x="105" y="25" width="80" height="80" rx="10" className="rb-box" />
    <text x="145" y="68" className="rb-t rb-t-s">your body design</text>
    {[122, 168].map((x) => (
      <g key={x}>
        {legs && <rect x={x - 8} y="107" width="16" height="42" rx="3" className="rb-box" />}
        {feet && <rect x={x - 21} y="151" width="42" height="11" rx="3" fill="#7c3aed" />}
        {cables && <path d={`M${x} 156 C${x + 14} 140 ${x - 14} 124 ${x} 92`} fill="none" stroke="#f08c00" strokeWidth="3" />}
        {arcs && <path d={`M${x - 26} 140 A30 30 0 0 1 ${x + 26} 140`} fill="none" stroke="#0e7c66" strokeWidth="3" strokeDasharray="5 3" />}
      </g>
    ))}
  </g>
);
const ART = {
  parts: <>{[0, 1, 2, 3].map((i) => servo(50 + (i % 2) * 80, 50 + Math.floor(i / 2) * 50, null))}<rect x="180" y="35" width="76" height="52" rx="5" fill="#1b1f27" /><text x="218" y="65" className="rb-b">PROJECT:BIT</text><rect x="190" y="105" width="56" height="44" rx="5" fill="#334155" /><text x="218" y="131" className="rb-b">micro:bit</text><rect x="28" y="145" width="130" height="34" rx="5" className="rb-box" /><text x="93" y="166" className="rb-t">4×AA holder</text></>,
  seat: <Board show={['slot']}><rect x="75" y="66" width="140" height="40" rx="5" fill="#334155" stroke="#ffd35a" /><text x="145" y="90" className="rb-b rb-b-lg">back of micro:bit</text></Board>,
  battery: <Board show={['battery', 'switch']}><path d="M104 38 V4" stroke="#d92d20" strokeWidth="5" /><path d="M126 38 V4" stroke="#0b0d11" strokeWidth="5" /></Board>,
  ports: <Board show={['ports']} />,
  coach: <><Board show={['battery', 'switch', 'ports']} /><circle cx="245" cy="160" r="26" fill="#0e7c66" /><path d="M233 160 l8 9 l16 -18" fill="none" stroke="#fff" strokeWidth="5" /></>,
  centre: <>{[0, 1, 2, 3].map((i) => servo(85 + (i % 2) * 110, 65 + Math.floor(i / 2) * 65, null))}<text x="145" y="22" className="rb-t">all four go to 90°</text></>,
  horn: <g transform="translate(-60 -20) scale(1.5)">{servo(125, 82, 0)}<path d="M135 50 V30" stroke="#0e7c66" strokeWidth="2" strokeDasharray="4 3" /><text x="160" y="42" className="rb-t rb-t-s">straight</text></g>,
  hips: robot({ feet: false, arcs: true }), feet: robot({}), cables: robot({ cables: true }), range: robot({ arcs: true })
};

export function BuildGuide({ data, save, peek }) {
  const d = cleanGuide(data);
  const coached = coachReady(cleanSetup(peek?.('movement-test')));
  const done = (s) => (s.coach ? coached : d.done.includes(s.id));
  const toggle = (key, id, on) => save({ ...d, [key]: on ? [...d[key], id] : d[key].filter((x) => x !== id) });
  return (
    <div className="pt-tool" data-tone="purple">
      <div className="pt-alert" role="note"><TriangleAlert size={20} aria-hidden="true" /><div>
        <strong>One power source at a time</strong>
        <p>Servos only run from the 4×AA pack. Never plug USB into the robot while its battery is connected and on: the board maker warns this can damage the micro:bit.</p>
      </div></div>

      <h4 className="rb-h4">Parts list</h4>
      <div className="pt-check-grid">
        {PARTS.map((p) => <Check key={p.id} checked={d.parts.includes(p.id)} onChange={(on) => toggle('parts', p.id, on)}><b>{p.label}</b>{p.note && <small className="rb-note">{p.note}</small>}</Check>)}
      </div>

      <h4 className="rb-h4">3D print files</h4>
      {PRINT_FILES.length ? (
        <ul>{PRINT_FILES.map((f) => <li key={f.url}><a href={f.url} download>{f.label}</a></li>)}</ul>
      ) : (
        <div className="pt-alert" role="note"><FileBox size={20} aria-hidden="true" /><div>
          <strong>Not available yet</strong>
          <p>The robot body has not been designed. The files will be added here: {PRINT_PARTS.join(', ').toLowerCase()}. You can do steps 1 to 7 now.</p>
        </div></div>
      )}

      <h4 className="rb-h4">Wiring diagram</h4>
      <WiringDiagram />
      <p className="pt-hint">Each orange line is one 3-wire servo cable. All ⊖ pins on the board are joined: that is the shared ground.</p>
      <table className="rb-table">
        <thead><tr><th scope="col">Servo</th><th scope="col">Port</th><th scope="col">Brown</th><th scope="col">Red</th><th scope="col">Orange</th></tr></thead>
        <tbody>{WIRING.map(([n, p]) => <tr key={p}><th scope="row">{n}</th><td>{p}</td><td>⊖</td><td>+V</td><td>SV</td></tr>)}</tbody>
      </table>
      <a className="pb-link" href={BOARD_PDF} target="_blank" rel="noreferrer">Board maker’s sheet (Thai, PDF) <ExternalLink size={13} aria-hidden="true" /></a>

      <h4 className="rb-h4">Assembly: {STEPS.filter(done).length} of {STEPS.length} steps checked</h4>
      <ol className="rb-build">
        {STEPS.map((s, i) => (
          <li key={s.id} data-done={done(s)}>
            <svg viewBox="0 0 290 200" role="img" aria-label={`Drawing for step ${i + 1}: ${s.title}`}>{ART[s.art]}</svg>
            <div>
              <h5>{i + 1}. {s.title}</h5>
              <p>{s.do}</p>
              {s.design && <p className="pt-hint">The drawing shows the idea only. Details depend on the final body design.</p>}
              {s.coach
                ? <p className={coached ? 'pt-ok' : 'pt-warn'}>{coached ? `✓ ${s.check}` : 'Waiting for the coach check in Movement Test.'}</p>
                : <Check checked={d.done.includes(s.id)} onChange={(on) => toggle('done', s.id, on)}><b>Check:</b> {s.check}</Check>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
