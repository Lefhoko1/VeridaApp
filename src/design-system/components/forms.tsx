import { useState, type ComponentProps } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { Dialog, HelperText, Icon, Portal, TextInput, TouchableRipple, Text } from 'react-native-paper';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { palette, supporting } from '../theme/palette';
import { radius, shadows, spacing } from '../theme/theme';
import { Illustration, type IllustrationName } from './art';
import { CalendarSheet } from './calendarSheet';
import { Button } from './button';
import { GrowBar, motion } from './motion';
import type { SelectOption } from './optionSelection';
import { OptionSheet } from './optionSheet';
import { useWideLayout } from './responsive';

export type { SelectOption } from './optionSelection';

type FormFieldProps = Omit<ComponentProps<typeof TextInput>, 'error' | 'mode'> & {
  error?: string;
  hint?: string;
  // The website: no label above the box, as for a filter that shows its value. Screen readers still
  // hear the label.
  hideLabel?: boolean;
};

export function FormField({ error, hint, style, hideLabel = false, ...input }: FormFieldProps) {
  const wide = useWideLayout();
  const helper = error ?? hint;
  // Paper draws its label as separate text, so screen readers need it set on the input itself.
  const accessibilityLabel = typeof input.label === 'string' ? input.label : undefined;
  if (wide) {
    // The web design's field: a small label above a pale mint box with no edge.
    const { label, ...rest } = input;
    return (
      <View style={[styles.webField, style as ViewStyle]}>
        {label && !hideLabel ? <Text style={styles.webLabel}>{label}</Text> : null}
        <TextInput
          mode="flat"
          underlineStyle={styles.noUnderline}
          style={[styles.webInput, error ? styles.webInputError : null]}
          contentStyle={styles.webContent}
          placeholderTextColor={supporting.mutedText}
          error={Boolean(error)}
          accessibilityLabel={accessibilityLabel}
          {...rest}
        />
        {helper ? (
          <HelperText type={error ? 'error' : 'info'} padding="none">
            {helper}
          </HelperText>
        ) : null}
      </View>
    );
  }
  return (
    // style sizes the field within its layout, so it belongs on the wrapper rather than the input.
    <View style={style as ViewStyle}>
      <TextInput mode="outlined" dense outlineColor={supporting.mintBorder} outlineStyle={styles.inputOutline} style={styles.input} error={Boolean(error)} accessibilityLabel={accessibilityLabel} {...input} />
      {helper ? (
        <HelperText type={error ? 'error' : 'info'} padding="none">
          {helper}
        </HelperText>
      ) : null}
    </View>
  );
}

export function PasswordField({ error, hint, ...input }: FormFieldProps) {
  const [hidden, setHidden] = useState(true);
  return (
    <FormField
      {...input}
      error={error}
      hint={hint}
      secureTextEntry={hidden}
      autoCapitalize="none"
      right={<TextInput.Icon icon={hidden ? 'eye-outline' : 'eye-off-outline'} onPress={() => setHidden(!hidden)} accessibilityLabel={hidden ? 'Show password' : 'Hide password'} />}
    />
  );
}

type SelectFieldProps = {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  disabled?: boolean;
  // Lets someone type an answer the list doesn't have. A value outside the options still displays.
  allowOther?: boolean;
  // The website: show only the value, as a filter does.
  hideLabel?: boolean;
};

export function SelectField({ label, value, options, onChange, error, hint, disabled, allowOther, hideLabel }: SelectFieldProps) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value)?.label ?? value;
  return (
    <View>
      <FieldButton label={label} text={selected} placeholder="not selected" error={error} hint={hint} disabled={disabled} hideLabel={hideLabel} onPress={() => setOpen(true)} />
      <OptionSheet
        visible={open}
        title={label}
        options={options}
        selected={[value]}
        allowOther={allowOther}
        onDismiss={() => setOpen(false)}
        onConfirm={(values) => {
          onChange(values[0] ?? '');
          setOpen(false);
        }}
      />
    </View>
  );
}

