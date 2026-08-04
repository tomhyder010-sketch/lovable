/**
 * Setter + Closer EOD backend — lives inside the Google Sheet.
 *
 * Setup (once):
 *   1. Create a blank Google Sheet (sheets.new)
 *   2. Extensions → Apps Script, delete any code there, paste this file
 *   3. Deploy → New deployment → type "Web app"
 *        Execute as: Me
 *        Who has access: Anyone
 *   4. Copy the Web app URL (ends in /exec) — that's the backend URL.
 *
 * The script creates six tabs automatically:
 *   Reports       — one row per setter per day (re-submits update the row)
 *   Setters       — type your setters' names in column A (below the header)
 *   CloserReports — one row per closer per day (re-submits update the row)
 *   Closers       — type your closers' names in column A (below the header)
 *   ClientReports — one row per client per day (re-submits update the row)
 *   Clients       — names added via the dashboard "+ Add Client" button
 *                   (or type directly in column A, below the header)
 */

var METRIC_KEYS = [
  "dials_made", "pickups", "meetings_proposed", "meetings_booked_dials",
  "email_responses", "email_meetings_proposed", "meetings_booked_email",
  "li_connection_requests", "li_accepts", "li_dms_sent", "li_replies",
  "li_positive_replies", "meetings_booked_linkedin",
  "hiring_messages_sent", "hiring_links_sent", "hiring_applications",
  "misc_messages_sent", "misc_dials_made", "misc_meetings_proposed",
  "misc_meetings_booked"
];

var HEADERS = ["report_date", "setter_name", "hours_worked"]
  .concat(METRIC_KEYS)
  .concat(["notes", "objections_heard", "submitted_at"]);

var CLOSER_METRIC_KEYS = [
  "meetings_scheduled", "meetings_held", "no_shows", "qualified_calls",
  "offers_made", "deals_closed", "cash_collected",
  "cash_collected_installments", "upsell_cash_collected"
];

var CLOSER_HEADERS = ["report_date", "closer_name", "hours_worked"]
  .concat(CLOSER_METRIC_KEYS)
  .concat(["notes", "objections_heard", "submitted_at"]);

var CLIENT_METRIC_KEYS = [
  "new_leads_assigned", "leads_contacted", "leads_reached",
  "quotes_booked", "quotes_held", "no_shows",
  "deals_closed", "revenue_closed"
];

var CLIENT_HEADERS = ["report_date", "client_name", "setter_name", "hours_worked"]
  .concat(CLIENT_METRIC_KEYS)
  .concat(["notes", "objections_heard", "submitted_at"]);

// Discord channel webhook — posts a summary embed each time a setter or
// closer submits (or re-submits) an EOD report. Paste your own channel's
// webhook URL here.
var DISCORD_WEBHOOK_URL =
  "https://discord.com/api/webhooks/1530148121265438791/jcQWoqpWRIO4PP_0_35Ni4tWzyu5tr0vpAoZLZzCOR-qInE7p3X-zKiVdVIk0fqxZovc";

function num_(v) {
  return Number(v) || 0;
}

function pct_(num, den) {
  return den > 0 ? ((num / den) * 100).toFixed(1) + "%" : "—";
}

