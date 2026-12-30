/*
 * Record detail, based on the "detail-page" page template of Astryx 0.7.34
 * (https://github.com/meta/astryx), used under the license below.
 *
 * Use it as the whole page. It expects no other global styles: a new Vite
 * project imports the styles of its demo page (index.css) in main.tsx, so
 * remove that import. If it stays, the page still works, but in light and in
 * dark mode: the headings are in another font, the title and the "not found"
 * heading are much larger, their letter spacing changes and a thin line runs
 * down each side. On a phone the Delete button moves below the title. In a
 * window wider than 1024px all text is also larger. Wider than 1126px, strips
 * show outside the lines, white in light mode and near black in dark.
 *
 * The order is invented sample data, and the page opens on it: only "Try
 * again" calls loadSampleOrder (or the loadOrder prop). To use your own, put
 * your calls in loadSampleOrder and deleteSampleOrder, set ORDER_ID from the
 * address of your page, and uncomment the line under LOAD ON OPEN.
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

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/fonts.css';
import '@astryxdesign/theme-neutral/theme.css';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useAnnounce} from '@astryxdesign/core/hooks';
import {LayerProvider} from '@astryxdesign/core/Layer';
import {HStack, Layout, LayoutContent, LayoutHeader, StackItem, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Theme} from '@astryxdesign/core/theme';
import {useToast} from '@astryxdesign/core/Toast';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';

export type RecordDetailState = 'normal' | 'loading' | 'empty' | 'error';

const STATUS = {
  paid: {label: 'Paid', badge: 'success'},
  shipped: {label: 'Shipped', badge: 'info'},
  waiting: {label: 'Waiting', badge: 'warning'},
  cancelled: {label: 'Cancelled', badge: 'neutral'},
} as const;

export interface Order {
  status: keyof typeof STATUS;
  customer: string | null;
  email: string | null;
  placed: string | null;
  items: string | null;
  total: string | null;
  payment: string | null;
  address: string | null;
  method: string | null;
  expected: string | null;
  instructions: string | null;
}

export interface RecordDetailProps {
  /** Opens the page in this state. Leave it out to start with the sample order. */
  initialState?: RecordDetailState;
  /** Called when using the page changes its state. */
  onStateChange?: (state: RecordDetailState) => void;
  /**
   * Called by "Try again", not when the page opens (see LOAD ON OPEN below).
   * Resolve with null when there is no such order, and reject when it cannot be
   * loaded.
   */
  loadOrder?: (id: string) => Promise<Order | null>;
  /** Called when the deletion is confirmed. Reject when nothing was deleted. */
  deleteOrder?: (id: string) => Promise<void>;
}

// Demo only: in a real app the number comes from the address of the page.
const ORDER_ID = 'HS-1062';

// Invented sample data.
const SAMPLE_ORDER: Order = {
  status: 'waiting',
  customer: 'Osei & Daughters',
  email: 'orders@osei.example',
  placed: '21 Dec 2026',
  items: '3 items',
  total: '$312.00',
  payment: 'Invoice, due 20 Jan 2027',
  address: '14 Quay Street, Harbour Town',
  method: 'Standard, 3 to 5 days',
  expected: '28 Dec 2026',
  instructions: null,
};

// Demo only: replace with your own call.
async function loadSampleOrder(_id: string): Promise<Order | null> {
  await new Promise(done => setTimeout(done, 1200));
  return SAMPLE_ORDER;
}

// Demo only: replace with your own call. Throw when nothing was deleted.
async function deleteSampleOrder(_id: string): Promise<void> {
  await new Promise(done => setTimeout(done, 1200));
}

type Field = Exclude<keyof Order, 'status'>;

const SECTIONS: {title: string; fields: [Field, string][]}[] = [
  {
    title: 'Order',
    fields: [
      ['customer', 'Customer'],
      ['email', 'Email'],
      ['placed', 'Placed'],
      ['items', 'Items'],
      ['total', 'Total'],
      ['payment', 'Payment'],
    ],
  },
  {
    title: 'Delivery',
    fields: [
      ['address', 'Address'],
      ['method', 'Method'],
      ['expected', 'Expected'],
      ['instructions', 'Instructions'],
    ],
  },
];

// A long name or address wraps instead of running off the page, and a value
// keeps the line breaks it was loaded with.
const WRAP = {overflowWrap: 'anywhere', whiteSpace: 'pre-line'} as const;

function Details({value}: {value: (field: Field) => ReactNode}) {
  return (
    <VStack gap={8} hAlign="stretch">
      {SECTIONS.map(({title, fields}) => (
        <MetadataList
          key={title}
          // As many columns as fit, which is one on a phone.
          columns="multi"
          label={{position: 'top'}}
          title={<Heading level={2}>{title}</Heading>}>
          {fields.map(([field, label]) => (
            <MetadataListItem key={field} label={label}>
              {value(field)}
            </MetadataListItem>
          ))}
        </MetadataList>
      ))}
    </VStack>
  );
}