type MultiSelectFieldProps = {
  label: string;
  values: string[];
  options: SelectOption[];
  onChange: (values: string[]) => void;
  error?: string;
  hint?: string;
  disabled?: boolean;
  allowOther?: boolean;
  allLabel?: string;
  // Shown when nothing is chosen, where that has a meaning of its own, such as "All categories".
  emptyText?: string;
  hideLabel?: boolean;
};

export function MultiSelectField({ label, values, options, onChange, error, hint, disabled, allowOther = true, allLabel = 'All of the above', emptyText, hideLabel }: MultiSelectFieldProps) {
  const [open, setOpen] = useState(false);
  const labels = values.map((value) => options.find((option) => option.value === value)?.label ?? value);
  const all = labels.join(', ');
  // A long answer wouldn't fit in the field, so it reads as a count with the full list underneath.
  const isLong = labels.length > 2;
  const helper = isLong ? all : (hint ?? (emptyText ? undefined : 'Choose as many as apply.'));
  return (
    <View>
      <FieldButton label={label} text={isLong ? `${labels.length} selected` : all || (emptyText ?? '')} spoken={all} placeholder={emptyText ?? 'none selected'} error={error} hint={hideLabel ? undefined : helper} disabled={disabled} hideLabel={hideLabel} onPress={() => setOpen(true)} />
      <OptionSheet
        visible={open}
        title={label}
        options={options}
        selected={values}
        multiple
        allowOther={allowOther}
        allLabel={allLabel}
        onDismiss={() => setOpen(false)}
        onConfirm={(next) => {
          onChange(next);
          setOpen(false);
        }}
      />
    </View>
  );
}

type FieldButtonProps = { label: string; text: string; spoken?: string; placeholder: string; error?: string; hint?: string; disabled?: boolean; hideLabel?: boolean; onPress: () => void };

// Looks like a text field and opens a picker.
function FieldButton({ label, text, spoken, placeholder, error, hint, disabled, hideLabel, onPress }: FieldButtonProps) {
  const wide = useWideLayout();
  return (
    <TouchableRipple onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={`${label}: ${spoken || text || placeholder}`}>
      <View pointerEvents="none">
        <FormField label={label} value={text} editable={false} error={error} hint={hint} disabled={disabled} hideLabel={hideLabel} contentStyle={wide ? [styles.webContent, styles.selectText] : styles.selectText} />
        {/* A plain icon: TextInput.Icon is itself a button, which can't sit inside this one. */}
        <View style={[styles.selectIcon, wide && (hideLabel ? styles.selectIconBare : styles.selectIconWide)]}>
          <Icon source="menu-down" size={24} color={supporting.mutedText} />
        </View>
      </View>
    </TouchableRipple>
  );
}

// Typing a date still works; the calendar button opens a month to choose from. A label that
// says "optional" lets the calendar clear the field.
export function DateField(props: Omit<FormFieldProps, 'keyboardType' | 'placeholder' | 'right'>) {
  const [open, setOpen] = useState(false);
  const label = typeof props.label === 'string' ? props.label : 'Choose a date';
  const pick = (iso: string) => {
    setOpen(false);
    props.onChangeText?.(iso);
  };
  return (
    <>
      <FormField
        {...props}
        placeholder="YYYY-MM-DD"
        keyboardType="numbers-and-punctuation"
        hint={props.hint ?? 'Tap the calendar, or type YYYY-MM-DD'}
        right={props.disabled ? undefined : <TextInput.Icon icon="calendar-month-outline" onPress={() => setOpen(true)} accessibilityLabel={`Open calendar for ${label}`} />}
      />
      <CalendarSheet visible={open} title={label} value={props.value ?? ''} clearable={/optional/i.test(label)} onPick={pick} onDismiss={() => setOpen(false)} />
    </>
  );
}

