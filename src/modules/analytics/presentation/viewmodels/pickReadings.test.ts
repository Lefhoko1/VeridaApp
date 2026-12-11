import type { Insight, InsightKind } from '../../domain/models';
import { pickReadings } from './useAnalyticsViewModels';

jest.mock('@/modules/business', () => ({}));

const insight = (id: string, kind: InsightKind): Insight => ({ id, kind, title: id, body: '', evidence: '', kpiCode: null });

describe('the Overview’s three readings', () => {
  it('shows a fact, a reading of it and a word on the data, in that order', () => {
    const list = [insight('advice', 'recommendation'), insight('quality', 'data_quality'), insight('fact', 'fact'), insight('fact2', 'fact'), insight('reading', 'interpretation')];
    expect(pickReadings(list).map((item) => item.id)).toEqual(['fact', 'reading', 'quality']);
  });

  it('fills a missing kind from the rest of the list', () => {
    const list = [insight('fact', 'fact'), insight('fact2', 'fact'), insight('advice', 'recommendation')];
    expect(pickReadings(list).map((item) => item.id)).toEqual(['fact', 'advice', 'fact2']);
  });

  it('shows fewer when there are fewer', () => {
    expect(pickReadings([insight('only', 'data_quality')]).map((item) => item.id)).toEqual(['only']);
    expect(pickReadings([])).toEqual([]);
  });
});
