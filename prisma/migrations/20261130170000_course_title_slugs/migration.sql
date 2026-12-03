BEGIN;

ALTER TABLE "Course" ADD COLUMN "learnPressKey" TEXT;
CREATE UNIQUE INDEX "Course_learnPressKey_key" ON "Course"("learnPressKey");

DO $migration$
DECLARE
  imported RECORD;
  base_slug TEXT;
  candidate TEXT;
  suffix INTEGER;
BEGIN
  FOR imported IN
    SELECT c.id, c.slug, COALESCE(published.title, latest.title, 'course') AS title
    FROM "Course" c
    LEFT JOIN "CourseRevision" published ON published.id = c."publishedRevisionId"
    LEFT JOIN LATERAL (
      SELECT r.title
      FROM "CourseRevision" r
      WHERE r."courseId" = c.id
      ORDER BY r.version DESC
      LIMIT 1
    ) latest ON true
    WHERE c.slug ~ '^learnpress-[0-9a-f]{24}$'
    ORDER BY c."createdAt", c.id
  LOOP
    base_slug := trim(BOTH '-' FROM left(regexp_replace(
      lower(regexp_replace(normalize(imported.title, NFKD), U&'[\0300-\036f]', '', 'g')),
      '[^a-z0-9]+', '-', 'g'
    ), 120));
    IF base_slug = '' THEN
      base_slug := 'course';
    ELSIF base_slug ~ '^learnpress-[0-9a-f]{24}$' THEN
      base_slug := base_slug || '-course';
    END IF;
    candidate := base_slug;
    suffix := 2;
    WHILE EXISTS (SELECT 1 FROM "Course" WHERE slug = candidate) LOOP
      candidate := base_slug || '-' || suffix;
      suffix := suffix + 1;
    END LOOP;
    UPDATE "Course"
    SET "learnPressKey" = imported.slug, slug = candidate
    WHERE id = imported.id;
  END LOOP;
END
$migration$;

COMMIT;
