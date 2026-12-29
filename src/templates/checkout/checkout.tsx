/*
 * Checkout, based on the "checkout-wizard" page template of Astryx 0.7.34
 * (https://github.com/meta/astryx), used under the license below.
 *
 * Use it as the whole page. A new Vite project imports the styles of its demo
 * page (index.css) in main.tsx, so remove that import.
 *
 * To take real orders, change these: placeSampleOrder (or pass the placeOrder
 * prop), SAMPLE_ITEMS (or pass the items prop), DELIVERY and its prices,
 * TAX_RATE, the shop name "Harbour Supplies" and SAMPLE, which fills the form
 * only when the page is opened in another state than Normal.
 *
 * THERE IS NO PAYMENT SERVICE. The card fields are checked for their form only,
 * and their values are not passed to placeOrder, stored or sent. Replace them
 * with your payment provider's own fields; do not collect card numbers in your
 * page. The sample call declines a card whose number ends in 0002.
 *
 * MIT License
 *
 * Copyright (c) 2026 Meta Platforms, Inc.
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

'use client';

import {useEffect, useRef, useState} from 'react';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/fonts.css';
import '@astryxdesign/theme-neutral/theme.css';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Divider} from '@astryxdesign/core/Divider';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Grid} from '@astryxdesign/core/Grid';
import {useAnnounce} from '@astryxdesign/core/hooks';
import {HStack, Layout, LayoutContent, VStack} from '@astryxdesign/core/Layout';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import {Step, Stepper} from '@astryxdesign/core/Stepper';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Theme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';

export type CheckoutState = 'normal' | 'empty' | 'missing' | 'placing' | 'error' | 'done';

export interface CartItem {
  id: string;
  name: string;
  priceCents: number;
  quantity: number;
}

export interface Order {
  email: string;
  name: string;
  street: string;
  city: string;
  postcode: string;
  delivery: string;
  items: CartItem[];
  totalCents: number;
}

export interface CheckoutProps {
  /** Opens the page in this state. Leave it out to start at the first step. */
  initialState?: CheckoutState;
  /** Called when using the page changes its state. */
  onStateChange?: (state: CheckoutState) => void;
  /** The cart. Leave it out for the sample one. */
  items?: CartItem[];
  /**
   * Places the order and resolves with its number. Reject to say it was not
   * placed. It is told the last four card digits so the sample can decline.
   */
  placeOrder?: (order: Order, cardEnding: string) => Promise<string>;
}

const SAMPLE_ITEMS: CartItem[] = [
  {id: 'lamp', name: 'Brass deck lamp', priceCents: 6400, quantity: 1},
  {id: 'rope', name: 'Cotton rope, 10 m', priceCents: 1850, quantity: 2},
  {id: 'mug', name: 'Enamel mug', priceCents: 1200, quantity: 4},
];

const DELIVERY = [
  {value: 'standard', label: 'Standard', description: '3 to 5 days', cents: 600},
  {value: 'express', label: 'Express', description: 'Next working day', cents: 1500},
  {value: 'collect', label: 'Collect', description: 'From the shop, free', cents: 0},
];

const TAX_RATE = 0.08;

const EMPTY = {email: '', name: '', street: '', city: '', postcode: ''};
const SAMPLE = {
  email: 'mai.tran@example.com',
  name: 'Mai Tran',
  street: '12 Quay Street',
  city: 'Eastport',
  postcode: '04631',
};

type Details = typeof EMPTY;
type Field = keyof Details | 'card' | 'expiry' | 'code';

const DECLINED = 'The card was declined. Check the details or use another card.';

// Demo only: replace with your own call.
async function placeSampleOrder(_order: Order, cardEnding: string) {
  await new Promise(done => setTimeout(done, 1200));
  if (cardEnding === '0002') throw new Error(DECLINED);
  return 'HS-1065';
}

const money = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'});
const price = (cents: number) => money.format(cents / 100);

