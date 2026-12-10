
create schema if not exists rollback_20260926_1816;

create table rollback_20260926_1816.master_data as table public.master_data;
create table rollback_20260926_1816.staff as table public.staff;
create table rollback_20260926_1816.reports as table public.reports;
create table rollback_20260926_1816.report_history as table public.report_history;
create table rollback_20260926_1816.audit_log as table public.audit_log;
create table rollback_20260926_1816.migration_errors as table public.migration_errors;
create table rollback_20260926_1816.access_settings as table public.access_settings;
create table rollback_20260926_1816.edit_permissions as table public.edit_permissions;

comment on schema rollback_20260926_1816 is 'Rollback snapshot created 2026-09-26 18:16 WIB. Source code checkpoint: GitHub commit 567c01fd6caa38415a11652eeb85fd9b2586e4a1. Do not modify.';
