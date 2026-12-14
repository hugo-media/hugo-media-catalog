-- Retain all existing event types and allow saved-product analytics.
SET LOCAL lock_timeout = '3s';
ALTER TABLE public.hmg_catalog_events
  DROP CONSTRAINT hmg_catalog_events_event_type_check,
  ADD CONSTRAINT hmg_catalog_events_event_type_check CHECK (
    event_type IN ('page_view','product_view','telegram_click','catalog_click',
                   'cart_add','compare_add','bundle_select','search_no_results','favorite_add')
  );
