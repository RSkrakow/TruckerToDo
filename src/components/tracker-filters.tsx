'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, X } from 'lucide-react';
import type {
  Area,
  Profile,
  TrackerFilterSource,
  TrackerFilterStatus,
  TrackerFilterType,
  TrackerFiltersState,
} from '@/lib/types';
import {
  DEFAULT_TRACKER_FILTERS,
  TRACKER_FILTERS_COOKIE_MAX_AGE,
  buildTrackerUrl,
  formatPersonOptionLabel,
  getTrackerPrefsKey,
  isDefaultTrackerFilters,
  parseStoredTrackerFilters,
  sanitizeTrackerFilters,
  serializeTrackerFilters,
  sortPeopleAlphabetically,
} from '@/lib/tracker-filters.mjs';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/fields';
import { Input } from '@/components/ui/input';

interface TrackerFiltersProps {
  userId: string;
  areas: Area[];
  people: Profile[];
  initialFilters: TrackerFiltersState;
  filterSource: TrackerFilterSource;
  hasSavedCookie: boolean;
  hadInvalid: boolean;
  totalItemsCount: number;
  limitReached: boolean;
}

function writeCookiePreferences(key: string, serialized: string) {
  if (typeof document === 'undefined' || !key) return;
  const secure = typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${key}=${encodeURIComponent(serialized)}; Path=/; Max-Age=${TRACKER_FILTERS_COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
}

function writeLocalStoragePreferences(key: string, serialized: string) {
  if (typeof window === 'undefined' || !key) return;
  try {
    window.localStorage.setItem(key, serialized);
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function readLocalStoragePreferences(key: string): string | null {
  if (typeof window === 'undefined' || !key) return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function saveUserTrackerPreferences(userId: string, filters: TrackerFiltersState) {
  const key = getTrackerPrefsKey(userId);
  if (!key) return;
  const serialized = serializeTrackerFilters(filters);
  writeCookiePreferences(key, serialized);
  writeLocalStoragePreferences(key, serialized);
}

export function TrackerFilters({
  userId,
  areas,
  people,
  initialFilters,
  filterSource,
  hasSavedCookie,
  hadInvalid,
  totalItemsCount,
  limitReached,
}: TrackerFiltersProps) {
  const router = useRouter();
  const [draftFilters, setDraftFilters] = useState<TrackerFiltersState>(initialFilters);

  const sortedPeople = useMemo(() => sortPeopleAlphabetically(people), [people]);
  const validAreaIds = useMemo(() => new Set(areas.map(a => a.id)), [areas]);
  const validUserIds = useMemo(() => new Set(people.map(p => p.id)), [people]);
  const initialFiltersKey = useMemo(() => serializeTrackerFilters(initialFilters), [initialFilters]);

  useEffect(() => {
    setDraftFilters(initialFilters);
  }, [initialFiltersKey, initialFilters]);

  useEffect(() => {
    const key = getTrackerPrefsKey(userId);
    if (!key) return;

    if (filterSource === 'url' || hadInvalid) {
      saveUserTrackerPreferences(userId, initialFilters);
      return;
    }

    if (filterSource === 'saved') {
      writeLocalStoragePreferences(key, initialFiltersKey);
      return;
    }

    if (filterSource === 'default' && !hasSavedCookie) {
      const storedRaw = readLocalStoragePreferences(key);
      const parsed = parseStoredTrackerFilters(storedRaw);
      if (parsed) {
        const { filters: sanitized } = sanitizeTrackerFilters(parsed, validAreaIds, validUserIds);
        saveUserTrackerPreferences(userId, sanitized);
        if (!isDefaultTrackerFilters(sanitized)) {
          router.replace(buildTrackerUrl(sanitized));
        }
      }
    }
  }, [
    userId,
    initialFilters,
    initialFiltersKey,
    filterSource,
    hasSavedCookie,
    hadInvalid,
    validAreaIds,
    validUserIds,
    router,
  ]);

  const navigateToFilters = (nextFilters: TrackerFiltersState) => {
    saveUserTrackerPreferences(userId, nextFilters);
    const targetUrl = buildTrackerUrl(nextFilters);
    const currentUrl = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/';
    if (currentUrl === targetUrl) {
      router.refresh();
    } else {
      router.push(targetUrl);
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const normalized: TrackerFiltersState = {
      ...draftFilters,
      q: draftFilters.q.trim(),
    };
    setDraftFilters(normalized);
    navigateToFilters(normalized);
  };

  const handleTabClick = (nextType: TrackerFilterType) => {
    const nextFilters: TrackerFiltersState = {
      ...initialFilters,
      type: nextType,
    };
    saveUserTrackerPreferences(userId, nextFilters);
    setDraftFilters(nextFilters);
  };

  const handleClearFilters = () => {
    const reset: TrackerFiltersState = { ...DEFAULT_TRACKER_FILTERS };
    setDraftFilters(reset);
    saveUserTrackerPreferences(userId, reset);
    if (!isDefaultTrackerFilters(initialFilters)) {
      const currentUrl = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/';
      if (currentUrl === '/') {
        router.refresh();
      } else {
        router.push('/');
      }
    }
  };

  const typeUrl = (t: TrackerFilterType) =>
    buildTrackerUrl({ ...initialFilters, type: t }, { includeDefaultType: t === 'all' });

  const showClearButton = !isDefaultTrackerFilters(initialFilters) || !isDefaultTrackerFilters(draftFilters);

  return (
    <>
      <div className="mb-5 flex gap-4 sm:gap-6 border-b border-border overflow-x-auto">
        <Link
          className={`pb-3 text-sm font-semibold whitespace-nowrap transition-colors ${initialFilters.type === 'all' ? 'border-b-2 border-primary text-primary' : 'text-muted-foreground hover:text-foreground'}`}
          href={typeUrl('all')}
          onClick={() => handleTabClick('all')}
        >
          Wszystkie <span className="ml-1 text-xs font-normal text-muted-foreground">({totalItemsCount})</span>
        </Link>
        <Link
          className={`pb-3 text-sm font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${initialFilters.type === 'task' ? 'border-b-2 border-primary text-primary' : 'text-muted-foreground hover:text-foreground'}`}
          href={typeUrl('task')}
          onClick={() => handleTabClick('task')}
        >
          <span className="inline-flex items-center justify-center rounded-sm bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 font-bold px-1.5 py-0.2 text-[11px]">Z</span>
          Zadania
        </Link>
        <Link
          className={`pb-3 text-sm font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${initialFilters.type === 'info' ? 'border-b-2 border-primary text-primary' : 'text-muted-foreground hover:text-foreground'}`}
          href={typeUrl('info')}
          onClick={() => handleTabClick('info')}
        >
          <span className="inline-flex items-center justify-center rounded-sm bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-bold px-1.5 py-0.2 text-[11px]">I</span>
          Informacje i decyzje
        </Link>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mb-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-[minmax(160px,1fr)_minmax(150px,175px)_minmax(145px,160px)_minmax(180px,198px)_minmax(155px,180px)_auto]"
      >
        <div className="relative min-w-0">
          <Search size={16} className="pointer-events-none absolute left-3 top-3 text-muted-foreground" />
          <Input
            name="q"
            value={draftFilters.q}
            onChange={e => setDraftFilters(prev => ({ ...prev, q: e.target.value }))}
            placeholder="Szukaj w tytułach i treści…"
            aria-label="Szukaj wpisu"
            className="pl-9"
          />
        </div>

        <Select
          name="area"
          value={draftFilters.area}
          onChange={e => setDraftFilters(prev => ({ ...prev, area: e.target.value }))}
          aria-label="Obszar"
          className="min-w-0"
        >
          <option value="">Wszystkie obszary</option>
          {areas.map(a => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </Select>

        <Select
          name="status"
          value={draftFilters.status}
          onChange={e => setDraftFilters(prev => ({ ...prev, status: e.target.value as TrackerFilterStatus }))}
          aria-label="Status"
          className="min-w-0"
        >
          <option value="all">Wszystkie statusy</option>
          <option value="active">Aktywne</option>
          <option value="done">Zakończone</option>
        </Select>

        <Select
          name="type"
          value={draftFilters.type}
          onChange={e => setDraftFilters(prev => ({ ...prev, type: e.target.value as TrackerFilterType }))}
          aria-label="Rodzaj"
          className="min-w-0"
        >
          <option value="all">Rodzaj: Wszystkie (Z + I)</option>
          <option value="task">Rodzaj: Tylko Zadania (Z)</option>
          <option value="info">Rodzaj: Tylko Informacje (I)</option>
        </Select>

        <Select
          name="assignee"
          value={draftFilters.assignee}
          onChange={e => setDraftFilters(prev => ({ ...prev, assignee: e.target.value }))}
          aria-label="Przypisana osoba"
          className="min-w-0"
        >
          <option value="all">Wszystkie osoby</option>
          {sortedPeople.map(person => (
            <option key={person.id} value={person.id}>
              {formatPersonOptionLabel(person, sortedPeople)}
            </option>
          ))}
          <option value="unassigned">Nie przypisano</option>
        </Select>

        <Button type="submit" variant="outline" className="w-full xl:w-auto">
          Filtruj
        </Button>
      </form>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            {totalItemsCount} wpisów{limitReached ? ' · limit 500, zawęź filtry' : ''}
          </span>
          {showClearButton && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X size={12} />
              Wyczyść filtry
            </button>
          )}
        </div>
        <span>Posortowane od najnowszych</span>
      </div>
    </>
  );
}
