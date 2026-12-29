import {act, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {StrictMode} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {ON_PAGE, announced, manual, notice} from '../../test/page';
import ProductGallery, {type Product, type ProductGalleryProps} from './product-gallery';

function setup(props: ProductGalleryProps = {}) {
  const onStateChange = vi.fn();
  render(
    <StrictMode>
      <ProductGallery onStateChange={onStateChange} {...props} />
    </StrictMode>,
  );
  return {user: userEvent.setup(), onStateChange};
}

const names = () => screen.queryAllByRole('heading', {level: 2}).map(h => h.textContent);
const search = () => screen.getByRole('textbox', {name: 'Search products'});
const category = (name: string) => screen.getByRole('radio', {name});
const says = (text: string | RegExp) => screen.queryByText(text, ON_PAGE);
const title = () => screen.getByRole('heading', {level: 1});

async function sortBy(user: ReturnType<typeof userEvent.setup>, option: string) {
  await user.click(screen.getByRole('combobox', {name: 'Sort by'}));
  await user.click(screen.getByRole('option', {name: option}));
}

const FEATURED = [
  'Brass deck lamp',
  'Enamel mug',
  'Cotton rope, 10 m',
  'Paper lantern',
  'Oak serving board',
  'Canvas tote',
];

describe('Product gallery', () => {
  it('shows each category, and all of them again', async () => {
    const {user} = setup();
    expect(names()).toEqual(FEATURED);
    await user.click(category('Lighting'));
    expect(names()).toEqual(['Brass deck lamp', 'Paper lantern']);
    expect(says('2 of 6')).not.toBeNull();
    await user.click(category('Kitchen'));
    expect(names()).toEqual(['Enamel mug', 'Oak serving board']);
    await user.click(category('Deck'));
    expect(names()).toEqual(['Cotton rope, 10 m', 'Canvas tote']);
    await user.click(category('All'));
    expect(names()).toEqual(FEATURED);
  });

  it('searches names and descriptions, whatever the case and the outer spaces', async () => {
    const {user} = setup();
    await user.type(search(), '  LANTERN ');
    expect(names()).toEqual(['Paper lantern']);
    await user.clear(search());
    await user.type(search(), 'dropped');
    expect(names()).toEqual(['Enamel mug']);
  });

  it('sorts by each option', async () => {
    const {user} = setup();
    await sortBy(user, 'Price, low to high');
    const low = [
      'Paper lantern',
      'Enamel mug',
      'Cotton rope, 10 m',
      'Canvas tote',
      'Oak serving board',
      'Brass deck lamp',
    ];
    expect(names()).toEqual(low);
    await sortBy(user, 'Price, high to low');
    expect(names()).toEqual([...low].reverse());
    await sortBy(user, 'Name');
    expect(names()).toEqual([...FEATURED].sort());
    await sortBy(user, 'Featured');
    expect(names()).toEqual(FEATURED);
  });

  it('counts what is added, on the product and for the cart, and says it', async () => {
    const {user} = setup();
    const add = screen.getByRole('button', {name: 'Add Enamel mug to cart'});
    await user.click(add);
    await user.click(add);
    expect(says('2 in cart')).not.toBeNull();
    expect(says('Cart: 2')).not.toBeNull();
    await vi.waitFor(() => expect(announced()).toContain('Enamel mug added to the cart'));
    await user.click(screen.getByRole('button', {name: 'Add Canvas tote to cart'}));
    expect(says('Cart: 3')).not.toBeNull();
  });

  it('says when nothing matches, and shows everything again on request', async () => {
    const {user, onStateChange} = setup();
    await user.click(category('Deck'));
    await user.type(search(), 'anchor chain');
    expect(says('No products match')).not.toBeNull();
    expect(onStateChange).toHaveBeenLastCalledWith('no-match');
    await user.click(screen.getByRole('button', {name: 'Show all products'}));
    expect(names()).toEqual(FEATURED);
    expect(search()).toHaveValue('');
    expect(category('All')).toBeChecked();
    expect(title()).toHaveFocus();
    expect(onStateChange).toHaveBeenLastCalledWith('normal');
  });

  it('opens with nothing for sale, without the controls', () => {
    setup({initialState: 'empty'});
    expect(says('Nothing for sale yet')).not.toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getAllByRole('main')).toHaveLength(1);
  });

  it('shows a load that fails again, then the products of one that works', async () => {
    const load = manual<[], Product[]>();
    const {user, onStateChange} = setup({initialState: 'error', loadProducts: load.call});
    const retry = () => user.click(screen.getByRole('button', {name: 'Try again'}));
    await retry();
    expect(title()).toHaveFocus();
    expect(onStateChange).toHaveBeenLastCalledWith('loading');
    expect(screen.queryByRole('textbox')).toBeNull();
    await act(async () => load.calls[0].reject(new Error('offline')));
    expect(notice('The products could not be loaded')).toBeTruthy();
    await retry();
    await act(async () =>
      load.calls[1].resolve([
        {id: 'oar', name: 'Ash oar', description: 'Long.', category: 'Deck', priceCents: 100, art: 'rope'},
      ]),
    );
    expect(names()).toEqual(['Ash oar']);
    await vi.waitFor(() => expect(announced()).toContain('1 product loaded'));
    expect(onStateChange).toHaveBeenLastCalledWith('normal');
  });
});

describe('Product gallery, prices', () => {
  it('shows each price in dollars', () => {
    render(<ProductGallery />);
    expect(says('$64.00')).not.toBeNull();
    expect(says('$9.00')).not.toBeNull();
  });
});
