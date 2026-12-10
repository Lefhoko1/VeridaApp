import { formatMoney, formatQuantity } from '@/core/format/format';

import type { Kpi, KpiStatus } from '../../domain/models';

export function formatKpiValue(kpi: Pick<Kpi, 'unit'>, value: number, currency: string): string {
  switch (kpi.unit) {
    case 'money':
      return formatMoney(value, currency);
    case 'percent':
      return `${value.toLocaleString('en', { maximumFractionDigits: 1 })}%`;
    case 'grams':
      return `${value.toLocaleString('en', { maximumFractionDigits: 1 })} g`;
    default:
      return formatQuantity(value);
  }
}

// FR-E15: every KPI shows whether it is actual, estimated or unavailable.
// The web design's chips: Actual on the pale mint, Estimated on sand, a missing figure on khaki. A
// phone shows them in its ok, warn and neutral colours, as before.
export const KPI_STATUS: Record<KpiStatus, { label: string; tone: 'mint' | 'sand' | 'khaki' }> = {
  actual: { label: 'Actual', tone: 'mint' },
  estimated: { label: 'Estimated', tone: 'sand' },
  unavailable: { label: 'Needs data', tone: 'khaki' },
};
