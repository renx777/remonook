Describe the problem and the resulting behavior.

Validation:
- Build and automated tests
- Android / iPad / desktop checks relevant to the change
- Staging account and storage isolation, if cloud behavior changes

Data changes:
- Schema migration and compatibility, or none
- Recovery plan if this changes persisted data

### Project memory

- [ ] Link the dated record in docs/project/changes and update HANDOVER.md.
- [ ] Record user cases, architecture decisions, verification, release scope and follow-up.
- [ ] Verify the test dashboard entry or document Pending and its retry action.
- [ ] Run `node scripts/check-project-log.mjs origin/main`.
