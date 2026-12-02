import { ABILITY_NAMES, AbilityName, AbilityValues, createAbilityScoreSet } from './abilities';
import { addProficiencyGrant, ProficiencyGrant } from './proficiencies';
import { D20TestError, DIFFICULTY_CLASSES, D20TestRequest, resolveD20Test } from './checks';

const values = Object.fromEntries(ABILITY_NAMES.map((ability) => [ability, 10])) as AbilityValues;
const scores = createAbilityScoreSet(values);
const source = (id: string) => ({ id, name: `Fonte ${id}` });
const grant = (id: string, kind: ProficiencyGrant['kind'], target: string, rank: string, sourceId = id): ProficiencyGrant =>
  ({ id, kind, target, rank, source: source(sourceId) } as ProficiencyGrant);
const fixedFaces = (...faces: number[]) => {
  const samples = [...faces];
  return () => (samples.shift()! - 0.5) / 20;
};
const base = {
  scores,
  proficiencyBonus: 2,
  proficiencyGrants: [] as ProficiencyGrant[],
  difficultyClass: { kind: 'custom', value: 10 } as const,
};
const resolve = (request: Partial<D20TestRequest> & Record<string, unknown>, ...faces: number[]) =>
  resolveD20Test({ ...base, ...request, random: fixedFaces(...faces) } as D20TestRequest);

