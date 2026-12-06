import React, { useState } from 'react';
import { Sparkles, SquareTerminal, Camera, Minus, Smartphone } from 'lucide-react';
import { COPILOT_EXAMPLES, generateCopilotResult } from './copilotGenerator.js';

/** Kept for callers of the old API: same result shape as generateCopilotResult on an empty scene. */
export function generateLocalCopilotResult(prompt) {
  return generateCopilotResult(prompt, { shapes: [] });
}

/**
 * Floating AI Co-Pilot command bar, docked bottom-centre of the 3D viewport.
 * The prompt row is always visible; the live bpy code terminal and the
 * cloud render controls open above it on demand.
 */
export function AiCopilotDrawer({ liveCode, onRunPrompt, onExportGlb, onCloudRender, shapes = [], selectedId = null }) {
  const [prompt, setPrompt] = useState('');
  const [reply, setReply] = useState(null);
  const [renderEngine, setRenderEngine] = useState('EEVEE');
  const [renderStatus, setRenderStatus] = useState(null);
  const [showCode, setShowCode] = useState(false);
  const [showRender, setShowRender] = useState(false);
  const [minimized, setMinimized] = useState(false);

  const submitPrompt = (text) => {
    const q = (text ?? prompt).trim();
    if (!q) return;
    const res = generateCopilotResult(q, { shapes, selectedId });
    setReply({ ok: res.ok, text: res.message });
    if (onRunPrompt) onRunPrompt(q, res);
    if (res.ok) setPrompt('');
  };

  const triggerRender = (engine) => {
    setRenderEngine(engine);
    setRenderStatus(`Rendering via ${engine}${engine === 'CYCLES' ? ' + OpenImageDenoise' : ''}…`);
    if (onCloudRender) onCloudRender(engine);
    setTimeout(() => setRenderStatus(`✓ ${engine} render complete (960×540)`), 900);
  };

  if (minimized) {
    return (
      <div className="tks-ai-mini">
        <button
          type="button"
          className="tks-btn tks-btn--primary"
          onClick={() => setMinimized(false)}
          title="Open the AI Co-Pilot command bar"
        >
          <Sparkles size={15} /> Ask AI to model
        </button>
      </div>
    );
  }

  return (
    <div className="tks-ai" role="region" aria-label="AI Co-Pilot">
      {showCode && (
        <div className="tks-section">
          <div className="tks-terminal-head">
            <span><SquareTerminal size={12} style={{ verticalAlign: '-2px' }} /> Live bpy / bmesh code</span>
            <span className="tks-status-pill">AST Sandboxed</span>
          </div>
          <pre className="tks-terminal">
            {liveCode || '# Live bpy / bmesh Python code will appear here as you model.'}
          </pre>
          {onExportGlb && (
            <div className="tks-inline">
              <button type="button" className="tks-btn tks-btn--outline tks-btn--sm" onClick={() => onExportGlb('glb')}>
                <Smartphone size={13} /> Export .GLB (AR)
              </button>
              <button type="button" className="tks-btn tks-btn--outline tks-btn--sm" onClick={() => onExportGlb('usdz')}>
                Export .USDZ
              </button>
            </div>
          )}
        </div>
      )}

      {showRender && (
        <div className="tks-inline">
          <span className="tks-hint" style={{ whiteSpace: 'nowrap' }}>Cloud render:</span>
          <button type="button" className="tks-btn tks-btn--outline tks-btn--sm" onClick={() => triggerRender('EEVEE')}>
            EEVEE preview
          </button>
          <button type="button" className="tks-btn tks-btn--outline tks-btn--sm" onClick={() => triggerRender('CYCLES')}>
            Cycles + OIDN
          </button>
          {renderStatus && (
            <span className={`tks-ai-status${renderEngine === 'CYCLES' ? ' is-cycles' : ''}`}>{renderStatus}</span>
          )}
        </div>
      )}

      {reply && (
        <p className={`tks-ai-reply${reply.ok ? '' : ' is-miss'}`} role="status">{reply.text}</p>
      )}

      <div className="tks-ai-row">
        <span className="tks-ai-icon" aria-hidden="true"><Sparkles size={16} /></span>
        <input
          type="text"
          className="tks-ai-input"
          value={prompt}
          aria-label="Ask AI to model or edit"
          placeholder="Describe a model: 'a rocket', 'a red house', '5 cubes in a row', 'make it bigger'…"
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') submitPrompt(); }}
        />
        <button
          type="button"
          className="tks-btn tks-btn--primary"
          onClick={() => submitPrompt()}
          disabled={!prompt.trim()}
        >
          Generate
        </button>
      </div>

      <div className="tks-ai-row">
        <div className="tks-ai-chips">
          {COPILOT_EXAMPLES.map((ex) => (
            <button key={ex} type="button" className="tks-chip" onClick={() => submitPrompt(ex)}>
              {ex}
            </button>
          ))}
        </div>
        <div className="tks-ai-tools">
          <button
            type="button"
            className="tks-btn tks-btn--sm tks-btn--toggle"
            aria-pressed={showCode}
            onClick={() => setShowCode((v) => !v)}
            title="Show the live bpy Python code"
          >
            <SquareTerminal size={13} /> Code
          </button>
          <button
            type="button"
            className="tks-btn tks-btn--sm tks-btn--toggle"
            aria-pressed={showRender}
            onClick={() => setShowRender((v) => !v)}
            title="Cloud render with EEVEE or Cycles"
          >
            <Camera size={13} /> Render
          </button>
          <button
            type="button"
            className="tks-btn tks-btn--sm tks-btn--icon"
            onClick={() => { setMinimized(true); setShowCode(false); setShowRender(false); }}
            title="Minimise the command bar"
            aria-label="Minimise the AI command bar"
          >
            <Minus size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
