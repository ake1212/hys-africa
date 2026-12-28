-- Sample data for exploring the Africa Youth Talent League.
--
-- Everything here is fictional and labelled "Sample". Remove it all with
-- supabase/seed/remove-sample-data.sql.
--
-- Before running: create the accounts sample.<name>@example.com (amina, brian,
-- faith, kevin, grace, daniel, mercy, hassan as participants; esther and joseph
-- as staff) with: node supabase/seed/sample-signup.mjs . -- and make sure the test admin
-- (hys.test.admin@example.com) exists. Run as the database owner.

-- ---------------------------------------------------------------- helpers
create or replace function pg_temp.uid(xkey text) returns uuid language sql as $$
  select id from auth.users where email = 'sample.' || xkey || '@example.com';
$$;

create or replace function pg_temp.admin_id() returns uuid language sql as $$
  select id from auth.users where email = 'hys.test.admin@example.com';
$$;

-- Act as a user, so the real rules and functions run with their identity.
create or replace function pg_temp.act(xuser uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', xuser, 'role', 'authenticated')::text, false);
  select null::void;
$$;

create or replace function pg_temp.mk(
  xtitle text, xtrack text, xstage public.challenge_stage, xmode public.entry_mode, xorg uuid,
  xsummary text, xproblem text, xcommunity text, xexpected text,
  xopens timestamptz, xcloses timestamptz, xdeadline timestamptz, xresults timestamptz,
  xquota int, xpc boolean default false, xreq boolean default false, xteam_min smallint default null
) returns uuid language plpgsql as $$
declare
  v_id uuid;
begin
  perform pg_temp.act(pg_temp.admin_id());
  insert into public.challenges (
    track_slug, season_id, stage, entry_mode, team_min, team_max, organisation_id, title, summary, problem,
    community, background, materials, expected_submission, time_limit, safety, resources, opportunities,
    eligibility, min_age, max_age, advance_quota, tie_break, rewards,
    registration_opens_at, registration_closes_at, submission_deadline, results_at,
    peoples_choice, requires_advancement, appeal_days
  ) values (
    xtrack, (select id from public.seasons where is_active order by starts_on limit 1), xstage, xmode,
    case when xmode = 'team' then coalesce(xteam_min, 3) end, case when xmode = 'team' then 5 end,
    xorg, xtitle, xsummary, xproblem, xcommunity,
    'This is a sample challenge, made up to show how the platform works.',
    'Use low-cost, locally available materials where you can.',
    xexpected, 'About two weeks of part-time work.',
    'Work safely, and ask for help with anything electrical, sharp or hot.',
    'Free online guides, your local library and people in your community.',
    'Top entries are invited to the next stage and to meet sample partner organisations.',
    'Kenyan residents aged 18 to 35 with a finished profile.', 18, 35, xquota,
    'Highest score on Practical execution, then Potential value or impact, then the earlier final submission.',
    'Certificates for every finisher; the top entries move up a stage.',
    xopens, xcloses, xdeadline, xresults, xpc, xreq, 7
  ) returning id into v_id;
  update public.challenges set status = 'published', published_at = xopens where id = v_id;
  return v_id;
end;
$$;

create or replace function pg_temp.enter(xch uuid, xkey text, xat timestamptz, xteam uuid default null)
returns void language sql as $$
  insert into public.challenge_entries (challenge_id, user_id, registered_at, team_id)
  values (xch, pg_temp.uid(xkey), xat, xteam);
$$;

-- A submitted entry (version 1), alone or for a team.
create or replace function pg_temp.submit(
  xch uuid, xkey text, xtitle text, xbody text, xat timestamptz, xteam uuid default null, xdraft boolean default false
) returns uuid language plpgsql as $$
declare
  v_id uuid;
  v_by uuid := pg_temp.uid(xkey);
  v_links jsonb := jsonb_build_array(jsonb_build_object('url', 'https://example.com/sample-project', 'label', 'Project notes'));
begin
  insert into public.submissions (challenge_id, user_id, team_id, title, body, links, status, version, submitted_at,
                                  updated_by, created_at, updated_at)
  values (xch, case when xteam is null then v_by end, xteam, xtitle, xbody, v_links,
          case when xdraft then 'draft' else 'submitted' end::public.submission_status,
          case when xdraft then 0 else 1 end, case when xdraft then null else xat end, v_by, xat - interval '3 days', xat)
  returning id into v_id;
  if not xdraft then
    insert into public.submission_versions (submission_id, version, title, body, links, file_ids, submitted_by, submitted_at)
    values (v_id, 1, xtitle, xbody, v_links, '{}', v_by, xat);
  end if;
  return v_id;
end;
$$;

-- A finished score near xpct of every criterion's maximum.
create or replace function pg_temp.score(xsub uuid, xjudge text, xpct numeric, xfeedback text, xat timestamptz)
returns void language plpgsql as $$
declare
  v_assignment uuid;
  v_ch uuid := (select challenge_id from public.submissions where id = xsub);
  v_offset int := (select count(*)::int from public.judge_assignments where submission_id = xsub);
begin
  insert into public.judge_assignments (challenge_id, submission_id, judge_id, version, status, no_conflict_at,
                                        feedback, scored_at, assigned_by, assigned_at, updated_at)
  values (v_ch, xsub, pg_temp.uid(xjudge), 1, 'scored', xat - interval '1 day', xfeedback, xat,
          pg_temp.admin_id(), xat - interval '2 days', xat)
  returning id into v_assignment;
  insert into public.judge_scores (assignment_id, criterion_id, points)
  select v_assignment, c.id,
    greatest(0, least(c.max_points,
      round(c.max_points * least(1.0, xpct + (((c.position * 7 + v_offset * 3) % 5) - 2) * 0.03))))::smallint
  from public.challenge_criteria c where c.challenge_id = v_ch;
end;
$$;

create or replace function pg_temp.assign(xsub uuid, xjudge text, xat timestamptz) returns void language sql as $$
  insert into public.judge_assignments (challenge_id, submission_id, judge_id, version, status, assigned_by, assigned_at)
  select challenge_id, xsub, pg_temp.uid(xjudge), 1, 'assigned', pg_temp.admin_id(), xat
  from public.submissions where id = xsub;
$$;

create or replace function pg_temp.panel(xch uuid) returns void language sql as $$
  insert into public.challenge_judges (challenge_id, judge_id, added_by)
  values (xch, pg_temp.uid('esther'), pg_temp.admin_id()), (xch, pg_temp.uid('joseph'), pg_temp.admin_id());
$$;

-- ---------------------------------------------------------------- the data
do $seed$
declare
  n timestamptz := now();
  v_college uuid;
  v_community uuid;
  ch uuid;
  s uuid;
  t1 uuid;
  t2 uuid;
  subs uuid[];
begin
  if exists (select 1 from public.challenges where title like 'Sample:%') then
    raise exception 'Sample data is already loaded. Run remove-sample-data.sql first.';
  end if;
  if pg_temp.uid('joseph') is null or pg_temp.admin_id() is null then
    raise exception 'Create the sample accounts and the test admin first';
  end if;

  -- People: finished profiles.
  update public.profiles p set
    preferred_name = v.preferred, county_code = v.county, gender = v.gender::public.gender,
    occupation = v.occupation::public.occupation, interests = v.interests, skills = v.skills,
    onboarded_at = n - interval '70 days'
  from (values
    ('amina', 'Amina', 47, 'female', 'student', array['digital','agriculture'], array['Python','Design','Research']),
    ('brian', 'Brian', 42, 'male', 'seeking_work', array['energy','digital'], array['Electronics','Soldering']),
    ('faith', 'Faith', 32, 'female', 'student', array['agriculture'], array['Agronomy','Data collection']),
    ('kevin', 'Kev', 22, 'male', 'self_employed', array['digital'], array['JavaScript','Mobile apps']),
    ('grace', 'Grace', 42, 'female', 'employed', array['agriculture','energy'], array['Farming','Bookkeeping']),
    ('daniel', 'Dan', 32, 'male', 'student', array['energy','agriculture'], array['Welding','CAD']),
    ('mercy', 'Mercy', 47, 'female', 'student', array['digital','agriculture'], array['UX research','Writing']),
    ('hassan', null, 1, 'male', 'employed', array['energy'], array['Solar installation']),
    ('esther', 'Esther', 32, 'female', 'employed', array['agriculture','digital'], array['Mentoring']),
    ('joseph', 'Joseph', 42, 'male', 'employed', array['energy','digital'], array['Engineering'])
  ) as v(xkey, preferred, county, gender, occupation, interests, skills)
  where p.id = pg_temp.uid(v.xkey);

  insert into public.user_roles (user_id, role, granted_by)
  values (pg_temp.uid('esther'), 'judge', pg_temp.admin_id()), (pg_temp.uid('joseph'), 'judge', pg_temp.admin_id());

  -- Organisations and members.
  perform pg_temp.act(pg_temp.admin_id());
  insert into public.organisations (name, type, county_code, created_by)
  values ('Sample Rift Valley Technical College', 'institution', 32, pg_temp.admin_id()) returning id into v_college;
  insert into public.organisations (name, type, county_code, created_by)
  values ('Sample Kisumu Youth Innovators', 'community', 42, pg_temp.admin_id()) returning id into v_community;
  insert into public.organisation_members (organisation_id, user_id, role, joined_at)
  select v_college, pg_temp.uid(k), 'member'::public.org_member_role, n - interval '65 days' from unnest(array['amina','faith','kevin','daniel','mercy']) k
  union all
  select v_community, pg_temp.uid(k), 'member', n - interval '65 days' from unnest(array['brian','grace','hassan']) k
  union all
  select v_college, pg_temp.uid('esther'), 'organiser', n - interval '68 days'
  union all
  select v_community, pg_temp.uid('joseph'), 'organiser', n - interval '68 days';

  -- 1. Open, energy: people registered, one draft.
  ch := pg_temp.mk('Sample: Solar cold storage for market traders', 'energy', 'discovery', 'individual', null,
    'Keep fresh produce cool at open-air markets using solar power.',
    'Traders lose up to a third of their tomatoes, greens and fish to heat before the end of the day. Grid power is often unavailable at the market.',
    'Market traders, most of them women, and the families who rely on their income.',
    'A short write-up of your design, a sketch or photo of a model, and a cost estimate.',
    n - interval '5 days', n + interval '12 days', n + interval '20 days', n + interval '34 days', 5);
  perform pg_temp.enter(ch, 'hassan', n - interval '4 days');
  perform pg_temp.enter(ch, 'daniel', n - interval '3 days');
  perform pg_temp.submit(ch, 'daniel', 'Clay pot cooler with a solar fan',
    'Draft: two clay pots with wet sand between them, plus a small solar fan to speed up cooling.', n - interval '1 day', null, true);

  -- 2. Open, agriculture.
  ch := pg_temp.mk('Sample: Water-saving drip kits for smallholder farms', 'agriculture', 'discovery', 'individual', null,
    'Design a drip irrigation kit a small farm can build for under KES 3,000.',
    'Dry spells are getting longer, and bucket watering takes hours each day. Ready-made drip kits cost too much for most smallholders.',
    'Smallholder farmers growing vegetables on less than one acre.',
    'Your design, a parts list with prices, and how a farmer would set it up.',
    n - interval '2 days', n + interval '16 days', n + interval '24 days', n + interval '38 days', 5);
  perform pg_temp.enter(ch, 'grace', n - interval '1 day');
  perform pg_temp.enter(ch, 'faith', n - interval '1 day');

  -- 3. Open qualifier for one organisation, digital.
  ch := pg_temp.mk('Sample: SMS market prices for Kisumu farmers', 'digital', 'qualifier', 'individual', v_community,
    'Send farmers today''s crop prices by SMS so they sell at a fair price.',
    'Farmers often sell to middlemen without knowing the day''s price in town. Many have basic phones without data.',
    'Farmers around Kisumu who sell maize, beans and fish.',
    'A working prototype or a clickable mock-up, and how prices would be collected.',
    n - interval '6 days', n + interval '10 days', n + interval '18 days', n + interval '30 days', 3);
  perform pg_temp.enter(ch, 'brian', n - interval '5 days');

  -- 4. Open team challenge with two teams.
  ch := pg_temp.mk('Sample: Community e-waste repair hub', 'digital', 'regional', 'team', null,
    'Plan a neighbourhood hub that repairs phones and radios and recycles the rest safely.',
    'Broken phones and radios are thrown away or burned, releasing toxic smoke. Repair skills exist but are scattered.',
    'Households in informal settlements and young people looking for work.',
    'A team plan: services, tools, costs, safety and how the hub pays for itself.',
    n - interval '7 days', n + interval '14 days', n + interval '21 days', n + interval '35 days', 2);
  insert into public.teams (challenge_id, name, captain_id, invite_code, created_at)
  values (ch, 'Kisumu Makers', pg_temp.uid('brian'), 'KSMKR2', n - interval '6 days') returning id into t1;
  insert into public.teams (challenge_id, name, captain_id, invite_code, created_at)
  values (ch, 'Team Jua', pg_temp.uid('amina'), 'JUATM3', n - interval '5 days') returning id into t2;
  perform pg_temp.enter(ch, 'brian', n - interval '6 days', t1);
  perform pg_temp.enter(ch, 'grace', n - interval '6 days', t1);
  perform pg_temp.enter(ch, 'hassan', n - interval '5 days', t1);
  perform pg_temp.enter(ch, 'amina', n - interval '5 days', t2);
  perform pg_temp.enter(ch, 'kevin', n - interval '4 days', t2);
  perform pg_temp.enter(ch, 'mercy', n - interval '4 days', t2);
  perform pg_temp.submit(ch, 'brian', 'FixIt Corner: repair, reuse, recycle',
    'A container hub at the Kondele stage. Three trained repairers, a parts library and a monthly e-waste collection day with a licensed recycler.',
    n - interval '1 day', t1);
  perform pg_temp.submit(ch, 'amina', 'Jua Repair Hub (draft)',
    'Draft plan: a solar-powered repair kiosk with a booking line by SMS.', n - interval '2 days', t2, true);

  -- 5. Being judged, with a People's Choice vote in progress.
  ch := pg_temp.mk('Sample: Biogas from kitchen waste', 'energy', 'discovery', 'individual', null,
    'Turn household food waste into cooking gas.',
    'Families spend a large share of their income on charcoal and firewood, and the smoke harms their health.',
    'Households in towns and villages who cook with charcoal or firewood.',
    'A design, photos of a test unit if you built one, and how much gas it makes.',
    n - interval '45 days', n - interval '20 days', n - interval '10 days', n + interval '5 days', 3, true);
  perform pg_temp.panel(ch);
  perform pg_temp.enter(ch, k, n - interval '40 days') from unnest(array['brian','daniel','hassan','faith','kevin']) k;
  subs := array[
    pg_temp.submit(ch, 'brian', 'Drum digester for a family of six', 'A 200-litre drum digester fed with peelings and leftovers. In tests it gave about 40 minutes of cooking gas a day.', n - interval '11 days'),
    pg_temp.submit(ch, 'daniel', 'School kitchen biogas bag', 'A flexible bag digester sized for a school kitchen, with a simple pressure gauge made from a water bottle.', n - interval '12 days'),
    pg_temp.submit(ch, 'hassan', 'Solar-warmed digester for cool nights', 'A digester wrapped in black plastic and sawdust so it stays warm overnight and keeps producing gas.', n - interval '10 days' - interval '2 hours'),
    pg_temp.submit(ch, 'faith', 'Biogas plus fertiliser for kitchen gardens', 'Uses the slurry from the digester as fertiliser for a kitchen garden, closing the loop.', n - interval '13 days'),
    pg_temp.submit(ch, 'kevin', 'Gas level meter for home digesters', 'A cheap sensor and phone page that shows how much gas is left.', n - interval '11 days')
  ];
  perform pg_temp.score(subs[1], 'esther', 0.82, 'Strong, well-tested design. Add a safety note on gas leaks.', n - interval '6 days');
  perform pg_temp.score(subs[1], 'joseph', 0.78, 'Good measurements. The cost table could be clearer.', n - interval '5 days');
  perform pg_temp.score(subs[2], 'esther', 0.74, 'Nice idea for schools. Show how staff would feed it daily.', n - interval '4 days');
  perform pg_temp.assign(subs[2], 'joseph', n - interval '8 days');
  perform pg_temp.assign(subs[3], 'esther', n - interval '8 days');
  perform pg_temp.assign(subs[3], 'joseph', n - interval '8 days');
  perform pg_temp.score(subs[4], 'joseph', 0.80, 'Clever use of the slurry. More test data would help.', n - interval '3 days');
  perform pg_temp.assign(subs[4], 'esther', n - interval '8 days');
  perform pg_temp.assign(subs[5], 'esther', n - interval '8 days');
  perform pg_temp.assign(subs[5], 'joseph', n - interval '8 days');
  perform pg_temp.act(pg_temp.uid('amina')); perform public.cast_vote(ch, subs[1]);
  perform pg_temp.act(pg_temp.uid('mercy')); perform public.cast_vote(ch, subs[4]);
  perform pg_temp.act(pg_temp.uid('grace')); perform public.cast_vote(ch, subs[1]);
  perform pg_temp.act(pg_temp.uid('kevin')); perform public.cast_vote(ch, subs[3]);

  -- 6. Results released two days ago; an appeal is open.
  ch := pg_temp.mk('Sample: Mobile app for clinic queues', 'digital', 'discovery', 'individual', null,
    'Cut waiting times at public clinics with a simple queue app or SMS service.',
    'Patients wait four hours or more at busy clinics, often missing a day''s work.',
    'Patients at public health centres and the nurses who run them.',
    'A prototype or mock-up, and feedback from at least two people who use clinics.',
    n - interval '60 days', n - interval '38 days', n - interval '28 days', n - interval '3 days', 3);
  perform pg_temp.panel(ch);
  perform pg_temp.enter(ch, k, n - interval '55 days') from unnest(array['amina','mercy','kevin','brian','hassan','grace']) k;
  subs := array[
    pg_temp.submit(ch, 'amina', 'QueueSasa: SMS queue tickets', 'Patients text the clinic code and get a ticket number and an SMS when their turn is near.', n - interval '29 days'),
    pg_temp.submit(ch, 'mercy', 'Nurse-first triage board', 'A tablet board for nurses that sorts patients by need, tested with two nurses.', n - interval '30 days'),
    pg_temp.submit(ch, 'kevin', 'Clinic wait-time map', 'Shows live waiting times at nearby clinics so patients can pick a quieter one.', n - interval '29 days'),
    pg_temp.submit(ch, 'brian', 'USSD booking for basic phones', 'Book a time slot through a USSD menu that works on any phone.', n - interval '31 days'),
    pg_temp.submit(ch, 'hassan', 'Radio announcements for queues', 'A low-power FM announcer that calls ticket numbers in the waiting area.', n - interval '29 days'),
    pg_temp.submit(ch, 'grace', 'Paper ticket and SMS hybrid', 'Paper tickets with a QR code, plus an SMS reminder for those with phones.', n - interval '32 days')
  ];
  perform pg_temp.score(subs[1], 'esther', 0.88, 'Excellent: simple, tested and affordable. Well explained.', n - interval '10 days');
  perform pg_temp.score(subs[1], 'joseph', 0.86, 'Very practical. Think about clinics with weak network signal.', n - interval '9 days');
  perform pg_temp.score(subs[2], 'esther', 0.83, 'Great user research with nurses. The cost section is thin.', n - interval '10 days');
  perform pg_temp.score(subs[2], 'joseph', 0.80, 'Clear problem understanding. Plan for training staff.', n - interval '9 days');
  perform pg_temp.score(subs[3], 'esther', 0.78, 'Useful idea. Where does the live data come from?', n - interval '10 days');
  perform pg_temp.score(subs[3], 'joseph', 0.79, 'Good prototype. Explain how clinics would keep it updated.', n - interval '9 days');
  perform pg_temp.score(subs[4], 'esther', 0.72, 'Works on any phone, which is great. More testing needed.', n - interval '10 days');
  perform pg_temp.score(subs[4], 'joseph', 0.74, 'Solid idea; show a test with real patients.', n - interval '9 days');
  perform pg_temp.score(subs[5], 'esther', 0.65, 'Creative low-tech option. Check the licensing rules for FM.', n - interval '10 days');
  perform pg_temp.score(subs[5], 'joseph', 0.67, 'Interesting. The write-up needs more detail.', n - interval '9 days');
  perform pg_temp.score(subs[6], 'esther', 0.62, 'Inclusive idea. Explain how the QR codes are read.', n - interval '10 days');
  perform pg_temp.score(subs[6], 'joseph', 0.60, 'A good start. Add costs and a test.', n - interval '9 days');
  perform pg_temp.act(pg_temp.admin_id());
  perform public.release_results(ch);
  update public.challenges set results_released_at = n - interval '2 days' where id = ch;
  perform pg_temp.act(pg_temp.uid('brian'));
  perform public.file_appeal(ch, 'scoring',
    'Both judges asked for testing, but my write-up includes a test with twelve patients at Kondele clinic on page two. I think this section was missed.');

  -- 7. Finished: results out a month ago, appeal decided, advancement list published.
  ch := pg_temp.mk('Sample: Post-harvest storage for maize', 'agriculture', 'qualifier', 'individual', v_college,
    'Stop maize going bad between harvest and sale.',
    'Weevils and mould destroy a large share of stored maize, so farmers sell early at low prices.',
    'Maize farmers and the college''s partner farms in Nakuru.',
    'Your storage design, a test over at least two weeks, and the cost per bag.',
    n - interval '95 days', n - interval '75 days', n - interval '62 days', n - interval '32 days', 2);
  perform pg_temp.panel(ch);
  perform pg_temp.enter(ch, k, n - interval '90 days') from unnest(array['faith','amina','daniel','mercy','kevin']) k;
  subs := array[
    pg_temp.submit(ch, 'faith', 'Hermetic bag with a moisture card', 'Triple-layer hermetic bags plus a colour card that shows when the maize is too damp.', n - interval '63 days'),
    pg_temp.submit(ch, 'amina', 'Solar dryer before storage', 'A solar dryer that brings maize to safe moisture in two days before it goes into bags.', n - interval '64 days'),
    pg_temp.submit(ch, 'daniel', 'Metal silo from recycled drums', 'A small silo made from cleaned oil drums, sealed with a rubber gasket.', n - interval '63 days'),
    pg_temp.submit(ch, 'mercy', 'Storage check-in by SMS', 'Farmers text a code each week and get tips on checking their stored maize.', n - interval '65 days'),
    pg_temp.submit(ch, 'kevin', 'Ash and neem mix for small stores', 'A traditional ash and neem leaf mix, tested against untreated maize.', n - interval '63 days')
  ];
  perform pg_temp.score(subs[1], 'esther', 0.90, 'Outstanding testing and a clear cost per bag.', n - interval '40 days');
  perform pg_temp.score(subs[1], 'joseph', 0.88, 'Simple and effective. Ready for farmers.', n - interval '39 days');
  perform pg_temp.score(subs[2], 'esther', 0.84, 'Great dryer design. Pair it with good bags.', n - interval '40 days');
  perform pg_temp.score(subs[2], 'joseph', 0.83, 'Well built and documented.', n - interval '39 days');
  perform pg_temp.score(subs[3], 'esther', 0.71, 'Good reuse of drums. Check for food safety of the coating.', n - interval '40 days');
  perform pg_temp.score(subs[3], 'joseph', 0.70, 'Sturdy. The test was a little short.', n - interval '39 days');
  perform pg_temp.score(subs[4], 'esther', 0.68, 'Nice support idea, but it does not stop the damage itself.', n - interval '40 days');
  perform pg_temp.score(subs[4], 'joseph', 0.67, 'Clear writing. Add a storage method.', n - interval '39 days');
  perform pg_temp.score(subs[5], 'esther', 0.63, 'Low cost and local. Show more test results.', n - interval '40 days');
  perform pg_temp.score(subs[5], 'joseph', 0.62, 'Interesting, needs a control group.', n - interval '39 days');
  perform pg_temp.act(pg_temp.admin_id());
  perform public.release_results(ch);
  update public.challenges set results_released_at = n - interval '31 days' where id = ch;
  insert into public.appeals (challenge_id, submission_id, filed_by, reason, details, status, response, decided_by, decided_at, created_at)
  values (ch, subs[3], pg_temp.uid('daniel'), 'scoring',
    'I believe the food-safety comment is wrong because the drums were lined with food-grade plastic, as shown in my photos.',
    'dismissed',
    'Thank you. We re-checked the photos with both judges. The lining is not shown clearly, so the scores stand. Well done on a sturdy design.',
    pg_temp.admin_id(), n - interval '27 days', n - interval '30 days');
  perform public.prepare_advancement(ch);
  perform public.publish_advancement(ch);
  update public.challenges set advancement_published_at = n - interval '22 days' where id = ch;

  -- 8. Open only to people who advanced in agriculture (Faith and Amina).
  ch := pg_temp.mk('Sample: Regional agri-innovation final', 'agriculture', 'regional', 'team', null,
    'Teams of qualifiers build and test one farm idea with a partner farm.',
    'Good farm ideas stall because they are never tested on a real farm for a full season.',
    'Smallholder farmers in the Rift Valley and their families.',
    'A team report: what you built, test results from the partner farm, and next steps.',
    n - interval '3 days', n + interval '25 days', n + interval '40 days', n + interval '60 days', 1, false, true, 2::smallint);
  insert into public.teams (challenge_id, name, captain_id, invite_code, created_at)
  values (ch, 'Shamba Smart', pg_temp.uid('faith'), 'SHMBA4', n - interval '2 days') returning id into t1;
  perform pg_temp.enter(ch, 'faith', n - interval '2 days', t1);
  perform pg_temp.enter(ch, 'amina', n - interval '1 day', t1);

  perform set_config('request.jwt.claims', '', false);
end;
$seed$;
