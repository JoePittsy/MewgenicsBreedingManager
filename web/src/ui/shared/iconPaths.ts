/** Line drawings on a 24 by 24 grid. */
export const ICON_PATHS = {
  pin: 'M12 17v5M8 3h8l-1 7 3 4v3H6v-3l3-4z',
  star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z',
  ban: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM5.6 5.6l12.8 12.8',
  heart: 'M12 20.5S3.5 15.5 3.5 9A4.6 4.6 0 0 1 12 6.6 4.6 4.6 0 0 1 20.5 9c0 6.5-8.5 11.5-8.5 11.5z',
  cross: 'M6 6l12 12M18 6L6 18',
  male: 'M10 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM14.5 10.5L21 4M15 4h6v6',
  female: 'M12 14a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11zM12 14v8M8.5 18.5h7',
  unknown: 'M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 18v.01',
  copy: 'M9 9h11v12H9zM5 15H4V3h11v2',
  check: 'M4 12.5l5.5 5.5L20 6.5',
  folder: 'M3 6h6l2 2.5h10V19H3z',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L21 21',
  columns: 'M4 4h16v16H4zM9.5 4v16M15 4v16',
  data: 'M12 3v12M7.5 10.5L12 15l4.5-4.5M4 17v4h16v-4',
} as const;

export type IconName = keyof typeof ICON_PATHS;