function OrderPage({
  initialState = 'normal',
  onStateChange,
  loadOrder = loadSampleOrder,
  deleteOrder = deleteSampleOrder,
}: RecordDetailProps) {
  const [load, setLoad] = useState<'ready' | 'loading' | 'error'>(
    initialState === 'loading' || initialState === 'error' ? initialState : 'ready',
  );
  const [order, setOrder] = useState(initialState === 'empty' ? null : SAMPLE_ORDER);
  const [isAsking, setAsking] = useState(false);
  const [isDeleting, setDeleting] = useState(false);
  const [hasDeleteFailed, setDeleteFailed] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const notFoundRef = useRef<HTMLDivElement>(null);
  // Set by an action that may take away what had the focus.
  const shouldFocusNotFound = useRef(false);
  // A ref, so that a second press, Cancel or Escape sees it at once.
  const isDeletingNow = useRef(false);
  const isOnPage = useRef(true);
  const announce = useAnnounce();
  const showToast = useToast();
  const state: RecordDetailState = load !== 'ready' ? load : order === null ? 'empty' : 'normal';

  useEffect(() => {
    isOnPage.current = true;
    return () => {
      isOnPage.current = false;
    };
  }, []);

  // LOAD ON OPEN: the page opens on the sample order. To open with the result
  // of loadSampleOrder (your own call) instead, uncomment the next line.
  // useEffect(() => void reload(), []);

  // Reports changes only, never the state the page opened in.
  const reportedState = useRef(state);
  useEffect(() => {
    if (state === reportedState.current) return;
    reportedState.current = state;
    onStateChange?.(state);
  }, [state, onStateChange]);

  useEffect(() => {
    if (state !== 'empty' || !shouldFocusNotFound.current) return;
    shouldFocusNotFound.current = false;
    notFoundRef.current?.focus();
  }, [state]);

  async function reload() {
    setLoad('loading');
    try {
      const loaded = await loadOrder(ORDER_ID);
      if (!isOnPage.current) return;
      setOrder(loaded);
      setLoad('ready');
      if (loaded) announce('Order loaded');
    } catch {
      if (isOnPage.current) setLoad('error');
    }
  }

  function retry() {
    // The button that was pressed is about to go.
    headingRef.current?.focus();
    shouldFocusNotFound.current = true;
    announce('Loading order');
    void reload();
  }

  async function confirmDelete() {
    if (isDeletingNow.current) return;
    isDeletingNow.current = true;
    setDeleting(true);
    setDeleteFailed(false);
    try {
      await deleteOrder(ORDER_ID);
      if (!isOnPage.current) return;
      shouldFocusNotFound.current = true;
      setOrder(null);
      showToast({body: `Order ${ORDER_ID} deleted`, uniqueID: 'order-deleted'});
    } catch {
      if (!isOnPage.current) return;
      setDeleteFailed(true);
    }
    isDeletingNow.current = false;
    setDeleting(false);
    setAsking(false);
  }

  return (
    <>
      {state !== 'empty' && (
        <Layout
          height="auto"
          contentWidth={960}
          header={
            <LayoutHeader hasDivider>
              <VStack gap={1} hAlign="stretch">
                <HStack>
                  <Link href="#">All orders</Link>
                </HStack>
                <HStack gap={3} vAlign="center" wrap="wrap">
                  <Heading level={1} ref={headingRef} tabIndex={-1}>
                    Order {ORDER_ID}
                  </Heading>
                  <StackItem size="fill">
                    {state === 'normal' && order && (
                      <Badge
                        variant={STATUS[order.status].badge}
                        label={STATUS[order.status].label}
                      />
                    )}
                    {state === 'loading' && <Skeleton width={64} height={20} />}
                  </StackItem>
                  {state === 'normal' && (
                    <Button label="Delete" variant="destructive" onClick={() => setAsking(true)} />
                  )}
                </HStack>
              </VStack>
            </LayoutHeader>
          }
          content={
            <LayoutContent role="main">
              {state === 'error' && (
                <Banner
                  role="alert"
                  status="error"
                  title="Order could not be loaded"
                  description="Check your connection, then try again."
                  endContent={<Button label="Try again" size="sm" onClick={retry} />}
                />
              )}

              {state === 'loading' && (
                <div aria-busy="true">
                  <Details value={() => <Skeleton width="60%" height={14} />} />
                </div>
              )}

              {state === 'normal' && order && (
                <VStack gap={6} hAlign="stretch">
                  {hasDeleteFailed && (
                    <Banner
                      role="alert"
                      status="error"
                      title="Order could not be deleted"
                      description="Nothing was changed. Choose Delete to try again."
                    />
                  )}
                  <Details
                    value={field =>
                      order[field] === null ? (
                        <Text color="secondary">Not given</Text>
                      ) : (
                        <Text style={WRAP}>{order[field]}</Text>
                      )
                    }
                  />
                </VStack>
              )}
            </LayoutContent>
          }
        />
      )}

      {state === 'empty' && (
        <EmptyState
          ref={notFoundRef}
          role="main"
          tabIndex={-1}
          headingLevel={1}
          title="Order not found"
          description="It may have been deleted, or the link may be wrong."
          actions={<Button label="See all orders" href="#" />}
        />
      )}

      {/* Taken off the page with the order, so that nothing holds the focus
          back from the "not found" message while the dialog fades out. */}
      {state === 'normal' && (
        <AlertDialog
          isOpen={isAsking}
          // Cancel and Escape must not hide a deletion that is already running.
          onOpenChange={isOpen => {
            if (!isDeletingNow.current) setAsking(isOpen);
          }}
          title={`Delete order ${ORDER_ID}?`}
          description="The order and its delivery details will be removed. You cannot undo this."
          actionLabel="Delete order"
          isActionLoading={isDeleting}
          onAction={confirmDelete}
        />
      )}
    </>
  );
}

export default function RecordDetail(props: RecordDetailProps) {
  return (
    <Theme theme={neutralTheme} mode="light">
      <LayerProvider>
        {/* Its own colours and alignment, so that the page stays readable where a
            new Vite project's index.css is kept, also in dark mode. */}
        <div
          style={
            {
              '--text-h': 'var(--color-text-primary)',
              background: 'var(--color-background-surface)',
              color: 'var(--color-text-primary)',
              textAlign: 'start',
              letterSpacing: 'normal',
              minHeight: '100dvh',
            } as CSSProperties
          }>
          <OrderPage {...props} />
        </div>
      </LayerProvider>
    </Theme>
  );
}
