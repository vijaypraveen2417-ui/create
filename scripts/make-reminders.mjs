// Writes one calendar file per half hour. Safari opens a real .ics address straight in Calendar,
// which generated blobs do not do reliably, and it keeps reminders working without any server.
import { mkdirSync, writeFileSync } from 'node:fs';

const dir = new URL('../reminders/', import.meta.url);
mkdirSync(dir, { recursive: true });
for (let i = 0; i < 48; i++) {
  const hh = String(i >> 1).padStart(2, '0'), mm = i % 2 ? '30' : '00';
  // No time zone on purpose: "9 pm" stays 9 pm wherever the phone travels.
  // No link either: it would open Safari, whose storage is separate from the Home Screen app.
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gratitude Garden//2027//EN', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT', 'UID:daily-2027@gratitude-garden', 'DTSTAMP:20270101T000000Z',
    `DTSTART:20270101T${hh}${mm}00`, 'DURATION:PT5M', 'RRULE:FREQ=DAILY;COUNT=365', 'TRANSP:TRANSPARENT',
    "SUMMARY:Plant today's flower", 'DESCRIPTION:Open Gratitude Garden from your Home Screen.',
    'BEGIN:VALARM', 'ACTION:DISPLAY', "DESCRIPTION:Plant today's flower", 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'];
  writeFileSync(new URL(`${hh}${mm}.ics`, dir), `${lines.join('\r\n')}\r\n`);
}
