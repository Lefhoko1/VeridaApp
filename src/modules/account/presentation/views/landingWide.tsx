import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Text } from 'react-native-paper';

import { accent, bands, palette, supporting } from '@/design-system';

// The public landing page on a wide window, following the Main artboard of the web design: a teal
// hero, then one band per workspace from the palest cyan to the deepest, with plain statements on
// white between them. Phones and the app keep the layout in landingScreen.tsx.

const HERO_IMAGE = require('../../../../../assets/scenes/hero-overview.webp');

type SectionKey = 'top' | 'records' | 'insights' | 'plan' | 'learn' | 'industries' | 'how';

const NAV: { key: SectionKey; label: string }[] = [
  { key: 'records', label: 'Records' },
  { key: 'insights', label: 'Insights' },
  { key: 'plan', label: 'Plan' },
  { key: 'learn', label: 'Learn' },
  { key: 'industries', label: 'Industries' },
  { key: 'how', label: 'How it works' },
];

type Card = { title: string; body: string };

const RECORDS: Card[] = [
  { title: 'Sales and payments', body: 'Record each sale, take payment and keep receipts attached.' },
  { title: 'Expenses', body: 'Log costs by category so nothing goes unaccounted for.' },
  { title: 'Products', body: 'A catalogue of what you sell, with prices and photos.' },
  { title: 'Activities', body: 'Industry tasks like flocks, services or stock, recorded as they happen.' },
];

const INSIGHTS: (Card & { rule: string })[] = [
  { title: 'Key figures', body: 'Revenue, costs and profit, calculated from your own records.', rule: palette.mutedCoral },
  { title: 'Honest numbers', body: 'Each figure says whether it is actual, estimated or not yet available.', rule: palette.teal },
  { title: 'Plain-language insights', body: 'Facts, interpretations and recommendations, each clearly labelled.', rule: bands.sienna },
  { title: 'Always current', body: 'A new sale or expense updates every view straight away.', rule: bands.khaki },
];

const PLAN: Card[] = [
  { title: 'Goals and milestones', body: 'Set a target and watch progress move against it.' },
  { title: 'Tasks and routines', body: 'One-off jobs and repeating work, with reminders.' },
  { title: 'Events', body: 'Deliveries, markets and appointments on one calendar.' },
  { title: 'Weekly review', body: 'Look back, note what changed and plan the week ahead.' },
];

const LEARN: Card[] = [
  { title: 'Short lessons', body: 'Easy-to-follow lessons, reviewed by the Verida team.' },
  { title: 'Your learning plan', body: 'Lessons picked for your industry and how you like to learn.' },
  { title: 'Ask Verida', body: 'Ask a question in plain words and get a clear answer.' },
  { title: 'Saved conversations', body: 'Come back to earlier answers whenever you need them.' },
];

const INDUSTRIES: Card[] = [
  { title: 'Shops and retail', body: 'Keep sales, purchases, expenses and performance organised.' },
  { title: 'Salons and beauty', body: 'Track services, operating costs and income in one place.' },
  { title: 'Service businesses', body: 'Understand income, costs and the activities behind growth.' },
  { title: 'Farms and agriculture', body: 'Record sales, expenses and everyday operations clearly.' },
];

const STEPS = [
  { number: '01', title: 'Set up', body: 'Create your business workspace and get organised from the start.' },
  { number: '02', title: 'Keep records', body: 'Record sales, expenses and activities as your business operates.' },
  { number: '03', title: 'Learn and grow', body: "Use your insights and Verida's lessons to guide your next steps." },
];

// The illustrative revenue trend in the Insights band: each bar's height and colour.
const TREND = [
  { ratio: 0.38, color: accent.peachDeep },
  { ratio: 0.52, color: bands.khaki },
  { ratio: 0.46, color: accent.peachDeep },
  { ratio: 0.64, color: palette.mutedCoral },
  { ratio: 0.78, color: bands.sienna },
  { ratio: 0.92, color: palette.teal },
];

