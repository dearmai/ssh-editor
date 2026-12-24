import { useSettingsStore } from '../stores/settingsStore';
import { getTheme, type ColorTheme } from '../themes';

/** 현재 창에 적용된 앱 색상 테마 */
export function useColorTheme(): ColorTheme {
  const resolved = useSettingsStore((s) => s.resolvedTheme);
  const id = useSettingsStore((s) => (s.resolvedTheme === 'dark' ? s.darkTheme : s.lightTheme));
  return getTheme(id, resolved);
}
