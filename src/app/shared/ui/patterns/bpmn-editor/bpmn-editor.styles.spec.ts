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
});
