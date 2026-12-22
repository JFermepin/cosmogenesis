import {
  ARCHETYPE_IDS,
  CONSTANT_IDS,
  ERA_IDS,
  GENERATOR_IDS,
  MILESTONE_EVENTS,
  MILESTONE_IDS,
  PERMANENT_UPGRADE_IDS,
  PERMANENT_UPGRADES,
  PROJECT_IDS,
  RESOURCE_IDS,
  TIERED_UPGRADE_IDS,
  UPGRADE_IDS,
  UPGRADES,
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

/** Las páginas de "Mi universo": el Big Bang tiene dos datos; las eras, tres. */
const myUniverseKeys = ['bigBang', ...ERA_IDS].flatMap((page) => [
  ...(page === 'bigBang' ? ['a', 'b'] : ['a', 'b', 'c']).flatMap((slot) => [
    `myUniverse.facts.${page}.${slot}.value`,
    `myUniverse.facts.${page}.${slot}.label`,
  ]),
  `myUniverse.facts.${page}.trivia`,
]);

const contentKeys = [
  ...myUniverseKeys,
  ...ERA_IDS.map((id) => `myUniverse.caught.${id}`),
  ...ERA_IDS.flatMap((id) => [`era.${id}.name`, `era.${id}.time`]),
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
  ...ARCHETYPE_IDS.flatMap((id) => [
    `archetype.${id}.name`,
    `archetype.${id}.bonus`,
    `archetype.${id}.fact`,
  ]),
  ...TIERED_UPGRADE_IDS.flatMap((id) => [`tiered.${id}.name`, `tiered.${id}.description`]),
];

describe('translations', () => {
  it('es and en have exactly the same keys', () => {
    expect(Object.keys(flatEs).sort()).toEqual(Object.keys(flatEn).sort());
  });

  it('dropped the texts of the old timeline layer', () => {
    const old = [
      'timeline.pageA11y',
      ...['bigBang', ...ERA_IDS].map((page) => `timeline.${page}.summary`),
    ];
    expect(old.filter((key) => flatEs[key] !== undefined || flatEn[key] !== undefined)).toEqual([]);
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

describe('highlight marks', () => {
  it('every upgrade description highlights something', () => {
    for (const id of UPGRADE_IDS) {
      const key = `upgrade.${id}.description`;
      expect({ key, es: /<hl>.+?<\/hl>/.test(flatEs[key]) }).toEqual({ key, es: true });
      expect({ key, en: /<hl>.+?<\/hl>/.test(flatEn[key]) }).toEqual({ key, en: true });
    }
  });

  it('highlight tags are balanced everywhere', () => {
    for (const [lang, flat] of [
      ['es', flatEs],
      ['en', flatEn],
    ] as const) {
      for (const [key, value] of Object.entries(flat)) {
        const balanced =
          /^(?:(?!<\/?hl>).)*(?:<hl>(?:(?!<\/?hl>).)*<\/hl>(?:(?!<\/?hl>).)*)*$/s.test(value);
        expect({ lang, key, balanced }).toEqual({ lang, key, balanced: true });
      }
    }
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

describe('numbers that come from the content', () => {
  // El balance se recalibra: un factor escrito a mano en el texto quedaría desactualizado.
  const withNumber = [
    // Solo estas no tienen número: lo que desbloquean se explica con palabras.
    ...UPGRADE_IDS.filter(
      (id) => !['phenomena', 'autobuy', 'redHotBurst'].includes(UPGRADES[id].effect.type),
    ).map((id) => `upgrade.${id}.description`),
    ...PERMANENT_UPGRADE_IDS.filter(
      (id) => !['unlocksProject', 'unlocksEra'].includes(PERMANENT_UPGRADES[id].effect.type),
    ).map((id) => `permanent.${id}.description`),
    ...ARCHETYPE_IDS.map((id) => `archetype.${id}.bonus`),
  ];

  it.each(withNumber)('%s takes its number from {{value}} in both languages', (key) => {
    expect(vars(flatEs[key])).toContain('value');
    expect(vars(flatEn[key])).toContain('value');
  });

  it('the descriptions do not repeat the number as a word or digit', () => {
    // "triple alfa" / "triple-alpha" es el nombre del proceso, no un factor.
    const esWords = /\d|doble|triple|cuádruple|cinco|veces/i;
    const enWords = /\d|twice|double|triple|three|five|times/i;
    for (const key of withNumber.filter((k) => !k.startsWith('archetype.'))) {
      const es = flatEs[key].replace(/triple alfa/gi, '');
      const en = flatEn[key].replace(/triple-alpha/gi, '');
      expect({ key, es: esWords.test(es) }).toEqual({ key, es: false });
      expect({ key, en: enWords.test(en) }).toEqual({ key, en: false });
    }
  });
});
