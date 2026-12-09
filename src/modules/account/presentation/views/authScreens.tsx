import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SegmentedButtons, Text } from 'react-native-paper';

import { Button, ChoiceCard, FormField, Notice, PasswordField, Screen, Stack, supporting, SceneHeader, Reveal, palette, useWideLayout } from '@/design-system';

import type { EntryArea, EntryChoice } from '../../domain/entryChoice';
import { useForgotPasswordViewModel, useSignInViewModel, useSignUpViewModel, useVerifyEmailViewModel } from '../viewmodels/authViewModels';

const PASSWORD_HINT = 'At least 8 characters, with upper and lower case letters and a number.';

const SIGN_IN_SUBTITLE: Record<EntryArea, string> = {
  business: 'Sign in to your business workspace. Your role in the business is set by its owner.',
  team: 'Sign in to the Verida team tools. Your access is set by a Verida administrator.',
};

// Verida is made for businesses, so the Verida team signs in and registers through a small link.
const SIGN_UP_INTENTS = [
  { value: 'own_business', label: 'My business', accessibilityLabel: 'I run my own business' },
  { value: 'join_business', label: 'I was invited', accessibilityLabel: 'I was invited to join a business' },
];

// The small link at the foot of sign-in and registration, for Verida staff.
function TeamLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <View style={styles.footer}>
      <Button mode="text" compact icon="shield-account-outline" onPress={onPress} labelStyle={styles.footerLabel} textColor={supporting.mutedText}>
        {label}
      </Button>
    </View>
  );
}

// The website's sign-in: one switch between a business and the Verida team, as in the design.
const AREAS: { value: EntryArea; label: string }[] = [
  { value: 'business', label: 'Business' },
  { value: 'team', label: 'Verida team' },
];

