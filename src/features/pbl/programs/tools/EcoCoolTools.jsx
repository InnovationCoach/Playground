import { Box, ExternalLink } from 'lucide-react';
import {
  BADGES,
  cleanHeatLab, evaluateHeatLab,
  cleanMoistureLab, evaluateMoistureLab,
  cleanEnclosureSpec, evaluateEnclosureSpec,
  cleanImpactLab, evaluateImpactLab,
  PROGRAM_ID
} from './ecocool.js';
import { Slider, Seg, Tile, Gauge, Check, Vocab, BadgeLine, ModelNote, useDing } from './ToolBits.jsx';
import { startCreativeLaunch } from '../../creativeBridge.js';

const badgeById = (id) => BADGES.find((b) => b.id === id);

const SURFACES = [
  { id: 'asphalt', label: 'Dark Asphalt' },
  { id: 'concrete', label: 'Concrete' },
  { id: 'bare_soil', label: 'Bare Soil' },
  { id: 'mulched_soil', label: 'Mulched Soil' }
];

const SHADES = [
  { id: 'none', label: 'No Shade' },
  { id: 'cotton_30', label: '30% Cotton' },
  { id: 'shade_mesh_50', label: '50% Shade Mesh' },
  { id: 'mylar_canopy', label: 'Reflective Mylar' }
];

function HeatMapperTool({ data, save }) {
  const s = cleanHeatLab(data);
  const res = evaluateHeatLab(s);
  const set = (patch) => save({ ...s, ...patch });
  useDing(res.meetsTarget);

  return (
    <div className="pt-body">
      <div className="pt-grid2">
        <div className="pt-stack">
          <Slider label="Bangkok ambient air temp" value={s.ambientC} min={28} max={44} unit="°C"
                  hint="Peak Bangkok summer afternoons reach 38–42°C." onChange={(ambientC) => set({ ambientC })} />
          <div className="pt-field">
            <span className="pt-scale-label">Garden bed surface</span>
            <Seg label="Surface material" options={SURFACES} value={s.surface} onChange={(surface) => set({ surface })} />
          </div>
          <div className="pt-field">
            <span className="pt-scale-label">Passive shade canopy</span>
            <Seg label="Shade canopy" options={SHADES} value={s.shade} onChange={(shade) => set({ shade })} />
          </div>
          <Slider label="Canopy tilt angle" value={s.canopyTiltDeg} min={0} max={45} unit="°" band={[10, 30]}
                  hint="10–30° lets rising hot air escape underneath while blocking noon sun." onChange={(canopyTiltDeg) => set({ canopyTiltDeg })} />
          <Check checked={s.evapCooling} onChange={(evapCooling) => set({ evapCooling })}>
            Pair with evening root-zone drip pulse (adds evaporative root cooling)
          </Check>
        </div>

        <div className="pt-stack">
          <div className="pt-tiles">
            <Tile label="Unshaded surface peak" value={`${res.surfacePeakC}°C`} />
            <Tile label="Cooling reduction" value={`-${res.coolingDeltaC}°C`} tone={res.coolingDeltaC >= 7 ? 'ok' : 'warn'} />
            <Tile label="Modeled root zone" value={`${res.rootZoneC}°C`} strong tone={res.stressLevel} />
          </div>
          <Gauge
            label="Target: Root zone ≤ 28°C at 38°C+ ambient"
            value={Math.max(0, Math.min(100, Math.round(((46 - res.rootZoneC) / (46 - 24)) * 100)))}
            text={res.meetsTarget ? `${res.rootZoneC}°C — Target met!` : `${res.rootZoneC}°C — Needs more cooling`}
            state={res.stressLevel}
            target={82}
          />
          <ModelNote>Simulated thermal model for planning. Verify real soil temperature with your waterproof DS18B20 probe.</ModelNote>
        </div>
      </div>

      <BadgeLine badge={badgeById('badge-ecocool-heat-delta')} earned={res.meetsTarget} auto>
        Keep root-zone temperature ≤ 28°C at 38°C+ ambient
      </BadgeLine>
      <Vocab terms={[
        { en: 'Urban heat island', th: 'เกาะความร้อนในเมือง', note: 'City surfaces trap and re-radiate extra heat.' },
        { en: 'Albedo', th: 'ค่าการสะท้อนแสง', note: 'How much sunlight a surface reflects rather than absorbs.' },
        { en: 'Thermal delta', th: 'ความต่างของอุณหภูมิ', note: 'Temperature difference before and after shading.' }
      ]} />
    </div>
  );
}

