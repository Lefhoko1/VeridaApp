import { pageButtons, paginate } from './pagination';

describe('paginate', () => {
  it('describes the first page', () => {
    expect(paginate(248, 1, 10)).toEqual({ page: 1, pageCount: 25, from: 1, to: 10, total: 248 });
  });

  it('ends the last page at the last item', () => {
    expect(paginate(248, 25, 10)).toEqual({ page: 25, pageCount: 25, from: 241, to: 248, total: 248 });
  });

  it('keeps a page beyond the end within range, as after a narrower search', () => {
    expect(paginate(12, 9, 10).page).toBe(2);
  });

  it('shows one empty page for an empty list', () => {
    expect(paginate(0, 1, 10)).toEqual({ page: 1, pageCount: 1, from: 0, to: 0, total: 0 });
  });
});

describe('pageButtons', () => {
  it('lists every page when there are few', () => {
    expect(pageButtons(1, 3)).toEqual([1, 2, 3]);
  });

  it('shows the start and the last page, as in the design', () => {
    expect(pageButtons(1, 25)).toEqual([1, 2, 3, 'gap', 25]);
  });

  it('shows the neighbours of a page in the middle', () => {
    expect(pageButtons(12, 25)).toEqual([1, 'gap', 11, 12, 13, 'gap', 25]);
  });

  it('shows the end without a gap near the last page', () => {
    expect(pageButtons(25, 25)).toEqual([1, 'gap', 23, 24, 25]);
  });
});
