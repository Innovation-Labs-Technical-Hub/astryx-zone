import {describe} from 'vitest';
import {testTemplateSource} from '../../test/template-source';

describe('the Product gallery file people copy', () => {
  testTemplateSource('product-gallery', ['loadSampleProducts', 'loadProducts', 'SAMPLE_PRODUCTS', 'anchor chain', 'en-US', 'CATEGORIES', 'Art', 'Demo only', 'USD', 'LOAD ON OPEN']);
});
