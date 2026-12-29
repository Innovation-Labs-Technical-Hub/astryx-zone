import {describe} from 'vitest';
import {testTemplateSource} from '../../test/template-source';

describe('the Product detail file people copy', () => {
  testTemplateSource('product-detail', ['loadSampleProduct', 'loadProduct', 'addToSampleCart', 'addToCart', 'SAMPLE', 'Art', 'VIEWS', 'en-US', 'See all products', 'USD', 'most', 'This is a demo, so', 'LOAD ON OPEN']);
});
