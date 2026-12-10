import { assetsValue, describePay, type Asset } from './models';
import { assetFormSchema, staffFormSchema } from './validation';

const asset = (overrides: Partial<Asset>): Asset => ({
  id: 'a',
  name: 'Fridge',
  kind: 'equipment',
  acquiredOn: null,
  purchaseValue: null,
  currentValue: null,
  condition: 'good',
  location: null,
  keeperId: null,
  status: 'in_use',
  disposedOn: null,
  notes: null,
  ...overrides,
});

describe('People & Business Resources', () => {
  it('values assets in use at today’s worth, or what they cost', () => {
    expect(assetsValue([asset({ currentValue: 800, purchaseValue: 1000 }), asset({ purchaseValue: 500 }), asset({ currentValue: 99, status: 'disposed', disposedOn: '2026-12-01' }), asset({})])).toBe(1300);
  });

  it('describes pay in one line, or not at all', () => {
    const money = (amount: number) => `P${amount}`;
    expect(describePay({ payAmount: 2500, payPeriod: 'month' }, money)).toBe('P2500 a month');
    expect(describePay({ payAmount: null, payPeriod: null }, money)).toBeNull();
  });

  const staff = { fullName: 'Neo', jobTitle: '', phone: '', employmentType: 'casual', payAmount: '', payPeriod: '', startOn: '', endOn: '', status: 'active', notes: '' };

  it('needs pay and how often together', () => {
    expect(staffFormSchema.safeParse(staff).success).toBe(true);
    expect(staffFormSchema.safeParse({ ...staff, payAmount: '150' }).error?.issues[0]?.path).toEqual(['payPeriod']);
    expect(staffFormSchema.safeParse({ ...staff, payPeriod: 'day' }).error?.issues[0]?.path).toEqual(['payAmount']);
    expect(staffFormSchema.parse({ ...staff, payAmount: '150', payPeriod: 'day' })).toMatchObject({ payAmount: 150, payPeriod: 'day' });
  });

  it('does not let a last day come before the first', () => {
    expect(staffFormSchema.safeParse({ ...staff, status: 'left', startOn: '2026-05-01', endOn: '2026-04-01' }).success).toBe(false);
  });

  const form = { name: 'Bakkie', kind: 'vehicle', acquiredOn: '', purchaseValue: '', currentValue: '', condition: 'good', location: '', keeperId: '', status: 'in_use', disposedOn: '2026-01-01', notes: '' };

  it('asks when a disposed asset went, and drops the date for one in use', () => {
    expect(assetFormSchema.parse(form)).toMatchObject({ disposedOn: null, keeperId: null });
    expect(assetFormSchema.safeParse({ ...form, status: 'disposed', disposedOn: '' }).success).toBe(false);
    expect(assetFormSchema.parse({ ...form, status: 'disposed' }).disposedOn).toBe('2026-01-01');
  });
});
