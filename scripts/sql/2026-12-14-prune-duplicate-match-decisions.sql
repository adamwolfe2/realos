-- One-off: delete LeadMatchDecision rows that repeat the previous decision
-- for the same resident (appfolio-sync wrote one per run per unmatched
-- resident until fix/db-trim-match-decisions). For every resident and every
-- time t, "latest decision at or before t" is unchanged, because only rows
-- identical to the row right before them are removed.
--
-- Never deleted: the first row per resident, manual decisions
-- (MANUAL_MATCH / MANUAL_UNLINK), reviewed rows, rows without a resident.
--
-- Run inside BEGIN; check the count; COMMIT. Then, scoped to this table only:
--   VACUUM (FULL, ANALYZE) "LeadMatchDecision";

WITH ordered AS (
  SELECT
    id, "propertyId", status, "leadId", method, confidence, evidence, "applicationId",
    "reviewedAt", "reviewedByUserId",
    LAG("propertyId")    OVER w AS p_property,
    LAG(status)          OVER w AS p_status,
    LAG("leadId")        OVER w AS p_lead,
    LAG(method)          OVER w AS p_method,
    LAG(confidence)      OVER w AS p_conf,
    LAG(evidence)        OVER w AS p_evidence,
    LAG("applicationId") OVER w AS p_app,
    ROW_NUMBER()         OVER w AS rn
  FROM "LeadMatchDecision"
  WHERE "residentId" IS NOT NULL
  WINDOW w AS (PARTITION BY "residentId" ORDER BY "createdAt", id)
)
DELETE FROM "LeadMatchDecision" d
USING ordered o
WHERE d.id = o.id
  AND o.rn > 1
  AND o.status IN ('MATCHED', 'REVIEW_REQUIRED', 'AMBIGUOUS', 'UNMATCHED')
  AND o."reviewedAt" IS NULL
  AND o."reviewedByUserId" IS NULL
  AND o."propertyId" IS NOT DISTINCT FROM o.p_property
  AND o.status = o.p_status
  AND o."leadId" IS NOT DISTINCT FROM o.p_lead
  AND o.method = o.p_method
  AND o.confidence = o.p_conf
  AND o.evidence IS NOT DISTINCT FROM o.p_evidence
  AND o."applicationId" IS NOT DISTINCT FROM o.p_app;