// Never lets a Discord failure affect the actual report save — errors here
// are swallowed (logged only) rather than thrown.
function postEodToDiscord_(body, isUpdate) {
  if (!DISCORD_WEBHOOK_URL) return;
  try {
    var totalBooked =
      num_(body.meetings_booked_dials) +
      num_(body.meetings_booked_email) +
      num_(body.meetings_booked_linkedin) +
      num_(body.misc_meetings_booked);

    var fields = [
      {
        name: "📞 Dials",
        value:
          num_(body.dials_made) + " made · " + num_(body.pickups) + " answered · " +
          num_(body.meetings_proposed) + " proposed · **" + num_(body.meetings_booked_dials) + " booked**",
      },
      {
        name: "✉️ Cold Email",
        value:
          num_(body.email_responses) + " responses · " + num_(body.email_meetings_proposed) +
          " proposed · **" + num_(body.meetings_booked_email) + " booked**",
      },
      {
        name: "🔗 LinkedIn",
        value:
          num_(body.li_connection_requests) + " requests · " + num_(body.li_accepts) + " accepts · " +
          num_(body.li_dms_sent) + " DMs · " + num_(body.li_replies) + " replies (" +
          num_(body.li_positive_replies) + " positive) · **" + num_(body.meetings_booked_linkedin) + " booked**",
      },
      {
        name: "🎯 Sales Rep Hiring",
        value:
          num_(body.hiring_messages_sent) + " messages · " + num_(body.hiring_links_sent) +
          " links sent · " + num_(body.hiring_applications) + " applications",
      },
    ];

    var miscTotal =
      num_(body.misc_messages_sent) + num_(body.misc_dials_made) +
      num_(body.misc_meetings_proposed) + num_(body.misc_meetings_booked);
    if (miscTotal > 0) {
      fields.push({
        name: "📌 Miscellaneous",
        value:
          num_(body.misc_messages_sent) + " messages · " + num_(body.misc_dials_made) + " dials · " +
          num_(body.misc_meetings_proposed) + " proposed · **" + num_(body.misc_meetings_booked) + " booked**",
      });
    }
    if (body.objections_heard) {
      fields.push({ name: "❗ Objections heard", value: String(body.objections_heard).slice(0, 1024) });
    }
    if (body.notes) {
      fields.push({ name: "📝 Notes", value: String(body.notes).slice(0, 1024) });
    }

    var embed = {
      title: (isUpdate ? "🔄 EOD Report Updated — " : "📋 EOD Report — ") + body.setter_name,
      description:
        body.report_date + "  ·  " + num_(body.hours_worked) + "h worked  ·  🎉 **" +
        totalBooked + " total meetings booked**",
      color: 0x3c83f6,
      fields: fields,
      timestamp: new Date().toISOString(),
    };

    UrlFetchApp.fetch(DISCORD_WEBHOOK_URL, {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({ embeds: [embed] }),
      muteHttpExceptions: true,
    });
  } catch (err) {
    console.error("Discord post failed: " + err);
  }
}

function postCloserEodToDiscord_(body, isUpdate) {
  if (!DISCORD_WEBHOOK_URL) return;
  try {
    var showRate = pct_(num_(body.meetings_held), num_(body.meetings_scheduled));
    var qualRate = pct_(num_(body.qualified_calls), num_(body.meetings_held));
    var closeRate = pct_(num_(body.deals_closed), num_(body.offers_made));
    var totalCash =
      num_(body.cash_collected) +
      num_(body.cash_collected_installments) +
      num_(body.upsell_cash_collected);

    var fields = [
      {
        name: "📅 Calls",
        value:
          num_(body.meetings_scheduled) + " scheduled · " + num_(body.meetings_held) +
          " held (" + showRate + " show rate) · " + num_(body.no_shows) + " no-shows",
      },
      {
        name: "✅ Qualification",
        value:
          num_(body.qualified_calls) + " qualified (" + qualRate + " of held)",
      },
      {
        name: "💰 Offer & Close",
        value:
          num_(body.offers_made) + " offers · **" + num_(body.deals_closed) + " closed** (" +
          closeRate + " close rate) · $" + totalCash.toLocaleString() + " total collected",
      },
      {
        name: "💵 Cash breakdown",
        value:
          "$" + num_(body.cash_collected).toLocaleString() + " upfront · $" +
          num_(body.cash_collected_installments).toLocaleString() + " installments · $" +
          num_(body.upsell_cash_collected).toLocaleString() + " upsell",
      },
    ];

    if (body.objections_heard) {
      fields.push({ name: "❗ Objections heard", value: String(body.objections_heard).slice(0, 1024) });
    }
    if (body.notes) {
      fields.push({ name: "📝 Notes", value: String(body.notes).slice(0, 1024) });
    }

    var embed = {
      title: (isUpdate ? "🔄 Closer EOD Updated — " : "📋 Closer EOD — ") + body.closer_name,
      description:
        body.report_date + "  ·  " + num_(body.hours_worked) + "h worked  ·  🎉 **$" +
        totalCash.toLocaleString() + " total collected**",
      color: 0x22c55e,
      fields: fields,
      timestamp: new Date().toISOString(),
    };

    UrlFetchApp.fetch(DISCORD_WEBHOOK_URL, {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({ embeds: [embed] }),
      muteHttpExceptions: true,
    });
  } catch (err) {
    console.error("Discord post failed: " + err);
  }
}

