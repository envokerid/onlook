---
"@studio/app": minor
---

A Components tab in the Sidebar lists the shadcn/ui components a project's `components.json` points to, with what each one exports. Clicking a component opens its preview on the canvas, showing its variants, in a project with a preview page. New Drafts have one, and the agent writes a preview beside each component it adds. In a project with a `components.json`, the agent, and an agent connected to Onlook over MCP, builds reusable pieces of a design as shadcn/ui components and composes pages from them, and the Components tab shows a new component as soon as its file is written. New Draft now starts as a React app with Tailwind, shadcn/ui and a Button component on any Mac with Node or Bun installed, and as a plain page on one without.
