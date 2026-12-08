import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  formatClock,
  formatDuration,
  localDate,
  localTime,
  parseDuration,
  startOfWeek,
  zonedTime,
} from './time.ts';

test('parseDuration understands the usual ways of typing time', () => {
  const cases: [string, number | null][] = [
    ['2h', 120],
    ['1h 30m', 90],
    ['1h30m', 90],
    ['90m', 90],
    ['1:30', 90],
    ['0:05', 5],
    ['1.5', 90],
    ['1,5', 90],
    ['.5', 30],
    ['8', 480],
    [' 2H ', 120],
    ['', null],
    ['1:75', null],
    ['abc', null],
    ['h', null],
    ['-1', null],
  ];
  for (const [input, minutes] of cases) assert.equal(parseDuration(input), minutes, input);
});

test('durations format as h:mm and h:mm:ss', () => {
  assert.equal(formatDuration(90), '1:30');
  assert.equal(formatDuration(5), '0:05');
  assert.equal(formatClock(3725), '1:02:05');
  assert.equal(formatClock(-3), '0:00:00');
});

test('calendar math crosses months and years', () => {
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});

test('startOfWeek honours the week start (Tuesday 2026-12-08)', () => {
  assert.equal(startOfWeek('2026-12-08', 1), '2026-12-07'); // Monday
  assert.equal(startOfWeek('2026-12-08', 7), '2026-12-06'); // Sunday
  assert.equal(startOfWeek('2026-12-07', 1), '2026-12-07'); // already the first day
  assert.equal(startOfWeek('2026-12-06', 1), '2026-11-30'); // a Sunday, Monday weeks
});

test('the same instant is a different day in different zones', () => {
  const instant = new Date('2026-12-07T23:30:00Z');
  assert.equal(localDate(instant, 'Europe/Belgrade'), '2026-12-08');
  assert.equal(localTime(instant, 'Europe/Belgrade'), '00:30');
  assert.equal(localDate(instant, 'America/New_York'), '2026-12-07');
});

test('zonedTime follows daylight saving time (Belgrade: 29 March and 25 October 2026)', () => {
  const iso = (date: string, time: string) =>
    zonedTime(date, time, 'Europe/Belgrade').toISOString();
  assert.equal(iso('2026-03-28', '12:00'), '2026-03-28T11:00:00.000Z'); // winter, UTC+1
  assert.equal(iso('2026-03-29', '12:00'), '2026-03-29T10:00:00.000Z'); // summer, UTC+2
  assert.equal(iso('2026-10-25', '12:00'), '2026-10-25T11:00:00.000Z'); // winter again

  const hours = (from: string, to: string) =>
    (zonedTime(to, '00:00', 'Europe/Belgrade').getTime() -
      zonedTime(from, '00:00', 'Europe/Belgrade').getTime()) /
    3_600_000;
  assert.equal(hours('2026-03-29', '2026-03-30'), 23); // the spring-forward day is short
  assert.equal(hours('2026-10-25', '2026-10-26'), 25); // the fall-back day is long
  assert.equal(hours('2026-03-23', '2026-03-30'), 167); // so is that week
});
