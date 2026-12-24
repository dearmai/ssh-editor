import { Ban } from 'lucide-react';
import { SERVER_COLORS } from '../../utils/serverColor';
import { cn } from '../../styles/ui';
import styles from './Dialog.styles';

interface Props {
  /** '#rrggbb', 빈 문자열이면 색 없음 */
  value: string;
  onChange: (color: string) => void;
}

/** 서버 구분 색 선택 — 없음 / 기본 색 / 직접 지정 */
export default function ServerColorPicker({ value, onChange }: Props) {
  const custom = !!value && !SERVER_COLORS.some((c) => c.value === value);
  return (
    <div className={styles.colorRow} role="group" aria-label="서버 색상">
      <button
        type="button"
        className={cn(styles.colorSwatch, styles.colorNone, !value && styles.colorSelected)}
        aria-pressed={!value}
        onClick={() => onChange('')}
        title="색 없음"
        aria-label="색 없음"
      >
        <Ban size={13} />
      </button>
      {SERVER_COLORS.map((c) => (
        <button
          key={c.value}
          type="button"
          className={cn(styles.colorSwatch, value === c.value && styles.colorSelected)}
          style={{ background: c.value }}
          aria-pressed={value === c.value}
          onClick={() => onChange(c.value)}
          title={c.label}
          aria-label={c.label}
        />
      ))}
      <label className={cn(styles.colorCustom, custom && styles.colorSelected)}>
        <input
          type="color"
          value={value || SERVER_COLORS[5].value}
          onChange={(e) => onChange(e.target.value.toLowerCase())}
        />
        직접 지정
      </label>
    </div>
  );
}
