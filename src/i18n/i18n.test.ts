import {
  CONSTANT_IDS,
  ERA_IDS,
  GENERATOR_IDS,
  MILESTONE_EVENTS,
  MILESTONE_IDS,
  PERMANENT_UPGRADE_IDS,
  PROJECT_IDS,
  RESOURCE_IDS,
  UPGRADE_IDS,
} from '../engine';
import en from './en.json';
import es from './es.json';

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>((acc, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') acc[path] = value;
    else Object.assign(acc, flatten(value, path));
    return acc;
  }, {});
}

const flatEs = flatten(es);
const flatEn = flatten(en);

const contentKeys = [
  ...ERA_IDS.map((id) => `era.${id}.name`),
  ...RESOURCE_IDS.map((id) => `resource.${id}`),
  ...GENERATOR_IDS.flatMap((id) => [`generator.${id}.name`, `generator.${id}.description`]),
  ...UPGRADE_IDS.flatMap((id) => [`upgrade.${id}.name`, `upgrade.${id}.description`]),
  ...PROJECT_IDS.flatMap((id) => [`project.${id}.name`, `project.${id}.description`]),
  ...MILESTONE_IDS.flatMap((id) => [`journal.${id}.title`, `journal.${id}.body`]),
  ...MILESTONE_EVENTS.flatMap((e) => [
    `notices.${e}.title`,
    `notices.${e}.body`,
    `notices.${e}.action`,
  ]),
  ...CONSTANT_IDS.flatMap((id) => [`constant.${id}.name`, `constant.${id}.description`]),
  ...PERMANENT_UPGRADE_IDS.flatMap((id) => [`permanent.${id}.name`, `permanent.${id}.description`]),
];

describe('translations', () => {
  it('es and en have exactly the same keys', () => {
    expect(Object.keys(flatEs).sort()).toEqual(Object.keys(flatEn).sort());
  });

  it('no translation is empty', () => {
    for (const [key, value] of [...Object.entries(flatEs), ...Object.entries(flatEn)]) {
      expect({ key, empty: value.trim() === '' }).toEqual({ key, empty: false });
    }
  });

  it.each(contentKeys)('content key %s exists in both languages', (key) => {
    expect(flatEs[key]).toBeDefined();
    expect(flatEn[key]).toBeDefined();
  });
});

const vars = (s: string) => [...s.matchAll(/{{\s*(\w+)/g)].map((m) => m[1]).sort();

describe('placeholders', () => {
  it.each(Object.keys(flatEs))('placeholders match for %s', (key) => {
    expect(vars(flatEs[key])).toEqual(vars(flatEn[key]));
  });

  it('no translation uses the reserved i18next option count as a placeholder', () => {
    for (const value of [...Object.values(flatEs), ...Object.values(flatEn)]) {
      expect(vars(value)).not.toContain('count');
    }
  });
});
