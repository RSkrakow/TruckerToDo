import Link from 'next/link';
import {Plus,CheckCircle2,Clock3,ListTodo,NotebookPen,Search} from 'lucide-react';
import {workspace} from '@/lib/data';
import {check} from '@/lib/validation';
import {date,statusNames} from '@/lib/utils';
import type {Item} from '@/lib/types';
import {Shell} from '@/components/shell';
import {Card} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
import {Badge} from '@/components/ui/badge';
import {Input} from '@/components/ui/input';
import {Select} from '@/components/ui/fields';
import {TrackerList} from '@/components/tracker-list';
export const dynamic='force-dynamic';
export default async function Dashboard({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const{client,profile,areas}=await workspace();const p=await searchParams;
 const rawType=typeof p.type==='string'?p.type:(typeof p.tab==='string'?p.tab:'all');
 const filterType=['all','task','info'].includes(rawType)?rawType:'all';
 let query=client.from('items').select('*').not('approved_at','is',null).order('created_at',{ascending:false}).limit(500);
 if(filterType==='task')query=query.eq('type','task');
 if(filterType==='info')query=query.eq('type','info');
 if(typeof p.area==='string'&&areas.some(a=>a.id===p.area))query=query.eq('area_id',p.area);
 if(p.status==='active')query=query.in('status',['todo','in_progress']);if(p.status==='done')query=query.eq('status','done');
 const rows=check(await query) as Item[];const term=typeof p.q==='string'?p.q.trim().toLowerCase():'';const items=rows.filter(i=>`${i.title} ${i.description||''}`.toLowerCase().includes(term));
 const [people,memberships]=await Promise.all([client.from('profiles').select('*'),client.from('area_members').select('area_id,user_id')]);
 const users=check(people);const userMemberships=check(memberships);
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw'}).format(new Date());const active=rows.filter(i=>['todo','in_progress'].includes(i.status));const late=active.filter(i=>i.due_date&&i.due_date<today);const done=rows.filter(i=>i.status==='done');
 const tasksCount=rows.filter(i=>i.type==='task').length;const infoCount=rows.filter(i=>i.type==='info').length;
 const typeUrl=(t:string)=>`/?${new URLSearchParams({...(t!=='all'?{type:t}:{}),...(typeof p.area==='string'&&p.area?{area:p.area}:{}),...(typeof p.status==='string'&&p.status!=='all'?{status:p.status}:{}),...(typeof p.q==='string'&&p.q?{q:p.q}:{})})}`;
 return <Shell profile={profile} areas={areas}><div className="mb-7 flex flex-wrap items-start justify-between gap-4"><div><p className="mb-2 text-xs font-semibold uppercase tracking-widest text-primary">Dobra organizacja. Jasne ustalenia.</p><h1 className="text-3xl font-bold tracking-tight">Twój tracker</h1><p className="mt-2 text-sm text-muted-foreground">Wszystko, co ustaliliście. W jednym miejscu.</p></div><Button asChild><Link href="/notes/new"><Plus size={18}/>Dodaj nową notatkę</Link></Button></div>
 <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">{[{label:'W tym widoku',value:rows.length,icon:ListTodo},{label:'Zadania (Z)',value:tasksCount,icon:Clock3},{label:'Informacje/Decyzje (I)',value:infoCount,icon:CheckCircle2},{label:'Zakończone',value:done.length,icon:NotebookPen}].map(s=><Card key={s.label} className="flex items-start justify-between"><div><p className="text-xs text-muted-foreground">{s.label}</p><p className="mt-2 text-3xl font-bold">{s.value}</p></div><s.icon size={20} className="text-primary"/></Card>)}</div>
 <div className="mb-5 flex gap-4 sm:gap-6 border-b border-border">
   <Link className={`pb-3 text-sm font-semibold transition-colors ${filterType==='all'?'border-b-2 border-primary text-primary':'text-muted-foreground hover:text-foreground'}`} href={typeUrl('all')}>Wszystkie <span className="ml-1 text-xs font-normal text-muted-foreground">({rows.length})</span></Link>
   <Link className={`pb-3 text-sm font-semibold transition-colors flex items-center gap-1.5 ${filterType==='task'?'border-b-2 border-primary text-primary':'text-muted-foreground hover:text-foreground'}`} href={typeUrl('task')}><span className="inline-flex items-center justify-center rounded-sm bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 font-bold px-1.5 py-0.2 text-[11px]">Z</span>Zadania</Link>
   <Link className={`pb-3 text-sm font-semibold transition-colors flex items-center gap-1.5 ${filterType==='info'?'border-b-2 border-primary text-primary':'text-muted-foreground hover:text-foreground'}`} href={typeUrl('info')}><span className="inline-flex items-center justify-center rounded-sm bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-bold px-1.5 py-0.2 text-[11px]">I</span>Informacje i decyzje</Link>
 </div>
 <form className="mb-5 grid gap-3 sm:grid-cols-[1fr_170px_170px_150px_auto]"><div className="relative"><Search size={16} className="absolute left-3 top-3 text-muted-foreground"/><Input name="q" defaultValue={typeof p.q==='string'?p.q:''} placeholder="Szukaj w tytułach i treści…" aria-label="Szukaj wpisu" className="pl-9"/></div><Select name="area" defaultValue={typeof p.area==='string'?p.area:''} aria-label="Obszar"><option value="">Wszystkie obszary</option>{areas.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</Select><Select name="status" defaultValue={typeof p.status==='string'?p.status:'all'} aria-label="Status"><option value="all">Wszystkie statusy</option><option value="active">Aktywne</option><option value="done">Zakończone</option></Select><Select name="type" defaultValue={filterType} aria-label="Rodzaj"><option value="all">Rodzaj: Wszystkie (Z + I)</option><option value="task">Rodzaj: Tylko Zadania (Z)</option><option value="info">Rodzaj: Tylko Informacje (I)</option></Select><Button variant="outline">Filtruj</Button></form>
 <div className="mb-3 flex justify-between text-xs text-muted-foreground"><span>{items.length} wpisów{rows.length===500?' · limit 500, zawęź filtry':''}</span><span>Posortowane od najnowszych</span></div>
 <TrackerList items={items} areas={areas} people={users} profile={profile} memberships={userMemberships} today={today}/>
 {!items.length&&<Card className="py-14 text-center"><CheckCheckIcon/><h2 className="mt-4 font-semibold">{areas.length?'Tutaj zaczyna się dobra organizacja':'Brak przypisanych obszarów'}</h2><p className="mx-auto mb-5 mt-2 max-w-md text-sm text-muted-foreground">{areas.length?'Dodaj notatkę ze spotkania, zdjęcie lub wpis ręczny. Możesz też zmienić filtry.':'Poproś administratora o przypisanie do obszaru w panelu Zespół i obszary.'}</p>{!!areas.length&&<Button asChild><Link href="/notes/new">Dodaj pierwszą notatkę</Link></Button>}</Card>}
 </Shell>;
}
function CheckCheckIcon(){return <ListTodo size={30} className="mx-auto text-primary"/>;}
