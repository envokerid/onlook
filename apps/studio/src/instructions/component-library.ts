const SHADCN_WAY =
  'written the way shadcn writes them and the existing ones are: variants through `cva`, classes merged ' +
  'with `cn`, `className` and the native props passed through. Pages compose those components and import them ' +
  'through the project’s alias rather than repeating their markup, and a pattern used more than once becomes ' +
  'one. When shadcn already ships the component, it is added with the shadcn CLI, not written by hand.';

const previewFile = (reader: string, frame: string): string =>
  'Each component has a `<name>.preview.tsx` beside it whose default export shows it in use: its variants, ' +
  'sizes and states, filled with realistic content and composed the way a page would use it. Onlook opens ' +
  `\`/preview/<name>\` in a ${frame} when the ${reader} picks the component in the Components panel, so a component ` +
  'added or changed gets its preview file written or updated in the same change.';

/** `user` for the Onlook Agent's briefing, `person` for an outside agent's reply. */
export function componentLibraryGuidance({ dir, preview }: { dir: string; preview: boolean }, reader: 'user' | 'person' = 'user'): string {
  return (
    `This project keeps its reusable UI as shadcn/ui components, one component per file in \`${dir}\`, ` +
    `which the ${reader} browses in Onlook’s Components panel. Each reusable piece of the design is a component there, ${SHADCN_WAY}` +
    (preview ? ` ${previewFile(reader, reader === 'user' ? 'frame' : 'Frame')}` : '')
  );
}

export const OUTSIDE_AGENT_COMPONENT_LIBRARY =
  '- A Project with a components.json at its top keeps its reusable UI as shadcn/ui components, one component per file in the folder ' +
  'its `ui` alias names (src/components/ui in a Vite app, components/ui in Next.js), which the person browses in Onlook’s Components panel. ' +
  `In such a Project, build each reusable piece of a design as a component there, ${SHADCN_WAY} ` +
  'Where the Project has a preview route (src/routes/preview.$name.tsx, or app/preview/[name]/page.tsx), the same goes for previews: ' +
  previewFile('person', 'Frame');
