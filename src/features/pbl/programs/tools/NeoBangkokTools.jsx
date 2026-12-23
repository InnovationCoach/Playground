import { Box, CheckCircle2, ExternalLink, ShieldAlert, XCircle } from 'lucide-react';
import {
  BADGES,
  PROGRAM_ID,
  DILEMMA_CARDS,
  cleanCityPulse, evaluateCityPulse,
  cleanCitizenDilemmas, evaluateCitizenDilemmas,
  cleanPodBuilder, evaluatePodBuilder,
  cleanBossGauntlet, evaluateBossGauntlet
} from './neoBangkok.js';
import { Slider, Seg, Tile, Gauge, Check, Vocab, BadgeLine, ModelNote, useDing } from './ToolBits.jsx';
import { startCreativeLaunch } from '../../creativeBridge.js';

const badgeById = (id) => BADGES.find((b) => b.id === id);

const DEFENSE_OPTIONS = [
  { id: 'low', label: 'Basic' },
  { id: 'balanced', label: 'Upgraded' },
  { id: 'smart', label: 'Smart 2040' }
];

function CityPulseTool({ data, save }) {
  const s = cleanCityPulse(data);
  const res = evaluateCityPulse(s);
  const set = (patch) => save({ ...s, ...patch });
  useDing(res.meetsTarget);

  return (
    <div className="pt-body">
      <div className="pt-grid2">
        <div className="pt-stack">
          <Slider label="Shade trees & cool corridors" value={s.shadeTreePct} min={0} max={60} step={5} unit="%" band={[25, 50]}
                  hint="Cuts street heat fast & makes walking bearable." onChange={(shadeTreePct) => set({ shadeTreePct })} />
          <Slider label="Solar roofs" value={s.solarRoofPct} min={0} max={80} step={5} unit="%" band={[45, 75]}
                  hint="Powers AC, lights & micro-batteries during peak sun." onChange={(solarRoofPct) => set({ solarRoofPct })} />
          <Slider label="Sponge parks & bioswales" value={s.spongeParkPct} min={0} max={50} step={5} unit="%" band={[20, 40]}
                  hint="Soaks up monsoon surges so sois stay dry." onChange={(spongeParkPct) => set({ spongeParkPct })} />
          <Slider label="Urban food farms" value={s.urbanFarmPct} min={0} max={40} step={5} unit="%" band={[10, 30]}
                  hint="Local shade + fresh snacks on rooftops." onChange={(urbanFarmPct) => set({ urbanFarmPct })} />
          <Check checked={s.nightCooling} onChange={(nightCooling) => set({ nightCooling })}>
            Add reflective cool roofs + evening misting (+10% budget)
          </Check>
        </div>

        <div className="pt-stack">
          <div className="pt-tiles">
            <Tile label="District heat" value={`${res.districtTempC}°C`} strong tone={res.districtTempC <= 30 ? 'ok' : res.districtTempC <= 33 ? 'warn' : 'bad'} />
            <Tile label="Flood safety" value={`${res.floodSafetyPct}%`} tone={res.floodSafetyPct >= 70 ? 'ok' : 'warn'} />
            <Tile label="Clean power" value={`${res.cleanPowerPct}%`} tone={res.cleanPowerPct >= 65 ? 'ok' : 'warn'} />
            <Tile label="Budget used" value={`${res.budgetUsedPct}%`} tone={res.budgetUsedPct <= 100 ? 'ok' : 'bad'} />
          </div>
          <Gauge
            label="Livability Target: ≥80 · Heat ≤30°C · Budget ≤100%"
            value={res.livabilityScore}
            text={res.meetsTarget ? 'Block balanced! Grid Balancer unlocked.' : res.budgetUsedPct > 100 ? 'Over budget — trim one upgrade!' : 'Keep tuning for ≤30°C and ≥80 Livability'}
            state={res.tone}
            target={80}
          />
          <ModelNote>Quick block-planning sandbox. Every green choice adds cooling or flood safety — AND costs budget.</ModelNote>
        </div>
      </div>

      <BadgeLine badge={badgeById('badge-nb-pulse')} earned={res.meetsTarget} auto>
        Hit ≥80 Livability, ≤30°C heat, and ≤100% budget
      </BadgeLine>
      <Vocab terms={[
        { en: 'Sponge park', th: 'สวนฟองน้ำ', note: 'Parks built to soak and store heavy rain.' },
        { en: 'Albedo', th: 'ค่าการสะท้อนแสง', note: 'Bright cool roofs bounce heat instead of trapping it.' },
        { en: 'Trade-off', th: 'การชั่งน้ำหนักแลกเปลี่ยน', note: 'Every gain uses space, money, or energy.' }
      ]} />
    </div>
  );
}

