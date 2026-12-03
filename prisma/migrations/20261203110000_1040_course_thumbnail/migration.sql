UPDATE "CourseRevision" AS revision
SET "settings" = jsonb_set(revision."settings", '{thumbnail}', '"/course-thumbnails/1040-tax-credit-blueprint.webp"'::jsonb)
FROM "Course" AS course
WHERE revision."courseId" = course.id
  AND course.slug = '1040-tax-credit-blueprint-course-and-ebook'
  AND COALESCE(revision."settings" ->> 'thumbnail', '') = '';
