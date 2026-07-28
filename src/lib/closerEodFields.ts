// Metric columns on the CloserReports sheet, in display order.
export const CLOSER_EOD_FIELDS: [key: string, label: string][] = [
  // Calls
  ["meetings_scheduled", "Meetings scheduled"],
  ["meetings_held", "Meetings held (shows)"],
  ["no_shows", "No-shows / rescheduled"],
  // Qualification
  ["qualified_calls", "Calls qualified"],
  // Offer & close
  ["offers_made", "Offers made"],
  ["deals_closed", "Deals closed"],
  ["cash_collected", "Cash collected ($)"],
  ["cash_collected_installments", "Cash collected — installments ($)"],
  ["upsell_cash_collected", "Upsell cash collected ($)"],
];

export const CLOSER_EOD_SECTIONS: { title: string; keys: string[] }[] = [
  {
    title: "Calls",
    keys: ["meetings_scheduled", "meetings_held", "no_shows"],
  },
  {
    title: "Qualification",
    keys: ["qualified_calls"],
  },
  {
    title: "Offer & Close",
    keys: [
      "offers_made",
      "deals_closed",
      "cash_collected",
      "cash_collected_installments",
      "upsell_cash_collected",
    ],
  },
];

export const emptyCloserMetrics = (): Record<string, number> =>
  Object.fromEntries(CLOSER_EOD_FIELDS.map(([key]) => [key, 0]));

// One row per closer per day, keyed by (closer_name, report_date).
export type CloserEodReport = Record<string, number> & {
  closer_name: string;
  report_date: string;
  hours_worked: number;
  notes: string | null;
  objections_heard: string | null;
};
