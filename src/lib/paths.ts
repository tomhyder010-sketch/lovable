// The analytics dashboard sits on an unguessable path with no links pointing
// to it from the setter/closer-facing forms — the only "auth" is that Tom
// keeps this URL to himself. Both Setter Analytics and Closer Analytics live
// under this same path (see main.tsx routes).
export const DASHBOARD_PATH = "/hq-ss-2417";

// Public, unauthenticated entry form for closers (mirrors "/" for setters).
export const CLOSER_FORM_PATH = "/closer";

// Public, unauthenticated entry form for home-improvement client EOD
// reports (mirrors "/" for setters and "/closer" for closers).
export const CLIENT_FORM_PATH = "/client-eod";
