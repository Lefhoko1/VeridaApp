import { Pressable, StyleSheet, View } from 'react-native';
import { Chip, Divider, IconButton, List, Searchbar, Text, TextInput } from 'react-native-paper';

import { formatDate } from '@/core/format/format';

import {
  Button,
  Columns,
  EmptyState,
  ErrorView,
  LoadingView,
  Notice,
  PageIntro,
  Panel,
  Row,
  Screen,
  SectionHeader,
  StatusPill,
  palette,
  radius,
  spacing,
  supporting,
  IconTile,
  Reveal,
  TypingDots,
  shadows,
  useWideLayout,
} from '@/design-system';

import type { CaptureTarget } from '../../domain/models';
import { CONFIDENCE_LABEL, QUICK_PROMPTS, useAskViewModel, useConversationsViewModel } from '../viewmodels/useAskViewModel';

const CAPTURE_LABEL: Record<CaptureTarget, string> = {
  sale: 'Open the sale form',
  expense: 'Open the expense form',
  activity: 'Open the activity form',
  task: 'Open the task form',
};

type AskScreenProps = {
  conversationId?: string;
  onCapture: (target: CaptureTarget, prefill: Record<string, string>) => void;
  onOpenHistory?: () => void;
  // The website lists recent conversations beside the chat, each opening here.
  onOpenConversation?: (id: string) => void;
  suggestedQuestion?: string;
};

const RECENT_CONVERSATIONS = 5;

export function AskScreen(props: AskScreenProps) {
  const wide = useWideLayout();
  return wide ? <WideAskScreen {...props} /> : <PhoneAskScreen {...props} />;
}

// The website, as in the design: the conversation in a card, with the composer inside it, and the
// previous conversations beside it.
function WideAskScreen({ conversationId, onCapture, onOpenHistory, onOpenConversation, suggestedQuestion }: AskScreenProps) {
  const vm = useAskViewModel(conversationId, suggestedQuestion);
  const history = useConversationsViewModel();

  if (vm.loadingHistory) return <LoadingView />;

  return (
    <Screen>
      <PageIntro description="Answers come from your own records." />
      <Columns weights={[1.9, 1]}>
        <Panel style={styles.chatCard}>
          <View style={styles.chatTop}>
            <Text variant="bodySmall" style={styles.muted}>
              Your business companion · {vm.businessName}
            </Text>
            {vm.messages.length > 0 ? (
              <Button compact onPress={vm.startNew}>
                Start a new conversation
              </Button>
            ) : null}
          </View>
          <Row wrap gap={spacing.sm}>
            {QUICK_PROMPTS.map((prompt) => (
              <Chip key={prompt.label} disabled={vm.sending} onPress={() => vm.ask(prompt.question)} style={styles.promptWide}>
                {prompt.label}
              </Chip>
            ))}
          </Row>
          <View style={styles.thread}>
            <View style={[styles.bubble, styles.assistantBubble, styles.wideBubble]}>
              <Text style={styles.speaker}>Verida</Text>
              <Text variant="bodyMedium">Hello! I can help you understand your business records, explain business concepts and suggest what to learn next. What would you like to explore?</Text>
            </View>
            {vm.messages.map((message) => (
              <Reveal key={message.id} style={[styles.bubble, styles.wideBubble, message.role === 'user' ? styles.userBubbleWide : styles.assistantBubble]}>
                <Text style={[styles.speaker, message.role === 'user' && styles.userText]}>{message.role === 'user' ? 'You' : 'Verida'}</Text>
                <Text variant="bodyMedium" style={message.role === 'user' ? styles.userText : undefined}>
                  {message.content}
                </Text>
                {message.confidence ? <StatusPill label={CONFIDENCE_LABEL[message.confidence].label} tone={CONFIDENCE_LABEL[message.confidence].tone} /> : null}
                {message.missingFields?.length ? <Text variant="bodySmall">Still needed: {message.missingFields.join(', ')}</Text> : null}
                {message.suggestedCapture ? (
                  <Button mode="contained-tonal" compact onPress={() => onCapture(message.suggestedCapture as CaptureTarget, message.capturePrefill ?? {})}>
                    {CAPTURE_LABEL[message.suggestedCapture]}
                  </Button>
                ) : null}
              </Reveal>
            ))}
            {vm.sending ? <TypingDots label="Verida is answering" /> : null}
          </View>
          {vm.usedRules ? <Notice tone="info">The AI service is not available right now, so this answer used Verida&apos;s built-in rules.</Notice> : null}
          <View style={styles.composerWide}>
            <TextInput
              mode="flat"
              style={styles.composerInput}
              underlineStyle={styles.noUnderline}
              placeholder="Ask about your business…"
              accessibilityLabel="Message"
              value={vm.draft}
              onChangeText={vm.setDraft}
              onSubmitEditing={vm.send}
              returnKeyType="send"
            />
            <Button mode="contained" onPress={vm.send} disabled={vm.sending || vm.draft.trim().length === 0}>
              Send
            </Button>
          </View>
          <Text variant="bodySmall" style={styles.muted}>
            Verida explains the records you have entered. Answers are guidance, not financial advice.
          </Text>
        </Panel>
        <Panel>
          <SectionHeader
            title="Previous conversations"
            action={
              onOpenHistory ? (
                <Button compact onPress={onOpenHistory}>
                  See all
                </Button>
              ) : undefined
            }
          />
          {history.items.length === 0 ? (
            <Text variant="bodySmall" style={styles.muted}>
              {history.loading ? 'Loading…' : 'Your conversations will appear here.'}
            </Text>
          ) : (
            history.items.slice(0, RECENT_CONVERSATIONS).map((conversation, index) => (
              <Pressable
                key={conversation.id}
                onPress={() => onOpenConversation?.(conversation.id)}
                disabled={!onOpenConversation}
                accessibilityRole="link"
                style={(state) => [styles.historyRow, index > 0 && styles.historyRule, (state as { hovered?: boolean }).hovered && styles.historyHover]}
              >
                <View style={styles.grow}>
                  <Text style={styles.historyTitle} numberOfLines={1}>
                    {conversation.title}
                  </Text>
                  <Text variant="bodySmall" style={styles.muted}>
                    {formatDate(conversation.updatedAt.slice(0, 10))}
                  </Text>
                </View>
                {conversation.id === vm.conversationId ? <StatusPill label="Open" tone="ok" /> : null}
              </Pressable>
            ))
          )}
          <Text variant="bodySmall" style={styles.muted}>
            Conversations are kept for this business only.
          </Text>
        </Panel>
      </Columns>
    </Screen>
  );
}

