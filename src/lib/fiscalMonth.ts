export const FISCAL_MONTH_ORDER = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'];

export const sortByFiscalMonth = <T extends { month_name: string }>(data: T[]): T[] =>
  [...data].sort((a, b) =>
    FISCAL_MONTH_ORDER.indexOf(a.month_name) - FISCAL_MONTH_ORDER.indexOf(b.month_name)
  );

export const getFiscalMonthIndex = (month: string): number =>
  FISCAL_MONTH_ORDER.indexOf(month);