describe('D20 test resolution (F03-C)', () => {
  it('resolves a simple ability check using the ability modifier and custom DC', () => {
    const result = resolve({ type: 'ability', ability: 'strength', difficultyClass: { kind: 'custom', value: 12, label: 'Porta reforçada' } }, 10);
    expect(result).toMatchObject({ type: 'ability', ability: 'strength', total: 10, success: false, margin: -2 });
    expect(result.modifiers).toEqual([{ kind: 'ability', amount: 0, sources: [{ id: 'ability:strength', name: 'Modificador de strength' }] }]);
    expect(result.difficultyClass).toEqual({ value: 12, label: 'Porta reforçada', category: 'custom' });
  });

  it.each(Object.entries(DIFFICULTY_CLASSES))('resolves official difficulty %s at DC %s', (category, dc) => {
    const die = Math.min(dc, 20);
    const result = resolve({ type: 'ability', ability: 'dexterity', difficultyClass: { kind: 'category', category: category as keyof typeof DIFFICULTY_CLASSES } }, die);
    expect(result.difficultyClass.value).toBe(dc);
    expect(result.success).toBe(die >= dc);
    expect(result.margin).toBe(die - dc);
  });

  it('uses skill proficiency, alternate abilities, Expertise and circumstantial modifiers with provenance', () => {
    const skillProficiency = addProficiencyGrant([], grant('skill-prof', 'skill', 'athletics', 'proficient', 'background'));
    const result = resolve({
      type: 'skill', skill: 'athletics', ability: 'charisma', proficiencyBonus: 3,
      proficiencyGrants: skillProficiency,
      circumstantialModifiers: [{ id: 'helpful-rope', name: 'Corda bem posicionada', amount: 2 }, { id: 'rain', name: 'Chuva', amount: -1 }],
      difficultyClass: { kind: 'custom', value: 14 },
    }, 10);
    expect(result).toMatchObject({ ability: 'charisma', skill: 'athletics', total: 14, success: true, margin: 0 });
    expect(result.modifiers).toContainEqual({ kind: 'proficiency', amount: 3, sources: [{ id: 'background', name: 'Fonte background' }] });
    expect(result.modifiers.filter((m) => m.kind === 'circumstantial').map((m) => m.amount)).toEqual([2, -1]);

    const withExpertise = addProficiencyGrant(skillProficiency, grant('expert', 'skill', 'athletics', 'expertise', 'expert feature'));
    const expertResult = resolve({ type: 'skill', skill: 'athletics', proficiencyBonus: 3, proficiencyGrants: withExpertise }, 10);
    expect(expertResult.modifiers.find((m) => m.kind === 'proficiency')?.amount).toBe(6);
  });

  it('resolves a tool check and includes tool/skill synergy as non-stacking Advantage', () => {
    let grants = addProficiencyGrant([], grant('tool', 'tool', 'thieves tools', 'proficient', 'tool training'));
    grants = addProficiencyGrant(grants, grant('skill', 'skill', 'sleightOfHand', 'proficient', 'skill training'));
    const result = resolve({
      type: 'tool', tool: 'thieves tools', ability: 'dexterity', relatedSkill: 'sleightOfHand',
      proficiencyBonus: 3, proficiencyGrants: grants,
      difficultyClass: { kind: 'custom', value: 18 },
    }, 3, 18);
    expect(result.dice).toMatchObject({ mode: 'advantage', rolls: [3, 18], used: 18 });
    expect(result.modifiers.filter((m) => m.kind === 'proficiency').map((m) => m.amount)).toEqual([3]);
    expect(result.advantageSources).toHaveLength(2);
    expect(result).toMatchObject({ type: 'tool', skill: 'sleightOfHand', success: true, margin: 3 });

    const toolOnly = addProficiencyGrant([], grant('only-tool', 'tool', 'smith tools', 'proficient', 'craft training'));
    const standalone = resolve({ type: 'tool', tool: 'smith tools', ability: 'intelligence', proficiencyGrants: toolOnly }, 10);
    expect(standalone.modifiers.find((modifier) => modifier.kind === 'proficiency')?.amount).toBe(2);
  });

  it.each(ABILITY_NAMES)('applies proficiency to a %s saving throw', (ability: AbilityName) => {
    const grants = addProficiencyGrant([], grant(`save-${ability}`, 'saving-throw', ability, 'proficient', `source-${ability}`));
    const result = resolve({ type: 'saving-throw', ability, proficiencyGrants: grants, difficultyClass: { kind: 'custom', value: 12 } }, 10);
    expect(result).toMatchObject({ type: 'saving-throw', ability, total: 12, success: true, margin: 0 });
    expect(result.modifiers.find((m) => m.kind === 'proficiency')?.sources[0].id).toBe(`source-${ability}`);
  });

  it('applies bonuses and penalties to saving throws without save proficiency', () => {
    const result = resolve({
      type: 'saving-throw', ability: 'constitution',
      circumstantialModifiers: [{ id: 'ward', name: 'Proteção', amount: 4 }, { id: 'poison', name: 'Veneno', amount: -3 }],
      difficultyClass: { kind: 'custom', value: 11 },
    }, 10);
    expect(result).toMatchObject({ total: 11, success: true, margin: 0 });
    expect(result.modifiers.some((modifier) => modifier.kind === 'proficiency')).toBe(false);
  });

  it('applies feature-granted half proficiency only when an ability check has no full PB source', () => {
    const half = addProficiencyGrant([], grant('half-check', 'ability-check', 'any', 'half', 'generic feature'));
    const result = resolve({ type: 'ability', ability: 'intelligence', proficiencyBonus: 3, proficiencyGrants: half }, 10);
    expect(result.modifiers.find((modifier) => modifier.kind === 'proficiency'))
      .toEqual({ kind: 'proficiency', amount: 1, sources: [{ id: 'generic feature', name: 'Fonte generic feature' }] });

    const toolTrained = addProficiencyGrant(half, grant('trained-tool', 'tool', 'smith tools', 'proficient', 'tool feature'));
    const toolResult = resolve({ type: 'tool', tool: 'smith tools', ability: 'intelligence', proficiencyBonus: 3, proficiencyGrants: toolTrained }, 10);
    expect(toolResult.modifiers.find((modifier) => modifier.kind === 'proficiency')?.amount).toBe(3);
  });

  it('rolls two dice for any number of advantages, but never stacks them', () => {
    const result = resolve({
      type: 'ability', ability: 'wisdom',
      advantageSources: [{ id: 'help', name: 'Ajuda' }, { id: 'feature', name: 'Característica' }],
    }, 2, 17);
    expect(result.dice).toMatchObject({ mode: 'advantage', rolls: [2, 17], used: 17 });
    expect(result.advantageSources).toHaveLength(2);
  });

  it('cancels advantage and disadvantage regardless of their source counts', () => {
    const result = resolve({
      type: 'ability', ability: 'wisdom',
      advantageSources: [{ id: 'a1', name: 'Vantagem 1' }, { id: 'a2', name: 'Vantagem 2' }],
      disadvantageSources: [{ id: 'd1', name: 'Desvantagem' }],
    }, 4);
    expect(result.dice).toMatchObject({ mode: 'normal', rolls: [4], used: 4 });
    expect(result.advantageSources).toHaveLength(2);
    expect(result.disadvantageSources).toHaveLength(1);
  });

  it('applies disadvantage by using the lower die', () => {
    const result = resolve({ type: 'ability', ability: 'wisdom', disadvantageSources: [{ id: 'fog', name: 'Névoa' }] }, 18, 3);
    expect(result.dice).toMatchObject({ mode: 'disadvantage', rolls: [18, 3], used: 3 });
  });

  it('rerolls one chosen die with Heroic Inspiration and must use its new face', () => {
    const normal = resolve({ type: 'ability', ability: 'strength', heroicInspiration: { dieIndex: 0 } }, 2, 19);
    expect(normal.dice).toMatchObject({ rolls: [2], rerolls: [{ dieIndex: 0, previousFace: 2, face: 19 }], finalRolls: [19], used: 19 });
    expect(normal.heroicInspirationSpent).toBe(true);

    const advantage = resolve({
      type: 'ability', ability: 'strength', heroicInspiration: { dieIndex: 1 },
      advantageSources: [{ id: 'luck', name: 'Sorte' }],
    }, 4, 18, 2);
    expect(advantage.dice).toMatchObject({ rolls: [4, 18], rerolls: [{ dieIndex: 1, previousFace: 18, face: 2 }], finalRolls: [4, 2], used: 4 });
    expect(advantage.heroicInspirationSpent).toBe(true);

    const disadvantage = resolve({
      type: 'saving-throw', ability: 'constitution', heroicInspiration: { dieIndex: 1 },
      disadvantageSources: [{ id: 'sickened', name: 'Enfraquecido' }],
    }, 18, 4, 20);
    expect(disadvantage.dice).toMatchObject({ mode: 'disadvantage', rolls: [18, 4], rerolls: [{ dieIndex: 1, previousFace: 4, face: 20 }], finalRolls: [18, 20], used: 18 });
  });

  it('does not treat natural 1 or 20 as automatic outcomes', () => {
    const naturalOne = resolve({
      type: 'ability', ability: 'strength',
      circumstantialModifiers: [{ id: 'large-bonus', name: 'Bônus circunstancial', amount: 10 }],
      difficultyClass: { kind: 'custom', value: 10 },
    }, 1);
    expect(naturalOne.dice.naturalResult).toBe(1);
    expect(naturalOne.success).toBe(true);
    const naturalTwenty = resolve({
      type: 'saving-throw', ability: 'dexterity',
      circumstantialModifiers: [{ id: 'large-penalty', name: 'Penalidade circunstancial', amount: -20 }],
      difficultyClass: { kind: 'custom', value: 10 },
    }, 20);
    expect(naturalTwenty.dice.naturalResult).toBe(20);
    expect(naturalTwenty.success).toBe(false);
  });

  it('rejects invalid test data, sources, modifiers, difficulty classes and reroll choices', () => {
    expect(() => resolve({ type: 'ability', ability: 'invalid' as AbilityName }, 10)).toThrowError();
    expect(() => resolve({ type: 'skill', skill: 'not-a-skill' as 'athletics' }, 10)).toThrowError();
    expect(() => resolve({ type: 'tool', tool: ' ', ability: 'strength' }, 10)).toThrowError(D20TestError);
    expect(() => resolve({ type: 'saving-throw', ability: 'strength', difficultyClass: { kind: 'custom', value: 0 } }, 10)).toThrowError(D20TestError);
    expect(() => resolve({ type: 'ability', ability: 'strength', advantageSources: [{ id: 'x', name: 'A' }, { id: 'x', name: 'B' }] }, 10)).toThrowError(D20TestError);
    expect(() => resolve({ type: 'ability', ability: 'strength', circumstantialModifiers: [{ id: 'x', name: 'A', amount: 1 }, { id: 'x', name: 'B', amount: 2 }] }, 10)).toThrowError(D20TestError);
    expect(() => resolve({ type: 'ability', ability: 'strength', heroicInspiration: { dieIndex: 1 } }, 10)).toThrowError(D20TestError);
    expect(() => resolveD20Test({ ...base, type: 'ability', ability: 'strength', random: 1 as unknown as () => number })).toThrowError(D20TestError);
    expect(() => resolve({ type: 'ability', ability: 'strength', circumstantialModifiers: {} as never }, 10)).toThrowError(D20TestError);
    expect(() => resolve({ type: 'ability', ability: 'strength', advantageSources: {} as never }, 10)).toThrowError(D20TestError);
    const malformedGrant = { id: 'bad', kind: 'skill', target: 'missing', rank: 'proficient', source: { id: 'source', name: 'Fonte' } } as unknown as ProficiencyGrant;
    expect(() => resolve({ type: 'ability', ability: 'strength', proficiencyGrants: [malformedGrant] }, 10)).toThrowError();
  });

  it('rejects an unavailable Heroic Inspiration die before consuming randomness', () => {
    let samples = 0;
    expect(() => resolveD20Test({
      ...base, type: 'ability', ability: 'strength', heroicInspiration: { dieIndex: 1 },
      random: () => { samples++; return 0.5; },
    })).toThrowError(D20TestError);
    expect(samples).toBe(0);

    expect(() => resolveD20Test({
      ...base, type: 'ability', ability: 'strength', heroicInspiration: { dieIndex: 1 },
      advantageSources: [{ id: 'adv', name: 'Vantagem' }],
      disadvantageSources: [{ id: 'dis', name: 'Desvantagem' }],
      random: () => { samples++; return 0.5; },
    })).toThrowError(D20TestError);
    expect(samples).toBe(0);
  });
});
