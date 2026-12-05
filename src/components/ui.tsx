import type { ReactNode } from 'react';

export function Meter({
  label,
  value,
  invert,
  text,
  icon,
}: {
  label: string;
  value: number;
  invert?: boolean;
  text: string;
  icon?: ReactNode;
}) {
  // invert: yüksek değer kötüdür (açlık, yorgunluk).
  const good = invert ? 100 - value : value;
  const level = good >= 60 ? 'ok' : good >= 30 ? 'warn' : 'bad';
  const critical = good < 20;
  return (
    <div className={`meter ${critical ? 'critical' : ''}`}>
      <div className="meter-head">
        <span className="meter-label">
          {icon}
          {label}
        </span>
        <span className={`meter-text ${level}`}>{text}</span>
      </div>
      <div className="meter-bar">
        <div className={`meter-fill ${level}`} style={{ width: `${Math.max(3, Math.min(100, value))}%` }} />
      </div>
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: ReactNode; disabled?: boolean; title?: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="segmented">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          title={o.title}
          className={o.value === value ? 'active' : ''}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Chip({
  children,
  tone,
  title,
}: {
  children: ReactNode;
  tone?: 'good' | 'bad' | 'neutral' | 'warn' | 'cold';
  title?: string;
}) {
  return (
    <span className={`chip ${tone ?? 'neutral'}`} title={title}>
      {children}
    </span>
  );
}

export function Section({
  title,
  subtitle,
  children,
  aside,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <section className="section">
      <div className="section-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="section-sub">{subtitle}</p>}
        </div>
        {aside && <div className="section-aside">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

export function SubTabs<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { id: T; label: ReactNode }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="subtabs" role="tablist">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={o.id === value}
          className={o.id === value ? 'on' : ''}
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
