import {act, render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {StrictMode} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {ON_PAGE, announced, manual, notice} from '../../test/page';
import Dashboard, {type DashboardProps, type Period, type Report} from './dashboard';

function setup(props: DashboardProps = {}) {
  const onStateChange = vi.fn();
  const view = render(
    <StrictMode>
      <Dashboard onStateChange={onStateChange} {...props} />
    </StrictMode>,
  );
  return {user: userEvent.setup(), onStateChange, ...view};
}

const REPORT: Report = {
  series: [{label: 'All visitors', color: 'blue', values: [3, 9]}],
  axis: ['1 Dec', '2 Dec', '3 Dec'],
  metrics: [
    {label: 'Orders', value: '12', change: 5, higherIsBetter: true, trend: [1, 2]},
    {label: 'Returns', value: '2', change: -4, higherIsBetter: false, trend: [2, 1]},
    {label: 'Stock', value: '8', change: 0, higherIsBetter: true, trend: [1, 1]},
  ],
  regions: [{label: 'North', value: 7}],
  pages: [{path: '/sale', views: 11}],
};

const button = (name: string) => screen.getByRole('button', {name});
const period = (name: string) => screen.getByRole('radio', {name});
const cardOf = (label: string) => screen.getByText(label).closest('.astryx-card') as HTMLElement;
const number = (text: string) => Number(text.replace(/[^\d.]/g, ''));

/** The figure on a card, and the sum of a list's rows. */
const figure = (label: string) => number(within(cardOf(label)).getByText(/^[\d,]+$/).textContent!);
const rowSum = (title: string, unit: string) =>
  within(cardOf(title))
    .getAllByText(new RegExp(`^[\\d,]+ ${unit}$`))
    .reduce((total, row) => total + number(row.textContent!), 0);

describe('Dashboard, sample figures', () => {
  it('opens on 30 days, with the chart, four figures and both lists', () => {
    render(<Dashboard />);
    expect(screen.getByRole('heading', {level: 1, name: 'Dashboard'})).toBeVisible();
    expect(period('30 days')).toBeChecked();
    expect(screen.getByRole('img', {name: /^Visitors per day over 30 days/})).toBeVisible();
    for (const label of ['Visitors', 'Page views', 'Average visit', 'Bounce rate']) {
      expect(screen.getByText(label)).toBeVisible();
    }
    expect(screen.getByRole('heading', {name: 'Where visitors are'})).toBeVisible();
    expect(screen.getByRole('heading', {name: 'Most viewed pages'})).toBeVisible();
  });

  it('agrees with itself for 7, 30 and 90 days: each list adds up to its card', async () => {
    const {user} = setup();
    const seen: number[] = [];
    for (const days of ['7', '30', '90']) {
      await user.click(period(`${days} days`));
      await screen.findByRole('img', {name: new RegExp(`over ${days} days`)}, {timeout: 4000});
      expect(rowSum('Where visitors are', 'visitors'), days).toBe(figure('Visitors'));
      expect(rowSum('Most viewed pages', 'views'), days).toBe(figure('Page views'));
      expect(screen.getAllByText(new RegExp(`on the ${days} days before`))).toHaveLength(4);
      seen.push(figure('Visitors'));
    }
    expect(seen[0]).toBeLessThan(seen[1]);
    expect(seen[1]).toBeLessThan(seen[2]);
  });
});

describe('Dashboard, states', () => {
  it('takes no focus and reports nothing when it opens, with one main landmark', () => {
    for (const initialState of ['normal', 'loading', 'empty', 'error'] as const) {
      const {onStateChange, unmount} = setup({initialState});
      expect(document.body, initialState).toHaveFocus();
      expect(onStateChange, initialState).not.toHaveBeenCalled();
      expect(screen.getAllByRole('main'), initialState).toHaveLength(1);
      unmount();
    }
  });

  it('loading: placeholders only, and Reload waits', () => {
    setup({initialState: 'loading'});
    expect(screen.getByRole('main').querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.queryByText('Visitors')).toBeNull();
    expect(button('Reload')).toHaveAttribute('aria-disabled', 'true');
  });

  it('empty: says there are no visits, and no figures', () => {
    setup({initialState: 'empty'});
    expect(screen.getByRole('heading', {name: 'No visits yet'})).toBeVisible();
    expect(screen.queryByText('Visitors')).toBeNull();
  });

  it('error: says so, and "Try again" loads with the title focused', async () => {
    const {call, calls} = manual<[Period], Report | null>();
    const {user, onStateChange} = setup({initialState: 'error', loadReport: call});
    expect(notice('The figures could not be loaded')).toBeDefined();
    await user.click(button('Try again'));
    expect(screen.getByRole('heading', {level: 1})).toHaveFocus();
    expect(onStateChange).toHaveBeenLastCalledWith('loading');
    expect(calls[0].args).toEqual(['30']);
    await act(async () => calls[0].resolve(REPORT));
    expect(onStateChange).toHaveBeenLastCalledWith('normal');
    expect(screen.getByText('Orders')).toBeVisible();
    await vi.waitFor(() => expect(announced()).toContain('Figures for 30 days loaded'));
  });

  it('shows the error when loading fails, without the old figures', async () => {
    const {call, calls} = manual<[Period], Report | null>();
    const {user, onStateChange} = setup({loadReport: call});
    await user.click(button('Reload'));
    await act(async () => calls[0].reject(new Error('offline')));
    expect(notice('could not be loaded')).toBeDefined();
    expect(screen.queryByText('Visitors')).toBeNull();
    expect(onStateChange).toHaveBeenLastCalledWith('error');
  });

  it('shows the empty state when there is nothing yet', async () => {
    const {user, onStateChange} = setup({loadReport: async () => null});
    await user.click(button('Reload'));
    expect(screen.getByRole('heading', {name: 'No visits yet'})).toBeVisible();
    expect(onStateChange).toHaveBeenLastCalledWith('empty');
  });

  it('shows only the answer to the latest request', async () => {
    const {call, calls} = manual<[Period], Report | null>();
    const {user} = setup({loadReport: call});
    await user.click(period('7 days'));
    await user.click(period('90 days'));
    expect(calls.map(c => c.args[0])).toEqual(['7', '90']);
    await act(async () => calls[1].resolve(REPORT));
    await act(async () => calls[0].reject(new Error('late')));
    expect(screen.queryByText('The figures could not be loaded', ON_PAGE)).toBeNull();
    expect(screen.getByText('Orders')).toBeVisible();
  });

  it('says up, down or the same, as the change is', async () => {
    const {user} = setup({loadReport: async () => REPORT});
    await user.click(button('Reload'));
    expect(cardOf('Orders')).toHaveTextContent('Up 5% on the 30 days before');
    expect(cardOf('Returns')).toHaveTextContent('Down 4% on the 30 days before');
    expect(cardOf('Stock')).toHaveTextContent('Same as the 30 days before');
  });

  it('draws a report of nothing but zeros, and of one point', async () => {
    const errors = vi.spyOn(console, 'error');
    const zero: Report = {
      ...REPORT,
      series: [{label: 'All visitors', color: 'blue', values: [0]}],
      regions: [{label: 'North', value: 0}],
      pages: [{path: '/sale', views: 0}],
    };
    const {user, container} = setup({loadReport: async () => zero});
    await user.click(button('Reload'));
    expect(container.innerHTML).not.toContain('NaN');
    expect(errors).not.toHaveBeenCalled();
  });
});

describe('Dashboard, what a report draws', () => {
  it('colours a change by whether it is good news, with no arrow for none', async () => {
    const {user} = setup({loadReport: async () => REPORT});
    await user.click(button('Reload'));
    const arrow = (label: string) => cardOf(label).querySelector('.astryx-icon');
    // Orders rose and Returns fell, and both are good news.
    expect(arrow('Returns')!.getAttribute('class')).toBe(arrow('Orders')!.getAttribute('class'));
    expect(arrow('Stock')).toBeNull();
  });

  it('draws a line for a single point, also when its dates repeat', async () => {
    const errors = vi.spyOn(console, 'error');
    const one: Report = {
      ...REPORT,
      series: [{label: 'All visitors', color: 'blue', values: [4]}],
      axis: ['1 Dec', '1 Dec', '1 Dec'],
    };
    const {user} = setup({loadReport: async () => one});
    await user.click(button('Reload'));
    const chart = await screen.findByRole('img', {name: /ends at 4$/});
    const lines = chart.querySelectorAll('polyline');
    expect(lines).toHaveLength(1);
    const ends = lines[0].getAttribute('points')!.split(' ');
    expect(ends.map(end => end.split(',')[0])).toEqual(['0', '100']);
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});
