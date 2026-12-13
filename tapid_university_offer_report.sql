-- University "Offers & pay" tab. Aggregates only: the university never sees a single offer, letter or message.
-- Pay figures come from accepted offers and are hidden until a group has 3 accepted offers with that kind of pay.
create or replace function public.tapid_offer_report_for(p_school text, p_from timestamptz default null, p_to timestamptz default null)
returns jsonb language sql stable security definer set search_path to '' as $fn$
with o as (
  select c.candidate_status st, c.offer_salary pay, c.offer_salary_period per, c.company_id,
    case c.offer_type when 'internship' then 'Internship' when 'full_time' then 'Full time' when 'part_time' then 'Part time' when 'co_op' then 'Co-op' else 'Not specified' end typ,
    nullif(btrim(c.offer_location), '') loc, nullif(btrim(c.event_name), '') ev,
    extract(epoch from (c.offer_sent_at - c.connected_at)) / 86400.0 d_offer,
    extract(epoch from (c.student_responded_at - c.offer_sent_at)) / 86400.0 d_answer,
    (c.offer_letter_path is not null) letter, (c.offer_return_path is not null) signed,
    coalesce(public.tapid_program_college(p_school, p.major), 'Other / not listed') college,
    coalesce(nullif(btrim(p.major), ''), 'Not listed') major,
    coalesce(nullif(btrim(p.school_year), ''), 'Not listed') yr,
    (c.candidate_status in ('accepted_offer', 'internship', 'job')) acc
  from public.employer_connections c join public.profiles p on p.id = c.student_user_id
  where public.tapid_school_key(p.school) = public.tapid_school_key(p_school) and c.offer_sent_at is not null
    and (p_from is null or c.offer_sent_at >= p_from) and (p_to is null or c.offer_sent_at < p_to)
),
g as (
  select case when grouping(college) = 0 then 'college' when grouping(major) = 0 then 'major' when grouping(yr) = 0 then 'year' when grouping(typ) = 0 then 'type' else 'all' end dim,
    coalesce(college, major, yr, typ, 'All') label,
    count(*) sent, count(*) filter (where acc) accepted, count(*) filter (where st = 'passed') declined,
    count(*) filter (where not acc and st is distinct from 'passed') pending,
    count(*) filter (where acc and per = 'hour' and pay is not null) hn, avg(pay) filter (where acc and per = 'hour') ha,
    count(*) filter (where acc and per = 'year' and pay is not null) yn, avg(pay) filter (where acc and per = 'year') ya
  from o group by grouping sets ((college), (major), (yr), (typ), ())
),
j as (
  select dim, label, sent, accepted, jsonb_build_object('label', label, 'sent', sent, 'accepted', accepted, 'declined', declined, 'pending', pending,
    'hourly_n', hn, 'hourly_avg', case when hn >= 3 then round(ha, 2) end, 'salary_n', yn, 'salary_avg', case when yn >= 3 then round(ya) end) "row"
  from g
),
t as (
  select count(*) filter (where d_offer is not null) n1, percentile_cont(0.5) within group (order by d_offer) m1,
         count(*) filter (where d_answer is not null and acc) n2, percentile_cont(0.5) within group (order by d_answer) filter (where acc) m2,
         count(*) filter (where letter) letters, count(*) filter (where signed) signed
  from o
)
select jsonb_build_object(
  'min_offers', 3,
  'totals', coalesce((select "row" from j where dim = 'all'), jsonb_build_object('sent', 0, 'accepted', 0, 'declined', 0, 'pending', 0)),
  'days_to_offer', (select case when n1 >= 3 then round(m1::numeric, 1) end from t),
  'days_to_accept', (select case when n2 >= 3 then round(m2::numeric, 1) end from t),
  'letters', (select letters from t), 'signed', (select signed from t),
  'colleges', coalesce((select jsonb_agg("row" order by sent desc, label) from j where dim = 'college'), '[]'::jsonb),
  'majors', coalesce((select jsonb_agg("row" order by sent desc, label) from j where dim = 'major'), '[]'::jsonb),
  'years', coalesce((select jsonb_agg("row" order by label) from j where dim = 'year'), '[]'::jsonb),
  'types', coalesce((select jsonb_agg("row" order by sent desc, label) from j where dim = 'type'), '[]'::jsonb),
  'employers', coalesce((select jsonb_agg(jsonb_build_object('label', name, 'sent', sent, 'accepted', accepted) order by accepted desc, sent desc, name)
      from (select coalesce(co.name, 'Employer') name, count(*) sent, count(*) filter (where o.acc) accepted from o left join public.companies co on co.id = o.company_id group by 1 order by 3 desc, 2 desc, 1 limit 12) e), '[]'::jsonb),
  'fairs', coalesce((select jsonb_agg(jsonb_build_object('label', name, 'sent', sent, 'accepted', accepted) order by sent desc, name)
      from (select coalesce(ev, 'Not from a fair') name, count(*) sent, count(*) filter (where acc) accepted from o group by 1 order by 2 desc, 1 limit 12) f), '[]'::jsonb),
  'locations', coalesce((select jsonb_agg(jsonb_build_object('label', name, 'accepted', n) order by n desc, name)
      from (select coalesce(loc, 'Not listed') name, count(*) n from o where acc group by 1 order by 2 desc, 1 limit 10) l), '[]'::jsonb)
);
$fn$;

create or replace function public.university_offer_report(p_from timestamptz default null, p_to timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path to '' as $fn$
declare v_school text;
begin
  v_school := public.current_university_school();
  if v_school is null then raise exception 'University administrator access required' using errcode = '42501'; end if;
  return public.tapid_offer_report_for(v_school, p_from, p_to);
end $fn$;

revoke all on function public.tapid_offer_report_for(text, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.university_offer_report(timestamptz, timestamptz) from public, anon;
grant execute on function public.university_offer_report(timestamptz, timestamptz) to authenticated;
