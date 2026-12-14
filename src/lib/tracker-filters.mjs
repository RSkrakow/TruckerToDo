export const TRACKER_FILTERS_COOKIE_PREFIX = 'tracker_filters_';
export const TRACKER_FILTERS_MAX_QUERY_LENGTH = 300;
export const TRACKER_FILTERS_COOKIE_MAX_AGE = 60 * 60 * 24 * 180; // 180 days

export const DEFAULT_TRACKER_FILTERS = Object.freeze({
  type: 'all',
  area: '',
  status: 'all',
  assignee: 'all',
  q: '',
});

const VALID_TYPES = new Set(['all', 'task', 'info']);
const VALID_STATUSES = new Set(['all', 'active', 'done']);
const FILTER_PARAM_KEYS = ['type', 'tab', 'area', 'status', 'assignee', 'q'];

function firstString(value) {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  return undefined;
}

export function getTrackerPrefsKey(userId) {
  if (typeof userId !== 'string') return '';
  const trimmed = userId.trim();
  if (!trimmed || !/^[a-zA-Z0-9_-]+$/.test(trimmed)) return '';
  return `${TRACKER_FILTERS_COOKIE_PREFIX}${trimmed}`;
}

export function hasExplicitFilterParams(searchParams) {
  if (!searchParams || typeof searchParams !== 'object') return false;
  return FILTER_PARAM_KEYS.some(key => firstString(searchParams[key]) !== undefined);
}

export function sanitizeTrackerFilters(raw, validAreaIds, validUserIds) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const areaSet = validAreaIds instanceof Set ? validAreaIds : new Set(validAreaIds || []);
  const userSet = validUserIds instanceof Set ? validUserIds : new Set(validUserIds || []);

  let hadInvalid = false;

  const rawType = firstString(source.type) ?? firstString(source.tab);
  let type = 'all';
  if (rawType !== undefined && rawType !== '') {
    if (VALID_TYPES.has(rawType)) {
      type = rawType;
    } else {
      hadInvalid = true;
    }
  }

  const rawArea = firstString(source.area);
  let area = '';
  if (rawArea !== undefined && rawArea !== '') {
    if (areaSet.has(rawArea)) {
      area = rawArea;
    } else {
      hadInvalid = true;
    }
  }

  const rawStatus = firstString(source.status);
  let status = 'all';
  if (rawStatus !== undefined && rawStatus !== '') {
    if (VALID_STATUSES.has(rawStatus)) {
      status = rawStatus;
    } else {
      hadInvalid = true;
    }
  }

  const rawAssignee = firstString(source.assignee);
  let assignee = 'all';
  if (rawAssignee !== undefined && rawAssignee !== '' && rawAssignee !== 'all') {
    if (rawAssignee === 'unassigned' || userSet.has(rawAssignee)) {
      assignee = rawAssignee;
    } else {
      hadInvalid = true;
    }
  }

  const rawQ = firstString(source.q);
  const q = rawQ !== undefined ? rawQ.trim().slice(0, TRACKER_FILTERS_MAX_QUERY_LENGTH) : '';

  return {
    filters: { type, area, status, assignee, q },
    hadInvalid,
  };
}

export function parseStoredTrackerFilters(rawValue) {
  if (typeof rawValue !== 'string' || !rawValue.trim()) return null;
  const candidates = [rawValue];
  try {
    const decoded = decodeURIComponent(rawValue);
    if (decoded !== rawValue) candidates.push(decoded);
  } catch {
    // Ignore malformed URI sequences and try raw JSON parse
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      // Try next candidate
    }
  }
  return null;
}

export function serializeTrackerFilters(filters) {
  return JSON.stringify({
    type: VALID_TYPES.has(filters?.type) ? filters.type : 'all',
    area: typeof filters?.area === 'string' ? filters.area : '',
    status: VALID_STATUSES.has(filters?.status) ? filters.status : 'all',
    assignee: typeof filters?.assignee === 'string' && filters.assignee ? filters.assignee : 'all',
    q: typeof filters?.q === 'string' ? filters.q.trim().slice(0, TRACKER_FILTERS_MAX_QUERY_LENGTH) : '',
  });
}