const NO_CARD = {card: '', expiry: '', code: ''};

/** What stops each step, as a message per field. */
function problems(step: number, details: Details, card: typeof NO_CARD) {
  const found: Partial<Record<Field, string>> = {};
  if (step === 0) {
    if (!/^[^@\s]+@[^@\s]+$/.test(details.email.trim())) found.email = 'Enter an email address, like name@example.com.';
    if (!details.name.trim()) found.name = 'Enter your name.';
    if (!details.street.trim()) found.street = 'Enter the street and number.';
    if (!details.city.trim()) found.city = 'Enter the town or city.';
    if (!details.postcode.trim()) found.postcode = 'Enter the postcode.';
  }
  if (step === 2) {
    if (!/^\d{16}$/.test(card.card.replace(/\s/g, ''))) found.card = 'Enter the 16 digits of the card.';
    if (!/^(0[1-9]|1[0-2])\s?\/\s?\d{2}$/.test(card.expiry.trim())) found.expiry = 'Enter the date as MM/YY.';
    if (!/^\d{3,4}$/.test(card.code.trim())) found.code = 'Enter the 3 or 4 digit code.';
  }
  return found;
}

const status = (message?: string) => (message ? {type: 'error' as const, message} : undefined);
const STEPS = ['Delivery', 'Method', 'Payment'];
const TWO_FIELDS = {minWidth: 180, max: 2, repeat: 'fit'} as const;

