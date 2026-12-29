/*
 * Product gallery, based on the "product-gallery" page template of Astryx 0.7.34
 * (https://github.com/meta/astryx), used under the license below.
 *
 * Use it as the whole page. A new Vite project imports the styles of its demo
 * page (index.css) in main.tsx, so remove that import.
 *
 * To sell your own things, change these: loadSampleProducts (or pass the
 * loadProducts prop), SAMPLE_PRODUCTS (shown until you load your own), CATEGORIES,
 * the heading and the line under it, the pictures (Art draws each thing in place
 * of a photo: use an img there), the two places marked "Demo only" in add, the
 * locale and currency ('en-US' and 'USD' in money), the search "anchor chain" (in
 * the box when the page is opened in the state No match), and the line under
 * LOAD ON OPEN, which you uncomment to load when the page opens. The products are
 * invented.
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
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Grid} from '@astryxdesign/core/Grid';
import {useAnnounce} from '@astryxdesign/core/hooks';
import {HStack, Layout, LayoutContent, VStack} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Theme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';

export type ProductGalleryState = 'normal' | 'loading' | 'empty' | 'no-match' | 'error';

export interface Product {
  id: string;
  name: string;
  description: string;
  category: string;
  priceCents: number;
  /** Which drawing and colour stand for the photo. */
  art: 'lamp' | 'mug' | 'rope' | 'lantern' | 'board' | 'tote';
}

export interface ProductGalleryProps {
  /** Opens the page in this state. Leave it out to start with the sample products. */
  initialState?: ProductGalleryState;
  /** Called when using the page changes its state. */
  onStateChange?: (state: ProductGalleryState) => void;
  /** Called by "Try again". Reject when the products cannot be loaded. */
  loadProducts?: () => Promise<Product[]>;
}

const CATEGORIES = ['All', 'Lighting', 'Kitchen', 'Deck'];

const SORTS = [
  {value: 'featured', label: 'Featured'},
  {value: 'low', label: 'Price, low to high'},
  {value: 'high', label: 'Price, high to low'},
  {value: 'name', label: 'Name'},
];

// Invented sample products.
const SAMPLE_PRODUCTS: Product[] = [
  {id: 'lamp', name: 'Brass deck lamp', description: 'A warm light for late evenings on the water.', category: 'Lighting', priceCents: 6400, art: 'lamp'},
  {id: 'mug', name: 'Enamel mug', description: 'Holds 350 ml and survives being dropped.', category: 'Kitchen', priceCents: 1200, art: 'mug'},
  {id: 'rope', name: 'Cotton rope, 10 m', description: 'Soft in the hand, firm in a knot.', category: 'Deck', priceCents: 1850, art: 'rope'},
  {id: 'lantern', name: 'Paper lantern', description: 'Folds flat and lights a whole table.', category: 'Lighting', priceCents: 900, art: 'lantern'},
  {id: 'board', name: 'Oak serving board', description: 'Oiled by hand, with a groove for crumbs.', category: 'Kitchen', priceCents: 4200, art: 'board'},
  {id: 'bag', name: 'Canvas tote', description: 'Waxed canvas that shrugs off a shower.', category: 'Deck', priceCents: 3500, art: 'tote'},
];

// Demo only: replace with your own call. Throw when the products cannot be loaded.
async function loadSampleProducts() {
  await new Promise(done => setTimeout(done, 900));
  return SAMPLE_PRODUCTS;
}

const money = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'});

const TINTS = {lamp: 'orange', mug: 'blue', rope: 'green', lantern: 'red', board: 'orange', tote: 'teal'};

