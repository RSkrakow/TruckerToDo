import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TRACKER_FILTERS,
  buildTrackerUrl,
  filterTrackerItems,
  formatPersonOptionLabel,
  getTrackerPrefsKey,
  isDefaultTrackerFilters,
  parseStoredTrackerFilters,
  resolveTrackerFilters,
  sanitizeTrackerFilters,
  serializeTrackerFilters,
  sortPeopleAlphabetically,
} from '../src/lib/tracker-filters.mjs';

const AREA_A = '11111111-1111-4111-8111-111111111111';
const AREA_B = '22222222-2222-4222-8222-222222222222';
const USER_1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const USER_3 = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const DELETED_USER = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

const sampleItems = [
  {
    id: 'i1',
    area_id: AREA_A,
    title: 'Przegląd floty',
    description: 'Sprawdzić hamulce w ciągniku',
    type: 'task',
    assigned_to: USER_1,
    status: 'todo',
  },
  {
    id: 'i2',
    area_id: AREA_A,
    title: 'Przegląd umów leasingu',
    description: 'Nowe stawki od stycznia',
    type: 'info',
    assigned_to: USER_2,
    status: 'done',
  },
  {
    id: 'i3',
    area_id: AREA_B,
    title: 'Naprawa naczepy',
    description: 'Zlecić serwis w piątek',
    type: 'task',
    assigned_to: null,
    status: 'in_progress',
  },
  {
    id: 'i4',
    area_id: AREA_A,
    title: 'Pilna faktura transportowa',
    description: 'Zweryfikować stawkę paliwową',
    type: 'task',
    assigned_to: USER_1,
    status: 'done',
  },
  {
    id: 'i5',
    area_id: AREA_B,
    title: 'Ustalenie z magazynem',
    description: 'Okno załadunkowe 08:00',
    type: 'info',
    assigned_to: null,
    status: 'todo',
  },
];

test('sortPeopleAlphabetically sorts Polish names case-insensitively and falls back to email', () => {
  const people = [
    { id: USER_3, full_name: 'Żaneta Zielińska', email: 'zaneta@example.com' },
    { id: USER_1, full_name: 'adam Nowak', email: 'adam@example.com' },
    { id: USER_2, full_name: '', email: 'biuro@example.com' },
    { id: 'u4', full_name: 'Łukasz Kowalski', email: 'lukasz@example.com' },
  ];

  const sorted = sortPeopleAlphabetically(people);
  assert.deepEqual(
    sorted.map(p => p.id),
    [USER_1, USER_2, 'u4', USER_3]
  );
});

test('formatPersonOptionLabel disambiguates duplicate full names using email', () => {
  const people = [
    { id: USER_1, full_name: 'Jan Kowalski', email: 'jan1@example.com' },
    { id: USER_2, full_name: 'Jan Kowalski', email: 'jan2@example.com' },
    { id: USER_3, full_name: 'Anna Nowak', email: 'anna@example.com' },
  ];

  assert.equal(formatPersonOptionLabel(people[0], people), 'Jan Kowalski (jan1@example.com)');
  assert.equal(formatPersonOptionLabel(people[1], people), 'Jan Kowalski (jan2@example.com)');
  assert.equal(formatPersonOptionLabel(people[2], people), 'Anna Nowak');
});

test('filterTrackerItems filters by specific person ID, unassigned, and combines all filters', () => {
  // Specific person by ID
  const byUser1 = filterTrackerItems(sampleItems, {
    ...DEFAULT_TRACKER_FILTERS,
    assignee: USER_1,
  });
  assert.deepEqual(byUser1.map(i => i.id), ['i1', 'i4']);

  // Unassigned items only
  const unassigned = filterTrackerItems(sampleItems, {
    ...DEFAULT_TRACKER_FILTERS,
    assignee: 'unassigned',
  });
  assert.deepEqual(unassigned.map(i => i.id), ['i3', 'i5']);

  // Combined: type + area + status + assignee + q
  const combined = filterTrackerItems(sampleItems, {
    type: 'task',
    area: AREA_A,
    status: 'active',
    assignee: USER_1,
    q: 'hamulce',
  });
  assert.deepEqual(combined.map(i => i.id), ['i1']);

  // No matching results
  const empty = filterTrackerItems(sampleItems, {
    ...DEFAULT_TRACKER_FILTERS,
    assignee: USER_2,
    type: 'task',
  });
  assert.deepEqual(empty, []);
});