function PhoneAskScreen({ conversationId, onCapture, onOpenHistory, suggestedQuestion }: AskScreenProps) {
  const vm = useAskViewModel(conversationId, suggestedQuestion);

  if (vm.loadingHistory) return <LoadingView />;

  return (
    <Screen
      footer={
        <View style={styles.composerBar}>
          <TextInput
            mode="outlined"
            dense
            style={styles.composer}
            outlineColor={supporting.mintBorder}
            outlineStyle={styles.composerOutline}
            placeholder="Ask about your business…"
            value={vm.draft}
            onChangeText={vm.setDraft}
            onSubmitEditing={vm.send}
            returnKeyType="send"
          />
          <IconButton mode="contained" icon="arrow-up" iconColor={supporting.white} containerColor={palette.teal} onPress={vm.send} disabled={vm.sending || vm.draft.trim().length === 0} accessibilityLabel="Send" />
        </View>
      }
    >
      <SectionHeader
        title="Ask Verida"
        description={`Your business companion · ${vm.businessName}`}
        action={
          onOpenHistory ? (
            <IconButton icon="history" onPress={onOpenHistory} accessibilityLabel="Previous conversations" />
          ) : undefined
        }
      />

      <View style={styles.assistantRow}>
        <IconTile icon="creation" size={32} />
        <View style={[styles.bubble, styles.assistantBubble]}>
          <Text variant="bodyMedium">Hello! I can help you understand your business records, explain business concepts and suggest what to learn next. What would you like to explore?</Text>
        </View>
      </View>

      {vm.messages.map((message) => (
        <Reveal key={message.id} style={message.role === 'user' ? styles.userRow : styles.assistantRow}>
          {message.role === 'user' ? null : <IconTile icon="creation" size={32} />}
          <View style={[styles.bubble, message.role === 'user' ? styles.userBubble : styles.assistantBubble]}>
          <Text variant="bodyMedium" style={message.role === 'user' ? styles.userText : undefined} accessibilityLabel={`${message.role === 'user' ? 'You' : 'Verida'}: ${message.content}`}>{message.content}</Text>
          {message.confidence ? <StatusPill label={CONFIDENCE_LABEL[message.confidence].label} tone={CONFIDENCE_LABEL[message.confidence].tone} /> : null}
          {message.missingFields?.length ? <Text variant="bodySmall" style={message.role === 'user' ? styles.userText : undefined}>Still needed: {message.missingFields.join(', ')}</Text> : null}
          {message.suggestedCapture ? (
            <Button mode="outlined" compact onPress={() => onCapture(message.suggestedCapture as CaptureTarget, message.capturePrefill ?? {})}>
              {CAPTURE_LABEL[message.suggestedCapture]}
            </Button>
          ) : null}
          </View>
        </Reveal>
      ))}

      {vm.sending ? (
        <View style={styles.assistantRow}>
          <IconTile icon="creation" size={32} />
          <View style={[styles.bubble, styles.assistantBubble]}>
            <TypingDots label="Verida is answering" />
          </View>
        </View>
      ) : null}

      <Row wrap gap={spacing.sm}>
        {QUICK_PROMPTS.map((prompt) => (
          <Chip key={prompt.label} mode="outlined" disabled={vm.sending} onPress={() => vm.ask(prompt.question)} style={styles.prompt}>
            {prompt.label}
          </Chip>
        ))}
      </Row>

      {vm.messages.length > 0 ? <Button onPress={vm.startNew}>Start a new conversation</Button> : null}

      <Notice tone="info">
        {vm.usedRules
          ? 'Verida explains the records you have entered. Answers are guidance, not financial advice. The AI service is not available right now, so this answer used built-in rules.'
          : 'Verida explains the records you have entered. Answers are guidance, not financial advice.'}
      </Notice>
    </Screen>
  );
}

