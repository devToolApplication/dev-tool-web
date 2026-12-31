import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const PANEL_CSS = 'node_modules/@bpmn-io/properties-panel/dist/assets/properties-panel.css';
const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

describe('bpmn editor styles', () => {
  // A CSS import inside TypeScript is built into a file no page links, so the panel renders unstyled.
  it('loads the properties panel styles wherever the diagram styles are loaded', () => {
    const lists: string[][] = [];
    JSON.parse(read('angular.json'), (key, value) => {
      if (key === 'styles' && Array.isArray(value)) lists.push(value.map((v) => (typeof v === 'string' ? v : v.input)));
      return value;
    });
    const withDiagrams = lists.filter((list) => list.includes('node_modules/bpmn-js/dist/assets/bpmn-js.css'));

    expect(withDiagrams.length).toBeGreaterThan(0);
    for (const list of withDiagrams) expect(list).toContain(PANEL_CSS);
  });

  // The library sets its light palette on .bio-theme-parent, inside the panel, so colours set on any
  // element around it are lost and the panel stays light in the dark theme.
  it('gives every library colour an app colour on the element the library sets it on', () => {
    const block = (css: string, selector: string) => css.slice(css.indexOf(selector)).split('}')[0];
    const library = block(read(PANEL_CSS), '.bio-theme-parent {');
    const ours = block(
      read('src/app/shared/ui/patterns/bpmn-editor/bpmn-editor.component.css'),
      ':host ::ng-deep .bio-theme-parent {',
    );
    const colours = [...library.matchAll(/(--bio-(?!radius)[a-z-]+):/g)].map((m) => m[1]);

    expect(colours.length).toBeGreaterThan(30);
    expect(colours.filter((name) => !new RegExp(`${name}:\\s*var\\(--`).test(ours))).toEqual([]);

    const theme = ['tokens', 'dark'].map((name) => read(`src/theme/${name}.css`)).join('');
    const used = [...ours.matchAll(/var\((--app-[a-z-]+)\)/g)].map((m) => m[1]);
    expect(used.filter((name) => !theme.includes(`${name}:`))).toEqual([]);
  });
});
