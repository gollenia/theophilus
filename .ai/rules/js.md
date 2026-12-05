---

paths:

- 'resources/js/**'

---

# Js

## Follow Biome for JavaScript and TypeScript

Follow the project's biome.json when editing JavaScript, TypeScript, or TSX. Before finishing, run `npx biome check resources/js` and resolve introduced errors and warnings. Use biome-ignore only for a verified false positive or technically necessary exception, with a specific explanation; never suppress a finding merely to pass the check.

## Component Architecture

Page components must primarily compose existing components and connect them to page data. Extract independent UI components, dialogs, widgets, and substantial interaction logic into dedicated files from the beginning. Separate reusable infrastructure from domain-specific behavior. Before implementing a feature, inspect existing components and hooks for reuse. Avoid defining multiple substantial React components in a single file. Files exceeding 300 lines must be reviewed for separation of responsibilities. Files exceeding 500 lines require explicit architectural justification. Do not postpone necessary component extraction until a second use case appears. Refactoring must separate responsibilities, not merely relocate large files. Architectural requirements are part of the implementation, not optional follow-up work.
