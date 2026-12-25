/*
 * Record list, based on the "table-page" page template of Astryx 0.7.34
 * (https://github.com/meta/astryx), used under the license below.
 *
 * Use it as the whole page. It expects no other global styles: a new Vite
 * project imports the styles of its demo page (index.css) in main.tsx, so
 * remove that import. If it stays, the page still works, but in light and in
 * dark mode: the title "Orders" is larger and in another font, it and most text
 * in the table and messages are centred, letter spacing changes slightly and a
 * thin line runs down each side. In a window wider than 1024px all text is also
 * larger, and order numbers and the largest total wrap. Wider than 1126px,
 * strips show outside the lines, white in light mode and near black in dark. In
 * dark mode the headings "No orders yet" and "No orders match your search" are
 * nearly invisible.
 *
 * The orders are invented sample data. To use your own, put your call in
 * loadSampleOrders, which "Try again" runs, and load with it when the page
 * opens instead of starting from the sample.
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

import {useEffect, useMemo, useRef, useState, type CSSProperties} from 'react';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/fonts.css';
import '@astryxdesign/theme-neutral/theme.css';
import {AppShell} from '@astryxdesign/core/AppShell';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useAnnounce, useMediaQuery} from '@astryxdesign/core/hooks';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {List, ListItem} from '@astryxdesign/core/List';
import {Pagination} from '@astryxdesign/core/Pagination';
import {
  PowerSearch,
  usePowerSearchConfig,
  type PowerSearchConfig,
  type PowerSearchFilter,
  type PowerSearchHandle,
} from '@astryxdesign/core/PowerSearch';
import {SideNav, SideNavHeading, SideNavItem} from '@astryxdesign/core/SideNav';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import {pixel, proportional, Table, type TableColumn} from '@astryxdesign/core/Table';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Theme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';

export type RecordListState = 'normal' | 'loading' | 'empty' | 'no-match' | 'error';

const STATUS = {
  paid: {label: 'Paid', dot: 'success'},
  shipped: {label: 'Shipped', dot: 'accent'},
  waiting: {label: 'Waiting', dot: 'warning'},
  cancelled: {label: 'Cancelled', dot: 'neutral'},
} as const;

type Status = keyof typeof STATUS;

export interface Order extends Record<string, unknown> {
  id: string;
  customer: string | null;
  /** The day the order was placed, as YYYY-MM-DD. */
  placed: string;
  status: Status;
  totalCents: number;
}

export interface RecordListProps {
  /** Opens the page in this state. Leave it out to start with the sample orders. */
  initialState?: RecordListState;
  /** Called when using the page changes its state. */
  onStateChange?: (state: RecordListState) => void;
  /**
   * Called by "Try again", not when the page opens (see LOAD ON OPEN below).
   * Reject when the orders cannot be loaded.
   */
  loadOrders?: () => Promise<Order[]>;
}