function MoistureCalibratorTool({ data, save }) {
  const m = cleanMoistureLab(data);
  const res = evaluateMoistureLab(m);
  const set = (patch) => save({ ...m, ...patch });
  useDing(res.meetsWaterTarget);

  return (
    <div className="pt-body">
      <div className="pt-grid2">
        <div className="pt-stack">
          <Slider label="Dry air calibration (ADC)" value={m.dryAdc} min={500} max={1023}
                  hint="Capacitive sensors read higher numbers when dry." onChange={(dryAdc) => set({ dryAdc })} />
          <Slider label="Saturated soil calibration (ADC)" value={m.wetAdc} min={150} max={600}
                  hint="Lower ADC value means wetter soil." onChange={(wetAdc) => set({ wetAdc })} />
          <Slider label="Pump ON below moisture %" value={m.pumpOnPct} min={15} max={65} unit="%"
                  onChange={(pumpOnPct) => set({ pumpOnPct, pumpOffPct: Math.max(m.pumpOffPct, pumpOnPct + 5) })} />
          <Slider label="Pump OFF above moisture %" value={m.pumpOffPct} min={25} max={85} unit="%"
                  onChange={(pumpOffPct) => set({ pumpOffPct })} />
          <Check checked={m.waterAfter1700} onChange={(waterAfter1700) => set({ waterAfter1700 })}>
            Only water after 17:00 (avoid midday Bangkok evaporation)
          </Check>
          <Check checked={m.dripTargetRoot} onChange={(dripTargetRoot) => set({ dripTargetRoot })}>
            Use root-zone drip emitters instead of overhead spray
          </Check>
        </div>

        <div className="pt-stack">
          <div className="pt-tiles">
            <Tile label="Pump ON trigger" value={`ADC ≥ ${res.adcAtPumpOn}`} />
            <Tile label="Pump OFF trigger" value={`ADC ≤ ${res.adcAtPumpOff}`} />
            <Tile label="Hysteresis band" value={`${res.hysteresisBand}%`} tone={res.chatterSafe ? 'ok' : 'bad'} />
            <Tile label="Modeled water saved" value={`${res.savingsPct}%`} strong tone={res.savingsPct >= 40 ? 'ok' : 'warn'} />
          </div>
          <Gauge
            label="Water Conservation Target (≥ 40% reduction)"
            value={Math.min(100, Math.round((res.savingsPct / 60) * 100))}
            text={`${res.savingsPct}% saved · ${res.chatterSafe ? 'No relay chatter' : 'Adjust hysteresis to 10–30%'}`}
            state={res.meetsWaterTarget ? 'ok' : res.savingsPct >= 30 ? 'warn' : 'bad'}
            target={67}
          />
          <ModelNote>Use these ADC thresholds as starter constants in MicroPython, then verify on your physical capacitive probe.</ModelNote>
        </div>
      </div>

      <BadgeLine badge={badgeById('badge-ecocool-hysteresis')} earned={res.meetsWaterTarget} auto>
        Reach ≥ 40% water savings with a safe 10–30% hysteresis band
      </BadgeLine>
      <Vocab terms={[
        { en: 'Hysteresis', th: 'ฮิสเทอรีซิส (ช่วงกันแกว่ง)', note: 'Separate ON and OFF thresholds so pumps do not click rapidly.' },
        { en: 'Capacitive sensor', th: 'เซนเซอร์วัดความชื้นแบบเก็บประจุ', note: 'Sealed moisture probe that resists soil corrosion.' }
      ]} />
    </div>
  );
}

function EnclosureSpecTool({ data, save }) {
  const e = cleanEnclosureSpec(data);
  const res = evaluateEnclosureSpec(e);
  const set = (patch) => save({ ...e, ...patch });
  useDing(res.readyForPrint);

  const openInTinker = () => {
    startCreativeLaunch({
      programId: PROGRAM_ID,
      programTitle: 'EcoCool: Smart Urban Heat & Community Garden Monitor',
      phaseId: 'prototype',
      sessionTitle: 'IP54 Sensor Housing & Shade Mount',
      toolKind: 'tinker',
      starterTemplate: 'ecocool_enclosure',
      returnHash: `#/pbl/programs/${encodeURIComponent(PROGRAM_ID)}/plan`
    });
    window.location.hash = '#/tinker';
  };

  return (
    <div className="pt-body">
      <div className="pt-grid2">
        <div className="pt-stack">
          <Slider label="Enclosure length" value={e.lengthMm} min={60} max={220} unit=" mm" band={[80, 220]} onChange={(lengthMm) => set({ lengthMm })} />
          <Slider label="Enclosure width" value={e.widthMm} min={50} max={220} unit=" mm" band={[65, 220]} onChange={(widthMm) => set({ widthMm })} />
          <Slider label="Enclosure height" value={e.heightMm} min={30} max={180} unit=" mm" band={[40, 180]} onChange={(heightMm) => set({ heightMm })} />
          <Slider label="Wall thickness" value={e.wallMm} min={1.2} max={5.0} step={0.1} unit=" mm" band={[2.2, 3.5]}
                  hint="2.2–3.5 mm prints reliably and seals against rain." onChange={(wallMm) => set({ wallMm })} />
          <Check checked={e.dripLip} onChange={(dripLip) => set({ dripLip })}>Include overhanging IP54 drip-lip lid</Check>
          <Check checked={e.waterIsolation} onChange={(waterIsolation) => set({ waterIsolation })}>Mount water tubing & reservoir strictly BELOW electronics</Check>
          <Check checked={e.ventHood} onChange={(ventHood) => set({ ventHood })}>Add downward-angled vent slot for DHT22 airflow</Check>
        </div>

        <div className="pt-stack">
          <div className="pt-tiles">
            <Tile label="Bambu bed fit" value={res.fitsBambuBed ? 'Fits 220 mm' : 'Too large'} tone={res.fitsBambuBed ? 'ok' : 'bad'} />
            <Tile label="Micro:bit clearance" value={res.fitsMicrobit ? 'Fits board' : 'Too tight'} tone={res.fitsMicrobit ? 'ok' : 'bad'} />
            <Tile label="Est. PLA mass" value={`~${res.estPlaGrams} g`} />
            <Tile label="Print Gate" value={res.readyForPrint ? 'READY' : 'CHECK SPECS'} strong tone={res.readyForPrint ? 'ok' : 'warn'} />
          </div>

          <button type="button" className="gh-btn gh-btn-primary" onClick={openInTinker} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', justifyContent: 'center' }}>
            <Box size={16} aria-hidden="true" />
            <span>Open IP54 Enclosure in 3D TinkerStudio</span>
            <ExternalLink size={14} aria-hidden="true" />
          </button>
          <p className="pt-hint">
            Launches 3D TinkerStudio with the EcoCool starter housing. Save your 3D model there to attach it directly back to EcoCool evidence!
          </p>
        </div>
      </div>

      <BadgeLine badge={badgeById('badge-ecocool-enclosure')} earned={res.readyForPrint} auto>
        Pass bed fit, wall thickness (2.2–3.5 mm), clearance, and water-safety checks
      </BadgeLine>
    </div>
  );
}

