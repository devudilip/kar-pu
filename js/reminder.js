// Daily study reminder without a server: the student adds a repeating event to their own phone calendar.
// A web app cannot ring at a set time by itself unless a server sends the notification, and this app has no server.
// The calendar's own alarm does the reminding, so it works on any phone, with the app closed and without internet.
export const APP_URL = 'https://pu.sirigannada.in/#/today';
const TITLE = "KCET Prep: today's 10 questions";
const DETAILS = `Ten questions, about 8 minutes. Open ${APP_URL}`;
const pad = (n) => String(n).padStart(2, '0');

// "19:30" -> { h: 19, m: 30 }; anything unreadable falls back to 7 pm.
export function parseTime(t) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || ''));
  const h = m ? +m[1] : 19, mi = m ? +m[2] : 0;
  return h >= 0 && h < 24 && mi >= 0 && mi < 60 ? { h, m: mi } : { h: 19, m: 0 };
}
const ymd = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
// First and last moment of the 10-minute event, in local clock time (no time zone suffix: "floating" time).
function stamps(time, from) {
  const { h, m } = parseTime(time); const end = new Date(from.getFullYear(), from.getMonth(), from.getDate(), h, m + 10);
  return { start: `${ymd(from)}T${pad(h)}${pad(m)}00`, end: `${ymd(end)}T${pad(end.getHours())}${pad(end.getMinutes())}00` };
}
// Repeat every day, up to the exam date ("YYYY-MM-DD") when the student has set one.
const rrule = (until) => `RRULE:FREQ=DAILY${/^\d{4}-\d{2}-\d{2}$/.test(until || '') ? `;UNTIL=${until.replace(/-/g, '')}T235900` : ''}`;

export function googleCalendarUrl(time, until, from = new Date()) {
  const { start, end } = stamps(time, from);
  const q = new URLSearchParams({ action: 'TEMPLATE', text: TITLE, details: DETAILS, dates: `${start}/${end}`, recur: rrule(until) });
  return 'https://calendar.google.com/calendar/render?' + q.toString();
}
// An .ics file for any other calendar app. The alarm rings at the start of the event.
export function icsFile(time, until, from = new Date()) {
  const { start, end } = stamps(time, from);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sirigannada//KCET Prep//EN', 'BEGIN:VEVENT', `UID:kcet-prep-daily-${start}@pu.sirigannada.in`, `DTSTAMP:${start}`,
    `DTSTART:${start}`, `DTEND:${end}`, rrule(until), `SUMMARY:${TITLE}`, `DESCRIPTION:${DETAILS}`, `URL:${APP_URL}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${TITLE}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
}
