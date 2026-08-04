// Metric columns on the ClientReports sheet, in display order.
export const CLIENT_EOD_FIELDS: [key: string, label: string][] = [
  // Leads
  ["new_leads_assigned", "Ad leads assigned"],
  ["leads_contacted", "Leads contacted"],
  ["leads_reached", "Leads reached (spoke with)"],
  // Booking
  ["quotes_booked", "Quotes booked"],
  ["quotes_held", "Quotes held (ran)"],
  ["no_shows", "No-shows / cancelled"],
  // Close
  ["deals_closed", "Deals closed"],
  ["revenue_closed", "Revenue closed ($)"],
];

export const CLIENT_EOD_SECTIONS: { title: string; keys: string[] }[] = [
  {
    title: "Leads",
    keys: ["new_leads_assigned", "leads_contacted", "leads_reached"],
  },
  {
    title: "Booking",
    keys: ["quotes_booked", "quotes_held", "no_shows"],
  },
  {
    title: "Close",
    keys: ["deals_closed", "revenue_closed"],
  },
];

export const emptyClientMetrics = (): Record<string, number> =>
  Object.fromEntries(CLIENT_EOD_FIELDS.map(([key]) => [key, 0]));

// One row per client per day, keyed by (client_name, report_date).
export type ClientEodReport = Record<string, number> & {
  client_name: string;
  setter_name: string;
  report_date: string;
  hours_worked: number;
  notes: string | null;
  objections_heard: string | null;
};
