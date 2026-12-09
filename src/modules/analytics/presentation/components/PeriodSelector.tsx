import { View } from 'react-native';
import { HelperText, SegmentedButtons } from 'react-native-paper';

import { DateField, Row, SelectField, Stack, spacing, useWideLayout } from '@/design-system';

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
};

// A dropdown on a phone. On a wide window every period is in view at once, as a segmented control.
export function PeriodSelector({ control }: PeriodSelectorProps) {
  const wide = useWideLayout();
  return (
    <Stack gap={spacing.sm}>
      {wide ? (
        <SegmentedButtons
          density="small"
          value={control.periodKey}
          onValueChange={(value) => control.setPeriodKey(value as PeriodKey)}
          buttons={PERIOD_OPTIONS.map((option) => ({ ...option, accessibilityLabel: `Reporting period: ${option.label}` }))}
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
