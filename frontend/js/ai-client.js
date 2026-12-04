/**
 * ai-client.js
 * AI routing layer: FastAPI backend / Direct OpenAI API / Deterministic fallback
 */
import { getAISettings } from './storage.js';

/**
 * @typedef {Object} AIResponse
 * @property {string|null} text   - Generated text, or null if deterministic fallback
 * @property {string}      mode   - Which engine was used
 */

/**
 * Route an AI request through backend, direct OpenAI, or deterministic fallback.
 *
 * @param {string} userPrompt    - User message
 * @param {string} systemPrompt  - System role instructions
 * @returns {Promise<AIResponse>}
 */
export async function callQuantAI(userPrompt, systemPrompt) {
    const settings = getAISettings();
    const apiKey   = settings.apiKey.trim();

    // ── Route A: FastAPI + Community TradingView MCP Backend ──────────────────
    if (settings.executionMode === 'BACKEND' && settings.backendUrl) {
        try {
            const res = await fetch(`${settings.backendUrl.replace(/\/$/, '')}/api/analyze`, {
                method: 'POST',
                headers: {
                    'Content-Type':      'application/json',
                    'X-OpenAI-Key':      apiKey,
                    'X-Analyst-Model':   settings.analystModel,
                    'X-Scraper-Model':   settings.scraperModel,
                    'X-Reasoning-Effort': settings.reasoningEffort,
                },
                body: JSON.stringify({ prompt: userPrompt, system: systemPrompt }),
            });

            if (res.ok) {
                const data = await res.json();
                return {
                    text: data.analysis ?? data.result ?? JSON.stringify(data),
                    mode: 'FastAPI + TV MCP',
                };
            }

            const errText = await res.text().catch(() => `HTTP ${res.status}`);
            console.warn('[QuantPulse] Backend error:', errText);
        } catch (err) {
            console.warn('[QuantPulse] FastAPI bridge unreachable:', err.message);
            showToast('FastAPI bridge unreachable. Falling back to direct OpenAI.', 'amber');
        }
    }

    // ── Route B: Direct OpenAI API (BYOK) ─────────────────────────────────────
    if (apiKey.startsWith('sk-')) {
        try {
            const res = await fetch('https://api.openai.com/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type':  'application/json',
                    'Authorization': `Bearer ${apiKey}`,
                },
                body: JSON.stringify({
                    model:    settings.analystModel,
                    messages: [
                        { role: 'system', content: systemPrompt },
                        { role: 'user',   content: userPrompt   },
                    ],
                    temperature: 0.3,
                }),
            });

            if (!res.ok) {
                const body = await res.json().catch(() => ({}));
                throw new Error(body.error?.message || `HTTP ${res.status}`);
            }

            const data   = await res.json();
            const output = data.choices?.[0]?.message?.content || 'No output returned.';

            return {
                text: output,
                mode: `OpenAI Live (${settings.analystModel})`,
            };
        } catch (err) {
            console.warn('[QuantPulse] OpenAI direct call failed:', err.message);
            showToast(`OpenAI: ${err.message}. Using deterministic fallback.`, 'amber');
        }
    }

    // ── Route C: Deterministic Quantitative Synthesis (Zero-key fallback) ─────
    return {
        text: null,
        mode: `Deterministic Quant Engine (${settings.analystModel ?? 'offline'} profile)`,
    };
}

/**
 * Fetch available models from backend /api/models endpoint.
 * @returns {Promise<string[]>}
 */
export async function fetchAvailableModels() {
    const settings = getAISettings();
    const apiKey   = settings.apiKey.trim();

    if (!apiKey.startsWith('sk-')) return [];

    if (settings.executionMode === 'BACKEND' && settings.backendUrl) {
        try {
            const res = await fetch(`${settings.backendUrl.replace(/\/$/, '')}/api/models`, {
                headers: { 'X-OpenAI-Key': apiKey },
            });
            if (res.ok) {
                const data = await res.json();
                return data.models || [];
            }
        } catch (err) {
            console.warn('[QuantPulse] /api/models failed:', err.message);
        }
    }

    // Direct OpenAI models list
    try {
        const res = await fetch('https://api.openai.com/v1/models', {
            headers: { Authorization: `Bearer ${apiKey}` },
        });
        if (res.ok) {
            const data = await res.json();
            return (data.data || [])
                .map(m => m.id)
                .filter(id => id.startsWith('gpt-') || id.startsWith('o3') || id.startsWith('o4'))
                .sort();
        }
    } catch {}

    return [];
}

// Avoid circular dep: showToast imported lazily (defined in ui.js; use window fallback here)
function showToast(message, color) {
    if (typeof window.__qpShowToast === 'function') {
        window.__qpShowToast(message, color);
    } else {
        console.info(`[Toast/${color}]`, message);
    }
}