export function WideLandingScreen({ onGetStarted, onSignIn }: { onGetStarted: () => void; onSignIn: () => void }) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // Where each section starts, so the navigation links can scroll to it.
  const [offsets, setOffsets] = useState<Partial<Record<SectionKey, number>>>({});
  const remember = (key: SectionKey) => (event: LayoutChangeEvent) => {
    const y = event.nativeEvent.layout.y;
    setOffsets((current) => (current[key] === y ? current : { ...current, [key]: y }));
  };
  const goTo = (key: SectionKey) => scroll.current?.scrollTo({ y: offsets[key] ?? 0, animated: true });

  return (
    <View style={styles.page}>
      <StatusBar style="light" />
      <View style={styles.header} role="banner">
        <Container style={styles.headerInner}>
          <Pressable onPress={() => goTo('top')} accessibilityRole="link" accessibilityLabel="Verida, back to top" style={styles.brand}>
            <BrandMark />
          </Pressable>
          <View style={styles.nav} role="navigation" aria-label="Main navigation">
            {NAV.map((item) => (
              <Pressable key={item.key} onPress={() => goTo(item.key)} accessibilityRole="link">
                <Text style={styles.navText}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.headerActions}>
            <LinkButton label="Sign in" onPress={onSignIn} small />
            <LinkButton label="Get started" onPress={onGetStarted} solid small />
          </View>
        </Container>
      </View>

      <ScrollView ref={scroll} role="main">
        <Band color={palette.teal} onLayout={remember('top')} style={styles.heroBand}>
          <Container style={styles.split}>
            <View style={styles.heroCopy}>
              <Text style={styles.h1} role="heading" aria-level={1}>
                Every business deserves a clearer way to grow.
              </Text>
              <Text style={styles.heroLead}>Records, insights, planning and learning in one calm workspace, made for owners of small and growing businesses.</Text>
              <View style={styles.buttons}>
                <LinkButton label="Start with Verida" onPress={onGetStarted} solid />
                <LinkButton label="See how it works" onPress={() => goTo('how')} />
              </View>
            </View>
            <View style={styles.heroFigure}>
              <Image source={HERO_IMAGE} style={styles.heroImage} contentFit="cover" contentPosition={{ left: '60%', top: '50%' }} accessible accessibilityLabel="A teal landscape at sunrise, with a lone tree on the hills" />
            </View>
          </Container>
        </Band>

        <Workspace onLayout={remember('records')} color={bands.mint} eyebrow="Workspace 01" eyebrowColor={supporting.eyebrowText} title="Records" body="Capture sales, expenses and day-to-day activity in one structured place.">
          <Cards items={RECORDS} />
        </Workspace>

        <Statement eyebrow="Why Verida" title="Less paperwork. More understanding." body="Less time chasing spreadsheets and receipts. More time understanding your business and making progress." />

        <Band color={bands.aqua} onLayout={remember('insights')}>
          <Container style={[styles.split, styles.centred]}>
            <View style={styles.lead}>
              <Eyebrow color={supporting.eyebrowText}>Workspace 02</Eyebrow>
              <Text style={styles.h2} role="heading" aria-level={2}>
                Insights
              </Text>
              <Text style={[styles.leadText, styles.leadSpaced]}>See trends, financial performance and the areas worth your attention.</Text>
              <TrendCard />
            </View>
            <View style={[styles.wide, styles.featurePanel]}>
              {INSIGHTS.map((item) => (
                <View key={item.title} style={styles.feature}>
                  <View style={[styles.featureRule, { backgroundColor: item.rule }]} />
                  <Text style={styles.cardTitle} role="heading" aria-level={3}>
                    {item.title}
                  </Text>
                  <Text style={styles.cardBody}>{item.body}</Text>
                </View>
              ))}
            </View>
          </Container>
        </Band>

        <Workspace onLayout={remember('plan')} color={bands.sky} eyebrow="Workspace 03" eyebrowColor={palette.deepTeal} title="Plan" body="Goals, tasks and events, with a weekly review to keep you on course.">
          <Cards items={PLAN} />
        </Workspace>

        <Statement eyebrow="Designed for clarity" title="See the whole picture, not just the numbers." body="Move from scattered information to an organised view of what is happening and what deserves attention." />

        <Workspace onLayout={remember('learn')} color={bands.lagoon} eyebrow="Workspace 04" eyebrowColor={palette.deepTeal} title="Learn and Ask Verida" body="Practical lessons and an assistant that answers from your own figures.">
          <Cards items={LEARN} />
        </Workspace>

        <Band color={palette.teal} style={styles.slogan}>
          <Container>
            <Text style={styles.sloganText}>Better records. Better understanding. Better decisions.</Text>
          </Container>
        </Band>

        <Band color={bands.aqua} onLayout={remember('industries')}>
          <Container>
            <Eyebrow color={supporting.eyebrowText}>One platform. Many businesses.</Eyebrow>
            <Text style={styles.h2} role="heading" aria-level={2}>
              Made for entrepreneurs across industries.
            </Text>
            <Text style={[styles.leadText, styles.industriesLead]}>Different businesses, similar challenges. Forms, categories and dashboards adapt to the kind of business you run.</Text>
            <Cards items={INDUSTRIES} />
          </Container>
        </Band>

        <Band color={supporting.white} onLayout={remember('how')} style={styles.whiteBand}>
          <Container>
            <Eyebrow color={palette.teal}>Simple by design</Eyebrow>
            <Text style={[styles.h3Statement, styles.stepsHeading]} role="heading" aria-level={2}>
              Three steps to a smarter business.
            </Text>
            <View style={styles.steps} role="list">
              {STEPS.map((step) => (
                <View key={step.number} style={styles.step} role="listitem">
                  <Text style={styles.stepNumber}>{step.number}</Text>
                  <View style={styles.stepText}>
                    <Text style={styles.stepTitle}>{step.title}</Text>
                    <Text style={styles.stepBody}>{step.body}</Text>
                  </View>
                </View>
              ))}
            </View>
          </Container>
        </Band>

        <Band color={palette.teal}>
          <Container style={styles.cta}>
            <View style={styles.ctaCopy}>
              <Text style={styles.ctaTitle} role="heading" aria-level={2}>
                Build a stronger business with Verida.
              </Text>
              <Text style={styles.ctaBody}>Set up your workspace in a few minutes.</Text>
            </View>
            <View style={styles.buttons}>
              <LinkButton label="Get started" onPress={onGetStarted} solid />
              <LinkButton label="Sign in" onPress={onSignIn} />
            </View>
          </Container>
        </Band>

        <View style={styles.footer} role="contentinfo">
          <Container style={styles.footerInner}>
            <Text style={styles.footerText}>© 2026 Verida · A business companion for growing enterprises</Text>
            <View style={styles.footerNav}>
              {NAV.filter((item) => item.key !== 'how').map((item) => (
                <Pressable key={item.key} onPress={() => goTo(item.key)} accessibilityRole="link">
                  <Text style={styles.footerText}>{item.label}</Text>
                </Pressable>
              ))}
            </View>
          </Container>
        </View>
      </ScrollView>
    </View>
  );
}

// The design's mark: a rounded square with a V, beside the name.
function BrandMark() {
  return (
    <View style={styles.brand}>
      <View style={styles.mark}>
        <Text style={styles.markText}>V</Text>
      </View>
      <Text style={styles.brandName}>Verida</Text>
    </View>
  );
}

// A link drawn as a button on the teal: white and filled, or outlined.
function LinkButton({ label, onPress, solid = false, small = false }: { label: string; onPress: () => void; solid?: boolean; small?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="link" style={[styles.button, small && styles.buttonSmall, solid ? styles.buttonSolid : styles.buttonOutline]}>
      <Text style={[styles.buttonText, small && styles.buttonTextSmall, solid && styles.buttonTextSolid]}>{label}</Text>
    </Pressable>
  );
}

function Container({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.container, style]}>{children}</View>;
}

