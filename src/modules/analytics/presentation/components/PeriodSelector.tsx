import { View } from 'react-native';
import { HelperText } from 'react-native-paper';

import { DateField, Row, SegmentedControl, SelectField, Stack, spacing, useWideLayout } from '@/design-system';

import { PERIOD_OPTIONS, type PeriodKey } from '../../domain/period';

type PeriodSelectorProps = {
  control: {
    periodKey: PeriodKey;
    setPeriodKey: (key: PeriodKey) => void;
    customFrom: string;
    setCustomFrom: (value: string) => void;
    customTo: string;
    setCustomTo: (value: string) => void;
    customError: string | null;
  };
  // On a section band, as in the Overview design: shorter labels on a white track.
  onBand?: boolean;
};

// The band's labels drop "Last", as the design writes them.
const BAND_OPTIONS = PERIOD_OPTIONS.map((option) => ({ ...option, label: option.label.replace(/^Last /, '') })) as { value: PeriodKey; label: string }[];

// A dropdown on a phone. On a wide window every period is in view at once, as a segmented control.
export function PeriodSelector({ control, onBand = false }: PeriodSelectorProps) {
  const wide = useWideLayout();
  return (
    <Stack gap={spacing.sm}>
      {wide ? (
        <SegmentedControl
          label="Reporting period"
          options={onBand ? BAND_OPTIONS : (PERIOD_OPTIONS as { value: PeriodKey; label: string }[])}
          value={control.periodKey}
          onChange={control.setPeriodKey}
          onBand={onBand}
        />
      ) : (
        <SelectField label="Reporting period" value={control.periodKey} options={PERIOD_OPTIONS} onChange={(value) => control.setPeriodKey(value as PeriodKey)} />
      )}
      {control.periodKey === 'custom' ? (
        <Row gap={spacing.sm}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <DateField label="From" value={control.customFrom} onChangeText={control.setCustomFrom} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <DateField label="To" value={control.customTo} onChangeText={control.setCustomTo} />
          </View>
        </Row>
      ) : null}
      {control.customError ? <HelperText type="error">{control.customError}</HelperText> : null}
    </Stack>
  );
}
