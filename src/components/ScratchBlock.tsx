// Vẽ một bước của câu ghép chương trình thành khối lệnh màu giống Scratch (chỉ CSS, không dùng thư viện).
import type { CSSProperties } from 'react';
import { CATS, parseStep, type Cat, type Part } from '../lib/scratchBlock';
import '../scratch.css';

const colors = (cat: Cat): CSSProperties => ({ '--sb-m': CATS[cat].m, '--sb-v': CATS[cat].v, '--sb-d': CATS[cat].d } as CSSProperties);

function Parts({ parts }: { parts: Part[] }) {
  return (
    <>
      {parts.map((p, i) => {
        switch (p.t) {
          case 'chu': return <span key={i}>{p.v}</span>;
          case 'co': return <span key={i} className="sb-flag" role="img" aria-label="lá cờ xanh">⚑</span>;
          case 'o': return <span key={i} className="sb-in">{p.v}</span>;
          case 'mau': return <span key={i} className="sb-color" style={{ background: p.v }} role="img" aria-label="ô màu" />;
          case 'chon': return <span key={i} className={`sb-pick ${p.square ? 'sq' : ''}`}>{p.v} <span aria-hidden>▾</span></span>;
          default:
            return (
              <span key={i} className={p.t === 'bao' ? 'sb-rep' : 'sb-bool'} style={p.cat ? colors(p.cat) : undefined}>
                <Parts parts={p.parts} />
              </span>
            );
        }
      })}
    </>
  );
}

/** text: nhãn chữ thuần của bước (đã bỏ thẻ HTML). */
export function ScratchBlock({ text }: { text: string }) {
  const s = parseStep(text);
  const cat: Cat = s.cat ?? 'toi'; // không nhận ra: coi là khối tự định nghĩa (màu hồng), như Scratch
  return (
    <span className="sb-row" style={{ '--sb-depth': s.depth } as CSSProperties}>
      {s.depth > 0 && <span className="sb-inside" aria-hidden />}
      <span className={`sb sb-${s.shape}`} style={colors(cat)} title={CATS[cat].name}>
        <Parts parts={s.parts} />
      </span>
    </span>
  );
}