function Band({ children, color, style, onLayout }: { children: ReactNode; color: string; style?: StyleProp<ViewStyle>; onLayout?: (event: LayoutChangeEvent) => void }) {
  return (
    <View onLayout={onLayout} style={[styles.band, { backgroundColor: color }, style]}>
      {children}
    </View>
  );
}

function Eyebrow({ children, color }: { children: string; color: string }) {
  return <Text style={[styles.eyebrow, { color }]}>{children.toUpperCase()}</Text>;
}

// A workspace band: its name and purpose on the left, what it holds on the right.
function Workspace(props: { color: string; eyebrow: string; eyebrowColor: string; title: string; body: string; children: ReactNode; onLayout: (event: LayoutChangeEvent) => void }) {
  return (
    <Band color={props.color} onLayout={props.onLayout}>
      <Container style={styles.split}>
        <View style={styles.lead}>
          <Eyebrow color={props.eyebrowColor}>{props.eyebrow}</Eyebrow>
          <Text style={styles.h2} role="heading" aria-level={2}>
            {props.title}
          </Text>
          <Text style={styles.leadText}>{props.body}</Text>
        </View>
        <View style={styles.wide}>{props.children}</View>
      </Container>
    </Band>
  );
}

// A plain statement on white between the coloured bands.
function Statement({ eyebrow, title, body }: { eyebrow: string; title: string; body: string }) {
  return (
    <Band color={supporting.white} style={styles.whiteBand}>
      <Container>
        <Eyebrow color={palette.teal}>{eyebrow}</Eyebrow>
        <Text style={[styles.h3Statement, styles.statementHeading]} role="heading" aria-level={2}>
          {title}
        </Text>
        <Text style={styles.statementBody}>{body}</Text>
      </Container>
    </Band>
  );
}

