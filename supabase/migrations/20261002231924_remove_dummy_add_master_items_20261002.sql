
BEGIN;

WITH candidates AS (
  SELECT id, parent_id
  FROM public.master_data
  WHERE data_type='ITEM'
    AND (
      lower(name) ~ '(^|[-_[:space:]])add[[:space:]_-]*[0-9]+[?]*$'
      OR lower(name) ~ '(^|[-_[:space:]])add[[:space:]_-]*[0-9]+[?]*[-_[:space:]]'
      OR lower(name) LIKE '%-add%'
      OR lower(name) LIKE '% add%'
    )
),
deleted AS (
  DELETE FROM public.master_data m
  USING candidates c
  WHERE m.id=c.id
  RETURNING m.id
),
affected AS (
  SELECT DISTINCT parent_id
  FROM candidates
),
ranked AS (
  SELECT m.id,
         ROW_NUMBER() OVER (
           PARTITION BY m.parent_id
           ORDER BY m.sort_order, m.id
         ) AS new_sort_order
  FROM public.master_data m
  JOIN affected a ON a.parent_id=m.parent_id
  WHERE m.data_type='ITEM'
)
UPDATE public.master_data m
SET sort_order=r.new_sort_order,
    updated_at=now()
FROM ranked r
WHERE m.id=r.id;

COMMIT;