// Invented sample data: order, customer, day placed, status, total in cents.
// Newest first, which is the order the page shows them in.
const SAMPLE: [string, string | null, string, Status, number][] = [
  ['HS-1064', 'Lindqvist Boatworks', '2026-12-23', 'paid', 128450000],
  ['HS-1063', 'Mai Tran', '2026-12-22', 'shipped', 4850],
  ['HS-1062', 'Osei & Daughters', '2026-12-21', 'waiting', 31200],
  [
    'HS-1061',
    'Featherstonehaugh-Cholmondeley Marine Engineering and Offshore Supply Partnership',
    '2026-12-20',
    'paid',
    9642075,
  ],
  ['HS-1060', null, '2026-12-19', 'cancelled', 0],
  ['HS-1059', 'Harbour Lane Café', '2026-12-18', 'paid', 7520],
  ['HS-1058', 'Ravi Patel', '2026-12-17', 'shipped', 119000],
  ['HS-1057', 'Nordkapp Fisheries', '2026-12-16', 'waiting', 864000],
  ['HS-1056', 'Ines Moreau', '2026-12-15', 'paid', 6499],
  ['HS-1055', 'Blue Anchor Hotel', '2026-12-14', 'shipped', 231040],
  ['HS-1054', 'Tidewater School', '2026-12-13', 'waiting', 54000],
  ['HS-1053', 'Kofi Mensah', '2026-12-12', 'paid', 12900],
  ['HS-1052', 'Saltmarsh Kayaks', '2026-12-11', 'cancelled', 187500],
  ['HS-1051', 'Elif Yılmaz', '2026-12-10', 'paid', 8800],
  ['HS-1050', 'Greyfriars Museum', '2026-12-09', 'shipped', 41560],
  ['HS-1049', 'Pelican Print Shop', '2026-12-08', 'waiting', 26000],
  ['HS-1048', 'Jonas Weber', '2026-12-07', 'paid', 9995],
  ['HS-1047', 'Coral Bay Diving', '2026-12-06', 'shipped', 342000],
  ['HS-1046', 'Amara Obi', '2026-12-05', 'waiting', 5730],
  ['HS-1045', 'Quayside Bakery', '2026-12-04', 'paid', 18225],
  ['HS-1044', 'Lighthouse Trust', '2026-12-03', 'cancelled', 76000],
  ['HS-1043', 'Sven Halvorsen', '2026-12-02', 'paid', 104000],
  ['HS-1042', 'Mistral Sails', '2026-12-01', 'shipped', 299500],
  ['HS-1041', 'Dora Kovács', '2026-11-30', 'waiting', 1875],
];

const SAMPLE_ORDERS: Order[] = SAMPLE.map(([id, customer, placed, status, totalCents]) => ({
  id,
  customer,
  placed,
  status,
  totalCents,
}));

// Demo only: replace with your own call. Throw when the orders cannot be loaded.
async function loadSampleOrders() {
  await new Promise(done => setTimeout(done, 1200));
  return SAMPLE_ORDERS;
}

const PAGE_SIZE = 10;

// PowerSearch searches typed text in one field only, so `text` holds the order
// number and the customer together.
const SEARCH_FIELDS = [
  {key: 'text', type: 'string', label: 'Text'},
  {
    key: 'status',
    type: 'enum',
    label: 'Status',
    enumValues: Object.entries(STATUS).map(([value, {label}]) => ({value, label})),
  },
] as const;

// Only these give right answers on the number and the name held together.
const TEXT_OPERATORS = ['contains', 'not_contains'];

/**
 * Limits what can be asked of `text`, and lets a typed "paid" offer
 * "Status is Paid" without the word "Status".
 */
function searchConfigFrom(config: PowerSearchConfig): PowerSearchConfig {
  return {
    ...config,
    contentSearchFieldKey: 'text',
    fields: config.fields.map(field =>
      field.key === 'text'
        ? {
            ...field,
            operators: field.operators.filter(operator => TEXT_OPERATORS.includes(operator.key)),
          }
        : {
            ...field,
            operators: field.operators.map(operator =>
              operator.key === 'is' ? {...operator, isValueOnlyMatchAllowed: true} : operator,
            ),
          },
    ),
  };
}

const NO_MATCH_FILTER: PowerSearchFilter = {
  field: 'text',
  operator: 'contains',
  value: {type: 'string', value: 'zebra'},
};

const money = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'});
const day = new Intl.DateTimeFormat('en-GB', {dateStyle: 'medium', timeZone: 'UTC'});

const formatDay = (order: Order) => day.format(new Date(order.placed));
const formatTotal = (order: Order) => money.format(order.totalCents / 100);

function Customer({order}: {order: Order}) {
  return order.customer ?? <Text color="secondary">No customer name</Text>;
}

function OrderStatus({status}: {status: Status}) {
  const {label, dot} = STATUS[status];
  return (
    <HStack gap={1.5} vAlign="center">
      <StatusDot variant={dot} label={label} aria-hidden />
      <Text>{label}</Text>
    </HStack>
  );
}

const ONE_LINE = {whiteSpace: 'nowrap'} as const;

