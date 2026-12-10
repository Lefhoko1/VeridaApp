import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import {
  MultiSelectField,
  Illustration,
  Button,
  CenteredPage,
  ChoiceCard,
  FormField,
  Kicker,
  LoadingView,
  Notice,
  PageHeading,
  Panel,
  PillToggles,
  Screen,
  SelectField,
  StepBars,
  StepDots,
  TileChoices,
  TopBarUser,
  Row,
  spacing,
  supporting,
  SceneHeader,
  Reveal,
  palette,
  useInShell,
  useWideLayout,
  type IllustrationName,
} from '@/design-system';

import { useAccountAccess, useCurrentUser, useEntryChoice } from '@/modules/account';

import type { Workspace } from '../../domain/models';
import { BUSINESS_GOALS, BUSINESS_SIZES, BUSINESS_STAGES, RECORD_KEEPING_OPTIONS } from '../../domain/validation';
import { useReceivedInvitationsViewModel } from '../viewmodels/useMembersViewModel';
import { SETUP_STEPS, useBusinessSetupViewModel } from '../viewmodels/useBusinessSetupViewModel';

const asOptions = (values: string[]) => values.map((value) => ({ value, label: value }));

// Categories are data, so one added later simply takes the general picture.
const CATEGORY_ART: Record<string, IllustrationName> = {
  agriculture: 'poultry',
  retail_wholesale: 'retail',
  beauty_personal: 'salon',
  food_hospitality: 'food',
  professional_services: 'professional',
};

export function BusinessSetupScreen({ existing, onDone }: { existing?: Workspace; onDone?: () => void }) {
  const { choice } = useEntryChoice();
  // Only someone with no business yet, who registered to join one, starts by waiting for an invitation.
  if (choice === 'join_business' && !existing && !onDone) return <JoinBusinessScreen />;
  return <BusinessSetupForm existing={existing} onDone={onDone} />;
}

function JoinBusinessScreen() {
  const vm = useReceivedInvitationsViewModel();
  const { setChoice } = useEntryChoice();
  const { signOut, signingOut } = useAccountAccess();
  const { email } = useCurrentUser();

  const wide = useWideLayout();
  if (vm.loading) return <LoadingView />;

  if (wide) {
    // The website, as in the web design: the invitation in one card in the middle of the page.
    return (
      <CenteredPage trailing={<TopBarUser name={email} onSignOut={signOut} signingOut={signingOut} />}>
        <View>
          <PageHeading title="Joining a business" size={26} />
          <Text style={styles.lead}>{vm.invitations.length > 0 ? 'Your invitation is ready.' : `Waiting for your invitation. Ask the business owner to invite ${email}.`}</Text>
        </View>
        <PendingInvitations />
        <View style={styles.wideActions}>
          {vm.invitations.length === 0 ? (
            <Button mode="contained" onPress={vm.check} loading={vm.checking} disabled={vm.checking}>
              Check again
            </Button>
          ) : null}
          <Button mode="contained-tonal" onPress={() => setChoice('own_business')}>
            Set up my own business instead
          </Button>
          <Button onPress={signOut} loading={signingOut} disabled={signingOut}>
            Sign out
          </Button>
        </View>
      </CenteredPage>
    );
  }

  return (
    <Screen hero={<SceneHeader />}>
      <View style={styles.intro}>
        <Kicker>Joining a business</Kicker>
        <Text variant="headlineSmall" style={styles.title} accessibilityRole="header">
          {vm.invitations.length > 0 ? 'Your invitation is ready.' : 'Waiting for your invitation.'}
        </Text>
        {vm.invitations.length === 0 ? (
          <Text variant="bodyMedium" style={styles.muted}>
            Ask the business owner to invite {email}. The invitation will appear here.
          </Text>
        ) : null}
      </View>
      {vm.invitations.length > 0 ? (
        <PendingInvitations />
      ) : (
        <>
          <View style={styles.picture}>
            <Illustration name="people" size={112} />
          </View>
          <Button mode="contained" onPress={vm.check} loading={vm.checking} disabled={vm.checking}>
            Check again
          </Button>
        </>
      )}
      <Button mode="outlined" onPress={() => setChoice('own_business')}>
        Set up my own business instead
      </Button>
      <Button onPress={signOut} loading={signingOut} disabled={signingOut}>
        Sign out
      </Button>
    </Screen>
  );
}

