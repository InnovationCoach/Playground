import { Box, ExternalLink, Volume2 } from 'lucide-react';
import {
  BADGES,
  PROGRAM_ID,
  cleanDopamineLab, evaluateDopamineLab,
  cleanSensoryLab, evaluateSensoryLab,
  cleanGadgetSpec, evaluateGadgetSpec,
  cleanFlowTracker, evaluateFlowTracker
} from './focusSuperpower.js';
import { Slider, Seg, Tile, Gauge, Check, Vocab, BadgeLine, ModelNote, useDing } from './ToolBits.jsx';
import { startCreativeLaunch } from '../../creativeBridge.js';

const badgeById = (id) => BADGES.find((b) => b.id === id);

const TINT_OPTIONS = [
  { id: 'bright_white', label: 'Bright White' },
  { id: 'warm_cream', label: 'Warm Cream' },
  { id: 'soft_sage', label: 'Soft Sage' },
  { id: 'calm_slate', label: 'Calm Slate' }
];

const TINT_STYLES = {
  bright_white: { background: '#ffffff', color: '#0f172a' },
  warm_cream: { background: '#fbf6e6', color: '#1b2a41' },
  soft_sage: { background: '#eef5ef', color: '#163024' },
  calm_slate: { background: '#f1f5f9', color: '#1e293b' }
};

function DopamineLoopTool({ data, save }) {
  const s = cleanDopamineLab(data);
  const res = evaluateDopamineLab(s);
  const set = (patch) => save({ ...s, ...patch });
  useDing(res.meetsTarget);

  return (
    <div className="pt-body">
      <div className="pt-grid2">
        <div className="pt-stack">
          <Slider label="Sleep per night" value={s.sleepHours} min={5} max={10} step={0.5} unit="h" band={[8, 9.5]}
                  hint="Under 7h sleep drops prefrontal focus control fast." onChange={(sleepHours) => set({ sleepHours })} />
          <Slider label="Auto-scroll / shorts before work" value={s.scrollMinutes} min={0} max={240} step={15} unit=" min"
                  hint="Fast short-video spikes make real projects feel slow." onChange={(scrollMinutes) => set({ scrollMinutes })} />
          <Slider label="Daily gaming time" value={s.gamingMinutes} min={0} max={300} step={15} unit=" min"
                  hint="Intentional play with a stop alarm beats endless late-night queues." onChange={(gamingMinutes) => set({ gamingMinutes })} />
          <Slider label="Starter focus sprint length" value={s.sprintMinutes} min={5} max={45} step={5} unit=" min" band={[5, 15]}
                  hint="5–15 min sprints shrink the ADHD 'wall of awful' so starting feels easy." onChange={(sprintMinutes) => set({ sprintMinutes })} />
          <Check checked={!s.lootBoxTriggers} onChange={(noLoot) => set({ lootBoxTriggers: !noLoot })}>
            Turn OFF random loot-box / streak push notifications
          </Check>
          <Check checked={s.windDownBreak} onChange={(windDownBreak) => set({ windDownBreak })}>
            Add a 5-min stretch &amp; water reset before switching tasks
          </Check>
        </div>

        <div className="pt-stack">
          <div className="pt-tiles">
            <Tile label="Focus energy" value={`${res.focusEnergy}/100`} strong tone={res.stateTone} />
            <Tile label="Dopamine crash risk" value={res.crashRisk} tone={res.crashRisk === 'Low' ? 'ok' : res.crashRisk === 'Medium' ? 'warn' : 'bad'} />
          </div>
          <Gauge
            label="Target: >=75 Focus Energy with Low Crash Risk"
            value={res.focusEnergy}
            text={res.meetsTarget ? 'Balanced flow state unlocked!' : 'Keep tuning sleep, scroll triggers & sprint size'}
            state={res.stateTone}
            target={75}
          />
          <ModelNote>Educational neuroscience simulator. Notice how small habit shifts protect your energy without banning fun.</ModelNote>
        </div>
      </div>

      <BadgeLine badge={badgeById('badge-brain-dopamine')} earned={res.meetsTarget} auto>
        Reach >=75 Focus Energy with Low Crash Risk
      </BadgeLine>
      <Vocab terms={[
        { en: 'Dopamine loop', th: 'วงจรโดพามีน', note: 'Your brain’s anticipation chemical — loves quick surprises and progress bars.' },
        { en: 'Hyperfocus', th: 'สมาธิจดจ่อสูงพิเศษ', note: 'Deep ADHD focus superpower when you aim it at something you choose.' },
        { en: 'Task initiation', th: 'การเริ่มต้นลงมือทำ', note: 'The hardest 2 minutes — solved by tiny 5–10 min starter sprints.' }
      ]} />
    </div>
  );
}