function Cards({ items }: { items: Card[] }) {
  return (
    <View style={styles.cards}>
      {items.map((item) => (
        <View key={item.title} style={styles.card}>
          <Text style={styles.cardTitle} role="heading" aria-level={3}>
            {item.title}
          </Text>
          <Text style={styles.cardBody}>{item.body}</Text>
        </View>
      ))}
    </View>
  );
}

function TrendCard() {
  return (
    <View style={styles.trend} accessible accessibilityRole="image" accessibilityLabel="An illustrative revenue trend rising over six months">
      <View style={styles.trendTop}>
        <Text style={styles.trendTitle}>Business overview</Text>
        <Text style={styles.trendSmall}>Last six months</Text>
      </View>
      <View style={styles.trendChart}>
        {TREND.map((bar, index) => (
          <View key={index} style={[styles.trendBar, { height: `${bar.ratio * 100}%`, backgroundColor: bar.color }]} />
        ))}
      </View>
      <Text style={[styles.trendSmall, styles.trendNote]}>Illustrative revenue trend</Text>
    </View>
  );
}

const ink = palette.deepTeal;
const soft = supporting.mutedText;
const heading = (size: number, tracking: number): TextStyle => ({ fontSize: size, lineHeight: Math.round(size * 1.1), fontWeight: '600', letterSpacing: size * tracking });

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: palette.teal },
  container: { width: '100%', maxWidth: 1160, marginHorizontal: 'auto', paddingHorizontal: 32 },

  header: { backgroundColor: palette.teal, borderBottomWidth: 1, borderBottomColor: bands.tealEdge, zIndex: 2 },
  headerInner: { height: 68, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { width: 28, height: 28, borderRadius: 8, backgroundColor: bands.lagoon, alignItems: 'center', justifyContent: 'center' },
  markText: { fontSize: 14, fontWeight: '700', color: ink },
  brandName: { fontSize: 19, fontWeight: '700', letterSpacing: -0.5, color: supporting.white },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 30 },
  navText: { fontSize: 15, fontWeight: '500', color: supporting.white },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },

  button: { paddingVertical: 15, paddingHorizontal: 26, borderRadius: 9, borderWidth: 1 },
  buttonSmall: { paddingVertical: 10, paddingHorizontal: 17, borderRadius: 8 },
  buttonSolid: { backgroundColor: supporting.white, borderColor: supporting.white },
  buttonOutline: { borderColor: bands.tealEdge },
  buttonText: { fontSize: 16, fontWeight: '600', color: supporting.white },
  buttonTextSmall: { fontSize: 15 },
  buttonTextSolid: { color: palette.teal },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },

  band: { paddingVertical: 104 },
  heroBand: { paddingTop: 104, paddingBottom: 112 },
  whiteBand: { paddingVertical: 96 },
  split: { flexDirection: 'row', flexWrap: 'wrap', gap: 56 },
  centred: { alignItems: 'center' },
  lead: { flexGrow: 1, flexShrink: 1, flexBasis: 320, minWidth: 0 },
  wide: { flexGrow: 1.4, flexShrink: 1, flexBasis: 520, minWidth: 0 },

  heroCopy: { flexGrow: 1, flexShrink: 1, flexBasis: 420, minWidth: 0, justifyContent: 'center' },
  h1: { ...heading(60, -0.04), lineHeight: 64, color: supporting.white, marginBottom: 22 },
  heroLead: { fontSize: 20, lineHeight: 31, color: supporting.white, maxWidth: 520, marginBottom: 32 },
  heroFigure: { flexGrow: 1, flexShrink: 1, flexBasis: 420, minWidth: 0 },
  heroImage: { width: '100%', aspectRatio: 4 / 3, borderRadius: 20, backgroundColor: bands.aqua },

  eyebrow: { fontSize: 12, fontWeight: '600', letterSpacing: 1.9, marginBottom: 14 },
  h2: { ...heading(40, -0.03), color: ink, marginBottom: 14 },
  leadText: { fontSize: 18, lineHeight: 28, color: soft, maxWidth: 400 },
  leadSpaced: { marginBottom: 28 },

  cards: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  card: { flexGrow: 1, flexShrink: 1, flexBasis: 240, minWidth: 240, backgroundColor: supporting.white, borderWidth: 1, borderColor: bands.cardLine, borderRadius: 14, padding: 22 },
  cardTitle: { fontSize: 18, lineHeight: 25, fontWeight: '600', letterSpacing: -0.4, color: ink, marginBottom: 7 },
  cardBody: { fontSize: 15, lineHeight: 23, color: soft },

  featurePanel: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: supporting.white, borderRadius: 20, overflow: 'hidden' },
  feature: { flexGrow: 1, flexBasis: 240, minWidth: 240, paddingVertical: 26, paddingHorizontal: 28 },
  featureRule: { width: 32, height: 4, borderRadius: 2, marginBottom: 16 },

  trend: { backgroundColor: supporting.white, borderRadius: 20, padding: 20 },
  trendTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 16 },
  trendTitle: { fontSize: 15, fontWeight: '600', color: ink },
  trendSmall: { fontSize: 13, color: soft },
  trendChart: { height: 120, flexDirection: 'row', alignItems: 'flex-end', gap: 10, borderBottomWidth: 1, borderBottomColor: bands.cardLine },
  trendBar: { flex: 1, borderTopLeftRadius: 6, borderTopRightRadius: 6 },
  trendNote: { marginTop: 10 },

  h3Statement: { ...heading(36, -0.03), lineHeight: 40, color: ink },
  statementHeading: { marginBottom: 16 },
  statementBody: { fontSize: 18, lineHeight: 29, color: soft, maxWidth: 560 },

  slogan: { paddingVertical: 92 },
  sloganText: { fontSize: 38, lineHeight: 48, fontWeight: '600', letterSpacing: -1.1, color: supporting.white, maxWidth: 620 },

  industriesLead: { maxWidth: 560, marginBottom: 40 },

  stepsHeading: { marginBottom: 8 },
  steps: { marginTop: 32, flexDirection: 'row', flexWrap: 'wrap', columnGap: 48, borderTopWidth: 1, borderTopColor: bands.cardLine },
  step: { flexGrow: 1, flexShrink: 1, flexBasis: 260, minWidth: 0, flexDirection: 'row', gap: 12, paddingVertical: 22, borderBottomWidth: 1, borderBottomColor: bands.cardLine },
  stepNumber: { width: 36, fontSize: 13, lineHeight: 25, fontWeight: '600', color: palette.teal },
  stepText: { flex: 1, gap: 4 },
  stepTitle: { fontSize: 18, fontWeight: '600', color: ink },
  stepBody: { fontSize: 15, lineHeight: 23, color: soft },

  cta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 32 },
  ctaCopy: { flexGrow: 1, flexShrink: 1, flexBasis: 420, minWidth: 0 },
  ctaTitle: { ...heading(44, -0.035), lineHeight: 48, color: supporting.white, marginBottom: 14 },
  ctaBody: { fontSize: 18, color: supporting.white },

  footer: { backgroundColor: palette.teal, borderTopWidth: 1, borderTopColor: bands.tealEdge, paddingVertical: 36 },
  footerInner: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 18 },
  footerNav: { flexDirection: 'row', flexWrap: 'wrap', gap: 20 },
  footerText: { fontSize: 14, color: supporting.white },
});