function ImpactBudgetTool({ data, save }) {
  const x = cleanImpactLab(data);
  const res = evaluateImpactLab(x);
  const set = (patch) => save({ ...x, ...patch });
  useDing(res.meetsAllTargets);

  return (
    <div className="pt-body">
      <div className="pt-grid2">
        <div className="pt-stack">
          <Slider label="Community garden beds equipped" value={x.gardenBeds} min={1} max={20} onChange={(gardenBeds) => set({ gardenBeds })} />
          <Slider label="Baseline hose water per bed/day" value={x.baselineLitersPerBedDay} min={2} max={30} step={0.5} unit=" L" onChange={(baselineLitersPerBedDay) => set({ baselineLitersPerBedDay })} />
          <Slider label="Measured EcoCool water savings" value={x.ecoSavingsPct} min={10} max={70} unit="%" band={[40, 70]} onChange={(ecoSavingsPct) => set({ ecoSavingsPct })} />
          <Slider label="Volunteer tending time after EcoCool" value={x.automatedCheckMinPerDay} min={3} max={30} unit=" min/day" band={[3, 10]}
                  hint="Target: reduce from 45 min/day to ≤ 10 min/day." onChange={(automatedCheckMinPerDay) => set({ automatedCheckMinPerDay })} />
          <Slider label="Component cost per monitor (Bangkok THB)" value={x.unitCostThb} min={250} max={3500} step={10} unit=" ฿" onChange={(unitCostThb) => set({ unitCostThb })} />
        </div>

        <div className="pt-stack">
          <div className="pt-tiles">
            <Tile label="14-day water saved" value={`${res.saved14dLiters} L`} strong tone={x.ecoSavingsPct >= 40 ? 'ok' : 'warn'} />
            <Tile label="14-day EcoCool use" value={`${res.eco14dLiters} L`} />
            <Tile label="Volunteer time saved" value={`${res.volunteerHoursSaved14d} hrs`} tone={x.automatedCheckMinPerDay <= 10 ? 'ok' : 'warn'} />
            <Tile label="Total build budget" value={`฿${res.totalBudgetThb.toLocaleString()}`} />
          </div>
          <Gauge
            label="EcoCool Impact Readiness (≥40% water saved & ≤10 min/day)"
            value={res.meetsAllTargets ? 100 : Math.min(80, Math.round((x.ecoSavingsPct / 40) * 60))}
            text={res.meetsAllTargets ? 'All community impact targets met!' : 'Tune water savings ≥40% and tending ≤10 min/day'}
            state={res.meetsAllTargets ? 'ok' : 'warn'}
          />
        </div>
      </div>

      <BadgeLine badge={badgeById('badge-ecocool-impact')} earned={res.meetsAllTargets} auto>
        Hit ≥ 40% water conservation and ≤ 10 min/day volunteer tending time
      </BadgeLine>
    </div>
  );
}

export function ToolFor({ id, data, save }) {
  if (id === 'heat-mapper') return <HeatMapperTool data={data} save={save} />;
  if (id === 'moisture-calibrator') return <MoistureCalibratorTool data={data} save={save} />;
  if (id === 'enclosure-spec') return <EnclosureSpecTool data={data} save={save} />;
  if (id === 'impact-budget') return <ImpactBudgetTool data={data} save={save} />;
  return null;
}
