import { describe, expect, it } from 'bun:test';
import { componentLibraryGuidance, OUTSIDE_AGENT_COMPONENT_LIBRARY } from './component-library.js';

describe('component library guidance', () => {
  it('names the folder and the shadcn way for either reader', () => {
    for (const reader of ['user', 'person'] as const) {
      const text = componentLibraryGuidance({ dir: 'components/ui', preview: false }, reader);
      expect(text).toContain('`components/ui`');
      expect(text).toContain(`which the ${reader} browses`);
      expect(text).toContain('`cva`');
      expect(text).not.toContain('.preview.tsx');
    }
  });

  it('asks for a preview file only where the project has a preview route', () => {
    expect(componentLibraryGuidance({ dir: 'src/components/ui', preview: true }, 'person')).toContain('`/preview/<name>` in a Frame when the person picks');
  });

  it('tells an outside agent how to recognise a library and its preview route without knowing the project', () => {
    expect(OUTSIDE_AGENT_COMPONENT_LIBRARY).toContain('components.json');
    expect(OUTSIDE_AGENT_COMPONENT_LIBRARY).toContain('src/routes/preview.$name.tsx');
    expect(OUTSIDE_AGENT_COMPONENT_LIBRARY).toContain('`<name>.preview.tsx`');
  });
});