export function resolveTrackerFilters({ searchParams, savedRaw, validAreaIds, validUserIds }) {
  if (hasExplicitFilterParams(searchParams)) {
    const { filters, hadInvalid } = sanitizeTrackerFilters(searchParams, validAreaIds, validUserIds);
    return { filters, source: 'url', hadInvalid };
  }

  const parsedSaved = parseStoredTrackerFilters(savedRaw);
  if (parsedSaved) {
    const { filters, hadInvalid } = sanitizeTrackerFilters(parsedSaved, validAreaIds, validUserIds);
    return { filters, source: 'saved', hadInvalid };
  }

  return {
    filters: { ...DEFAULT_TRACKER_FILTERS },
    source: savedRaw ? 'invalid_saved' : 'default',
    hadInvalid: Boolean(savedRaw),
  };
}

export function isDefaultTrackerFilters(filters) {
  if (!filters) return true;
  return (
    filters.type === 'all' &&
    !filters.area &&
    filters.status === 'all' &&
    (filters.assignee === 'all' || !filters.assignee) &&
    !(filters.q && filters.q.trim())
  );
}

export function areTrackerFiltersEqual(a, b) {
  if (!a || !b) return false;
  return (
    a.type === b.type &&
    (a.area || '') === (b.area || '') &&
    a.status === b.status &&
    (a.assignee || 'all') === (b.assignee || 'all') &&
    (a.q || '').trim() === (b.q || '').trim()
  );
}

export function buildTrackerUrl(filters, options = {}) {
  const params = new URLSearchParams();
  const type = VALID_TYPES.has(filters?.type) ? filters.type : 'all';
  const area = typeof filters?.area === 'string' ? filters.area : '';
  const status = VALID_STATUSES.has(filters?.status) ? filters.status : 'all';
  const assignee = typeof filters?.assignee === 'string' && filters.assignee ? filters.assignee : 'all';
  const q = typeof filters?.q === 'string' ? filters.q.trim() : '';

  if (q) params.set('q', q);
  if (area) params.set('area', area);
  if (status !== 'all') params.set('status', status);
  if (type !== 'all' || options.includeDefaultType) params.set('type', type);
  if (assignee !== 'all') params.set('assignee', assignee);

  const query = params.toString();
  return query ? `/?${query}` : '/';
}

export function sortPeopleAlphabetically(people) {
  if (!Array.isArray(people)) return [];
  return [...people].sort((a, b) => {
    const labelA = (a.full_name || a.email || '').trim();
    const labelB = (b.full_name || b.email || '').trim();
    const cmp = labelA.localeCompare(labelB, 'pl', { sensitivity: 'base' });
    if (cmp !== 0) return cmp;
    const emailCmp = (a.email || '').localeCompare(b.email || '', 'pl', { sensitivity: 'base' });
    if (emailCmp !== 0) return emailCmp;
    return String(a.id || '').localeCompare(String(b.id || ''));
  });
}

export function formatPersonOptionLabel(person, allPeople) {
  const name = (person.full_name || '').trim();
  if (!name) return person.email || 'Użytkownik';
  if (Array.isArray(allPeople) && person.email) {
    const hasDuplicateName = allPeople.some(
      other => other.id !== person.id && (other.full_name || '').trim().toLowerCase() === name.toLowerCase()
    );
    if (hasDuplicateName) {
      return `${name} (${person.email})`;
    }
  }
  return name;
}

export function filterTrackerItems(items, filters) {
  if (!Array.isArray(items)) return [];
  const type = VALID_TYPES.has(filters?.type) ? filters.type : 'all';
  const area = typeof filters?.area === 'string' ? filters.area : '';
  const status = VALID_STATUSES.has(filters?.status) ? filters.status : 'all';
  const assignee = typeof filters?.assignee === 'string' && filters.assignee ? filters.assignee : 'all';
  const term = typeof filters?.q === 'string' ? filters.q.trim().toLowerCase() : '';

  return items.filter(item => {
    if (type !== 'all' && item.type !== type) return false;
    if (area && item.area_id !== area) return false;
    if (status === 'active' && !['todo', 'in_progress'].includes(item.status)) return false;
    if (status === 'done' && item.status !== 'done') return false;
    if (assignee === 'unassigned' && item.assigned_to !== null && item.assigned_to !== undefined && item.assigned_to !== '') {
      return false;
    }
    if (assignee !== 'all' && assignee !== 'unassigned' && item.assigned_to !== assignee) return false;
    if (term) {
      const haystack = `${item.title || ''} ${item.description || ''}`.toLowerCase();
      if (!haystack.includes(term)) return false;
    }
    return true;
  });
}
