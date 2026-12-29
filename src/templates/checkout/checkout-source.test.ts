import {describe, expect, it} from 'vitest';
import {readFileSync} from 'node:fs';
import {testTemplateSource} from '../../test/template-source';

describe('the Checkout file people copy', () => {
  testTemplateSource('checkout', [
    'A demo: do not enter a real card',
    'Demo only',
    'no money was taken',
    'USD',
    'placeSampleOrder',
    'placeOrder',
    'SAMPLE_ITEMS',
    'items prop',
    'DELIVERY',
    'TAX_RATE',
    'Harbour Supplies',
    'SAMPLE',
    'THERE IS NO PAYMENT SERVICE',
    'last four digits',
  ]);

  it('keeps no card value anywhere but in the page it runs on', () => {
    const code = readFileSync('src/templates/checkout/checkout.tsx', 'utf8').split("'use client'")[1];
    expect(code).not.toMatch(/sessionStorage|indexedDB|document\.cookie|console\./);
  });
});
