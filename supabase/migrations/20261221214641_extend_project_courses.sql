-- Keep legacy course codes readable and writable. NULL denotes a travel letter.
alter table tmu_private.entries
  drop constraint entries_course_check,
  add constraint entries_course_check check (
    course in ('CRI 300','CSE 100','EID 100','GCM 810','CRI 500','CMN 448')
  );
