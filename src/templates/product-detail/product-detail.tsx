/*
 * Product detail, based on the "product-detail" page template of Astryx 0.7.34
 * (https://github.com/meta/astryx), used under the license below.
 *
 * Use it as the whole page. A new Vite project imports the styles of its demo
 * page (index.css) in main.tsx, so remove that import.
 *
 * To sell your own thing, change these: loadSampleProduct (or pass the
 * loadProduct prop), addToSampleCart (or pass the addToCart prop), SAMPLE, the
 * three pictures (Art draws them: use img elements there) and their names in
 * VIEWS, the "#" link of "See all products", the locale and currency ('en-US' and
 * 'USD' in money), the most that can be chosen
 * (10, in most), and the line under LOAD ON OPEN, which you uncomment to load when
 * the page opens. The product is invented. The sample cart call keeps nothing and
 * refuses more than 5 at once, so the confirmation says "This is a demo, so
 * nothing was saved": take that out, where it is shown and where it is announced.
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

import {useEffect, useRef, useState, type CSSProperties} from 'react';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/fonts.css';
import '@astryxdesign/theme-neutral/theme.css';
import {AspectRatio} from '@astryxdesign/core/AspectRatio';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {Divider} from '@astryxdesign/core/Divider';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Grid} from '@astryxdesign/core/Grid';
import {useAnnounce} from '@astryxdesign/core/hooks';
import {HStack, Layout, LayoutContent, VStack} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {SelectableCard} from '@astryxdesign/core/SelectableCard';
import {SelectableCardGroup} from '@astryxdesign/core/SelectableCardGroup';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Theme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';

export type ProductDetailState = 'normal' | 'loading' | 'empty' | 'error' | 'added' | 'sold-out';

export interface ProductRecord {
  name: string;
  priceCents: number;
  wasCents?: number;
  rating: number;
  reviews: number;
  description: string;
  colours: {value: string; label: string; tint: string}[];
  /** How many are left. Nothing can be added at 0. */
  stock: number;
  details: {title: string; text: string}[];
}

export interface ProductDetailProps {
  /** Opens the page in this state. Leave it out to start with the sample product. */
  initialState?: ProductDetailState;
  /** Called when using the page changes its state. */
  onStateChange?: (state: ProductDetailState) => void;
  /** Called by "Try again". Resolve with null when there is no such product. */
  loadProduct?: () => Promise<ProductRecord | null>;
  /** Adds to the cart. Reject with a message to show why it did not. */
  addToCart?: (colour: string, quantity: number) => Promise<void>;
}

// Invented sample product.
const SAMPLE: ProductRecord = {
  name: 'Enamel mug',
  priceCents: 1200,
  wasCents: 1600,
  rating: 4.3,
  reviews: 128,
  description:
    'A steel mug under a tough enamel coat. It holds 350 ml, goes from the stove to the table and survives being dropped.',
  colours: [
    {value: 'sea', label: 'Sea', tint: 'blue'},
    {value: 'moss', label: 'Moss', tint: 'green'},
    {value: 'clay', label: 'Clay', tint: 'orange'},
  ],
  stock: 12,
  details: [
    {title: 'Materials', text: 'Steel with a lead-free enamel. A chip changes its looks, not its use.'},
    {title: 'Delivery and returns', text: 'Sent within two working days. Return it unused within 30 days.'},
    {title: 'Size', text: '9 cm high and 8.5 cm across. It weighs 180 g.'},
  ],
};

// Demo only: replace with your own call.
async function loadSampleProduct(): Promise<ProductRecord | null> {
  await new Promise(done => setTimeout(done, 900));
  return SAMPLE;
}

// Demo only: replace with your own call.
async function addToSampleCart(_colour: string, quantity: number) {
  await new Promise(done => setTimeout(done, 600));
  if (quantity > 5) throw new Error('You can add at most 5 at once.');
}

const money = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'});
const VIEWS = ['Side', 'From above', 'On a board'];

