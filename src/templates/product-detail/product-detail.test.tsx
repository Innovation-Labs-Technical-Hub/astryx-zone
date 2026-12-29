import {act, render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {StrictMode} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {ON_PAGE, announced, manual, notice} from '../../test/page';
import ProductDetail, {type ProductDetailProps, type ProductRecord} from './product-detail';

function setup(props: ProductDetailProps = {}) {
  const onStateChange = vi.fn();
  render(
    <StrictMode>
      <ProductDetail onStateChange={onStateChange} {...props} />
    </StrictMode>,
  );
  return {user: userEvent.setup(), onStateChange};
}

const button = (name: string) => screen.getByRole('button', {name});
const radio = (name: string) => screen.getByRole('radio', {name});
const says = (text: string | RegExp) => screen.queryByText(text, ON_PAGE);
const picture = (name: string) => screen.queryByRole('img', {name});

const OTHER: ProductRecord = {
  name: 'Tin cup',
  priceCents: 500,
  rating: 5,
  reviews: 2,
  description: 'A cup.',
  colours: [{value: 'red', label: 'Red', tint: 'red'}],
  stock: 2,
  details: [],
};

describe('Product detail, the choices', () => {
  it('offers the pictures as a choice of one', async () => {
    const {user} = setup();
    const group = screen.getByRole('radiogroup', {name: 'Picture shown'});
    expect(within(group).getAllByRole('radio')).toHaveLength(3);
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(radio('Show picture: Side')).toBeChecked();
    await user.click(radio('Show picture: From above'));
    expect(radio('Show picture: From above')).toBeChecked();
    expect(radio('Show picture: Side')).not.toBeChecked();
    expect(picture('Enamel mug, Sea, From above')).not.toBeNull();
    await user.click(radio('Show picture: On a board'));
    expect(picture('Enamel mug, Sea, On a board')).not.toBeNull();
  });

  it('shows the colour that is chosen', async () => {
    const {user} = setup();
    await user.click(radio('Clay'));
    expect(picture('Enamel mug, Clay, Side')).not.toBeNull();
  });

  it('keeps the quantity between one and ten', async () => {
    const {user} = setup();
    expect(button('One fewer')).toHaveAttribute('aria-disabled', 'true');
    for (let i = 0; i < 12; i += 1) await user.click(button('One more'));
    expect(says('10')).not.toBeNull();
    expect(button('One more')).toHaveAttribute('aria-disabled', 'true');
    await user.click(button('One fewer'));
    expect(says('9')).not.toBeNull();
  });

  it('offers no more than are in stock, in the colours that were loaded', async () => {
    const add = vi.fn(async () => {});
    const {user} = setup({initialState: 'error', loadProduct: async () => OTHER, addToCart: add});
    await user.click(button('Try again'));
    expect(screen.getByRole('heading', {level: 1, name: 'Tin cup'})).toHaveFocus();
    await user.click(button('One more'));
    expect(button('One more')).toHaveAttribute('aria-disabled', 'true');
    expect(picture('Tin cup, Red, Side')).not.toBeNull();
    await user.click(button('Add to cart'));
    expect(add).toHaveBeenCalledWith('red', 2);
  });
});

describe('Product detail, adding to the cart', () => {
  it('holds the choices while it adds, then names what was added', async () => {
    const add = manual<[string, number], void>();
    const {user, onStateChange} = setup({addToCart: add.call});
    await user.click(radio('Moss'));
    await user.click(button('One more'));
    await user.click(button('Add to cart'));
    expect(add.calls[0].args).toEqual(['moss', 2]);
    await user.click(radio('Clay'));
    expect(radio('Moss')).toBeChecked();
    expect(button('One more')).toHaveAttribute('aria-disabled', 'true');
    await act(async () => add.calls[0].resolve());
    expect(says('Added 2 × Enamel mug (Moss) to the cart')).not.toBeNull();
    expect(says('This is a demo, so nothing was saved.')).not.toBeNull();
    await vi.waitFor(() => expect(announced()).toContain('2 added to the cart. This is a demo, so nothing was saved.'));
    expect(onStateChange).toHaveBeenLastCalledWith('added');
    await user.click(radio('Clay'));
    expect(says('Added 2 × Enamel mug (Moss) to the cart')).toBeNull();
    expect(onStateChange).toHaveBeenLastCalledWith('normal');
  });

  it('clears the old success when the next add is refused, and says why', async () => {
    const add = manual<[string, number], void>();
    const {user} = setup({addToCart: add.call});
    const added = () => says('Added 1 × Enamel mug (Sea) to the cart');
    await user.click(button('Add to cart'));
    await act(async () => add.calls[0].resolve());
    expect(added()).not.toBeNull();
    await user.click(button('Add to cart'));
    expect(added()).toBeNull();
    await act(async () => add.calls[1].reject(new Error('None left in this colour.')));
    expect(notice('None left in this colour.')).toBeTruthy();
    expect(added()).toBeNull();
    await user.click(button('One more'));
    expect(notice('None left in this colour.')).toBeFalsy();
  });

  it('gives its own reason when the refusal has none', async () => {
    const add = manual<[string, number], void>();
    const {user} = setup({addToCart: add.call});
    await user.click(button('Add to cart'));
    await act(async () => add.calls[0].reject(new Error('')));
    expect(notice('It was not added. Try again.')).toBeTruthy();
  });
});

describe('Product detail, while it adds and what it is given', () => {
  it('adds once, holds One fewer, and drops an old refusal on the next try', async () => {
    const add = manual<[string, number], void>();
    const {user} = setup({addToCart: add.call});
    await user.click(button('One more'));
    await user.click(button('Add to cart'));
    await user.click(screen.getByRole('button', {name: /Add to cart/}));
    expect(add.calls).toHaveLength(1);
    expect(button('One fewer')).toHaveAttribute('aria-disabled', 'true');
    await act(async () => add.calls[0].reject(new Error('No.')));
    await user.click(button('Add to cart'));
    expect(notice('No.')).toBeFalsy();
  });

  it('marks a sale and opens the first detail only', () => {
    setup();
    expect(says('Sale')).not.toBeNull();
    expect(button('Materials')).toHaveAttribute('aria-expanded', 'true');
    expect(button('Size')).toHaveAttribute('aria-expanded', 'false');
  });

  it('shows a product with no colours and no old price', async () => {
    const add = vi.fn(async () => {});
    const plain = {...OTHER, colours: [], wasCents: 0};
    const {user} = setup({initialState: 'error', loadProduct: async () => plain, addToCart: add});
    await user.click(button('Try again'));
    expect(screen.getByRole('heading', {level: 1, name: 'Tin cup'})).toBeVisible();
    expect(picture('Tin cup, Side')).not.toBeNull();
    expect(screen.queryByRole('radiogroup', {name: 'Colour'})).toBeNull();
    expect(screen.queryByText('0', ON_PAGE)).toBeNull();
    expect(says('Sale')).toBeNull();
    await user.click(button('Add to cart'));
    expect(add).toHaveBeenCalledWith('', 1);
    expect(says('Added 1 × Tin cup to the cart')).not.toBeNull();
  });

  it('counts one buyer and no buyer in words that fit', async () => {
    for (const [reviews, line] of [[1, 'Rated 5 out of 5 by 1 buyer'], [0, 'Not rated yet']] as const) {
      const {unmount} = render(
        <ProductDetail initialState="error" loadProduct={async () => ({...OTHER, reviews})} />,
      );
      await userEvent.click(button('Try again'));
      expect(says(line)).not.toBeNull();
      unmount();
    }
  });
});

describe('Product detail, the other states', () => {
  it('opens with one added', () => {
    setup({initialState: 'added'});
    expect(says('Added 1 × Enamel mug (Sea) to the cart')).not.toBeNull();
  });

  it('cannot add what is sold out', () => {
    setup({initialState: 'sold-out'});
    expect(button('Sold out')).toHaveAttribute('aria-disabled', 'true');
    expect(screen.queryByRole('button', {name: 'One more'})).toBeNull();
  });

  it('shows a load that fails again, then a product that is not there', async () => {
    const load = manual<[], ProductRecord | null>();
    const {user, onStateChange} = setup({initialState: 'error', loadProduct: load.call});
    await user.click(button('Try again'));
    expect(screen.getByRole('heading', {level: 1, name: 'Loading product'})).toHaveFocus();
    await act(async () => load.calls[0].reject(new Error('offline')));
    expect(screen.getByRole('heading', {level: 1, name: 'Product'})).toHaveFocus();
    expect(notice('The product could not be loaded')).toBeTruthy();
    await user.click(button('Try again'));
    await act(async () => load.calls[1].resolve(null));
    expect(screen.getByRole('heading', {level: 1, name: 'Product'})).toHaveFocus();
    expect(says('This product is not here')).not.toBeNull();
    expect(screen.getByRole('link', {name: 'See all products'})).toBeVisible();
    expect(onStateChange).toHaveBeenLastCalledWith('empty');
    expect(screen.getAllByRole('main')).toHaveLength(1);
  });
});

describe('Product detail, what is said about it', () => {
  it('shows the price, the old price, the rating and whether it is sold out', () => {
    const {unmount} = render(<ProductDetail />);
    expect(says('$12.00')).not.toBeNull();
    expect(says('$16.00')).not.toBeNull();
    expect(says('Rated 4.3 out of 5 by 128 buyers')).not.toBeNull();
    expect(screen.queryByText('Sold out', ON_PAGE)).toBeNull();
    unmount();
    render(<ProductDetail initialState="sold-out" />);
    // The badge and the button.
    expect(screen.getAllByText('Sold out', ON_PAGE).length).toBeGreaterThan(1);
  });
});