function AreaSwitch({ value, onChange }: { value: EntryArea; onChange: (area: EntryArea) => void }) {
  return (
    <View style={styles.switchTrack} role="radiogroup" aria-label="Sign in to">
      {AREAS.map((area) => {
        const on = area.value === value;
        return (
          <Pressable key={area.value} onPress={() => onChange(area.value)} role="radio" accessibilityState={{ checked: on }} style={[styles.switchOption, on && styles.switchOn]}>
            <Text style={[styles.switchLabel, on && styles.switchLabelOn]}>{area.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// The website's registration: every way of using Verida as a card, the Verida team included.
const SIGN_UP_CHOICES: { value: EntryChoice; title: string; description: string }[] = [
  { value: 'own_business', title: 'My business', description: 'I run my own business. You will set it up after you register, and become its owner.' },
  { value: 'join_business', title: 'I was invited', description: 'I was invited to join a business. The owner has already chosen your role.' },
  { value: 'verida_team', title: 'Verida team', description: 'For people who work at Verida. An administrator gives you access after you register.' },
];

const SIGN_UP_HELP: Record<EntryChoice, string> = {
  own_business: 'You will set up your business after you register, and become its owner.',
  join_business: 'Use the email address you were invited on. The business owner has already chosen your role.',
  verida_team: 'A Verida administrator must give you access after you register.',
};

function AuthLayout({ title, subtitle, error, children }: { title: string; subtitle: string; error: string | null; children: ReactNode }) {
  const wide = useWideLayout();
  return (
    <Screen hero={<SceneHeader tagline="Your intelligent business companion" />}>
      <Reveal>
        <Stack>
          <Text variant="headlineSmall" style={[styles.title, wide && styles.titleWide]} accessibilityRole="header">
            {title}
          </Text>
          <Text variant="bodyMedium" style={styles.subtitle}>
            {subtitle}
          </Text>
          {error ? <Notice>{error}</Notice> : null}
          {children}
        </Stack>
      </Reveal>
    </Screen>
  );
}

export function SignInScreen({
  onSignUp,
  onForgotPassword,
  onUnverified,
}: {
  onSignUp: () => void;
  onForgotPassword: () => void;
  onUnverified: (email: string) => void;
}) {
  const vm = useSignInViewModel(onUnverified);
  const wide = useWideLayout();
  const { values, errors, setValue } = vm.form;
  if (wide) {
    return (
      <AuthLayout title={vm.area === 'team' ? 'Verida team sign in' : 'Welcome back'} subtitle={SIGN_IN_SUBTITLE[vm.area]} error={vm.error}>
        <AreaSwitch value={vm.area} onChange={vm.setArea} />
        <FormField label="Email address" value={values.email} onChangeText={(v) => setValue('email', v)} error={errors.email} autoCapitalize="none" autoComplete="email" keyboardType="email-address" />
        <PasswordField label="Password" value={values.password} onChangeText={(v) => setValue('password', v)} error={errors.password} autoComplete="current-password" onSubmitEditing={vm.submit} />
        <View style={styles.forgot}>
          <Button compact onPress={onForgotPassword}>
            Forgot your password?
          </Button>
        </View>
        <Button mode="contained" onPress={vm.submit} loading={vm.busy} disabled={vm.busy}>
          Sign in
        </Button>
        <View style={styles.switchLine}>
          <Text variant="bodyMedium" style={styles.subtitle}>
            New to Verida?
          </Text>
          <Button compact onPress={onSignUp}>
            Create an account
          </Button>
        </View>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout title={vm.area === 'team' ? 'Verida team sign in' : 'Welcome back'} subtitle={SIGN_IN_SUBTITLE[vm.area]} error={vm.error}>
      <FormField label="Email address" value={values.email} onChangeText={(v) => setValue('email', v)} error={errors.email} autoCapitalize="none" autoComplete="email" keyboardType="email-address" />
      <PasswordField label="Password" value={values.password} onChangeText={(v) => setValue('password', v)} error={errors.password} autoComplete="current-password" onSubmitEditing={vm.submit} />
      <Button mode="contained" onPress={vm.submit} loading={vm.busy} disabled={vm.busy}>
        Sign in
      </Button>
      <Button onPress={onForgotPassword}>Forgot your password?</Button>
      <Button mode="outlined" onPress={onSignUp}>
        Create an account
      </Button>
      {vm.area === 'team' ? (
        <TeamLink label="Sign in to a business instead" onPress={() => vm.setArea('business')} />
      ) : (
        <TeamLink label="Verida team sign in" onPress={() => vm.setArea('team')} />
      )}
    </AuthLayout>
  );
}

export function SignUpScreen({ onRegistered, onSignIn }: { onRegistered: (email: string) => void; onSignIn: () => void }) {
  const vm = useSignUpViewModel(onRegistered);
  const wide = useWideLayout();
  const { values, errors, setValue } = vm.form;
  if (wide) {
    return (
      <AuthLayout title="Create your account" subtitle="How will you use Verida?" error={vm.error}>
        <View style={styles.choices} role="radiogroup" aria-label="How will you use Verida?">
          {SIGN_UP_CHOICES.map((choice) => (
            <ChoiceCard key={choice.value} title={choice.title} description={choice.description} selected={vm.intent === choice.value} onPress={() => vm.setIntent(choice.value)} />
          ))}
        </View>
        <FormField label="Your name" value={values.fullName} onChangeText={(v) => setValue('fullName', v)} error={errors.fullName} autoComplete="name" />
        <FormField label="Email address" value={values.email} onChangeText={(v) => setValue('email', v)} error={errors.email} autoCapitalize="none" autoComplete="email" keyboardType="email-address" />
        <PasswordField label="Password" value={values.password} onChangeText={(v) => setValue('password', v)} error={errors.password} hint={PASSWORD_HINT} autoComplete="new-password" />
        <Button mode="contained" onPress={vm.submit} loading={vm.busy} disabled={vm.busy}>
          Create account
        </Button>
        <View style={styles.switchLine}>
          <Text variant="bodyMedium" style={styles.subtitle}>
            Already have an account?
          </Text>
          <Button compact onPress={onSignIn}>
            Sign in
          </Button>
        </View>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout title={vm.intent === 'verida_team' ? 'Verida team registration' : 'Create your account'} subtitle={vm.intent === 'verida_team' ? 'For people who work at Verida.' : 'How will you use Verida?'} error={vm.error}>
      {vm.intent === 'verida_team' ? null : <SegmentedButtons value={vm.intent} onValueChange={(value) => vm.setIntent(value as EntryChoice)} buttons={SIGN_UP_INTENTS} />}
      <Notice tone="info">{SIGN_UP_HELP[vm.intent]}</Notice>
      <FormField label="Your name" value={values.fullName} onChangeText={(v) => setValue('fullName', v)} error={errors.fullName} autoComplete="name" />
      <FormField label="Email address" value={values.email} onChangeText={(v) => setValue('email', v)} error={errors.email} autoCapitalize="none" autoComplete="email" keyboardType="email-address" />
      <PasswordField label="Password" value={values.password} onChangeText={(v) => setValue('password', v)} error={errors.password} hint={PASSWORD_HINT} autoComplete="new-password" />
      <Button mode="contained" onPress={vm.submit} loading={vm.busy} disabled={vm.busy}>
        Create account
      </Button>
      <Button onPress={onSignIn}>I already have an account</Button>
      {vm.intent === 'verida_team' ? (
        <TeamLink label="Register a business instead" onPress={() => vm.setIntent('own_business')} />
      ) : (
        <TeamLink label="Verida team registration" onPress={() => vm.setIntent('verida_team')} />
      )}
    </AuthLayout>
  );
}

export function VerifyEmailScreen({ email, onSignIn }: { email: string; onSignIn: () => void }) {
  const vm = useVerifyEmailViewModel(email);
  return (
    <AuthLayout title="Verify your email" subtitle={`Enter the 6-digit code we sent to ${vm.email}.`} error={vm.error}>
      <FormField label="Verification code" value={vm.form.values.code} onChangeText={(v) => vm.form.setValue('code', v)} error={vm.form.errors.code} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" />
      <Button mode="contained" onPress={vm.submit} loading={vm.busy} disabled={vm.busy}>
        Verify and continue
      </Button>
      <Button onPress={vm.resend} loading={vm.resending} disabled={vm.resending}>
        Send a new code
      </Button>
      <Button onPress={onSignIn}>Back to sign in</Button>
    </AuthLayout>
  );
}

export function ForgotPasswordScreen({ onBack }: { onBack: () => void }) {
  const vm = useForgotPasswordViewModel();

  if (vm.step === 'request') {
    const { values, errors, setValue } = vm.emailForm;
    return (
      <AuthLayout title="Reset your password" subtitle="We will email you a 6-digit code." error={vm.error}>
        <FormField label="Email address" value={values.email} onChangeText={(v) => setValue('email', v)} error={errors.email} autoCapitalize="none" keyboardType="email-address" />
        <Button mode="contained" onPress={vm.requestCode} loading={vm.busy} disabled={vm.busy}>
          Send code
        </Button>
        <Button onPress={onBack}>Back to sign in</Button>
      </AuthLayout>
    );
  }

  const { values, errors, setValue } = vm.resetForm;
  return (
    <AuthLayout title="Choose a new password" subtitle={`Enter the code we sent to ${values.email}.`} error={vm.error}>
      <FormField label="Code" value={values.code} onChangeText={(v) => setValue('code', v)} error={errors.code} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" />
      <PasswordField label="New password" value={values.newPassword} onChangeText={(v) => setValue('newPassword', v)} error={errors.newPassword} hint={PASSWORD_HINT} autoComplete="new-password" />
      <Button mode="contained" onPress={vm.submitReset} loading={vm.busy} disabled={vm.busy}>
        Update password
      </Button>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  title: { color: palette.deepTeal },
  subtitle: { color: supporting.mutedText },
  footer: { alignItems: 'center', marginTop: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: supporting.line },
  footerLabel: { fontSize: 12, fontWeight: '600' },
  titleWide: { fontSize: 28, lineHeight: 32, fontWeight: '600', letterSpacing: -0.5 },
  switchTrack: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 11, backgroundColor: palette.softMint },
  switchOption: { flex: 1, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12, borderRadius: 8 },
  switchOn: { backgroundColor: supporting.white },
  switchLabel: { fontSize: 14, color: supporting.mutedText },
  switchLabelOn: { color: palette.deepTeal, fontWeight: '600' },
  forgot: { alignItems: 'flex-end', marginTop: -8 },
  switchLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 },
  choices: { gap: 10 },
});