function BusinessSetupForm({ existing, onDone }: { existing?: Workspace; onDone?: () => void }) {
  const wide = useWideLayout();
  if (wide) return <WideSetupForm existing={existing} onDone={onDone} />;
  return <PhoneSetupForm existing={existing} onDone={onDone} />;
}

const STEP_LABELS = ['Business type', 'About the business', 'Goals'];
const STEP_HEADINGS: { eyebrow?: string; title: string; lead?: string }[] = [
  { eyebrow: 'A better understanding starts here', title: 'What kind of business do you run?', lead: "Choose the closest match. Your main type sets the dashboard's main figures." },
  { title: 'Tell us a little about your business.' },
  { title: 'What would you like help with?', lead: 'Pick as many as you like. Verida shapes lessons and insights around them.' },
];

// The website, as in the web design: before the workspace exists, one card in the middle of the page
// with the three steps as bars; when an owner edits the business, the same steps in the page card.
function WideSetupForm({ existing, onDone }: { existing?: Workspace; onDone?: () => void }) {
  const vm = useBusinessSetupViewModel({ existing, onDone });
  const inShell = useInShell();
  const { signOut, signingOut } = useAccountAccess();
  const { email } = useCurrentUser();
  const { values, errors, setValue } = vm.form;
  if (vm.loadingIndustries) return <LoadingView />;
  const heading = STEP_HEADINGS[vm.step] ?? { title: '' };

  const body = (
    <>
      {!vm.isEditing ? <PendingInvitations /> : null}
      <StepBars labels={STEP_LABELS} current={vm.step} />
      <View>
        {inShell ? (
          <Text style={styles.stepTitle} accessibilityRole="header">
            {heading.title}
          </Text>
        ) : (
          <PageHeading eyebrow={vm.isEditing ? 'My business' : heading.eyebrow} title={vm.isEditing && vm.step === 0 ? 'Update your business.' : heading.title} size={26} />
        )}
        {heading.lead ? <Text style={styles.lead}>{heading.lead}</Text> : null}
      </View>

      {vm.step === 0 ? (
        <>
          <TileChoices options={vm.categories.map((category) => ({ value: category.code, label: category.name }))} value={vm.categoryCode} onChange={vm.chooseCategory} />
          {vm.categoryCode ? <SelectField label="Type of business" value={values.industryCode} options={vm.mainTypeOptions} onChange={vm.chooseMainType} error={errors.industryCode} /> : null}
          {values.industryCode ? (
            <PillToggles
              label="Does your business do anything else? (optional)"
              noneLabel="Nothing else"
              options={vm.additionalOptions}
              values={vm.additionalIndustries}
              onChange={vm.setAdditionalIndustries}
              hint="For example, a farm that also runs a shop."
            />
          ) : null}
          {vm.otherTypeSelected ? <FormField label="What kind of business is it?" value={values.otherType} onChangeText={(v) => setValue('otherType', v)} error={errors.otherType} /> : null}
          {vm.industryError ? <Notice>{vm.industryError}</Notice> : null}
          <Text style={styles.small}>You can add types at any time. A type can only be removed while it has no activity records.</Text>
        </>
      ) : null}

      {vm.step === 1 ? (
        <>
          <FormField label="Business name" value={values.name} onChangeText={(v) => setValue('name', v)} error={errors.name} />
          <SelectField label="Business stage" value={values.stage} options={asOptions(BUSINESS_STAGES)} onChange={(v) => setValue('stage', v)} error={errors.stage} allowOther />
          <SelectField label="Business size" value={values.size} options={asOptions(BUSINESS_SIZES)} onChange={(v) => setValue('size', v)} error={errors.size} />
          <SelectField label="Country" value={values.country} options={vm.countryOptions} onChange={vm.selectCountry} error={errors.country} />
          <FormField label="Town or city (optional)" value={values.location} onChangeText={(v) => setValue('location', v)} error={errors.location} />
          <SelectField label="Currency" value={values.currency} options={vm.currencyOptions} onChange={vm.selectCurrency} error={errors.currency} hint={vm.currencyHint} />
        </>
      ) : null}

      {vm.step === 2 ? (
        <>
          <PillToggles label="Reasons for using Verida" options={asOptions(BUSINESS_GOALS)} values={vm.goals} onChange={vm.setGoals} error={errors.mainGoal} />
          <PillToggles label="How do you keep business information?" options={asOptions(RECORD_KEEPING_OPTIONS)} values={vm.recordKeepingChoices} onChange={vm.setRecordKeepingChoices} error={errors.recordKeeping} />
          <Text style={styles.small}>No formal records? That&apos;s okay. Verida will help you start.</Text>
        </>
      ) : null}

      <View style={styles.wideActions}>
        <Button mode="contained" onPress={vm.next} loading={vm.saving} disabled={vm.saving}>
          {!vm.isLastStep ? 'Continue' : vm.isEditing ? 'Save changes' : 'Create my workspace'}
        </Button>
        {vm.step > 0 ? (
          <Button mode="contained-tonal" onPress={vm.back} disabled={vm.saving}>
            Back
          </Button>
        ) : null}
      </View>
    </>
  );

  if (inShell) return <Screen variant="form">{body}</Screen>;
  return <CenteredPage trailing={<TopBarUser name={email} onSignOut={signOut} signingOut={signingOut} />}>{body}</CenteredPage>;
}