// The order number and the total take more room above 1024px, where a new Vite
// project's index.css, if it is kept, makes all text larger.
const columnsWith = (idWidth: number, totalWidth: number): TableColumn<Order>[] => [
  {
    key: 'id',
    header: 'Order',
    width: pixel(idWidth),
    renderCell: order => (
      <Link href="#" style={ONE_LINE}>
        {order.id}
      </Link>
    ),
  },
  {
    key: 'customer',
    header: 'Customer',
    width: proportional(1, {minWidth: 152}),
    renderCell: order => <Customer order={order} />,
  },
  {key: 'placed', header: 'Placed', width: pixel(124), renderCell: formatDay},
  {
    key: 'status',
    header: 'Status',
    width: pixel(124),
    renderCell: order => <OrderStatus status={order.status} />,
  },
  {
    key: 'totalCents',
    header: 'Total',
    width: pixel(totalWidth),
    align: 'end',
    renderCell: order => (
      <Text hasTabularNumbers style={ONE_LINE}>
        {formatTotal(order)}
      </Text>
    ),
  },
];

type Placeholder = {id: string};
const PLACEHOLDERS: Placeholder[] = Array.from({length: PAGE_SIZE}, (_, index) => ({
  id: String(index),
}));
function tableColumns(idWidth: number, totalWidth: number) {
  const rows = columnsWith(idWidth, totalWidth);
  const loading: TableColumn<Placeholder>[] = rows.map(({key, header, width, align}) => ({
    key,
    header,
    width,
    align,
    renderCell: row => <Skeleton height={14} width="70%" index={Number(row.id)} />,
  }));
  return {rows, loading};
}

const COLUMNS = tableColumns(104, 136);
const WIDE_COLUMNS = tableColumns(108, 152);

type Columns = typeof COLUMNS;

function LoadingRows({columns, isPhone}: {columns: Columns; isPhone: boolean}) {
  return (
    <div aria-busy="true">
      {isPhone ? (
        <List hasDividers edge="flush">
          {PLACEHOLDERS.map((row, index) => (
            <ListItem
              key={row.id}
              label={<Skeleton height={14} width="60%" index={index} />}
              description={<Skeleton height={12} width="80%" index={index} />}
            />
          ))}
        </List>
      ) : (
        <Table data={PLACEHOLDERS} columns={columns.loading} idKey="id" />
      )}
    </div>
  );
}

// Five columns do not fit a phone, so it shows the same orders as a list.
function OrderRows({
  orders,
  columns,
  isPhone,
}: {
  orders: Order[];
  columns: Columns;
  isPhone: boolean;
}) {
  if (!isPhone) return <Table data={orders} columns={columns.rows} idKey="id" />;
  return (
    <List hasDividers edge="flush">
      {orders.map(order => (
        <ListItem
          key={order.id}
          href="#"
          label={
            <Text>
              <Customer order={order} />
            </Text>
          }
          description={`${order.id}, ${formatDay(order)}`}
          endContent={
            <VStack gap={0.5} hAlign="end">
              <Text hasTabularNumbers>{formatTotal(order)}</Text>
              <OrderStatus status={order.status} />
            </VStack>
          }
        />
      ))}
    </List>
  );
}

