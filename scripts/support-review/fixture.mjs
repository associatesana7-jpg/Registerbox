import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
export async function fixture(){
const {PGlite}=createRequire(import.meta.url)('@electric-sql/pglite');
const db=new PGlite();
const uid=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const query=async sql=>(await db.query(sql)).rows;
const scalar=async sql=>Object.values((await query('select '+sql))[0])[0];
const exec=sql=>db.exec(sql);

await exec(`create role authenticated; create role anon; create role service_role; create schema auth;create schema private;
create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;
set test.uid='${uid(1)}';
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
insert into auth.users values('${uid(1)}','buyer@example.test',now()),('${uid(2)}',null,null);
create table staff_profiles(user_id uuid primary key,status text);
create table staff_roles(staff_user_id uuid,role_id int);
create table role_permissions(role_id int,permission_id int);
create table permissions(id int,key text);
insert into staff_profiles values('${uid(3)}','active');
insert into staff_roles values('${uid(3)}',1);
insert into role_permissions values(1,1);
insert into permissions values(1,'application.update');
create table applications(id uuid primary key,business_id uuid,assigned_staff_id uuid,status text,certificate_document_id uuid,deleted_at timestamptz);
create table service_checkout_orders(id uuid primary key,user_id uuid,business_id uuid,application_id uuid,status text,provider_mode text,paid_at timestamptz,package_title text);
insert into applications values('${uid(4)}','${uid(5)}',null,'DRAFT');
insert into service_checkout_orders values('${uid(6)}','${uid(1)}','${uid(5)}','${uid(4)}','authorized','live',null,'GST'),('${uid(7)}','${uid(1)}',null,null,'paid','live',now(),'Historical');`);
const foundation=readFileSync('supabase/migrations/20260930182013_control_center_foundation.sql','utf8');
await exec('create table business_profiles(id uuid primary key);insert into business_profiles values(\''+uid(5)+'\');'+foundation.match(/create table public.notification_runs [\s\S]*?\n\);/)[0]);
await exec(readFileSync('supabase/migrations/20261222183841_paid_support.sql','utf8'));
await exec(`alter table business_profiles add column user_id uuid,add column deleted_at timestamptz,add column questionnaire jsonb default '{}';
alter table applications add column service_id uuid, add column created_at timestamptz default now(), add column application_number text, add column submission_mode text;
create table services(id uuid primary key,slug text,service_fee numeric);
insert into services values('${uid(18)}','udyam',0);`);
await exec(readFileSync('supabase/migrations/20261222190302_free_udyam_support.sql','utf8'));
return {db,query,scalar,exec,uid};
}