/** Line drawings of the things for sale, so that the page needs no image files. */
function Drawing({kind, color}: {kind: string; color: string}) {
  const paper = 'var(--color-background-surface, #fff)';
  switch (kind) {
    case 'above':
      return (
        <g fill="none" stroke={color}>
          <circle cx="46" cy="50" r="28" strokeWidth="7" />
          <circle cx="46" cy="50" r="19" fill={color} fillOpacity="0.25" strokeWidth="1.5" />
          <path d="M75 41q14 0 14 9t-14 9" strokeWidth="6" />
        </g>
      );
    case 'mug':
      return (
        <g fill={color}>
          <path d="M28 36h38v32q0 10-10 10H38q-10 0-10-10z" />
          <path d="M66 44h4q11 0 11 11t-11 11h-4v-6h4q5 0 5-5t-5-5h-4z" />
          <ellipse cx="47" cy="36" rx="19" ry="4" fill={paper} stroke={color} strokeWidth="2.5" />
          <path d="M40 28q-5-6 0-12M54 28q-5-6 0-12" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case 'board':
      return (
        <g transform="rotate(-18 50 50)">
          <path d="M14 34q0-6 6-6h50q6 0 6 6v8h10q7 0 7 8t-7 8H76v8q0 6-6 6H20q-6 0-6-6z" fill={color} />
          <circle cx="85" cy="50" r="3.5" fill={paper} />
          <rect x="20" y="34" width="50" height="32" rx="4" fill="none" stroke={paper} strokeWidth="2" />
          <path d="M26 43q12-4 20 0t18 0M26 52q14 4 22 0t16 0M30 59q10-3 18 0" fill="none" stroke={paper} strokeWidth="1.2" opacity="0.7" />
        </g>
      );
    default:
      return null;
  }
}

function Art({view, tint, label}: {view: number; tint: string; label: string}) {
  const color = `var(--color-data-categorical-${tint}, #0171E3)`;
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" role="img" aria-label={label} style={{display: 'block'}}>
      <rect width="100" height="100" fill={color} opacity="0.12" />
      {view === 0 && <Drawing kind="mug" color={color} />}
      {view === 1 && <Drawing kind="above" color={color} />}
      {view === 2 && (
        <>
          <g transform="translate(0 30) scale(1 0.7)">
            <Drawing kind="board" color={color} />
          </g>
          <g transform="translate(15 2) scale(0.66)">
            <Drawing kind="mug" color={color} />
          </g>
        </>
      )}
    </svg>
  );
}

// A long label takes more lines in its own button instead of being cut. A short
// one keeps the height the button has anyway.
const WHOLE: CSSProperties = {
  height: 'auto',
  minHeight: 24,
  whiteSpace: 'normal',
};

// A description or detail text keeps the line breaks it was loaded with.
const LINES: CSSProperties = {whiteSpace: 'pre-line'};

