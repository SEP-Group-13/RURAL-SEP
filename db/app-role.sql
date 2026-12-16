\set ON_ERROR_STOP on
\getenv app_user RURAL_APP_USER
\getenv app_password RURAL_APP_PASSWORD

BEGIN;

-- Keep ownership with the bootstrap user and give Express a separate login.
-- Check before altering a password, including when rerunning on an existing volume.
SELECT :'app_user' <> current_user
   AND octet_length(:'app_user') BETWEEN 1 AND current_setting('max_identifier_length')::integer
   AND NOT EXISTS (
       SELECT FROM pg_catalog.pg_roles
       WHERE rolname = :'app_user'
         AND (NOT rolcanlogin OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls
              OR has_database_privilege(oid, current_database(), 'CREATE'))
   ) AS valid_app_user \gset
\if :valid_app_user
\else
    DO $$ BEGIN RAISE EXCEPTION 'PGUSER must name a separate restricted application login'; END $$;
\endif

SELECT format('CREATE ROLE %I LOGIN', :'app_user')
WHERE NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = :'app_user') \gexec
ALTER ROLE :"app_user" PASSWORD :'app_password';

REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO :"app_user";

-- Import inserts rows and provenance. Removal deletes them. Neither needs UPDATE,
-- TRUNCATE, DDL, or access to unrelated tables.
GRANT SELECT, INSERT, DELETE ON
    public.import_file,
    public.participant,
    public.inperson_burden_events,
    public.bmx_j, public.bpx_j, public.lux_j, public.dxx_j,
    public.test_data_surveys,
    public.survey_results, public.survey_step_results, public.survey_step_viewed,
    public.notification_sent,
    public.email_send, public.email_delivery, public.email_open, public.email_click,
    public.email_bounce, public.email_complaint,
    public.sms_send, public.sms_delivery, public.sms_failure, public.sms_link_clicked, public.sms_opt_out,
    public.push_notification_sent, public.push_notification_opened
TO :"app_user";
GRANT USAGE ON SEQUENCE public.import_file_import_file_id_seq TO :"app_user";

COMMIT;