test('preference keys are strictly scoped per user ID', () => {
  const keyA = getTrackerPrefsKey(USER_1);
  const keyB = getTrackerPrefsKey(USER_2);
  assert.notEqual(keyA, keyB);
  assert.equal(keyA, `tracker_filters_${USER_1}`);
  assert.equal(getTrackerPrefsKey(''), '');
  assert.equal(getTrackerPrefsKey('../bad'), '');
});

test('resolveTrackerFilters restores saved preferences when URL has no filter params and handles encoding', () => {
  const savedState = {
    type: 'task',
    area: AREA_A,
    status: 'active',
    assignee: USER_1,
    q: 'flota 100%',
  };
  const encodedCookie = encodeURIComponent(serializeTrackerFilters(savedState));

  const resolvedFromEncoded = resolveTrackerFilters({
    searchParams: {},
    savedRaw: encodedCookie,
    validAreaIds: [AREA_A, AREA_B],
    validUserIds: [USER_1, USER_2],
  });

  assert.equal(resolvedFromEncoded.source, 'saved');
  assert.equal(resolvedFromEncoded.hadInvalid, false);
  assert.deepEqual(resolvedFromEncoded.filters, savedState);

  // Also works if framework already decoded cookie string
  const resolvedFromRaw = resolveTrackerFilters({
    searchParams: {},
    savedRaw: serializeTrackerFilters(savedState),
    validAreaIds: [AREA_A, AREA_B],
    validUserIds: [USER_1, USER_2],
  });

  assert.equal(resolvedFromRaw.source, 'saved');
  assert.deepEqual(resolvedFromRaw.filters, savedState);
});

test('sanitizeTrackerFilters gracefully resets deleted/inaccessible person and area while keeping valid fields', () => {
  const { filters, hadInvalid } = sanitizeTrackerFilters(
    {
      type: 'info',
      area: '99999999-9999-4999-8999-999999999999',
      status: 'done',
      assignee: DELETED_USER,
      q: 'umowa',
    },
    [AREA_A],
    [USER_1, USER_2]
  );

  assert.equal(hadInvalid, true);
  assert.deepEqual(filters, {
    type: 'info',
    area: '',
    status: 'done',
    assignee: 'all',
    q: 'umowa',
  });
});

test('resolveTrackerFilters ignores corrupted storage and invalid status/type values', () => {
  assert.equal(parseStoredTrackerFilters('{not-json'), null);

  const resolved = resolveTrackerFilters({
    searchParams: {},
    savedRaw: '{corrupted',
    validAreaIds: [AREA_A],
    validUserIds: [USER_1],
  });

  assert.equal(resolved.source, 'invalid_saved');
  assert.equal(resolved.hadInvalid, true);
  assert.deepEqual(resolved.filters, DEFAULT_TRACKER_FILTERS);

  const urlResolved = resolveTrackerFilters({
    searchParams: { type: 'bogus', status: 'hack', assignee: DELETED_USER, tab: 'task' },
    savedRaw: serializeTrackerFilters({ type: 'info', area: AREA_A, status: 'done', assignee: USER_1, q: 'x' }),
    validAreaIds: [AREA_A],
    validUserIds: [USER_1],
  });

  assert.equal(urlResolved.source, 'url');
  assert.equal(urlResolved.hadInvalid, true);
  assert.deepEqual(urlResolved.filters, DEFAULT_TRACKER_FILTERS);
});

test('buildTrackerUrl and isDefaultTrackerFilters handle resets and explicit all-tab switches', () => {
  assert.equal(isDefaultTrackerFilters(DEFAULT_TRACKER_FILTERS), true);
  assert.equal(isDefaultTrackerFilters({ ...DEFAULT_TRACKER_FILTERS, assignee: 'unassigned' }), false);

  assert.equal(buildTrackerUrl(DEFAULT_TRACKER_FILTERS), '/');
  assert.equal(buildTrackerUrl(DEFAULT_TRACKER_FILTERS, { includeDefaultType: true }), '/?type=all');
  assert.equal(
    buildTrackerUrl({
      type: 'task',
      area: AREA_A,
      status: 'active',
      assignee: 'unassigned',
      q: 'pilne',
    }),
    `/?q=pilne&area=${AREA_A}&status=active&type=task&assignee=unassigned`
  );
});
