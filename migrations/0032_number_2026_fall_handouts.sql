WITH revisions(id, previous_key, new_key, new_size) AS (
  VALUES
    ('2026-fall-a1', 'conference-handouts/2026-fall/2026-fall-a1.pdf', 'conference-handouts/2026-fall/2026-fall-a1-numbered.pdf', 18511059),
    ('2026-fall-a2', 'conference-handouts/2026-fall/2026-fall-a2.pdf', 'conference-handouts/2026-fall/2026-fall-a2-numbered.pdf', 6139107),
    ('2026-fall-a3', 'conference-handouts/2026-fall/2026-fall-a3-framed.pdf', 'conference-handouts/2026-fall/2026-fall-a3-numbered.pdf', 11346020),
    ('2026-fall-b1', 'conference-handouts/2026-fall/2026-fall-b1.pdf', 'conference-handouts/2026-fall/2026-fall-b1-numbered.pdf', 23271050),
    ('2026-fall-b2', 'conference-handouts/2026-fall/2026-fall-b2.pdf', 'conference-handouts/2026-fall/2026-fall-b2-numbered.pdf', 11402331),
    ('2026-fall-b3', 'conference-handouts/2026-fall/2026-fall-b3.pdf', 'conference-handouts/2026-fall/2026-fall-b3-numbered.pdf', 15401199),
    ('2026-fall-required', 'conference-handouts/2026-fall/2026-fall-required.pdf', 'conference-handouts/2026-fall/2026-fall-required-numbered.pdf', 39766023),
    ('2026-fall-a-luncheon', 'conference-handouts/2026-fall/2026-fall-a-luncheon.pdf', 'conference-handouts/2026-fall/2026-fall-a-luncheon-numbered.pdf', 5463979),
    ('2026-fall-b-luncheon', 'conference-handouts/2026-fall/2026-fall-b-luncheon.pdf', 'conference-handouts/2026-fall/2026-fall-b-luncheon-numbered.pdf', 4283591),
    ('2026-fall-complete', 'conference-handouts/2026-fall/2026-fall-complete.pdf', 'conference-handouts/2026-fall/2026-fall-complete-numbered.pdf', 135041805)
), matched AS MATERIALIZED (
  SELECT revisions.* FROM revisions
  JOIN conference_handout_files f ON f.id=revisions.id AND f.object_key=revisions.previous_key
  WHERE f.event_slug='2026-fall'
)
UPDATE conference_handout_files AS f
SET object_key=matched.new_key, byte_size=matched.new_size
FROM matched
WHERE f.id=matched.id AND (SELECT COUNT(*) FROM matched)=10;