function CitizenDilemmaTool({ data, save }) {
  const s = cleanCitizenDilemmas(data);
  const res = evaluateCitizenDilemmas(s);
  useDing(res.meetsTarget);

  const pickOption = (cardId, optionId) => {
    save({ choices: { ...s.choices, [cardId]: optionId } });
  };

  return (
    <div className="pt-body">
      <div className="pt-tiles">
        <Tile label="Cards solved" value={`${res.answeredCount}/${res.totalCards}`} />
        <Tile label="Resident trust" value={`${res.trustScore}%`} strong tone={res.trustScore >= 70 ? 'ok' : res.trustScore >= 50 ? 'warn' : 'bad'} />
        <Tile label="Budget used" value={`${res.budgetUsedPct}%`} tone={res.budgetUsedPct <= 100 ? 'ok' : 'bad'} />
        <Tile label="Green bonus" value={`${res.greenImpact >= 0 ? '+' : ''}${res.greenImpact}`} tone={res.greenImpact >= 40 ? 'ok' : 'warn'} />
      </div>

      <div className="pt-grid2">
        {DILEMMA_CARDS.map((card) => {
          const picked = s.choices[card.id];
          return (
            <div key={card.id} style={{ padding: '0.75rem', borderRadius: '10px', border: '1px solid var(--gh-border)', background: 'var(--gh-surface)' }}>
              <strong style={{ display: 'block', fontSize: '0.92rem', marginBottom: '0.2rem' }}>{card.persona}</strong>
              <p style={{ margin: '0 0 0.55rem', fontSize: '0.84rem', color: 'var(--gh-text-2)' }}>{card.prompt}</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                {card.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`gh-btn gh-btn-sm ${picked === opt.id ? 'gh-btn-primary' : 'gh-btn-secondary'}`}
                    aria-pressed={picked === opt.id}
                    style={{ justifyContent: 'space-between', textAlign: 'start', whiteSpace: 'normal' }}
                    onClick={() => pickOption(card.id, opt.id)}
                  >
                    <span>{opt.label}</span>
                    <span style={{ fontSize: '0.74rem', opacity: 0.85 }}>{opt.budget}% 💰</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <Gauge
        label="Trust Target: ≥70% across all 4 cards (Budget ≤100%)"
        value={res.trustScore}
        text={res.meetsTarget ? 'Every neighbor backed your plan!' : 'Solve all 4 cards without blowing the budget'}
        state={res.tone}
        target={70}
      />

      <BadgeLine badge={badgeById('badge-nb-empathy')} earned={res.meetsTarget} auto>
        Solve all 4 cards with ≥70% Trust &amp; ≤100% Budget
      </BadgeLine>
    </div>
  );
}

function PodBuilderTool({ data, save }) {
  const p = cleanPodBuilder(data);
  const res = evaluatePodBuilder(p);
  const set = (patch) => save({ ...p, ...patch });
  useDing(res.readyFor3d);

  const openTinker = () => {
    startCreativeLaunch({
      programId: PROGRAM_ID,
      programTitle: 'Neo-Bangkok 2040: Future City Architects',
      phaseId: 'ideate',
      sessionTitle: '3D Smart Community Pod',
      toolKind: 'tinker',
      returnHash: `#/pbl/programs/${PROGRAM_ID}/plan`
    });
    window.location.hash = '#/tinker';
  };

  return (
    <div className="pt-body">
      <div className="pt-grid2">
        <div className="pt-stack">
          <Slider label="Pod footprint" value={p.footprintMm} min={80} max={200} step={5} unit=" mm" band={[100, 180]}
                  hint="Keep ≤180 mm to snap onto modular hex blocks." onChange={(footprintMm) => set({ footprintMm })} />
          <Slider label="Flood stilt height" value={p.stiltHeightMm} min={15} max={50} step={5} unit=" mm" band={[25, 45]}
                  hint="Raises the floor above flash-flood surges." onChange={(stiltHeightMm) => set({ stiltHeightMm })} />
          <Slider label="Shell wall thickness" value={p.wallMm} min={1.5} max={4.0} step={0.1} unit=" mm" band={[2.2, 3.5]}
                  hint="2.2–3.5 mm prints fast and stays tough." onChange={(wallMm) => set({ wallMm })} />
          <Check checked={p.coolRoof} onChange={(coolRoof) => set({ coolRoof })}>Reflective cool roof coating</Check>
          <Check checked={p.rainCatcher} onChange={(rainCatcher) => set({ rainCatcher })}>Rainwater cistern tank</Check>
          <Check checked={p.solarCanopy} onChange={(solarCanopy) => set({ solarCanopy })}>Solar shade canopy</Check>
          <Check checked={p.wheelchairRamp} onChange={(wheelchairRamp) => set({ wheelchairRamp })}>Step-free access ramp</Check>
        </div>

        <div className="pt-stack">
          <div className="pt-tiles">
            <Tile label="Checks passed" value={`${res.passedCount}/${res.totalChecks}`} strong tone={res.tone} />
            <Tile label="Print status" value={res.readyFor3d ? 'READY' : 'TUNE'} tone={res.readyFor3d ? 'ok' : 'warn'} />
          </div>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            {res.checks.map((c) => (
              <li key={c.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', fontSize: '0.84rem', padding: '0.35rem 0.55rem', borderRadius: '8px', background: 'var(--gh-surface)', border: '1px solid var(--gh-border)' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  {c.pass ? <CheckCircle2 size={14} color="#059669" aria-hidden="true" /> : <XCircle size={14} color="#dc2626" aria-hidden="true" />}
                  {c.label}
                </span>
                <strong style={{ fontSize: '0.78rem' }}>{c.detail}</strong>
              </li>
            ))}
          </ul>
          <button type="button" className="gh-btn gh-btn-primary gh-btn-sm" onClick={openTinker}>
            <Box size={14} aria-hidden="true" /> Build Pod in 3D TinkerStudio <ExternalLink size={13} aria-hidden="true" />
          </button>
        </div>
      </div>

      <BadgeLine badge={badgeById('badge-nb-pod')} earned={res.readyFor3d} auto>
        Pass all 7 Smart Community Pod design checks
      </BadgeLine>
    </div>
  );
}

function BossGauntletTool({ data, save }) {
  const b = cleanBossGauntlet(data);
  const res = evaluateBossGauntlet(b);
  const set = (patch) => save({ ...b, ...patch });
  useDing(res.meetsTarget);

  return (
    <div className="pt-body">
      <div className="pt-grid2">
        <div className="pt-stack">
          <div className="pt-field">
            <span className="pt-scale-label">Boss 1 · 44°C Heat Dome Defense</span>
            <Seg label="Heat dome defense" options={DEFENSE_OPTIONS} value={b.heatDefense} onChange={(heatDefense) => set({ heatDefense })} />
          </div>
          <div className="pt-field">
            <span className="pt-scale-label">Boss 2 · Monsoon Surge Defense</span>
            <Seg label="Flood defense" options={DEFENSE_OPTIONS} value={b.floodDefense} onChange={(floodDefense) => set({ floodDefense })} />
          </div>
          <div className="pt-field">
            <span className="pt-scale-label">Boss 3 · 6-Hour Blackout Defense</span>
            <Seg label="Blackout defense" options={DEFENSE_OPTIONS} value={b.gridDefense} onChange={(gridDefense) => set({ gridDefense })} />
          </div>
          <Slider label="Backup microgrid battery" value={b.backupBatteryPct} min={0} max={100} step={5} unit="%" band={[50, 85]}
                  hint="Keeps fans, Wi-Fi & cooling pumps alive offline." onChange={(backupBatteryPct) => set({ backupBatteryPct })} />
          <Slider label="Emergency sponge capacity" value={b.emergencySpongePct} min={0} max={100} step={5} unit="%" band={[45, 85]}
                  hint="Absorbs flash-flood runoff fast." onChange={(emergencySpongePct) => set({ emergencySpongePct })} />
        </div>

        <div className="pt-stack">
          <div className="pt-tiles">
            <Tile label="Bosses beaten" value={`${res.roundsWon}/3`} strong tone={res.tone} />
            <Tile label="Resilience" value={`${res.overallResilience}%`} tone={res.tone} />
          </div>
          {res.rounds.map((r) => (
            <Gauge
              key={r.id}
              label={`${r.name}${r.won ? ' — CLEARED' : ''}`}
              value={r.score}
              text={r.won ? 'Defense held!' : 'Needs ≥75% to beat this boss'}
              state={r.won ? 'ok' : r.score >= 55 ? 'warn' : 'bad'}
              target={75}
            />
          ))}
          {!res.meetsTarget && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', color: 'var(--gh-text-2)' }}>
              <ShieldAlert size={14} aria-hidden="true" /> Upgrade defenses + battery/sponge reserves to beat all 3 rounds!
            </div>
          )}
        </div>
      </div>

      <BadgeLine badge={badgeById('badge-nb-boss')} earned={res.meetsTarget} auto>
        Beat all 3 2040 Boss Rounds with ≥75% resilience
      </BadgeLine>
    </div>
  );
}

export function ToolFor({ id, data, save }) {
  if (id === 'city-pulse') return <CityPulseTool data={data} save={save} />;
  if (id === 'citizen-dilemma') return <CitizenDilemmaTool data={data} save={save} />;
  if (id === 'pod-builder') return <PodBuilderTool data={data} save={save} />;
  if (id === 'boss-gauntlet') return <BossGauntletTool data={data} save={save} />;
  return null;
}