export function ConversationsScreen({ onOpen }: { onOpen: (id: string) => void }) {
  const vm = useConversationsViewModel();

  if (vm.loading) return <LoadingView />;
  if (vm.error) return <ErrorView message={vm.error} onRetry={vm.retry} />;

  return (
    <Screen>
      <Searchbar placeholder="Search conversations" value={vm.search} onChangeText={vm.setSearch} style={styles.search} />
      {vm.items.length === 0 ? (
        <EmptyState illustration={vm.search ? 'search' : 'chat'} title={vm.search ? 'Nothing matches your search.' : 'No conversations yet.'} />
      ) : (
        <Panel style={styles.list}>
          {vm.items.map((conversation, index) => (
            <View key={conversation.id}>
              {index > 0 ? <Divider /> : null}
              <List.Item
                title={conversation.title}
                onPress={() => onOpen(conversation.id)}
                right={() => <IconButton icon="delete-outline" disabled={vm.removing} onPress={() => vm.remove(conversation.id)} accessibilityLabel={`Delete ${conversation.title}`} />}
              />
            </View>
          ))}
        </Panel>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  assistantRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, maxWidth: '94%' },
  userRow: { alignSelf: 'flex-end', maxWidth: '88%' },
  bubble: { flexShrink: 1, padding: spacing.md, borderRadius: radius.lg, gap: spacing.sm, ...shadows.soft },
  // The updated design: Verida's replies on a mint wash, the person's own words on deep teal.
  assistantBubble: { backgroundColor: supporting.mintWash, borderWidth: 1, borderColor: palette.softMint, borderTopLeftRadius: radius.sm },
  userBubble: { backgroundColor: palette.deepTeal, borderTopRightRadius: radius.sm },
  userText: { color: supporting.white },
  prompt: { backgroundColor: supporting.white },
  composerBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: supporting.white, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: supporting.line },
  composer: { flex: 1, backgroundColor: supporting.white },
  composerOutline: { borderRadius: radius.xl },
  list: { padding: spacing.xs, gap: 0 },
  search: { backgroundColor: supporting.white, borderWidth: 1, borderColor: supporting.line },
  muted: { color: supporting.mutedText },
  grow: { flex: 1, minWidth: 0 },
  chatCard: { padding: spacing.xl, gap: spacing.lg },
  chatTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  promptWide: { backgroundColor: palette.softMint },
  thread: { gap: spacing.lg },
  wideBubble: { maxWidth: '72%', paddingVertical: spacing.lg, paddingHorizontal: 18, borderRadius: radius.xl, boxShadow: 'none' },
  userBubbleWide: { alignSelf: 'flex-end', backgroundColor: palette.teal },
  speaker: { fontSize: 13, fontWeight: '600', color: palette.deepTeal },
  composerWide: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  composerInput: { flex: 1, backgroundColor: palette.softMint, borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md, borderRadius: radius.md },
  noUnderline: { display: 'none' },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, paddingHorizontal: spacing.xs, borderRadius: radius.sm },
  historyRule: { borderTopWidth: 1, borderTopColor: supporting.line },
  historyHover: { backgroundColor: supporting.pageWash },
  historyTitle: { fontSize: 15, fontWeight: '500', color: supporting.ink },
});
