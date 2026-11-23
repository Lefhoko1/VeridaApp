import { describePayment, directionOf, mergeFeed, paymentStatus, projectBalance, type FeedItem } from './payments';

describe('payments (Records change request sections 6 to 9)', () => {
  const balance = { original: 1000, paid: 700, refunded: 0, outstanding: 300, currency: 'BWP' };

  it('derives the payment status from allocations (SAL-05)', () => {
    expect(paymentStatus({ paid: 0, outstanding: 1000 })).toBe('unpaid');
    expect(paymentStatus({ paid: 600, outstanding: 400 })).toBe('partly_paid');
    expect(paymentStatus({ paid: 1000, outstanding: 0 })).toBe('paid');
  });

  it('previews what a payment would leave, and flags one larger than the balance (section 7, PAY-02)', () => {
    expect(projectBalance(balance, 'payment', 300)).toMatchObject({ paid: 1000, outstanding: 0, exceeds: false });
    expect(projectBalance(balance, 'payment', 400)).toMatchObject({ exceeds: true });
    expect(projectBalance(balance, 'refund', 700)).toMatchObject({ refunded: 700, exceeds: false });
    expect(projectBalance(balance, 'refund', 701)).toMatchObject({ exceeds: true });
    expect(projectBalance(balance, 'payment', Number.NaN)).toMatchObject({ outstanding: 300, exceeds: false });
  });

  it('names each transaction plainly, and never calls a loan a sale (PAY-05)', () => {
    expect(describePayment({ kind: 'payment', direction: 'in', saleId: 's', expenseId: null, classification: null })).toBe('Received for a sale');
    expect(describePayment({ kind: 'refund', direction: 'out', saleId: 's', expenseId: null, classification: null })).toBe('Refund to a customer');
    expect(describePayment({ kind: 'refund', direction: 'in', saleId: null, expenseId: 'e', classification: null })).toBe('Refund from a supplier');
    expect(describePayment({ kind: 'payment', direction: 'in', saleId: null, expenseId: null, classification: 'loan' })).toBe('Loan received');
    expect(directionOf('loan')).toBe('in');
    expect(directionOf('owner_drawing')).toBe('out');
  });

  it('orders all records newest first, keeping the order they came in on one day (REC-02)', () => {
    const item = (id: string, occurredOn: string, createdAt: string): FeedItem => ({ type: 'sale', id, occurredOn, title: id, category: '', amount: 1, currency: 'BWP', voided: false, paymentStatus: null, createdAt });
    expect(mergeFeed([item('a', '2026-11-01', '1'), item('b', '2026-11-02', '1'), item('c', '2026-11-02', '2')]).map((i) => i.id)).toEqual(['c', 'b', 'a']);
  });
});
