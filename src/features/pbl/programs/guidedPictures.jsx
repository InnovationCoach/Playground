/** One teaching picture for each guided stage. The caption beside it carries the idea in words. */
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

const Cube = ({ x, y, s, tone }) => { const d = s * 0.32; return (
  <g stroke={INK} strokeWidth="2" strokeLinejoin="round">
    <rect x={x} y={y - s} width={s} height={s} fill={tone} /><path d={`M${x} ${y - s} l${d} ${-d} h${s} l${-d} ${d} z`} fill="#fff" /><path d={`M${x + s} ${y - s} l${d} ${-d} v${s} l${-d} ${d} z`} fill="#dcd3f7" />
  </g>
); };
const Scaling = () => (
  <Pic label="A small cube beside one twice as long, wide and tall. The big cube is 4 times stronger and 8 times heavier.">
    <Cube x={50} y={164} s={48} tone="#c9b8f5" /><Cube x={176} y={164} s={96} tone="#c9b8f5" />
    <T x={80} y={198}>Size × 1</T><T x={238} y={198}>Size × 2</T>
    <T x={392} y={84} fill={GREEN} w={800}>Strength × 4</T><T x={392} y={134} fill={RED} w={800}>Weight × 8</T>
  </Pic>
);

function Gear({ x, y, r, teeth, tone }) {
  const d = Array.from({ length: teeth * 4 }, (_, i) => { const a = (i / (teeth * 4)) * 2 * Math.PI, q = i % 4 < 2 ? r + 5 : r - 4; return `${i ? 'L' : 'M'}${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`; }).join(' ');
  return <g><path d={`${d}z`} fill={tone} stroke={INK} strokeWidth="2" strokeLinejoin="round" /><circle cx={x} cy={y} r="6" fill={INK} /></g>;
}
const Gears = () => (
  <Pic label="An 8-tooth gear turns a 24-tooth gear. On the same axle, a 12-tooth gear turns a 36-tooth gear. Each step is 3 to 1, so together they are 9 to 1.">
    <Gear x={42} y={92} r={18} teeth={8} tone="#f6b98a" /><Gear x={116} y={92} r={54} teeth={24} tone="#fff" />
    <Gear x={116} y={92} r={24} teeth={12} tone="#c9b8f5" /><Gear x={216} y={92} r={74} teeth={36} tone="#efe9fd" />
    <T x={42} y={210}>8 → 24</T><T x={196} y={210}>12 → 36</T>
    <T x={394} y={74}>3 × 3 = 9</T><T x={394} y={106} fill={RED}>9 × slower</T><T x={394} y={136} fill={GREEN}>9 × stronger</T>
  </Pic>
);

const Watching = () => (
  <Pic label="Two timelines. With a long sleep, the robot checks its sensor once, then misses a wall. With running_time it checks again and again and sees the wall.">
    {[['sleep(2000)', 62, [130], RED, 'Misses it'], ['running_time()', 164, [130, 160, 190, 220, 250, 280, 310, 340], GREEN, 'Sees it']].map(([name, y, checks, tone, end]) => (
      <g key={name}><T x={14} y={y - 28} anchor="start" w={800}>{name}</T><path d={`M14 ${y} H440`} stroke="#b9b3cf" strokeWidth="6" strokeLinecap="round" />
        {checks.map((x) => <circle key={x} cx={x - 100} cy={y} r="8" fill={tone} />)}<T x={410} y={y - 20} fill={tone}>{end}</T></g>
    ))}
    <rect x="262" y="46" width="14" height="134" rx="3" fill={INK} /><T x={269} y={36}>Wall</T>
    <T x={14} y={216} anchor="start" w={500}>Each dot is one look at the sensor.</T>
  </Pic>
);

const Requirement = () => (
  <Pic label="A vague goal, climbs well, beside a goal you can test: climbs a 20 degree gravel ramp in 10 seconds carrying 150 grams.">
    <g transform="translate(10 40)"><rect width="190" height="150" rx="14" fill="#fff" stroke={RED} strokeWidth="3" /><T x={95} y={38} fill={RED} w={800}>Too vague</T><T x={95} y={90} w={500}>“Climbs well”</T></g>
    <g transform="translate(224 40)"><rect width="246" height="150" rx="14" fill="#fff" stroke={GREEN} strokeWidth="3" /><T x={123} y={38} fill={GREEN} w={800}>You can test this</T><T x={123} y={78} w={500}>Climbs a 20° gravel ramp</T><T x={123} y={104} w={500}>in 10 seconds</T><T x={123} y={130} w={500}>carrying 150 g</T></g>
  </Pic>
);

const Bracing = () => (
  <Pic label="The same push on two frames. The plain square leans over. The square with a diagonal brace keeps its shape.">
    <g fill="none" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round"><path d="M80 176 L122 78 H222 L180 176 Z" stroke={RED} /><path d="M312 176 V74 H414 V176 Z" stroke={GREEN} /><path d="M312 176 L414 74" stroke={ORANGE} /></g>
    {[[80, 176], [122, 78], [222, 78], [180, 176], [312, 176], [312, 74], [414, 74], [414, 176]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="7" fill={INK} />)}
    {[[52, 78], [242, 74]].map(([x, y]) => <path key={x} d={`M${x} ${y} h48 m-10 -8 l10 8 l-10 8`} fill="none" stroke={INK} strokeWidth="4" />)}
    <T x={140} y={216} fill={RED}>Square: leans over</T><T x={364} y={216} fill={GREEN}>Braced: holds</T>
  </Pic>
);

const Loop = () => (
  <Pic label="A loop of four steps: run the course, find the worst failure, change one thing, run the same course again.">
    {[[14, 24, 'Run', VIOLET], [270, 24, 'Find the worst', RED], [270, 150, 'Change one thing', ORANGE], [14, 150, 'Run it again', GREEN]].map(([x, y, label, tone], i) => (
      <g key={label}><rect x={x} y={y} width="196" height="66" rx="14" fill="#fff" stroke={tone} strokeWidth="3" /><T x={x + 98} y={y + 40}>{`${i + 1}. ${label}`}</T></g>
    ))}
    <g fill="none" stroke={INK} strokeWidth="3.5"><path d="M216 57 h44 m-9 -7 l9 7 l-9 7" /><path d="M368 96 v44 m-7 -9 l7 9 l7 -9" /><path d="M264 183 h-44 m9 -7 l-9 7 l9 7" /><path d="M112 144 v-44 m-7 9 l7 -9 l7 9" /></g>
  </Pic>
);

export const GUIDED_PICTURES = { scaling: Scaling, gears: Gears, watching: Watching, requirement: Requirement, bracing: Bracing, loop: Loop, balance: Balance, power: Power, feet: Feet, crawl: Crawl, claim: Claim };