function postClientEodToDiscord_(body, isUpdate) {
  if (!DISCORD_WEBHOOK_URL) return;
  try {
    var contactRate = pct_(num_(body.leads_contacted), num_(body.new_leads_assigned));
    var reachRate = pct_(num_(body.leads_reached), num_(body.leads_contacted));
    var bookingRate = pct_(num_(body.quotes_booked), num_(body.leads_reached));
    var showRate = pct_(num_(body.quotes_held), num_(body.quotes_booked));
    var closeRate = pct_(num_(body.deals_closed), num_(body.quotes_held));

    var fields = [
      {
        name: "📋 Leads",
        value:
          num_(body.new_leads_assigned) + " assigned · " + num_(body.leads_contacted) +
          " contacted (" + contactRate + ") · " + num_(body.leads_reached) +
          " reached (" + reachRate + " of contacted)",
      },
      {
        name: "📅 Booking",
        value:
          num_(body.quotes_booked) + " quotes booked (" + bookingRate + " of reached) · " +
          num_(body.quotes_held) + " held (" + showRate + " show rate) · " +
          num_(body.no_shows) + " no-shows",
      },
      {
        name: "💰 Close",
        value:
          "**" + num_(body.deals_closed) + " closed** (" + closeRate + " close rate) · $" +
          num_(body.revenue_closed).toLocaleString() + " revenue closed",
      },
    ];

    if (body.objections_heard) {
      fields.push({ name: "❗ Objections heard", value: String(body.objections_heard).slice(0, 1024) });
    }
    if (body.notes) {
      fields.push({ name: "📝 Notes", value: String(body.notes).slice(0, 1024) });
    }

    var embed = {
      title: (isUpdate ? "🔄 Client EOD Updated — " : "📋 Client EOD — ") + body.client_name,
      description:
        body.report_date + "  ·  " + (body.setter_name || "—") + "  ·  " +
        num_(body.hours_worked) + "h worked  ·  🎉 **" + num_(body.deals_closed) + " deals closed**",
      color: 0xf59e0b,
      fields: fields,
      timestamp: new Date().toISOString(),
    };

    UrlFetchApp.fetch(DISCORD_WEBHOOK_URL, {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({ embeds: [embed] }),
      muteHttpExceptions: true,
    });
  } catch (err) {
    console.error("Discord post failed: " + err);
  }
}

function getSheet_(name, headers) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function asDateString_(value) {
  if (value && typeof value.getTime === "function") {
    return Utilities.formatDate(
      new Date(value.getTime()),
      Session.getScriptTimeZone(),
      "yyyy-MM-dd"
    );
  }
  return String(value);
}

// Reads every data row of a sheet into an array of objects keyed by
// `headers`, using `nameHeader` (e.g. "setter_name") and "notes" /
// "objections_heard" as string columns and everything else (except
// report_date/submitted_at, which are dates) as a number.
function readReports_(sheet, headers, nameHeader) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  return values.map(function (row) {
    var obj = {};
    headers.forEach(function (header, i) {
      if (header === "report_date" || header === "submitted_at") {
        obj[header] = asDateString_(row[i]);
      } else if (
        header === nameHeader ||
        header === "notes" ||
        header === "objections_heard"
      ) {
        obj[header] = String(row[i]);
      } else {
        obj[header] = Number(row[i]) || 0;
      }
    });
    return obj;
  });
}