function CheckoutPage({
  initialState = 'normal',
  onStateChange,
  items: cart = SAMPLE_ITEMS,
  placeOrder = placeSampleOrder,
}: CheckoutProps) {
  const isFilled = initialState === 'placing' || initialState === 'error' || initialState === 'done';
  const [items, setItems] = useState(initialState === 'empty' ? [] : cart);
  const [details, setDetails] = useState<Details>(isFilled ? SAMPLE : EMPTY);
  const [delivery, setDelivery] = useState('standard');
  // Kept in this component only, never stored, and cleared once it is used.
  const [card, setCard] = useState(NO_CARD);
  const [step, setStep] = useState(isFilled ? 2 : 0);
  const [checked, setChecked] = useState<number | null>(initialState === 'missing' ? 0 : null);
  const [send, setSend] = useState<'idle' | 'placing' | 'done'>(
    initialState === 'placing' || initialState === 'done' ? initialState : 'idle',
  );
  const [refusal, setRefusal] = useState(initialState === 'error' ? DECLINED : '');
  const [orderNumber, setOrderNumber] = useState(initialState === 'done' ? 'HS-1065' : '');
  const heading = useRef<HTMLHeadingElement>(null);
  const formElement = useRef<HTMLFormElement>(null);
  const isOnPage = useRef(true);
  const announce = useAnnounce();

  const found = checked === step ? problems(step, details, card) : {};
  const state: CheckoutState =
    send !== 'idle'
      ? send
      : items.length === 0
        ? 'empty'
        : refusal
          ? 'error'
          : Object.keys(found).length
            ? 'missing'
            : 'normal';

  const subtotal = items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);
  const shipping = DELIVERY.find(d => d.value === delivery)!.cents;
  const tax = Math.round(subtotal * TAX_RATE);
  const total = subtotal + shipping + tax;

  useEffect(() => {
    isOnPage.current = true;
    return () => {
      isOnPage.current = false;
    };
  }, []);

  const reported = useRef(state);
  useEffect(() => {
    if (state === reported.current) return;
    reported.current = state;
    onStateChange?.(state);
  }, [state, onStateChange]);

  // Focus goes to a new step's heading, but never when the page opens.
  const shown = useRef({step, send, count: items.length});
  useEffect(() => {
    const before = shown.current;
    if (before.step === step && before.send === send && before.count === items.length) return;
    shown.current = {step, send, count: items.length};
    if (before.step !== step || send === 'done' || items.length === 0) heading.current?.focus();
  }, [step, send, items.length]);

  function go(next: number) {
    setStep(next);
    setChecked(null);
    setRefusal('');
  }

  async function submit() {
    const now = problems(step, details, card);
    if (Object.keys(now).length) {
      setChecked(step);
      setRefusal('');
      announce(Object.values(now).join(' '));
      requestAnimationFrame(() =>
        formElement.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }
    if (step < 2) {
      go(step + 1);
      return;
    }
    setRefusal('');
    setSend('placing');
    try {
      const number = await placeOrder(
        {...details, delivery, items, totalCents: total},
        card.card.replace(/\s/g, '').slice(-4),
      );
      if (!isOnPage.current) return;
      setCard(NO_CARD);
      setOrderNumber(number);
      setSend('done');
    } catch (error) {
      if (!isOnPage.current) return;
      setSend('idle');
      setRefusal(error instanceof Error && error.message ? error.message : 'The order was not placed. Try again.');
    }
  }

  const changeQuantity = (id: string, by: number) =>
    setItems(current =>
      current
        .map(item => (item.id === id ? {...item, quantity: item.quantity + by} : item))
        .filter(item => item.quantity > 0),
    );

  const field = (name: keyof Details, label: string, autoComplete: string) => (
    <TextInput
      label={label}
      autoComplete={autoComplete}
      value={details[name]}
      onChange={value => setDetails(current => ({...current, [name]: value}))}
      status={status(found[name])}
    />
  );
  const cardField = (name: keyof typeof NO_CARD, label: string, placeholder: string) => (
    <TextInput
      label={label}
      placeholder={placeholder}
      autoComplete="off"
      value={card[name]}
      onChange={value => {
        setCard(current => ({...current, [name]: value}));
        setRefusal('');
      }}
      status={status(found[name])}
    />
  );

  const summary = (
    <Card padding={5}>
      <VStack gap={3} hAlign="stretch">
        <Heading level={2}>Your order</Heading>
        {items.map(item => (
          <HStack key={item.id} hAlign="between" vAlign="center" gap={3}>
            <VStack gap={1}>
              <Text>{item.name}</Text>
              <HStack gap={2} vAlign="center">
                <Button
                  label={`One fewer ${item.name}`}
                  size="sm"
                  isDisabled={send !== 'idle'}
                  onClick={() => changeQuantity(item.id, -1)}>
                  −
                </Button>
                <Text hasTabularNumbers>{item.quantity}</Text>
                <Button
                  label={`One more ${item.name}`}
                  size="sm"
                  isDisabled={send !== 'idle' || item.quantity >= 99}
                  onClick={() => changeQuantity(item.id, 1)}>
                  +
                </Button>
              </HStack>
            </VStack>
            <Text hasTabularNumbers>{price(item.priceCents * item.quantity)}</Text>
          </HStack>
        ))}
        <Divider />
        {[
          ['Subtotal', subtotal],
          ['Delivery', shipping],
          ['Tax', tax],
        ].map(([label, cents]) => (
          <HStack key={label} hAlign="between">
            <Text color="secondary">{label}</Text>
            <Text hasTabularNumbers>{price(Number(cents))}</Text>
          </HStack>
        ))}
        <HStack hAlign="between">
          <Text weight="bold">Total</Text>
          <Text weight="bold" hasTabularNumbers>
            {price(total)}
          </Text>
        </HStack>
      </VStack>
    </Card>
  );

  return (
    <Layout
      height="auto"
      contentWidth={1000}
      content={
        <LayoutContent role="main" padding={6} isScrollable={false}>
          {state === 'done' ? (
            <VStack gap={4} hAlign="start">
              <Heading level={1} ref={heading} tabIndex={-1}>
                Order {orderNumber} placed
              </Heading>
              <Text>
                Thank you, {details.name}. A receipt goes to {details.email}. This is a demo, so no money
                was taken and nothing will arrive.
              </Text>
              <Button
                label="Start a new order"
                onClick={() => {
                  setItems(cart);
                  setSend('idle');
                  setOrderNumber('');
                  go(0);
                }}
              />
            </VStack>
          ) : state === 'empty' ? (
            <VStack gap={4} hAlign="stretch">
              <Heading level={1} ref={heading} tabIndex={-1}>
                Checkout
              </Heading>
              <EmptyState
                headingLevel={2}
                title="Your cart is empty"
                description="Add something to the cart to check out."
                actions={<Button label="Put the sample items back" onClick={() => setItems(cart)} />}
              />
            </VStack>
          ) : (
            <VStack gap={5} hAlign="stretch">
              <VStack gap={1}>
                <Heading level={1}>Checkout</Heading>
                <Text color="secondary">Harbour Supplies. A demo: do not enter a real card.</Text>
              </VStack>
              <Grid columns={{minWidth: 320, max: 2, repeat: 'fit'}} gap={5} align="start">
                <form
                  ref={formElement}
                  noValidate
                  onSubmit={event => {
                    event.preventDefault();
                    if (send === 'idle') void submit();
                  }}>
                  <VStack gap={4} hAlign="stretch">
                    <Stepper
                      label="Checkout steps"
                      activeStep={step}
                      onStepClick={index => {
                        if (index < step && send === 'idle') go(index);
                      }}>
                      {STEPS.map((label, index) => (
                        <Step key={label} step={index} label={label} />
                      ))}
                    </Stepper>
                    {refusal && <Banner role="alert" status="error" title="Payment failed" description={refusal} />}
                    <Heading level={2} ref={heading} tabIndex={-1}>
                      {['Where should it go?', 'How should it travel?', 'Payment'][step]}
                    </Heading>
                    {step === 0 && (
                      <>
                        {field('email', 'Email', 'email')}
                        {field('name', 'Full name', 'name')}
                        {field('street', 'Street and number', 'street-address')}
                        <Grid columns={TWO_FIELDS} gap={3}>
                          {field('city', 'Town or city', 'address-level2')}
                          {field('postcode', 'Postcode', 'postal-code')}
                        </Grid>
                      </>
                    )}
                    {step === 1 && (
                      <RadioList label="Delivery method" value={delivery} onChange={setDelivery}>
                        {DELIVERY.map(d => (
                          <RadioListItem
                            key={d.value}
                            value={d.value}
                            label={`${d.label}, ${d.cents ? price(d.cents) : 'free'}`}
                            description={d.description}
                          />
                        ))}
                      </RadioList>
                    )}
                    {step === 2 && (
                      <>
                        <MetadataList>
                          <MetadataListItem label="Deliver to">
                            {details.name}, {details.street}, {details.postcode} {details.city}
                          </MetadataListItem>
                        </MetadataList>
                        {cardField('card', 'Card number', '4242 4242 4242 4242')}
                        <Grid columns={TWO_FIELDS} gap={3}>
                          {cardField('expiry', 'Expiry date', 'MM/YY')}
                          {cardField('code', 'Security code', '123')}
                        </Grid>
                        <Text type="supporting" color="secondary">
                          Demo only: nothing typed here is stored or sent. A number ending in 0002 is declined.
                        </Text>
                      </>
                    )}
                    <HStack hAlign="between" gap={3}>
                      <Button label="Back" isDisabled={step === 0 || send !== 'idle'} onClick={() => go(step - 1)} />
                      <Button
                        type="submit"
                        variant="primary"
                        label={step === 2 ? `Pay ${price(total)}` : 'Continue'}
                        isLoading={send === 'placing'}
                      />
                    </HStack>
                  </VStack>
                </form>
                {summary}
              </Grid>
            </VStack>
          )}
        </LayoutContent>
      }
    />
  );
}

export default function Checkout(props: CheckoutProps) {
  return (
    <Theme theme={neutralTheme} mode="light">
      <CheckoutPage {...props} />
    </Theme>
  );
}
