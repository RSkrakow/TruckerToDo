import Link from 'next/link';
import { cookies } from 'next/headers';
import { Plus, CheckCircle2, Clock3, ListTodo, NotebookPen } from 'lucide-react';
import { workspace } from '@/lib/data';
import { check } from '@/lib/validation';
import {
  filterTrackerItems,
  getTrackerPrefsKey,
  resolveTrackerFilters,
  sortPeopleAlphabetically,
} from '@/lib/tracker-filters.mjs';
import type { Item, Profile } from '@/lib/types';
import { Shell } from '@/components/shell';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { TrackerFilters } from '@/components/tracker-filters';
import { TrackerList } from '@/components/tracker-list';

export const dynamic = 'force-dynamic';

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { client, profile, areas } = await workspace();
  const [p, cookieStore, peopleRes, membershipsRes] = await Promise.all([
    searchParams,
    cookies(),
    client.from('profiles').select('*'),
    client.from('area_members').select('area_id,user_id'),
  ]);

  const users = sortPeopleAlphabetically(check(peopleRes) as Profile[]);
  const userMemberships = check(membershipsRes);

  const prefsKey = getTrackerPrefsKey(profile.id);
  const savedCookieValue = prefsKey ? cookieStore.get(prefsKey)?.value : undefined;
  const hasSavedCookie = savedCookieValue !== undefined;

  const validAreaIds = new Set(areas.map(a => a.id));
  const validUserIds = new Set(users.map(u => u.id));

  const { filters, source, hadInvalid } = resolveTrackerFilters({
    searchParams: p,
    savedRaw: savedCookieValue,
    validAreaIds,
    validUserIds,
  });

  let query = client
    .from('items')
    .select('*')
    .not('approved_at', 'is', null)
    .order('created_at', { ascending: false })
    .limit(500);

  if (filters.type === 'task') query = query.eq('type', 'task');
  if (filters.type === 'info') query = query.eq('type', 'info');
  if (filters.area) query = query.eq('area_id', filters.area);
  if (filters.status === 'active') query = query.in('status', ['todo', 'in_progress']);
  if (filters.status === 'done') query = query.eq('status', 'done');
  if (filters.assignee === 'unassigned') query = query.is('assigned_to', null);
  else if (filters.assignee !== 'all') query = query.eq('assigned_to', filters.assignee);

  const rows = check(await query) as Item[];
  const items = filterTrackerItems(rows, filters) as Item[];

  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw' }).format(new Date());
  const done = items.filter(i => i.status === 'done');
  const tasksCount = items.filter(i => i.type === 'task').length;
  const infoCount = items.filter(i => i.type === 'info').length;

  return (
    <Shell profile={profile} areas={areas}>
      <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-primary">
            Dobra organizacja. Jasne ustalenia.
          </p>
          <h1 className="text-3xl font-bold tracking-tight">Twój tracker</h1>
          <p className="mt-2 text-sm text-muted-foreground">Wszystko, co ustaliliście. W jednym miejscu.</p>
        </div>
        <Button asChild>
          <Link href="/notes/new">
            <Plus size={18} />
            Dodaj nową notatkę
          </Link>
        </Button>
      </div>

      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: 'W tym widoku', value: items.length, icon: ListTodo },
          { label: 'Zadania (Z)', value: tasksCount, icon: Clock3 },
          { label: 'Informacje/Decyzje (I)', value: infoCount, icon: CheckCircle2 },
          { label: 'Zakończone', value: done.length, icon: NotebookPen },
        ].map(s => (
          <Card key={s.label} className="flex items-start justify-between">
            <div>
              <p className="text-xs text-muted-foreground">{s.label}</p>
              <p className="mt-2 text-3xl font-bold">{s.value}</p>
            </div>
            <s.icon size={20} className="text-primary" />
          </Card>
        ))}
      </div>

      <TrackerFilters
        userId={profile.id}
        areas={areas}
        people={users}
        initialFilters={filters}
        filterSource={source}
        hasSavedCookie={hasSavedCookie}
        hadInvalid={hadInvalid}
        totalItemsCount={items.length}
        limitReached={rows.length === 500}
      />

      <TrackerList
        items={items}
        areas={areas}
        people={users}
        profile={profile}
        memberships={userMemberships}
        today={today}
      />

      {!items.length && (
        <Card className="py-14 text-center">
          <CheckCheckIcon />
          <h2 className="mt-4 font-semibold">
            {areas.length ? 'Tutaj zaczyna się dobra organizacja' : 'Brak przypisanych obszarów'}
          </h2>
          <p className="mx-auto mb-5 mt-2 max-w-md text-sm text-muted-foreground">
            {areas.length
              ? 'Dodaj notatkę ze spotkania, zdjęcie lub wpis ręczny. Możesz też zmienić filtry.'
              : 'Poproś administratora o przypisanie do obszaru w panelu Zespół i obszary.'}
          </p>
          {!!areas.length && (
            <Button asChild>
              <Link href="/notes/new">Dodaj pierwszą notatkę</Link>
            </Button>
          )}
        </Card>
      )}
    </Shell>
  );
}

function CheckCheckIcon() {
  return <ListTodo size={30} className="mx-auto text-primary" />;
}
