import type {
  Item,
  Profile,
  TrackerFilterSource,
  TrackerFilterStatus,
  TrackerFilterType,
  TrackerFiltersState,
} from '@/lib/types';

export type {
  TrackerFilterSource,
  TrackerFilterStatus,
  TrackerFilterType,
  TrackerFiltersState,
};

export const TRACKER_FILTERS_COOKIE_PREFIX: string;
export const TRACKER_FILTERS_MAX_QUERY_LENGTH: number;
export const TRACKER_FILTERS_COOKIE_MAX_AGE: number;
export const DEFAULT_TRACKER_FILTERS: Readonly<TrackerFiltersState>;

export function getTrackerPrefsKey(userId: string): string;
export function hasExplicitFilterParams(
  searchParams: Record<string, string | string[] | undefined> | null | undefined
): boolean;
export function sanitizeTrackerFilters(
  raw: Record<string, unknown> | null | undefined,
  validAreaIds: Set<string> | Iterable<string>,
  validUserIds: Set<string> | Iterable<string>
): { filters: TrackerFiltersState; hadInvalid: boolean };
export function parseStoredTrackerFilters(rawValue: string | undefined | null): Record<string, unknown> | null;
export function serializeTrackerFilters(filters: TrackerFiltersState): string;
export function resolveTrackerFilters(args: {
  searchParams: Record<string, string | string[] | undefined>;
  savedRaw?: string;
  validAreaIds: Set<string> | Iterable<string>;
  validUserIds: Set<string> | Iterable<string>;
}): { filters: TrackerFiltersState; source: TrackerFilterSource; hadInvalid: boolean };
export function isDefaultTrackerFilters(filters: TrackerFiltersState | null | undefined): boolean;
export function areTrackerFiltersEqual(
  a: TrackerFiltersState | null | undefined,
  b: TrackerFiltersState | null | undefined
): boolean;
export function buildTrackerUrl(
  filters: TrackerFiltersState,
  options?: { includeDefaultType?: boolean }
): string;
export function sortPeopleAlphabetically(people: Profile[]): Profile[];
export function formatPersonOptionLabel(person: Profile, allPeople?: Profile[]): string;
export function filterTrackerItems(items: Item[], filters: TrackerFiltersState): Item[];
