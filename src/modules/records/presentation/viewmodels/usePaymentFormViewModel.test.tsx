import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { RecordsDependenciesProvider, type RecordsDependencies } from '../di';
import { usePaymentFormViewModel } from './usePaymentViewModels';

const mockFeedback = { success: jest.fn(), error: jest.fn() };
jest.mock('@/design-system', () => ({ useFeedback: () => mockFeedback }));
jest.mock('@/modules/business', () => ({ useActiveBusiness: () => ({ business: { id: 'biz-1', currency: 'BWP' }, can: () => true }) }));

function setup() {
  const payments = {
    list: jest.fn(async () => []),
    listFor: jest.fn(async () => []),
    get: jest.fn(),
    create: jest.fn(async () => 'payment-1'),
    void: jest.fn(),
    saleBalance: jest.fn(async () => ({ original: 1000, paid: 700, refunded: 0, outstanding: 300, currency: 'BWP' })),
    expenseBalance: jest.fn(),
    saleBalances: jest.fn(async () => new Map()),
    expenseBalances: jest.fn(async () => new Map()),
    methods: jest.fn(async () => ['Cash', 'Mobile money']),
    customMethods: jest.fn(async () => []),
    addMethod: jest.fn(),
    removeMethod: jest.fn(),
  };
  const deps = {
    payments,
    sales: { list: jest.fn(async () => []) },
    expenses: { list: jest.fn(async () => []) },
    files: { upload: jest.fn(), linkFor: jest.fn(), linksFor: jest.fn(async () => ({})), remove: jest.fn() },
  } as unknown as RecordsDependencies;
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <RecordsDependenciesProvider value={deps}>{children}</RecordsDependenciesProvider>
    </QueryClientProvider>
  );
  return { payments, wrapper, onDone: jest.fn() };
}

beforeEach(() => jest.clearAllMocks());

describe('usePaymentFormViewModel (Records change request section 7)', () => {
  it('shows where the sale stands and refuses more than is left, before saving (PAY-02)', async () => {
    const { payments, wrapper, onDone } = setup();
    const { result } = await renderHook(() => usePaymentFormViewModel({ saleId: 'sale-1', onDone }), { wrapper });
    await waitFor(() => expect(result.current.summary).not.toBeNull());
    expect(result.current.summary).toMatchObject({ original: 'P1,000.00', paid: 'P700.00', outstanding: 'P300.00' });

    await act(async () => result.current.form.setValue('amount', '400'));
    expect(result.current.summary?.exceeds).toBe(true);
    await act(async () => result.current.submit());
    expect(payments.create).not.toHaveBeenCalled();

    await act(async () => result.current.fillRemaining());
    expect(result.current.form.values.amount).toBe('300');
    expect(result.current.summary?.after).toEqual({ label: 'Left after this', value: 'P0.00' });
  });

  it('records the payment once, however often save is pressed (section 7)', async () => {
    const { payments, wrapper, onDone } = setup();
    const { result } = await renderHook(() => usePaymentFormViewModel({ saleId: 'sale-1', onDone }), { wrapper });
    await waitFor(() => expect(result.current.summary).not.toBeNull());
    await act(async () => result.current.form.setValue('amount', '300'));
    await act(async () => {
      result.current.submit();
      result.current.submit();
    });
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    const ids = payments.create.mock.calls.map((call) => (call as unknown as [string, { clientId: string }])[1].clientId);
    expect(new Set(ids).size).toBe(1);
    expect(payments.create).toHaveBeenCalledWith('biz-1', expect.objectContaining({ kind: 'payment', saleId: 'sale-1', expenseId: null, amount: 300, method: 'Cash' }));
  });

  it('needs a classification for a standalone payment, and says which way the money goes (PAY-05)', async () => {
    const { payments, wrapper, onDone } = setup();
    const { result } = await renderHook(() => usePaymentFormViewModel({ standalone: true, onDone }), { wrapper });
    await act(async () => result.current.form.setValue('amount', '5000'));
    await act(async () => result.current.submit());
    expect(result.current.form.errors.classification).toMatch(/Say what this money is/);
    expect(payments.create).not.toHaveBeenCalled();

    await act(async () => result.current.form.setValue('classification', 'loan'));
    expect(result.current.standaloneDirection).toBe('Money received');
    await act(async () => result.current.submit());
    await waitFor(() => expect(payments.create).toHaveBeenCalledWith('biz-1', expect.objectContaining({ classification: 'loan', saleId: null, expenseId: null, amount: 5000 })));
  });
});
