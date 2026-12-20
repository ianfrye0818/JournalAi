import { fitWithin } from '@/lib/photos/resize';

it('fits the longest side, keeps proportions, and never enlarges', () => {
  expect(fitWithin(4032, 3024)).toEqual({ width: 2048, height: 1536 });
  expect(fitWithin(3024, 4032)).toEqual({ width: 1536, height: 2048 });
  expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  expect(fitWithin(10_000, 1)).toEqual({ width: 2048, height: 1 });
});
