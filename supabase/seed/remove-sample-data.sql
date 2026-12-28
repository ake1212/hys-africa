-- Removes everything created by sample-data.sql: the "Sample:" challenges
-- (with their entries, teams, submissions, scores, results, appeals and
-- votes), the two "Sample" organisations and the sample.*@example.com
-- accounts. Run as the database owner.
--
-- Files uploaded by sample accounts stay in storage. Delete them from the
-- dashboard's Storage page if any were added while exploring.

begin;

delete from public.challenges where title like 'Sample:%';

delete from public.organisations
where name in ('Sample Rift Valley Technical College', 'Sample Kisumu Youth Innovators');

delete from auth.users where email like 'sample.%@example.com';

commit;
