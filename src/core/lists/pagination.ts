import { useState } from 'react';

export const PAGE_SIZES = [10, 25, 50] as const;

export type PageWindow = {
  // The page shown, from 1, kept within the pages that exist.
  page: number;
  pageCount: number;
  // First and last item shown, counted from 1, or 0 and 0 when there is nothing.
  from: number;
  to: number;
  total: number;
};

export function paginate(total: number, page: number, pageSize: number): PageWindow {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), pageCount);
  const from = total === 0 ? 0 : (current - 1) * pageSize + 1;
  return { page: current, pageCount, from, to: Math.min(total, current * pageSize), total };
}

// The page buttons to show: always the first and last, the pages either side of the current one,
// and a gap ('gap') wherever pages are skipped.
export function pageButtons(page: number, pageCount: number): (number | 'gap')[] {
  const shown = new Set([1, pageCount, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pageCount));
  // Near either end, show three in a row rather than a gap of one page.
  if (page <= 3) [2, 3].forEach((n) => n <= pageCount && shown.add(n));
  if (page >= pageCount - 2) [pageCount - 1, pageCount - 2].forEach((n) => n >= 1 && shown.add(n));
  const sorted = [...shown].sort((a, b) => a - b);
  const result: (number | 'gap')[] = [];
  sorted.forEach((n, index) => {
    const previous = sorted[index - 1];
    if (previous !== undefined && n - previous > 1) result.push('gap');
    result.push(n);
  });
  return result;
}

// One page of a list that is already loaded. Changing `resetKey`, such as the search and filters,
// goes back to the first page.
export function usePagination<T>(items: T[], resetKey: string, initialSize: number = PAGE_SIZES[0]) {
  const [pageSize, setSize] = useState(initialSize);
  const [state, setState] = useState({ key: resetKey, page: 1 });
  const requested = state.key === resetKey ? state.page : 1;
  const window = paginate(items.length, requested, pageSize);
  return {
    ...window,
    pageSize,
    items: items.slice(window.from === 0 ? 0 : window.from - 1, window.to),
    setPage: (page: number) => setState({ key: resetKey, page }),
    setPageSize: (size: number) => {
      setSize(size);
      setState({ key: resetKey, page: 1 });
    },
  };
}

export type Pager = Omit<ReturnType<typeof usePagination>, 'items'>;