function SensoryTunerTool({ data, save }) {
  const x = cleanSensoryLab(data);
  const res = evaluateSensoryLab(x);
  const set = (patch) => save({ ...x, ...patch });
  useDing(res.meetsComfortTarget);

  const previewText = 'Your brain is not broken — it processes patterns, stories, and 3D space fast. Changing spacing, line length, and glare lets your eyes glide cleanly without losing your place.';
  const speakSample = () => {
    try {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(previewText);
        u.rate = 0.95;
        window.speechSynthesis.speak(u);
      }
    } catch { /* ignore */ }
  };

  return (
    <div className="pt-body">
      <div className="pt-grid2">
        <div className="pt-stack">
          <Slider label="Letter spacing" value={x.letterSpacingEm} min={0} max={0.14} step={0.01} unit="em" band={[0.04, 0.1]}
                  hint="Slightly wider letter spacing stops letters from visually crowding." onChange={(letterSpacingEm) => set({ letterSpacingEm })} />
          <Slider label="Line height" value={x.lineHeight} min={1.2} max={2.2} step={0.1} band={[1.6, 2.0]}
                  hint="Generous line height helps your eyes track smoothly to the next line." onChange={(lineHeight) => set({ lineHeight })} />
          <Slider label="Line width (characters)" value={x.chunkChars} min={35} max={95} step={5} unit=" ch" band={[40, 60]}
                  hint="Shorter lines (45–60 ch) prevent skipping lines." onChange={(chunkChars) => set({ chunkChars })} />
          <div className="pt-field">
            <span className="pt-scale-label">Low-glare paper tint</span>
            <Seg label="Paper tint" options={TINT_OPTIONS} value={x.tint} onChange={(tint) => set({ tint })} />
          </div>
          <Check checked={x.audioAssist} onChange={(audioAssist) => set({ audioAssist })}>
            Pair visual reading with Read-Aloud audio support
          </Check>
        </div>

        <div className="pt-stack">
          <div
            style={{
              ...TINT_STYLES[x.tint],
              padding: '1rem',
              borderRadius: '10px',
              border: '1px solid var(--gh-border)',
              letterSpacing: `${x.letterSpacingEm}em`,
              lineHeight: x.lineHeight,
              maxWidth: `${x.chunkChars}ch`,
              fontSize: '0.96rem'
            }}
          >
            <strong style={{ display: 'block', marginBottom: '0.35rem' }}>Live Reading Preview</strong>
            <p style={{ margin: 0 }}>{previewText}</p>
            {x.audioAssist && (
              <button type="button" className="gh-btn gh-btn-secondary gh-btn-sm" style={{ marginTop: '0.6rem' }} onClick={speakSample}>
                <Volume2 size={14} aria-hidden="true" /> Hear Preview Aloud
              </button>
            )}
          </div>
          <div className="pt-tiles">
            <Tile label="Reading comfort" value={`${res.comfort}/100`} strong tone={res.tone} />
            <Tile label="Visual load" value={res.crowdingLevel} tone={res.tone} />
          </div>
        </div>
      </div>

      <BadgeLine badge={badgeById('badge-brain-sensory')} earned={res.meetsComfortTarget} auto>
        Reach >=85 Reading Comfort to unlock Sensory Designer
      </BadgeLine>
      <Vocab terms={[
        { en: 'Visual crowding', th: 'ความหนาแน่นทางสายตา', note: 'When tight letters blur together; fixed with extra spacing and warm tints.' },
        { en: 'Multimodal learning', th: 'การเรียนรู้หลายช่องทาง', note: 'Combining audio + visuals + hands-on building to match 2e strengths.' }
      ]} />
    </div>
  );
}

function FocusGadgetSpecTool({ data, save }) {
  const g = cleanGadgetSpec(data);
  const res = evaluateGadgetSpec(g);
  const set = (patch) => save({ ...g, ...patch });
  useDing(res.readyFor3d);

  const launchTinker = () => {
    startCreativeLaunch({
      programId: PROGRAM_ID,
      programTitle: 'Level Up Your Brain: Focus, Dyslexia & Gaming Superpower',
      phaseId: 'ideate',
      toolKind: 'tinker',
      starterTemplate: 'focus_totem',
      returnHash: `#/pbl/programs/${PROGRAM_ID}/plan`
    });
    window.location.hash = '#/tinker';
  };

  return (
    <div className="pt-body">
      <div className="pt-grid2">
        <div className="pt-stack">
          <Slider label="Weighted base width" value={g.baseMm} min={40} max={140} unit=" mm" band={[55, 110]}
                  hint="Wide enough not to tip over when you tap your focus totem." onChange={(baseMm) => set({ baseMm })} />
          <Slider label="Totem height" value={g.heightMm} min={30} max={150} unit=" mm" band={[40, 120]}
                  onChange={(heightMm) => set({ heightMm })} />
          <Check checked={g.tactileGrip} onChange={(tactileGrip) => set({ tactileGrip })}>
            Include silent tactile fidget ring (keeps hands busy while thinking)
          </Check>
          <Check checked={g.visualTimerSlot} onChange={(visualTimerSlot) => set({ visualTimerSlot })}>
            Add angled slot for 1-card Mission Cue or sand/LED timer
          </Check>
          <Check checked={g.zeroPhoneScreen} onChange={(zeroPhoneScreen) => set({ zeroPhoneScreen })}>
            Zero phone screen on desk (eliminates notification hijacks)
          </Check>
          <Check checked={g.microbitDock} onChange={(microbitDock) => set({ microbitDock })}>
            Add Micro:bit dock for programmable break chime (Stage 5)
          </Check>
        </div>

        <div className="pt-stack">
          <div className="pt-tiles">
            <Tile label="Calm design score" value={`${res.calmScore}/100`} strong tone={res.readyFor3d ? 'ok' : 'warn'} />
            <Tile label="Est. 3D filament" value={`${res.estGrams} g`} />
            <Tile label="Print & desk fit" value={res.fitsPalmAndDesk ? 'Ready ✓' : 'Resize'} tone={res.fitsPalmAndDesk ? 'ok' : 'bad'} />
          </div>
          <button type="button" className="gh-btn gh-btn-primary" onClick={launchTinker}>
            <Box size={15} aria-hidden="true" /> Open Focus Totem in 3D TinkerStudio <ExternalLink size={13} aria-hidden="true" />
          </button>
          <ModelNote>Opens 3D TinkerStudio pre-loaded with your Focus Totem starter mesh and a 1-click Save &amp; Return bar.</ModelNote>
        </div>
      </div>

      <BadgeLine badge={badgeById('badge-brain-gadget')} earned={res.readyFor3d} auto>
        Hit Calm Score >=80 &amp; desk-fit dimensions to unlock Flow Maker
      </BadgeLine>
    </div>
  );
}