function ProductPage({
  initialState = 'normal',
  onStateChange,
  loadProduct = loadSampleProduct,
  addToCart = addToSampleCart,
}: ProductDetailProps) {
  const [load, setLoad] = useState<'ready' | 'loading' | 'error'>(
    initialState === 'loading' || initialState === 'error' ? initialState : 'ready',
  );
  const [product, setProduct] = useState<ProductRecord | null>(() =>
    initialState === 'empty' ? null : initialState === 'sold-out' ? {...SAMPLE, stock: 0} : SAMPLE,
  );
  const [view, setView] = useState(0);
  const [colour, setColour] = useState(SAMPLE.colours[0]?.value ?? '');
  const [quantity, setQuantity] = useState(1);
  const [isAdding, setAdding] = useState(false);
  const [added, setAdded] = useState(initialState === 'added' ? 1 : 0);
  const [refusal, setRefusal] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const isOnPage = useRef(true);
  const announce = useAnnounce();
  const isRetrying = useRef(false);

  const state: ProductDetailState =
    load !== 'ready' ? load : !product ? 'empty' : product.stock === 0 ? 'sold-out' : added ? 'added' : 'normal';

  useEffect(() => {
    isOnPage.current = true;
    return () => {
      isOnPage.current = false;
    };
  }, []);

  // Each state of a load has a heading of its own, so after "Try again" the
  // focus moves to the one that is shown.
  useEffect(() => {
    if (!isRetrying.current) return;
    heading.current?.focus();
    if (load !== 'loading') isRetrying.current = false;
  }, [load]);

  // LOAD ON OPEN: uncomment to open with the result of your own call.
  // useEffect(() => void reload(), []);

  const reported = useRef(state);
  useEffect(() => {
    if (state === reported.current) return;
    reported.current = state;
    onStateChange?.(state);
  }, [state, onStateChange]);

  async function reload() {
    setLoad('loading');
    try {
      const loaded = await loadProduct();
      if (!isOnPage.current) return;
      setProduct(loaded);
      if (loaded) setColour(loaded.colours[0]?.value ?? '');
      setLoad('ready');
    } catch {
      if (isOnPage.current) setLoad('error');
    }
  }

  async function add() {
    setAdding(true);
    setAdded(0);
    setRefusal('');
    try {
      await addToCart(colour, quantity);
      if (!isOnPage.current) return;
      setAdded(quantity);
      // Demo only: take out the second sentence once your cart keeps what is added.
      announce(`${quantity} added to the cart. This is a demo, so nothing was saved.`);
    } catch (error) {
      if (!isOnPage.current) return;
      setRefusal(error instanceof Error && error.message ? error.message : 'It was not added. Try again.');
    }
    setAdding(false);
  }

  function choose(change: () => void) {
    change();
    setAdded(0);
    setRefusal('');
  }

  // A thing sold in one form has no colours: its picture is then blue.
  const chosen = product?.colours.find(c => c.value === colour) ??
    product?.colours[0] ?? {value: '', label: '', tint: 'blue'};
  const most = Math.min(10, product?.stock ?? 0);

  return (
    <Layout
      height="auto"
      contentWidth={1100}
      content={
        <LayoutContent role="main" padding={6} isScrollable={false}>
          {state === 'loading' && (
            <Grid columns={{minWidth: 300, max: 2, repeat: 'fit'}} gap={6} aria-busy="true">
              <AspectRatio ratio={1}>
                <Skeleton height="100%" />
              </AspectRatio>
              <VStack gap={3} hAlign="stretch">
                <Heading level={1} ref={heading} tabIndex={-1}>
                  Loading product
                </Heading>
                <Skeleton height={24} width="40%" index={1} />
                <Skeleton height={80} index={2} />
                <Skeleton height={40} index={3} />
              </VStack>
            </Grid>
          )}
          {(state === 'error' || state === 'empty') && (
            <VStack gap={4} hAlign="stretch">
              <Heading level={1} ref={heading} tabIndex={-1}>
                Product
              </Heading>
              {state === 'error' ? (
                <Banner
                  role="alert"
                  status="error"
                  title="The product could not be loaded"
                  description="Check your connection, then try again."
                  endContent={
                    <Button
                      label="Try again"
                      size="sm"
                      onClick={() => {
                        isRetrying.current = true;
                        void reload();
                      }}
                    />
                  }
                />
              ) : (
                <EmptyState
                  headingLevel={2}
                  title="This product is not here"
                  description="It may have been removed, or the link is wrong."
                  actions={<Button label="See all products" href="#" />}
                />
              )}
            </VStack>
          )}
          {product && load === 'ready' && (
            <Grid columns={{minWidth: 300, max: 2, repeat: 'fit'}} gap={6} align="start">
              <VStack gap={3} hAlign="stretch">
                <Card padding={0}>
                  <AspectRatio ratio={1}>
                    <Art view={view} tint={chosen.tint} label={[product.name, chosen.label, VIEWS[view]].filter(Boolean).join(', ')} />
                  </AspectRatio>
                </Card>
                <SelectableCardGroup
                  label="Picture shown"
                  isLabelHidden
                  value={String(view)}
                  onChange={value => setView(Number(value))}>
                  <Grid columns={3} gap={2} width="100%">
                    {VIEWS.map((name, index) => (
                      <SelectableCard
                        key={name}
                        value={String(index)}
                        label={`Show picture: ${name}`}
                        renderIndicator={() => null}
                        padding={0}>
                        <AspectRatio ratio={1}>
                          <Art view={index} tint={chosen.tint} label={name} />
                        </AspectRatio>
                      </SelectableCard>
                    ))}
                  </Grid>
                </SelectableCardGroup>
              </VStack>

              <VStack gap={4} hAlign="stretch">
                <VStack gap={2}>
                  <Heading level={1} ref={heading} tabIndex={-1}>
                    {product.name}
                  </Heading>
                  <Text color="secondary">
                    {product.reviews
                      ? `Rated ${product.rating} out of 5 by ${product.reviews} ${product.reviews === 1 ? 'buyer' : 'buyers'}`
                      : 'Not rated yet'}
                  </Text>
                  <HStack gap={2} vAlign="center" wrap="wrap">
                    <Text type="large" weight="bold">
                      {money.format(product.priceCents / 100)}
                    </Text>
                    {!!product.wasCents && (
                      <>
                        <Text color="secondary" hasStrikethrough>
                          {money.format(product.wasCents / 100)}
                        </Text>
                        <Badge variant="error" label="Sale" />
                      </>
                    )}
                    {product.stock === 0 && <Badge label="Sold out" />}
                  </HStack>
                </VStack>
                <Text style={LINES}>{product.description}</Text>
                {/* Held while adding, so that the confirmation names what was added. */}
                {product.colours.length > 0 && (
                  <SegmentedControl
                    label="Colour"
                    isDisabled={isAdding}
                    value={colour}
                    onChange={value => choose(() => setColour(value))}
                    style={{flexWrap: 'wrap', height: 'auto', maxWidth: '100%'}}>
                    {product.colours.map(c => (
                      <SegmentedControlItem key={c.value} value={c.value} label={c.label} style={WHOLE} />
                    ))}
                  </SegmentedControl>
                )}
                {product.stock > 0 && (
                  <HStack gap={3} vAlign="center">
                    <Text type="label">Quantity</Text>
                    <Button
                      label="One fewer"
                      isDisabled={quantity <= 1 || isAdding}
                      onClick={() => choose(() => setQuantity(quantity - 1))}>
                      −
                    </Button>
                    <Text role="status" hasTabularNumbers>
                      {quantity}
                    </Text>
                    <Button
                      label="One more"
                      isDisabled={quantity >= most || isAdding}
                      onClick={() => choose(() => setQuantity(quantity + 1))}>
                      +
                    </Button>
                  </HStack>
                )}
                {refusal && <Banner role="alert" status="error" title={refusal} />}
                {added > 0 && (
                  <Banner
                    status="success"
                    title={`Added ${added} × ${product.name}${chosen.label && ` (${chosen.label})`} to the cart`}
                    // Demo only: take this out once your cart keeps what is added.
                    description="This is a demo, so nothing was saved."
                  />
                )}
                <Button
                  label={product.stock === 0 ? 'Sold out' : 'Add to cart'}
                  variant="primary"
                  size="lg"
                  isDisabled={product.stock === 0}
                  isLoading={isAdding}
                  onClick={() => void add()}
                />
                <VStack gap={2} hAlign="stretch">
                  {product.details.map((detail, index) => (
                    <VStack key={index} gap={2} hAlign="stretch">
                      <Divider />
                      <Collapsible
                        defaultIsOpen={index === 0}
                        trigger={
                          <Heading level={3} accessibilityLevel={2} style={{minWidth: 0, overflowWrap: 'anywhere'}}>
                            {detail.title}
                          </Heading>
                        }>
                        <Text style={LINES}>{detail.text}</Text>
                      </Collapsible>
                    </VStack>
                  ))}
                </VStack>
              </VStack>
            </Grid>
          )}
        </LayoutContent>
      }
    />
  );
}

export default function ProductDetail(props: ProductDetailProps) {
  return (
    <Theme theme={neutralTheme} mode="light">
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
            overflowWrap: 'anywhere',
            minHeight: '100dvh',
          } as CSSProperties
        }>
          <ProductPage {...props} />
      </div>
    </Theme>
  );
}
