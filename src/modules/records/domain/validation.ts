import { z } from 'zod';

import { dateField, numberField, optionalNumberField, optionalText, requiredText } from '@/core/forms/fields';

// FR-C08, FR-C20.
export const saleFormSchema = z
  .object({
    occurredOn: dateField,
    productId: z.string(),
    itemName: requiredText('Item or service'),
    category: requiredText('Category'),
    quantity: numberField('Quantity', { min: 0, exclusiveMin: true }),
    unit: optionalText(30),
    unitPrice: numberField('Unit price', { min: 0 }),
    notes: optionalText(),
  })
  .transform((form) => ({ ...form, productId: form.productId === '' ? null : form.productId }));

// FR-C28, FR-C30.
export const expenseFormSchema = z.object({
  occurredOn: dateField,
  category: requiredText('Category'),
  description: requiredText('Description', 200),
  amount: numberField('Amount', { min: 0 }),
  quantity: optionalNumberField('Quantity', { min: 0 }),
  unit: optionalText(30),
  certainty: z.enum(['recorded', 'estimated', 'incomplete']),
  notes: optionalText(),
});

// FR-C36. Products & Inventory: a product can keep count of its stock; a service never does.
export const productFormSchema = z
  .object({
    kind: z.enum(['product', 'service']),
    name: requiredText('Name'),
    category: optionalText(60),
    description: optionalText(),
    unit: requiredText('Unit', 30),
    sellingPrice: numberField('Selling price', { min: 0 }),
    trackStock: z.enum(['yes', 'no']).default('no'),
    reorderLevel: z.string().default('').pipe(optionalNumberField('Reorder level', { min: 0 })),
    costPrice: z.string().default('').pipe(optionalNumberField('Cost price', { min: 0 })),
  })
  .transform(({ trackStock, ...form }) => {
    const tracked = form.kind === 'product' && trackStock === 'yes';
    return { ...form, trackStock: tracked, reorderLevel: tracked ? form.reorderLevel : null };
  });

export const TRACK_STOCK_OPTIONS = [
  { value: 'no', label: 'No, I do not count it' },
  { value: 'yes', label: 'Yes, keep count of stock' },
];

// Stock added, taken out or counted by hand. Adding or removing says why; a count is its own reason.
export const stockAdjustSchema = z
  .object({
    mode: z.enum(['added', 'removed', 'count']),
    quantity: numberField('Quantity', { min: 0 }),
    reason: optionalText(300),
    occurredOn: dateField,
  })
  .superRefine((form, context) => {
    if (form.mode !== 'count' && form.quantity === 0) context.addIssue({ code: 'custom', path: ['quantity'], message: 'Quantity must be more than 0.' });
    if (form.mode !== 'count' && !form.reason) context.addIssue({ code: 'custom', path: ['reason'], message: 'Say why, such as damaged, expired or a gift.' });
  });

export const STOCK_ADJUST_OPTIONS = [
  { value: 'count', label: 'I counted it' },
  { value: 'added', label: 'Add stock' },
  { value: 'removed', label: 'Take stock out' },
];

// Customers & Suppliers.
export const partyFormSchema = z.object({
  name: requiredText('Name'),
  phone: optionalText(40),
  email: optionalText(160).refine((value) => value === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), 'Enter an email such as name@example.com.'),
  location: optionalText(160),
  notes: optionalText(500),
});


export const CERTAINTY_OPTIONS = [
  { value: 'recorded', label: 'Exact — I have the exact amount' },
  { value: 'estimated', label: 'Estimated — my best guess of the amount' },
  { value: 'incomplete', label: 'Incomplete — part of the amount is missing' },
];

export const PRODUCT_KIND_OPTIONS = [
  { value: 'product', label: 'Product' },
  { value: 'service', label: 'Service' },
];

// Section 7: one form for every payment. Rules on amounts against the balance are the database's.
export const paymentFormSchema = z
  .object({
    mode: z.enum(['record', 'standalone']),
    recordType: z.enum(['sale', 'expense']),
    recordId: z.string(),
    kind: z.enum(['payment', 'refund']),
    refundOf: z.string(),
    classification: z.string(),
    occurredOn: dateField,
    amount: numberField('Amount', { min: 0, exclusiveMin: true }),
    method: requiredText('Payment method', 60),
    reference: optionalText(80),
    notes: optionalText(500),
  })
  .superRefine((form, context) => {
    if (form.mode === 'record' && !form.recordId) {
      context.addIssue({ code: 'custom', path: ['recordId'], message: `Choose the ${form.recordType} this is for.` });
    }
    // PAY-05: a standalone transaction must say what it is.
    if (form.mode === 'standalone' && !form.classification) {
      context.addIssue({ code: 'custom', path: ['classification'], message: 'Say what this money is, such as a loan or the owner putting money in.' });
    }
  });

// Money paid or received when a sale or expense is recorded (SAL-04, PAY-10): none, all, or part.
export const SETTLEMENT_OPTIONS = {
  sale: [
    { value: 'none', label: 'Not paid yet' },
    { value: 'full', label: 'Paid in full now' },
    { value: 'part', label: 'Part paid now' },
  ],
  expense: [
    { value: 'none', label: 'Not paid yet' },
    { value: 'full', label: 'Paid in full now' },
    { value: 'part', label: 'Part paid now' },
  ],
};