function PhoneSetupForm({ existing, onDone }: { existing?: Workspace; onDone?: () => void }) {
  const vm = useBusinessSetupViewModel({ existing, onDone });
  const { values, errors, setValue } = vm.form;

  if (vm.loadingIndustries) return <LoadingView />;

  return (
    <Screen variant="form" hero={!vm.isEditing && !onDone ? <SceneHeader /> : undefined}>
      {!vm.isEditing ? <PendingInvitations /> : null}
      <View style={styles.intro}>
        <Kicker>A better understanding starts here</Kicker>
        <Text variant="headlineSmall" style={styles.title} accessibilityRole="header">
          {vm.isEditing ? 'Update your business.' : "Let's set up your business."}
        </Text>
        <Text variant="bodySmall" style={styles.muted}>
          This short setup helps Verida personalise your workspace.
        </Text>
      </View>
      <StepDots total={SETUP_STEPS} current={vm.step} />

      {vm.step === 0 ? (
        <Reveal style={styles.section}>
          <Text variant="titleMedium">What kind of business do you run?</Text>
          <Text variant="bodySmall" style={styles.muted}>
            Choose the closest match. Your main type sets the dashboard&apos;s main figures.
          </Text>
          <View style={styles.choices}>
            {vm.categories.map((category) => (
              <ChoiceCard
                key={category.code}
                title={category.name}
                description={category.description}
                illustration={CATEGORY_ART[category.code] ?? 'other'}
                selected={vm.categoryCode === category.code}
                onPress={() => vm.chooseCategory(category.code)}
              />
            ))}
          </View>
          {vm.categoryCode ? (
            <SelectField label="Type of business" value={values.industryCode} options={vm.mainTypeOptions} onChange={vm.chooseMainType} error={errors.industryCode} />
          ) : null}
          {values.industryCode ? (
            <MultiSelectField
              label="Does your business do anything else? (optional)"
              values={vm.additionalIndustries}
              options={vm.additionalOptions}
              onChange={vm.setAdditionalIndustries}
              allowOther={false}
              allLabel=""
              emptyText="Nothing else"
              hint="For example, a farm that also runs a shop."
            />
          ) : null}
          {vm.otherTypeSelected ? <FormField label="What kind of business is it?" value={values.otherType} onChangeText={(v) => setValue('otherType', v)} error={errors.otherType} /> : null}
          {vm.industryError ? <Notice>{vm.industryError}</Notice> : null}
          {vm.isEditing ? <Notice tone="info">You can add types at any time. A type can only be removed while it has no activity records.</Notice> : null}
        </Reveal>
      ) : null}

      {vm.step === 1 ? (
        <Reveal style={styles.section}>
          <Text variant="titleMedium">Tell us a little about your business.</Text>
          <FormField label="Business name" value={values.name} onChangeText={(v) => setValue('name', v)} error={errors.name} />
          <SelectField label="Business stage" value={values.stage} options={asOptions(BUSINESS_STAGES)} onChange={(v) => setValue('stage', v)} error={errors.stage} allowOther />
          <SelectField label="Business size" value={values.size} options={asOptions(BUSINESS_SIZES)} onChange={(v) => setValue('size', v)} error={errors.size} />
          <SelectField label="Country" value={values.country} options={vm.countryOptions} onChange={vm.selectCountry} error={errors.country} />
          <FormField label="Town or city (optional)" value={values.location} onChangeText={(v) => setValue('location', v)} error={errors.location} />
          <SelectField label="Currency" value={values.currency} options={vm.currencyOptions} onChange={vm.selectCurrency} error={errors.currency} hint={vm.currencyHint} />
        </Reveal>
      ) : null}

      {vm.step === 2 ? (
        <Reveal style={styles.section}>
          <Text variant="titleMedium">What would you like help with?</Text>
          <MultiSelectField label="Reasons for using Verida" values={vm.goals} options={asOptions(BUSINESS_GOALS)} onChange={vm.setGoals} error={errors.mainGoal} />
          <MultiSelectField label="How do you keep business information?" values={vm.recordKeepingChoices} options={asOptions(RECORD_KEEPING_OPTIONS)} onChange={vm.setRecordKeepingChoices} error={errors.recordKeeping} />
          <Text variant="bodySmall" style={styles.muted}>
            No formal records? That&apos;s okay. Verida will help you start.
          </Text>
        </Reveal>
      ) : null}

      <View style={styles.actions}>
        <Button mode="outlined" onPress={vm.back} disabled={vm.step === 0 || vm.saving}>
          Back
        </Button>
        <Button mode="contained" onPress={vm.next} loading={vm.saving} disabled={vm.saving}>
          {!vm.isLastStep ? 'Continue' : vm.isEditing ? 'Save changes' : 'Create my workspace'}
        </Button>
      </View>
    </Screen>
  );
}

function PendingInvitations() {
  const vm = useReceivedInvitationsViewModel();
  if (vm.invitations.length === 0) return null;
  return (
    <>
      {vm.invitations.map((invitation) => (
        <Panel key={invitation.id} tone="mint">
          <Text variant="titleSmall">You have been invited to {invitation.businessName}</Text>
          <Text variant="bodySmall" style={styles.muted}>
            Join as {invitation.role}, instead of creating your own business.
          </Text>
          <Row>
            <Button mode="contained" onPress={() => vm.accept(invitation.id)} disabled={vm.busy}>
              Accept
            </Button>
            <Button onPress={() => vm.decline(invitation.id)} disabled={vm.busy}>
              Decline
            </Button>
          </Row>
        </Panel>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  intro: { gap: spacing.xs },
  picture: { alignItems: 'center' },
  title: { color: palette.deepTeal },
  muted: { color: supporting.mutedText },
  section: { gap: spacing.md },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.sm },
  wideActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: spacing.sm },
  stepTitle: { fontSize: 18, fontWeight: '600', color: palette.deepTeal },
  lead: { fontSize: 16, lineHeight: 25, color: supporting.mutedText },
  small: { fontSize: 13.5, lineHeight: 21, color: supporting.mutedText },
});