function OrdersPage({
  initialState = 'normal',
  onStateChange,
  loadOrders = loadSampleOrders,
}: RecordListProps) {
  const [load, setLoad] = useState<'ready' | 'loading' | 'error'>(
    initialState === 'loading' || initialState === 'error' ? initialState : 'ready',
  );
  const [orders, setOrders] = useState(initialState === 'empty' ? [] : SAMPLE_ORDERS);
  const [filters, setFilters] = useState<ReadonlyArray<PowerSearchFilter>>(
    initialState === 'no-match' ? [NO_MATCH_FILTER] : [],
  );
  const [page, setPage] = useState(1);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const searchRef = useRef<PowerSearchHandle>(null);
  const isOnPage = useRef(true);
  const announce = useAnnounce();
  const isPhone = useMediaQuery('(max-width: 639px)');
  const columns = useMediaQuery('(min-width: 1025px)') ? WIDE_COLUMNS : COLUMNS;
  const {config, applyFilters} = usePowerSearchConfig(SEARCH_FIELDS);
  const searchConfig = useMemo(() => searchConfigFrom(config), [config]);

  const searchable = useMemo(
    () => orders.map(order => ({...order, text: `${order.id} ${order.customer ?? ''}`})),
    [orders],
  );
  const matches = applyFilters(filters, searchable);
  const shown = matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const state: RecordListState =
    load !== 'ready'
      ? load
      : orders.length === 0
        ? 'empty'
        : matches.length === 0
          ? 'no-match'
          : 'normal';

  useEffect(() => {
    isOnPage.current = true;
    return () => {
      isOnPage.current = false;
    };
  }, []);

  // LOAD ON OPEN: the page opens on the sample orders. To open with the result
  // of loadSampleOrders (your own call) instead, uncomment the next line.
  // useEffect(() => void reload(), []);

  // Reports changes only, never the state the page opened in.
  const reportedState = useRef(state);
  useEffect(() => {
    if (state === reportedState.current) return;
    reportedState.current = state;
    onStateChange?.(state);
  }, [state, onStateChange]);

  async function reload() {
    setLoad('loading');
    try {
      const loaded = await loadOrders();
      if (!isOnPage.current) return;
      setOrders(loaded);
      setLoad('ready');
      announce(`${loaded.length} ${loaded.length === 1 ? 'order' : 'orders'} loaded`);
    } catch {
      setLoad('error');
    }
  }

  function retry() {
    // The button that was pressed is about to go.
    headingRef.current?.focus();
    announce('Loading orders');
    void reload();
  }

  function changeFilters(next: ReadonlyArray<PowerSearchFilter>) {
    setFilters(next);
    setPage(1);
  }

  function changePage(next: number) {
    setPage(next);
    headingRef.current?.scrollIntoView({block: 'nearest'});
  }

  return (
    <AppShell
      contentPadding={6}
      sideNav={
        <SideNav header={<SideNavHeading heading="Harbour Supplies" />}>
          <SideNavItem label="Orders" href="#" isSelected />
          <SideNavItem label="Customers" href="#" />
          <SideNavItem label="Stock" href="#" />
        </SideNav>
      }>
      {/* A new Vite project's index.css colours h1 and h2 from --text-h, which
          in dark mode is nearly white. */}
      <VStack
        gap={4}
        hAlign="stretch"
        style={{'--text-h': 'var(--color-text-primary)'} as CSSProperties}>
        <Heading level={1} ref={headingRef} tabIndex={-1}>
          Orders
        </Heading>

        {state === 'error' && (
          <Banner
            role="alert"
            status="error"
            title="Orders could not be loaded"
            description="Check your connection, then try again."
            endContent={<Button label="Try again" size="sm" onClick={retry} />}
          />
        )}

        {state !== 'error' && state !== 'empty' && (
          <PowerSearch
            config={searchConfig}
            filters={filters}
            onChange={changeFilters}
            handleRef={searchRef}
            label="Search orders"
            placeholder="Search orders"
            startIcon="search"
            size="lg"
            isDisabled={state === 'loading'}
            resultCount={state === 'loading' ? undefined : matches.length}
          />
        )}

        {state === 'loading' && <LoadingRows columns={columns} isPhone={isPhone} />}

        {state === 'empty' && (
          <EmptyState
            headingLevel={2}
            title="No orders yet"
            description="Orders appear here when a customer places one."
          />
        )}

        {state === 'no-match' && (
          <EmptyState
            headingLevel={2}
            title="No orders match your search"
            description="Check the spelling, or clear the search to see all orders."
            actions={
              <Button
                label="Clear search"
                onClick={() => {
                  changeFilters([]);
                  searchRef.current?.focusTypeahead();
                }}
              />
            }
          />
        )}

        {state === 'normal' && (
          <>
            <OrderRows orders={shown} columns={columns} isPhone={isPhone} />
            {matches.length > PAGE_SIZE && (
              <HStack hAlign="center">
                <Pagination
                  label="Orders pages"
                  page={page}
                  onChange={changePage}
                  totalItems={matches.length}
                  pageSize={PAGE_SIZE}
                />
              </HStack>
            )}
          </>
        )}
      </VStack>
    </AppShell>
  );
}

export default function RecordList(props: RecordListProps) {
  return (
    <Theme theme={neutralTheme} mode="light">
      <OrdersPage {...props} />
    </Theme>
  );
}
