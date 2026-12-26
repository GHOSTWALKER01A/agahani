#!/bin/sh
# Runs inside the "backup" container. Prints how many rows the append-only tables have, for example:
#   activity_logs=120;stock_movements=48;...
# The app never deletes from these tables, so a dump taken afterwards must hold at least as many.
set -eu
psql "${DIRECT_URL%%\?*}" -At -v ON_ERROR_STOP=1 -c "
  select concat_ws(';',
    'activity_logs=' || (select count(*) from public.activity_logs),
    'stock_movements=' || (select count(*) from public.stock_movements),
    'assistance_repayments=' || (select count(*) from public.assistance_repayments),
    'consent_history=' || (select count(*) from public.consent_history))"