/** Line drawings of the things for sale, so that the page needs no image files. */
function Drawing({kind, color}: {kind: string; color: string}) {
  const paper = 'var(--color-background-surface, #fff)';
  switch (kind) {
    case 'lamp':
      return (
        <g fill={color}>
          <circle cx="50" cy="17" r="7" fill="none" stroke={color} strokeWidth="3" />
          <path d="M32 33l8-10h20l8 10z" />
          <rect x="36" y="35" width="28" height="30" fill={color} opacity="0.22" />
          <path d="M50 42c8 9 6 17 0 17s-8-8 0-17z" />
          <g stroke={color} strokeWidth="2.5">
            <path d="M37 34v32M63 34v32M36 50h6M58 50h6" />
          </g>
          <path d="M31 66h38l4 12H27z" />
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
    case 'rope':
      return (
        <g fill="none" stroke={color} strokeLinecap="round">
          {[30, 22, 14].map(rx => (
            <g key={rx}>
              <ellipse cx="48" cy="50" rx={rx} ry={rx * 0.82} strokeWidth="7" />
              <ellipse cx="48" cy="50" rx={rx} ry={rx * 0.82} strokeWidth="7" stroke={paper} opacity="0.35" strokeDasharray="1.5 5" />
            </g>
          ))}
          <path d="M75 61q8 8 6 18" strokeWidth="7" />
          <path d="M81 80l-4 8M81 80v9M81 80l5 7" strokeWidth="2" />
        </g>
      );
    case 'lantern':
      return (
        <g stroke={color} fill="none" strokeWidth="2.5">
          <path d="M50 8v16" />
          <ellipse cx="50" cy="51" rx="28" ry="25" fill={color} fillOpacity="0.25" />
          <ellipse cx="50" cy="51" rx="13" ry="25" />
          <path d="M50 26v50M25 40h50M22 51h56M25 62h50" />
          <path d="M39 23h22v5H39zM39 74h22v5H39z" fill={color} />
          <path d="M50 79v9" />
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
      return (
        <g fill={color}>
          <path d="M37 42V30q0-14 13-14t13 14v12h-5V31q0-10-8-10t-8 10v11z" />
          <path d="M25 40h50l5 42H20z" />
          <path d="M26 47h48" stroke={paper} strokeWidth="1.5" strokeDasharray="3 3" />
          <rect x="41" y="56" width="18" height="13" rx="2" fill={paper} opacity="0.85" />
        </g>
      );
  }
}

function Art({art, label}: {art: Product['art']; label: string}) {
  const color = `var(--color-data-categorical-${TINTS[art]}, #0171E3)`;
  return (
    <svg
      viewBox="0 0 100 100"
      width="100%"
      height="100%"
      role="img"
      aria-label={label}
      preserveAspectRatio="xMidYMid slice"
      style={{display: 'block'}}>
      <rect width="100" height="100" fill={color} opacity="0.12" />
      <Drawing kind={art} color={color} />
    </svg>
  );
}

function ProductCard({product, inCart, onAdd}: {product: Product; inCart: number; onAdd: () => void}) {
  return (
    <VStack gap={3} hAlign="stretch">
      <Card padding={0}>
        <AspectRatio ratio={1}>
          <Art art={product.art} label={product.name} />
        </AspectRatio>
      </Card>
      <VStack gap={1} hAlign="stretch">
        <HStack gap={2} vAlign="center" wrap="wrap">
          <Heading level={2} style={{minWidth: 0, overflowWrap: 'anywhere'}}>
            {product.name}
          </Heading>
          {inCart > 0 && <Badge variant="success" label={`${inCart} in cart`} />}
        </HStack>
        <Text color="secondary" maxLines={2}>
          {product.description}
        </Text>
        <HStack hAlign="between" vAlign="center">
          <Text type="large" weight="bold">
            {money.format(product.priceCents / 100)}
          </Text>
          <Button label={`Add ${product.name} to cart`} onClick={onAdd}>
            Add to cart
          </Button>
        </HStack>
      </VStack>
    </VStack>
  );
}

// A long label takes more lines in its own button instead of being cut. A short
// one keeps the height the button has anyway.
const WHOLE: CSSProperties = {
  height: 'auto',
  minHeight: 24,
  whiteSpace: 'normal',
};

const COLUMNS = {minWidth: 260, max: 3, repeat: 'fill'} as const;

function GalleryPage({
  initialState = 'normal',
  onStateChange,
  loadProducts = loadSampleProducts,
}: ProductGalleryProps) {
  const [load, setLoad] = useState<'ready' | 'loading' | 'error'>(
    initialState === 'loading' || initialState === 'error' ? initialState : 'ready',
  );
  const [products, setProducts] = useState(initialState === 'empty' ? [] : SAMPLE_PRODUCTS);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState(initialState === 'no-match' ? 'anchor chain' : '');
  const [sort, setSort] = useState('featured');
  const [cart, setCart] = useState<Record<string, number>>({});
  const heading = useRef<HTMLHeadingElement>(null);
  const isOnPage = useRef(true);
  const announce = useAnnounce();

  const wanted = search.trim().toLowerCase();
  const shown = products
    .filter(p => category === 'All' || p.category === category)
    .filter(p => `${p.name} ${p.description}`.toLowerCase().includes(wanted));
  if (sort === 'low') shown.sort((a, b) => a.priceCents - b.priceCents);
  if (sort === 'high') shown.sort((a, b) => b.priceCents - a.priceCents);
  if (sort === 'name') shown.sort((a, b) => a.name.localeCompare(b.name));

  const state: ProductGalleryState =
    load !== 'ready' ? load : !products.length ? 'empty' : !shown.length ? 'no-match' : 'normal';
  const inCart = Object.values(cart).reduce((sum, n) => sum + n, 0);

  useEffect(() => {
    isOnPage.current = true;
    return () => {
      isOnPage.current = false;
    };
  }, []);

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
      const loaded = await loadProducts();
      if (!isOnPage.current) return;
      setProducts(loaded);
      setLoad('ready');
      announce(`${loaded.length} ${loaded.length === 1 ? 'product' : 'products'} loaded`);
    } catch {
      if (isOnPage.current) setLoad('error');
    }
  }

  function add(product: Product) {
    // Demo only: add to your own cart here.
    setCart(current => ({...current, [product.id]: (current[product.id] ?? 0) + 1}));
    // Demo only: replace with what your cart says back.
    announce(`${product.name} added to the cart`);
  }

  const isUsable = state === 'normal' || state === 'no-match';

  return (
    <Layout
      height="auto"
      contentWidth={1200}
      content={
        <LayoutContent role="main" padding={6} isScrollable={false}>
          <VStack gap={6} hAlign="stretch">
            <HStack hAlign="between" vAlign="start" gap={4} wrap="wrap">
              <VStack gap={1}>
                <Heading level={1} ref={heading} tabIndex={-1}>
                  Small things for life by the water
                </Heading>
                <Text color="secondary">Harbour Supplies, made to be used every day.</Text>
              </VStack>
              <Badge variant={inCart ? 'success' : 'neutral'} label={`Cart: ${inCart}`} />
            </HStack>

            {isUsable && (
              <HStack gap={3} vAlign="end" wrap="wrap">
                <SegmentedControl
                  label="Category"
                  value={category}
                  onChange={setCategory}
                  style={{flexWrap: 'wrap', height: 'auto', maxWidth: '100%'}}>
                  {CATEGORIES.map(c => (
                    <SegmentedControlItem key={c} value={c} label={c} style={WHOLE} />
                  ))}
                </SegmentedControl>
                <TextInput
                  label="Search products"
                  isLabelHidden
                  placeholder="Search products"
                  startIcon="search"
                  hasClear
                  value={search}
                  onChange={setSearch}
                />
                <Selector label="Sort by" isLabelHidden options={SORTS} value={sort} onChange={setSort} />
                <Text role="status" color="secondary">
                  {shown.length} of {products.length}
                </Text>
              </HStack>
            )}

            {state === 'error' && (
              <Banner
                role="alert"
                status="error"
                title="The products could not be loaded"
                description="Check your connection, then try again."
                endContent={
                  <Button
                    label="Try again"
                    size="sm"
                    onClick={() => {
                      heading.current?.focus();
                      void reload();
                    }}
                  />
                }
              />
            )}
            {state === 'loading' && (
              <Grid columns={COLUMNS} gap={6} aria-busy="true">
                {[0, 1, 2, 3, 4, 5].map(i => (
                  <VStack key={i} gap={2} hAlign="stretch">
                    <AspectRatio ratio={1}>
                      <Skeleton height="100%" index={i} />
                    </AspectRatio>
                    <Skeleton height={20} width="70%" index={i} />
                    <Skeleton height={14} index={i} />
                  </VStack>
                ))}
              </Grid>
            )}
            {state === 'empty' && (
              <EmptyState
                headingLevel={2}
                title="Nothing for sale yet"
                description="Products appear here when the shop adds them."
              />
            )}
            {state === 'no-match' && (
              <EmptyState
                headingLevel={2}
                title="No products match"
                description="Try another word or category."
                actions={
                  <Button
                    label="Show all products"
                    onClick={() => {
                      heading.current?.focus();
                      setSearch('');
                      setCategory('All');
                    }}
                  />
                }
              />
            )}
            {state === 'normal' && (
              <Grid columns={COLUMNS} gap={6}>
                {shown.map(product => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    inCart={cart[product.id] ?? 0}
                    onAdd={() => add(product)}
                  />
                ))}
              </Grid>
            )}
          </VStack>
        </LayoutContent>
      }
    />
  );
}

export default function ProductGallery(props: ProductGalleryProps) {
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
          <GalleryPage {...props} />
      </div>
    </Theme>
  );
}