type ChoiceCardProps = { title: string; description?: string; selected: boolean; onPress: () => void; illustration?: IllustrationName; multiple?: boolean };

export function ChoiceCard({ title, description, selected, onPress, illustration, multiple }: ChoiceCardProps) {
  return (
    <TouchableRipple
      onPress={onPress}
      style={[styles.choice, selected && styles.choiceSelected]}
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityState={multiple ? { checked: selected } : { selected }}
      borderless
    >
      <View style={styles.choiceBody}>
        {selected ? (
          <Animated.View entering={ZoomIn.duration(motion.fast)} style={styles.choiceCheck}>
            <Icon source="check-circle" size={22} color={palette.teal} />
          </Animated.View>
        ) : null}
        {illustration ? <Illustration name={illustration} size={64} /> : null}
        <Text variant="titleSmall" style={styles.choiceTitle}>
          {title}
        </Text>
        {description ? (
          <Text variant="bodySmall" style={styles.choiceDescription}>
            {description}
          </Text>
        ) : null}
      </View>
    </TouchableRipple>
  );
}

export function StepDots({ total, current }: { total: number; current: number }) {
  return (
    <View style={styles.dots} accessibilityLabel={`Step ${current + 1} of ${total}`}>
      {Array.from({ length: total }, (_, index) => (
        <GrowBar key={index} ratio={index <= current ? 1 : 0} height={5} />
      ))}
    </View>
  );
}

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onDismiss: () => void;
  // Set to collect a required reason, for example when voiding a record.
  reason?: { label: string; value: string; onChange: (value: string) => void };
};

export function ConfirmDialog({ visible, title, message, confirmLabel, destructive, busy, onConfirm, onDismiss, reason }: ConfirmDialogProps) {
  const blocked = busy || (reason !== undefined && reason.value.trim().length === 0);
  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={styles.dialog}>
        <Dialog.Title>{title}</Dialog.Title>
        <Dialog.Content style={styles.dialogContent}>
          <Text variant="bodyMedium">{message}</Text>
          {reason ? <FormField label={reason.label} value={reason.value} onChangeText={reason.onChange} /> : null}
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss}>Cancel</Button>
          <Button onPress={onConfirm} disabled={blocked} loading={busy} textColor={destructive ? supporting.error : undefined}>
            {confirmLabel}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  input: { backgroundColor: supporting.white },
  inputOutline: { borderRadius: radius.md },
  selectIcon: { position: 'absolute', top: 14, right: spacing.sm },
  selectIconWide: { top: 37 },
  selectIconBare: { top: 12 },
  webField: { gap: 6 },
  webLabel: { fontSize: 13, fontWeight: '600', color: supporting.mutedText },
  webInput: { height: 48, backgroundColor: palette.softMint, borderRadius: 10, borderTopLeftRadius: 10, borderTopRightRadius: 10, fontSize: 15 },
  webInputError: { borderWidth: 1, borderColor: supporting.error },
  webContent: { paddingHorizontal: 14, paddingVertical: 0 },
  noUnderline: { display: 'none' },
  selectText: { paddingRight: spacing.xxl },
  dialog: { backgroundColor: supporting.white, maxWidth: 480, width: '90%', alignSelf: 'center' },
  dialogContent: { gap: spacing.md },
  choice: { flexGrow: 1, flexBasis: '45%', minWidth: 140, borderWidth: 1, borderColor: supporting.line, borderRadius: radius.lg, backgroundColor: supporting.white, ...shadows.soft },
  choiceSelected: { borderColor: palette.teal, backgroundColor: supporting.mintWash },
  choiceBody: { padding: spacing.md, gap: spacing.xs },
  choiceCheck: { position: 'absolute', top: spacing.sm, right: spacing.sm, zIndex: 1 },
  choiceTitle: { color: palette.deepTeal },
  choiceDescription: { color: supporting.mutedText },
  dots: { flexDirection: 'row', gap: 6 },
});
