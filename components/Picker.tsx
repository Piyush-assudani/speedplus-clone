'use client';
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';

export type Col<T> = { key: string; label: string; r?: boolean; render?: (row: T) => React.ReactNode };

type Props<T> = {
  options: T[];
  value: T | null;
  onPick: (row: T | null) => void;
  label: (row: T) => string;
  cols?: Col<T>[];
  match?: (row: T, q: string) => boolean;
  exact?: (row: T, q: string) => boolean; // e.g. barcode -> pick instantly on Enter
  placeholder?: string;
  width?: number | string;
  listWidth?: number;
  onAddNew?: (text: string) => void;
  onEnterEmpty?: () => void;
  autoFocus?: boolean;
  className?: string;
};

function PickerInner<T>(p: Props<T>, ref: any) {
  const [text, setText] = useState(p.value ? p.label(p.value) : '');
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useImperativeHandle(ref, () => ({ focus: () => { inputRef.current?.focus(); inputRef.current?.select(); }, clear: () => setText('') }));
  useEffect(() => { setText(p.value ? p.label(p.value) : ''); }, [p.value]); // eslint-disable-line

  const list = useMemo(() => {
    const q = text.trim().toLowerCase();
    const selectedLabel = p.value ? p.label(p.value).toLowerCase() : null;
    if (!q || q === selectedLabel) return p.options.slice(0, 200);
    const m = p.match || ((r: T, s: string) => p.label(r).toLowerCase().includes(s));
    const starts = p.options.filter((r) => p.label(r).toLowerCase().startsWith(q));
    const rest = p.options.filter((r) => !p.label(r).toLowerCase().startsWith(q) && m(r, q));
    return [...starts, ...rest].slice(0, 200);
  }, [text, p.options, p.value]); // eslint-disable-line

  useEffect(() => { setHi(0); }, [text]);
  useEffect(() => {
    const el = listRef.current?.querySelector('tr.hi') as HTMLElement;
    el?.scrollIntoView({ block: 'nearest' });
  }, [hi]);

  const pick = (r: T | null) => {
    setOpen(false);
    p.onPick(r);
    if (r) setText(p.label(r));
  };

  const onKey = (e: React.KeyboardEvent) => {
    const total = list.length + (p.onAddNew ? 1 : 0);
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setHi((h) => Math.min(h + 1, total - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
    else if (e.key === 'Escape') { if (open) { e.stopPropagation(); setOpen(false); } }
    else if (e.key === 'Enter') {
      e.preventDefault();
      const q = text.trim();
      if (!q) { if (p.onEnterEmpty) { setOpen(false); p.onEnterEmpty(); } return; }
      if (p.exact) {
        const ex = p.options.find((r) => p.exact!(r, q));
        if (ex) { pick(ex); return; }
      }
      if (p.value && p.label(p.value) === text && !open) { p.onPick(p.value); return; }
      if (hi < list.length && list[hi]) pick(list[hi]);
      else if (p.onAddNew) { setOpen(false); p.onAddNew(text); }
    }
  };

  const cols = p.cols || [{ key: '_', label: 'Name', render: (r: T) => p.label(r) }];
  return (
    <div className={`picker ${p.className || ''}`} style={{ width: p.width }}>
      <input
        ref={inputRef}
        className="in"
        style={{ width: '100%' }}
        value={text}
        placeholder={p.placeholder}
        autoFocus={p.autoFocus}
        onChange={(e) => { setText(e.target.value); setOpen(true); }}
        onFocus={(e) => e.target.select()}
        onClick={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKey}
      />
      {open && (list.length > 0 || p.onAddNew) && (
        <div className="picker-list" ref={listRef} style={{ width: p.listWidth }}>
          <table>
            <thead><tr>{cols.map((c) => <th key={c.key} style={{ textAlign: c.r ? 'right' : 'left' }}>{c.label}</th>)}</tr></thead>
            <tbody>
              {list.map((r, i) => (
                <tr key={i} className={i === hi ? 'hi' : ''} onMouseDown={(e) => { e.preventDefault(); pick(r); }} onMouseEnter={() => setHi(i)}>
                  {cols.map((c) => <td key={c.key} style={{ textAlign: c.r ? 'right' : 'left' }}>{c.render ? c.render(r) : (r as any)[c.key]}</td>)}
                </tr>
              ))}
              {p.onAddNew && (
                <tr className={`add-new ${hi === list.length ? 'hi' : ''}`} onMouseDown={(e) => { e.preventDefault(); setOpen(false); p.onAddNew!(text); }}>
                  <td colSpan={cols.length}>＋ Add new {text ? `"${text}"` : ''}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const Picker = forwardRef(PickerInner) as <T>(p: Props<T> & { ref?: any }) => React.ReactElement;
export default Picker;
