import {act, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {StrictMode} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {ON_PAGE, announced, manual, notice} from '../../test/page';
import Checkout, {type CheckoutProps, type Order} from './checkout';

function setup(props: CheckoutProps = {}) {
  const onStateChange = vi.fn();
  const view = render(
    <StrictMode>
      <Checkout onStateChange={onStateChange} {...props} />
    </StrictMode>,
  );
  return {user: userEvent.setup(), onStateChange, ...view};
}

type User = ReturnType<typeof userEvent.setup>;

const button = (name: string | RegExp) => screen.getByRole('button', {name});
const box = (name: string) => screen.getByRole('textbox', {name: new RegExp(`^${name}`)});
const says = (text: string | RegExp) => screen.queryByText(text, ON_PAGE);
/** The amount beside a word of the summary. */
const amount = (word: string) =>
  screen.getByText(word, {selector: '.astryx-text'}).parentElement!.lastElementChild!.textContent;

async function address(user: User) {
  await user.type(box('Email'), 'mai@example.com');
  await user.type(box('Full name'), 'Mai Tran');
  await user.type(box('Street and number'), '1 Pier Road');
  await user.type(box('Town or city'), 'Eastport');
  await user.type(box('Postcode'), '04631');
  await user.click(button('Continue'));
}

async function card(user: User, number = '4242 4242 4242 4242') {
  await user.type(box('Card number'), number);
  await user.type(box('Expiry date'), '09/29');
  await user.type(box('Security code'), '123');
}

async function toPayment(user: User) {
  await address(user);
  await user.click(button('Continue'));
}

describe('Checkout, the cart', () => {
  it('adds up items, delivery and 8 percent tax', async () => {
    const {user} = setup();
    // 64.00 + 2 × 18.50 + 4 × 12.00
    expect(amount('Subtotal')).toBe('$149.00');
    expect(amount('Delivery')).toBe('$6.00');
    expect(amount('Tax')).toBe('$11.92');
    expect(amount('Total')).toBe('$166.92');
    await address(user);
    await user.click(screen.getByRole('radio', {name: /^Express/}));
    expect(amount('Total')).toBe('$175.92');
    await user.click(screen.getByRole('radio', {name: /^Collect/}));
    expect(amount('Total')).toBe('$160.92');
  });

  it('changes quantities, and empties when the last item goes', async () => {
    const {user, onStateChange} = setup({
      items: [{id: 'a', name: 'Oar', priceCents: 1000, quantity: 1}],
    });
    await user.click(button('One more Oar'));
    expect(amount('Subtotal')).toBe('$20.00');
    await user.click(button('One fewer Oar'));
    await user.click(button('One fewer Oar'));
    expect(screen.getByRole('heading', {name: 'Your cart is empty'})).toBeVisible();
    expect(onStateChange).toHaveBeenLastCalledWith('empty');
    expect(screen.getByRole('heading', {level: 1})).toHaveFocus();
    await user.click(button('Put the items back'));
    expect(amount('Subtotal')).toBe('$10.00');
  });

  it('stops at 99 of one item', () => {
    setup({items: [{id: 'a', name: 'Oar', priceCents: 1000, quantity: 99}]});
    expect(button('One more Oar')).toHaveAttribute('aria-disabled', 'true');
  });
});

describe('Checkout, the steps', () => {
  it('names every missing field, and will not move on', async () => {
    const {user, onStateChange} = setup();
    await user.click(button('Continue'));
    for (const text of [
      'Enter an email address, like name@example.com.',
      'Enter your name.',
      'Enter the street and number.',
      'Enter the town or city.',
      'Enter the postcode.',
    ]) {
      expect(says(text), text).not.toBeNull();
    }
    expect(onStateChange).toHaveBeenLastCalledWith('missing');
    await vi.waitFor(() => expect(box('Email')).toHaveFocus());
    await vi.waitFor(() => expect(announced()).toContain('Enter your name.'));
  });

  it('checks the form of the card fields', async () => {
    const {call, calls} = manual<[Order, string], string>();
    const {user} = setup({placeOrder: call});
    await toPayment(user);
    await user.type(box('Card number'), '1234');
    await user.type(box('Expiry date'), '13/29');
    await user.type(box('Security code'), '1');
    await user.click(button(/^Pay /));
    expect(says('Enter the 16 digits of the card.')).not.toBeNull();
    expect(says('Enter the date as MM/YY.')).not.toBeNull();
    expect(says('Enter the 3 or 4 digit code.')).not.toBeNull();
    expect(calls).toHaveLength(0);
  });
});

describe('Checkout, paying', () => {
  it('holds the form, hands over four digits only, and shows what was sent', async () => {
    const {call, calls} = manual<[Order, string], string>();
    const {user, onStateChange} = setup({placeOrder: call});
    await toPayment(user);
    await card(user);
    await user.click(button('Pay $166.92'));
    expect(onStateChange).toHaveBeenLastCalledWith('placing');
    expect(box('Card number')).toBeDisabled();
    expect(button('One more Brass deck lamp')).toHaveAttribute('aria-disabled', 'true');
    await user.click(button('Pay $166.92'));
    expect(calls).toHaveLength(1);
    const [order, ending] = calls[0].args;
    expect(ending).toBe('4242');
    expect(JSON.stringify(order)).not.toMatch(/4242|09\/29|"123"/);
    expect(order).toMatchObject({email: 'mai@example.com', delivery: 'standard', totalCents: 16692});
    await act(async () => calls[0].resolve('HS-2000'));
    expect(screen.getByRole('heading', {level: 1, name: 'Order HS-2000 placed'})).toHaveFocus();
    expect(says(/A receipt goes to mai@example\.com\./)).not.toBeNull();
    expect(says(/no money was taken/)).not.toBeNull();

    await user.click(button('Start a new order'));
    await user.click(button('Continue'));
    await user.click(button('Continue'));
    expect(box('Card number')).toHaveValue('');
  });

  it('declines a card ending in 0002, keeps the order and gives the focus a place', async () => {
    const {user, onStateChange} = setup();
    await toPayment(user);
    await card(user, '4000 0000 0000 0002');
    await user.type(box('Security code'), '{Enter}');
    await vi.waitFor(() => expect(notice('The card was declined.')).toBeDefined(), {timeout: 4000});
    await vi.waitFor(() => expect(onStateChange).toHaveBeenLastCalledWith('error'));
    expect(box('Card number')).toHaveValue('4000 0000 0000 0002');
    expect(document.body).not.toHaveFocus();
    await user.type(box('Card number'), '1');
    expect(notice('The card was declined.')).toBeUndefined();
  });

  it('says something when the refusal has no words', async () => {
    const {user} = setup({placeOrder: async () => Promise.reject('no')});
    await toPayment(user);
    await card(user);
    await user.click(button(/^Pay /));
    expect(notice('The order was not placed. Try again.')).toBeDefined();
  });

  it('drops the answer once it is removed from the page', async () => {
    const {call, calls} = manual<[Order, string], string>();
    const {user, onStateChange, unmount} = setup({placeOrder: call});
    await toPayment(user);
    await card(user);
    await user.click(button(/^Pay /));
    onStateChange.mockClear();
    unmount();
    await act(async () => calls[0].resolve('HS-1'));
    expect(onStateChange).not.toHaveBeenCalled();
  });
});

describe('Checkout, opened in a state', () => {
  const STATES = ['normal', 'empty', 'missing', 'placing', 'error', 'done'] as const;

  it('takes no focus and reports nothing, with one main landmark', () => {
    for (const initialState of STATES) {
      const {onStateChange, unmount} = setup({initialState});
      expect(document.body, initialState).toHaveFocus();
      expect(onStateChange, initialState).not.toHaveBeenCalled();
      expect(screen.getAllByRole('main'), initialState).toHaveLength(1);
      unmount();
    }
  });

  it('shows what each one is named after', () => {
    const shows = (initialState: CheckoutProps['initialState'], text: string) => {
      const {unmount} = setup({initialState});
      expect(says(text), text).not.toBeNull();
      unmount();
    };
    shows('empty', 'Your cart is empty');
    shows('missing', 'Enter your name.');
    shows('error', 'The card was declined. Check the details or use another card.');
    shows('done', 'Order HS-1065 placed');
    setup({initialState: 'placing'});
    expect(button(/^Pay /)).toHaveAttribute('aria-busy', 'true');
  });
});

describe('Checkout, what is kept and where the focus goes', () => {
  const TWO = [
    {id: 'a', name: 'Oar', priceCents: 1000, quantity: 1},
    {id: 'b', name: 'Net', priceCents: 500, quantity: 2},
  ];

  it('keeps the focus when an item goes, and when the items are put back', async () => {
    const {user} = setup({items: TWO});
    await user.click(button('One fewer Oar'));
    expect(screen.getByRole('heading', {level: 2, name: 'Your order'})).toHaveFocus();
    await user.click(button('One fewer Net'));
    expect(button('One fewer Net')).toHaveFocus();
    await user.click(button('One fewer Net'));
    await user.click(button('Put the items back'));
    expect(screen.getByRole('heading', {level: 2, name: 'Where should it go?'})).toHaveFocus();
  });

  it('offers to put nothing back when it was given nothing', () => {
    setup({items: []});
    expect(screen.queryByRole('button', {name: 'Put the items back'})).toBeNull();
  });

  it('refuses a field of spaces only', async () => {
    const {user} = setup();
    for (const name of ['Full name', 'Street and number', 'Town or city', 'Postcode']) {
      await user.type(box(name), '   ');
    }
    await user.click(button('Continue'));
    for (const text of [
      'Enter your name.',
      'Enter the street and number.',
      'Enter the town or city.',
      'Enter the postcode.',
    ]) {
      expect(says(text), text).not.toBeNull();
    }
  });

  it('sends the address, the delivery and the items that were chosen, and shows the address', async () => {
    const {call, calls} = manual<[Order, string], string>();
    const {user} = setup({placeOrder: call, items: TWO});
    await address(user);
    await user.click(screen.getByRole('radio', {name: /^Express/}));
    await user.click(button('Continue'));
    expect(says('Mai Tran, 1 Pier Road, 04631 Eastport')).not.toBeNull();
    // The last four digits, though spaces stand between them.
    await card(user, '424242424242 98 76');
    await user.click(button(/^Pay /));
    expect(calls[0].args[1]).toBe('9876');
    expect(calls[0].args[0]).toEqual({
      email: 'mai@example.com',
      name: 'Mai Tran',
      street: '1 Pier Road',
      city: 'Eastport',
      postcode: '04631',
      delivery: 'express',
      items: TWO,
      totalCents: 3660,
    });
  });

  it('goes back to an earlier step from the row of steps, keeping what was entered', async () => {
    const {user} = setup();
    await toPayment(user);
    await user.click(screen.getByRole('button', {name: /Delivery/}));
    expect(box('Full name')).toHaveValue('Mai Tran');
    expect(screen.getByRole('heading', {level: 2, name: 'Where should it go?'})).toHaveFocus();
  });

  it('starts a new order with the items it was given', async () => {
    const {user} = setup({items: TWO, placeOrder: async () => 'HS-1'});
    await user.click(button('One more Oar'));
    await toPayment(user);
    await card(user);
    await user.click(button(/^Pay /));
    await user.click(button('Start a new order'));
    expect(amount('Subtotal')).toBe('$20.00');
  });
});

describe('Checkout, what is chosen and what is held', () => {
  it('says who collects, with no delivery address, when the order is collected', async () => {
    const {user} = setup();
    await address(user);
    await user.click(screen.getByRole('radio', {name: /^Collect/}));
    await user.click(button('Continue'));
    expect(says('Collected by')).not.toBeNull();
    expect(says('Deliver to')).toBeNull();
    expect(says(/1 Pier Road/)).toBeNull();
  });

  it('sends and shows what was typed without the spaces around it', async () => {
    const {call, calls} = manual<[Order, string], string>();
    const {user} = setup({placeOrder: call});
    for (const [name, value] of [
      ['Email', ' mai@example.com '],
      ['Full name', ' Mai Tran '],
      ['Street and number', ' 1 Pier Road '],
      ['Town or city', ' Eastport '],
      ['Postcode', ' 04631 '],
    ]) {
      await user.type(box(name), value);
    }
    await user.click(button('Continue'));
    await user.click(button('Continue'));
    await card(user);
    await user.click(button(/^Pay /));
    expect(calls[0].args[0]).toMatchObject({
      email: 'mai@example.com',
      name: 'Mai Tran',
      street: '1 Pier Road',
      city: 'Eastport',
      postcode: '04631',
    });
    await act(async () => calls[0].resolve('HS-1'));
    expect(screen.getByText(/^Thank you, /).textContent).toContain('Thank you, Mai Tran. ');
  });

  it('holds the row of steps, Back and the quantities while paying', async () => {
    const {call} = manual<[Order, string], string>();
    const {user} = setup({placeOrder: call});
    await toPayment(user);
    await card(user);
    await user.click(button(/^Pay /));
    expect(button('Back')).toHaveAttribute('aria-disabled', 'true');
    expect(button('One fewer Brass deck lamp')).toHaveAttribute('aria-disabled', 'true');
    await user.click(screen.getByRole('button', {name: /Delivery/}));
    expect(screen.getByRole('heading', {level: 2, name: 'Payment'})).toBeVisible();
  });

  it('takes an old refusal away on the next attempt and on Back', async () => {
    const {call, calls} = manual<[Order, string], string>();
    const {user} = setup({placeOrder: call});
    await toPayment(user);
    await card(user);
    const refuse = () => act(async () => calls.at(-1)!.reject(new Error('No.')));
    await user.click(button(/^Pay /));
    await refuse();
    await user.click(button(/^Pay /));
    expect(notice('No.')).toBeUndefined();
    await refuse();
    await user.click(button('Back'));
    await user.click(button('Continue'));
    expect(notice('No.')).toBeUndefined();
  });

  it('takes the refusal away when the fields fail their check', async () => {
    const {user} = setup({initialState: 'error'});
    await user.click(button(/^Pay /));
    expect(notice('The card was declined.')).toBeUndefined();
  });

  it('forgets a refusal once the cart was emptied', async () => {
    const {user} = setup({
      items: [{id: 'a', name: 'Oar', priceCents: 1000, quantity: 1}],
      placeOrder: async () => Promise.reject(new Error('No.')),
    });
    await toPayment(user);
    await card(user);
    await user.click(button(/^Pay /));
    expect(notice('No.')).toBeDefined();
    await user.click(button('One fewer Oar'));
    await user.click(button('Put the items back'));
    expect(notice('No.')).toBeUndefined();
  });

  it('takes a four digit code and a date with spaces', async () => {
    const {call, calls} = manual<[Order, string], string>();
    const {user} = setup({placeOrder: call});
    await toPayment(user);
    await user.type(box('Card number'), '4242424242424242');
    await user.type(box('Expiry date'), '09 / 29');
    await user.type(box('Security code'), '1234');
    await user.click(button(/^Pay /));
    expect(calls).toHaveLength(1);
  });
});
