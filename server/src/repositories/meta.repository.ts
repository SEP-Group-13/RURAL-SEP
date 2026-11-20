import { pool } from '@/utils/database.js'

export const dbMetaGetInfo = async () => {
  const [yearsResult, refreshedAtResult, contactDetailsResult, unlinkedResult] =
    await Promise.all([
      pool.query<{ year: number }>(`
        SELECT DISTINCT year
        FROM (
          SELECT EXTRACT(YEAR FROM enrollment_date)::integer AS year FROM participant
          UNION
          SELECT EXTRACT(YEAR FROM start_datetime)::integer FROM inperson_burden_events
          UNION
          SELECT EXTRACT(YEAR FROM start_date)::integer FROM survey_results
          UNION
          SELECT EXTRACT(YEAR FROM start_tm)::integer FROM test_data_surveys
        ) data_years
        WHERE year IS NOT NULL
        ORDER BY year
      `),
      pool.query<{ refreshed_at: string }>(`
        SELECT COALESCE(
          (SELECT MAX(inserted_date) FROM survey_results),
          (SELECT MAX(timestamp) FROM notification_sent),
          (SELECT MAX(timestamp) FROM survey_step_viewed),
          (SELECT MAX(start_datetime) FROM inperson_burden_events),
          (SELECT MAX(start_tm) FROM test_data_surveys),
          (SELECT MAX(enrollment_date)::timestamp AT TIME ZONE 'UTC' FROM participant)
        ) AT TIME ZONE 'UTC' AS refreshed_at
      `),
      pool.query<{ name: boolean; email: boolean; phone: boolean }>(`
        SELECT
          FALSE AS name,
          EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND (table_name = 'email_send' AND column_name = 'to_email_address'
                OR table_name = 'email_delivery' AND column_name = 'delivery_recipient')
          ) AS email,
          EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND (table_name = 'test_data_surveys' AND column_name = 'phone'
                OR table_name = 'sms_send' AND column_name = 'phone_number')
          ) AS phone
      `),
      pool.query<{ count: string }>(`
        WITH identifiers AS (
          SELECT participant_identifier FROM inperson_burden_events
          UNION ALL SELECT participant_identifier FROM bmx_j
          UNION ALL SELECT participant_identifier FROM bpx_j
          UNION ALL SELECT participant_identifier FROM lux_j
          UNION ALL SELECT participant_identifier FROM dxx_j
          UNION ALL SELECT participant_identifier FROM test_data_surveys
          UNION ALL SELECT participant_identifier FROM survey_results
          UNION ALL SELECT participant_identifier FROM survey_step_results
          UNION ALL SELECT participant_identifier FROM survey_step_viewed
          UNION ALL SELECT participant_identifier FROM notification_sent
          UNION ALL SELECT participant_identifier FROM email_send
          UNION ALL SELECT participant_identifier FROM email_delivery
          UNION ALL SELECT participant_identifier FROM email_open
          UNION ALL SELECT participant_identifier FROM email_click
          UNION ALL SELECT participant_identifier FROM email_bounce
          UNION ALL SELECT participant_identifier FROM email_complaint
          UNION ALL SELECT participant_identifier FROM sms_send
          UNION ALL SELECT participant_identifier FROM sms_delivery
          UNION ALL SELECT participant_identifier FROM sms_failure
          UNION ALL SELECT participant_identifier FROM sms_link_clicked
          UNION ALL SELECT participant_identifier FROM sms_opt_out
          UNION ALL SELECT participant_identifier FROM push_notification_sent
          UNION ALL SELECT participant_identifier FROM push_notification_opened
        )
        SELECT COUNT(*)::text AS count
        FROM identifiers i
        WHERE NOT EXISTS (
          SELECT 1 FROM participant p
          WHERE p.participant_identifier = i.participant_identifier
        )
      `),
    ])

  const refreshedAt = refreshedAtResult.rows[0]?.refreshed_at
  if (!refreshedAt) {
    throw new Error('No data timestamps are available')
  }

  return {
    dataSourceMode: 'internal',
    contactDetails: contactDetailsResult.rows[0] ?? {
      name: false,
      email: false,
      phone: false,
    },
    years: yearsResult.rows.map(({ year }) => year),
    dataRefreshedAt: new Date(refreshedAt).toISOString(),
    unlinkedRecordCount: Number(unlinkedResult.rows[0]?.count ?? 0),
  }
}

export const dbMetaGetColumns = async () => {
  const [columnsResult, valuesResult] = await Promise.all([
    pool.query<{ name: string; data_type: string }>(`
      SELECT column_name AS name, data_type
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'participant'
      ORDER BY ordinal_position
    `),
    pool.query<{ name: string; values: string[] }>(`
      SELECT 'final_study_status' AS name,
             ARRAY(SELECT DISTINCT final_study_status FROM participant ORDER BY 1) AS values
      UNION ALL
      SELECT 'dropout_reason',
             ARRAY(SELECT DISTINCT dropout_reason FROM participant
                   WHERE dropout_reason IS NOT NULL ORDER BY 1)
      UNION ALL
      SELECT 'education_level',
             ARRAY(SELECT DISTINCT education_level FROM participant ORDER BY 1)
      UNION ALL
      SELECT 'employment_status',
             ARRAY(SELECT DISTINCT employment_status FROM participant ORDER BY 1)
      UNION ALL
      SELECT 'gender_sex',
             ARRAY(SELECT DISTINCT gender_sex FROM participant ORDER BY 1)
    `),
  ])

  const valuesByName = new Map(
    valuesResult.rows.map(({ name, values }) => [name, values]),
  )

  return {
    columns: columnsResult.rows.map(({ name, data_type }) => {
      const values = valuesByName.get(name)
      return {
        name,
        type: values
          ? 'categorical'
          : data_type === 'smallint' || data_type === 'numeric' ||
              data_type === 'integer' || data_type === 'bigint' ||
              data_type === 'double precision'
            ? 'numeric'
            : 'text',
        ...(values ? { values } : {}),
        isDefault: [
          'participant_identifier',
          'age',
          'final_study_status',
          'education_level',
          'employment_status',
          'gender_sex',
        ].includes(name),
      }
    }),
  }
}

export const dbMetaGetBurdenPresets = async () => {
  // The current schema has no burden-preset or band configuration tables.
  return { presets: [] }
}
