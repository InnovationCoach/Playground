/** One teaching picture for each stage of Project Arachne. The caption beside it carries the idea in words. */
const Pic = ({ label, children }) => <svg viewBox="0 0 480 240" role="img" aria-label={label}>{children}</svg>;
const INK = '#1b1838', VIOLET = '#5a2fd0', ORANGE = '#e8751a', GREEN = '#1f8a4d', RED = '#c9362b';
const T = ({ x, y, children, fill = INK, anchor = 'middle', w = 600 }) => <text x={x} y={y} textAnchor={anchor} fill={fill} fontSize="17" fontWeight={w} fontFamily="inherit">{children}</text>;

function Stance({ x, lean, ok }) {
  const feet = [[-45, -55], [-45, 55], [45, 55]], up = [45, -55];
  return (
    <g transform={`translate(${x} 104)`}>
      <polygon points={feet.map((f) => f.join()).join(' ')} fill={ok ? GREEN : RED} opacity=".22" stroke={ok ? GREEN : RED} strokeWidth="2" />
      <rect x={-24 + lean[0]} y={-40 + lean[1]} width="48" height="80" rx="12" fill="#fff" stroke={ORANGE} strokeWidth="3" />
      {feet.map((f) => <circle key={f} cx={f[0]} cy={f[1]} r="8" fill={INK} />)}
      <circle cx={up[0]} cy={up[1]} r="8" fill="#fff" stroke={INK} strokeWidth="2" strokeDasharray="3 3" />
      <circle cx={lean[0]} cy={lean[1]} r="6" fill={INK} stroke="#fff" strokeWidth="2" />
    </g>
  );
}

const Balance = () => (
  <Pic label="Two robots seen from above, each lifting its front right foot. With the body centred, the weight sits on the edge of the triangle and the robot tips. With the body leaning away, the weight is inside and it stands.">
    <Stance x={125} lean={[4, -4]} ok={false} /><Stance x={355} lean={[-16, 14]} ok />
    <T x={125} y={206} fill={RED}>No lean: it tips</T><T x={355} y={206} fill={GREEN}>Leans away: it stands</T>
  </Pic>
);

const Box = ({ x, y, w, h = 52, label, tone }) => <g><rect x={x} y={y} width={w} height={h} rx="10" fill="#fff" stroke={tone} strokeWidth="3" /><T x={x + w / 2} y={y + h / 2 + 6}>{label}</T></g>;
const Power = () => (
  <Pic label="A 5 volt supply feeds the driver board, which feeds the servos. The micro:bit has its own power and sends only a signal to the driver board. All grounds are joined.">
    <Box x={14} y={28} w={122} label="5 V supply" tone={RED} /><Box x={184} y={82} w={122} label="Driver board" tone={INK} /><Box x={360} y={82} w={106} label="8 servos" tone={ORANGE} /><Box x={14} y={142} w={122} label="micro:bit" tone={VIOLET} />
    <path d="M136 54 H222 V82" fill="none" stroke={RED} strokeWidth="5" /><path d="M306 108 H360" stroke={RED} strokeWidth="5" />
    <path d="M136 160 H222 V134" fill="none" stroke="#d99a00" strokeWidth="4" strokeDasharray="8 5" />
    <path d="M75 194 V214 H262 V134" fill="none" stroke={INK} strokeWidth="3" />
    <T x={240} y={44} anchor="start" fill={RED}>Power</T><T x={146} y={182} anchor="start" fill="#7a5200">Signal</T><T x={274} y={206} anchor="start">Shared ground</T>
  </Pic>
);

const Foot = ({ x, w, deep, tone, label }) => (
  <g>
    <rect x={x - 6} y={34 + deep} width="12" height="92" rx="5" fill="#2a2b36" /><rect x={x - w / 2} y={118 + deep} width={w} height="16" rx="6" fill={ORANGE} />
    <path d={`M${x - w / 2 - 12} 134 V${134 + deep} H${x + w / 2 + 12} V134`} fill="none" stroke="#a98a5c" strokeWidth="2" strokeDasharray="4 4" />
    <T x={x} y={222} fill={tone}>{label}</T>
  </g>
);
const Feet = () => (
  <Pic label="The same leg on sand with two feet. The small foot sinks deep. The wide foot spreads the weight and stays near the top.">
    <rect y="134" width="480" height="66" fill="#ead7b4" />
    <Foot x={125} w={26} deep={40} tone={RED} label="Small foot: sinks" /><Foot x={355} w={104} deep={6} tone={GREEN} label="Wide foot: stays up" />
  </Pic>
);

const Crawl = () => (
  <Pic label="The crawl order seen from above: rear right, front right, rear left, then front left. One foot moves while three stay down.">
    {[3, 1, 2, 0].map((moving, i) => (
      <g key={moving} transform={`translate(${66 + i * 116} 108)`}>
        <rect x="-19" y="-36" width="38" height="72" rx="10" fill="#fff" stroke={ORANGE} strokeWidth="3" />
        {[[-34, -44], [34, -44], [-34, 44], [34, 44]].map(([x, y], leg) => leg === moving
          ? <g key={leg}><circle cx={x} cy={y} r="8" fill="#fff" stroke={VIOLET} strokeWidth="3" /><path d={`M${x} ${y - 12} v-14 m-6 6 l6 -7 l6 7`} fill="none" stroke={VIOLET} strokeWidth="3" /></g>
          : <circle key={leg} cx={x} cy={y} r="8" fill={INK} />)}
        <T x={0} y={86} fill={VIOLET} w={800}>{i + 1}</T>
        <T x={0} y={112}>{['Rear right', 'Front right', 'Rear left', 'Front left'][i]}</T>
      </g>
    ))}
  </Pic>
);

const Claim = () => (
  <Pic label="A strong defence has three parts in order: a claim, the evidence for it, and its limit.">
    {[['Claim', 'It climbs', 'the ramp', VIOLET], ['Evidence', '4 of 5 runs', 'got to the top', GREEN], ['Limit', 'Not tested', 'when wet', '#9a5200']].map(([a, b, c, tone], i) => (
      <g key={a} transform={`translate(${10 + i * 160} 46)`}>
        <rect width="140" height="142" rx="14" fill="#fff" stroke={tone} strokeWidth="3" />
        <T x={70} y={40} fill={tone} w={800}>{a}</T><T x={70} y={82} w={500}>{b}</T><T x={70} y={106} w={500}>{c}</T>
        {i < 2 && <path d="M144 71 h12 m-5 -5 l5 5 l-5 5" fill="none" stroke={INK} strokeWidth="2.5" />}
      </g>
    ))}
  </Pic>
);

export const GUIDED_PICTURES = { balance: Balance, power: Power, feet: Feet, crawl: Crawl, claim: Claim };