function readNames_(sheet) {
  return sheet
    .getRange(2, 1, Math.max(sheet.getLastRow() - 1, 1), 1)
    .getValues()
    .map(function (row) { return String(row[0]).trim(); })
    .filter(function (name) { return name !== ""; });
}

function doGet() {
  var reportsSheet = getSheet_("Reports", HEADERS);
  var settersSheet = getSheet_("Setters", ["Name"]);
  var closerReportsSheet = getSheet_("CloserReports", CLOSER_HEADERS);
  var closersSheet = getSheet_("Closers", ["Name"]);
  var clientReportsSheet = getSheet_("ClientReports", CLIENT_HEADERS);
  var clientsSheet = getSheet_("Clients", ["Name"]);

  return json_({
    ok: true,
    setters: readNames_(settersSheet),
    reports: readReports_(reportsSheet, HEADERS, "setter_name"),
    closers: readNames_(closersSheet),
    closerReports: readReports_(closerReportsSheet, CLOSER_HEADERS, "closer_name"),
    clients: readNames_(clientsSheet),
    clientReports: readReports_(clientReportsSheet, CLIENT_HEADERS, "client_name"),
  });
}

// Appends `name` to the Clients sheet unless a case-insensitive match
// already exists — lets Tom pre-create a client from the dashboard before
// any report is submitted for it.
function addClient_(name) {
  var trimmed = String(name || "").trim();
  if (!trimmed) return { ok: false, error: "name required" };
  var sheet = getSheet_("Clients", ["Name"]);
  var existing = readNames_(sheet);
  var alreadyExists = existing.some(function (n) {
    return n.toLowerCase() === trimmed.toLowerCase();
  });
  if (!alreadyExists) sheet.appendRow([trimmed]);
  return { ok: true };
}

// Upserts `body` into `sheet`, keyed by (report_date, nameField). Returns
// whether the row was an update (true) or a new append (false).
function upsertReportRow_(sheet, headers, body, nameField) {
  var row = headers.map(function (header) {
    if (header === "submitted_at") return new Date().toISOString();
    var value = body[header];
    if (header === "report_date" || header === nameField) {
      return String(value);
    }
    if (header === "notes" || header === "objections_heard") {
      return value == null ? "" : String(value);
    }
    return Number(value) || 0;
  });

  var lastRow = sheet.getLastRow();
  var targetRow = -1;
  if (lastRow > 1) {
    var keys = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
    for (var i = 0; i < keys.length; i++) {
      if (
        asDateString_(keys[i][0]) === String(body.report_date) &&
        String(keys[i][1]) === String(body[nameField])
      ) {
        targetRow = i + 2;
        break;
      }
    }
  }

  var isUpdate = targetRow > 0;
  if (isUpdate) {
    sheet.getRange(targetRow, 1, 1, headers.length).setValues([row]);
  } else {
    sheet.appendRow(row);
  }
  return isUpdate;
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);

    if (body.action === "add_client") {
      return json_(addClient_(body.name));
    }

    var isCloser = body.report_type === "closer";
    var isClient = body.report_type === "client";
    var nameField = isClient ? "client_name" : isCloser ? "closer_name" : "setter_name";

    if (!body[nameField] || !body.report_date) {
      return json_({ ok: false, error: nameField + " and report_date required" });
    }

    var sheet = isClient
      ? getSheet_("ClientReports", CLIENT_HEADERS)
      : isCloser
      ? getSheet_("CloserReports", CLOSER_HEADERS)
      : getSheet_("Reports", HEADERS);
    var headers = isClient ? CLIENT_HEADERS : isCloser ? CLOSER_HEADERS : HEADERS;

    var isUpdate = upsertReportRow_(sheet, headers, body, nameField);

    if (isClient) {
      postClientEodToDiscord_(body, isUpdate);
    } else if (isCloser) {
      postCloserEodToDiscord_(body, isUpdate);
    } else {
      postEodToDiscord_(body, isUpdate);
    }

    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}