function FlowTrackerTool({ data, save }) {
  const f = cleanFlowTracker(data);
  const res = evaluateFlowTracker(f);
  const set = (patch) => save({ ...f, ...patch });
  useDing(res.meetsBalanceTarget);

  return (
    <div className="pt-body">
      <div className="pt-grid2">
        <div className="pt-stack">
          <Slider label="Target sleep per night" value={f.sleepHoursNight} min={5} max={10} step={0.5} unit="h" band={[8, 9.5]}
                  onChange={(sleepHoursNight) => set({ sleepHoursNight })} />
          <Slider label="Current gaming / scrolling per week" value={f.gamingHoursWeek} min={0} max={45} unit="h"
                  onChange={(gamingHoursWeek) => set({ gamingHoursWeek })} />
          <Slider label="My intentional gaming budget per week" value={f.targetGamingHoursWeek} min={0} max={35} unit="h"
                  onChange={(targetGamingHoursWeek) => set({ targetGamingHoursWeek })} />
          <Slider label="Focus sprints completed per week" value={f.sprintsPerWeek} min={0} max={30}
                  onChange={(sprintsPerWeek) => set({ sprintsPerWeek })} />
          <Slider label="Average minutes per sprint" value={f.avgFocusMinPerSprint} min={5} max={45} step={5} unit=" min"
                  onChange={(avgFocusMinPerSprint) => set({ avgFocusMinPerSprint })} />
        </div>

        <div className="pt-stack">
          <div className="pt-tiles">
            <Tile label="Reclaimed / week" value={`${res.reclaimedHoursWeek} h`} strong tone={res.reclaimedHoursWeek >= 5 ? 'ok' : 'warn'} />
            <Tile label="Reclaimed / year" value={`${res.reclaimedHoursYear} h`} tone="ok" />
            <Tile label="Gaming trim" value={`${res.gamingCutPct}%`} />
            <Tile label="Deep flow / week" value={`${res.weeklyFlowHours} h`} tone={res.weeklyFlowHours >= 2 ? 'ok' : 'warn'} />
          </div>
          <Gauge
            label="Target: >=8h sleep + >=5h/week reclaimed for projects you love"
            value={Math.min(100, Math.round((res.reclaimedHoursWeek / 10) * 100))}
            text={res.meetsBalanceTarget ? `+${res.reclaimedHoursYear} hours/year reclaimed for your dreams!` : 'Adjust your gaming budget & sleep target'}
            state={res.meetsBalanceTarget ? 'ok' : 'warn'}
            target={50}
          />
          <ModelNote>Real math in action: see how reclaiming even 1 hour/day adds 365 hours/year — enough to build an entire game or 3D portfolio!</ModelNote>
        </div>
      </div>

      <BadgeLine badge={badgeById('badge-brain-flow')} earned={res.meetsBalanceTarget} auto>
        Reclaim >=5h/week with >=8h sleep &amp; >=2h deep flow to unlock Flow Scientist
      </BadgeLine>
    </div>
  );
}

export function ToolFor({ id, data, save }) {
  if (id === 'dopamine-lab') return <DopamineLoopTool data={data} save={save} />;
  if (id === 'sensory-lab') return <SensoryTunerTool data={data} save={save} />;
  if (id === 'gadget-spec') return <FocusGadgetSpecTool data={data} save={save} />;
  if (id === 'flow-tracker') return <FlowTrackerTool data={data} save={save} />;
  return null;
}
