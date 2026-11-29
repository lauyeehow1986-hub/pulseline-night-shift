import type { BrandTheme } from './types';
import { commercialTheme } from './commercial/theme';

const institutionalModules = import.meta.glob<{ institutionalTheme: BrandTheme }>(
  './institutional/theme.ts',
);

export async function loadActiveTheme(): Promise<BrandTheme> {
  if (__BRAND_MODE__ === 'institutional') {
    const loader = institutionalModules['./institutional/theme.ts'];
    if (loader) {
      const mod = await loader();
      return mod.institutionalTheme;
    }
  }
  return commercialTheme;
}
