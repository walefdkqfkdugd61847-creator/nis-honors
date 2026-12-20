import React from 'react';

// Tiny, safe markdown subset for tutor replies: **bold**, `code`, "- " / "1. " lists, paragraphs. No raw HTML.
function inline(text, key) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean);
  return parts.map((p, i) => p.startsWith('**') && p.endsWith('**') ? <strong key={`${key}-${i}`}>{p.slice(2, -2)}</strong>
    : p.startsWith('`') && p.endsWith('`') ? <code key={`${key}-${i}`}>{p.slice(1, -1)}</code> : <React.Fragment key={`${key}-${i}`}>{p}</React.Fragment>);
}

export function renderMd(src) {
  const lines = String(src || '').replace(/\r/g, '').split('\n');
  const out = []; let list = null;
  const flush = () => { if (list) { out.push(list.ordered ? <ol key={`l${out.length}`}>{list.items}</ol> : <ul key={`l${out.length}`}>{list.items}</ul>); list = null; } };
  lines.forEach((raw, i) => {
    const line = raw.trim();
    const b = line.match(/^[-*•]\s+(.*)/), n = line.match(/^\d+[.)]\s+(.*)/);
    if (b || n) { const ordered = !!n; if (!list || list.ordered !== ordered) { flush(); list = { ordered, items: [] }; } list.items.push(<li key={i}>{inline((b || n)[1], i)}</li>); return; }
    flush();
    if (!line) return;
    const h = line.match(/^#{1,3}\s+(.*)/);
    out.push(h ? <h4 key={i}>{inline(h[1], i)}</h4> : <p key={i}>{inline(line, i)}</p>);
  });
  flush();
  return out;
}
