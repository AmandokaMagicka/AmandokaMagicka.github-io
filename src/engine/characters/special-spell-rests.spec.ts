import { createAbilityScoreSet } from '../rules/abilities';
import { createConditionState } from '../rules/conditions';
import { createHitPointTrack } from '../rules/hit-points-armor';
import { createRestState, performRest } from '../rules/rests';
import { getSpellSlotResources } from './spell-slots';
import { applySpecialSpellResourceState, specialSpellResources } from './special-spells';
import { CharacterSpell } from './character';

const spell = (id: string, recovery: 'shortRest' | 'longRest' | 'never', current = 0): CharacterSpell => ({
  spell: { id: `spells.${id}`, category: 'spells' }, kind: 'feature', source: { id: `grant:${id}`, name: id }, ability: 'charisma',
  freeCasting: { maximum: 1, current, recovery, canUseSpellSlots: true },
});
const makeState = (resources: ReturnType<typeof getSpellSlotResources>) => createRestState({
  hitPoints: createHitPointTrack('fighter', 0), abilities: createAbilityScoreSet({ strength:10,dexterity:10,constitution:10,intelligence:10,wisdom:10,charisma:10 }),
  conditions: createConditionState('hero'), resources, abilityReductions: [], hitPointMaximumReductions: [],
});

describe('F04-G.7 magical resource recovery integration', () => {
  it('recovers pact slots and short-rest free casts, while leaving conventional and long-rest resources alone', () => {
    const selections = [spell('pact-gift','shortRest'), spell('long-gift','longRest'), spell('limited','never')];
    const slotResources = getSpellSlotResources([{ classId:'classes.warlock', levels:2 }]).map(r => ({ ...r, current:0 }));
    const before = makeState([...slotResources, ...specialSpellResources(selections)]);
    const result = performRest(before, { type:'short', restId:'magic-short', startedAt:0, endedAt:60 });
    const restored = applySpecialSpellResourceState(selections, result.stateAfter.resources);
    expect(result.stateAfter.resources.find(r=>r.id==='spell-slot:pact:1')?.current).toBe(2);
    expect(restored.map(s=>s.freeCasting?.current)).toEqual([1,0,0]);
  });

  it('recovers conventional slots and long-rest free casts only after a completed long rest, capped at maximum', () => {
    const selections = [spell('long-gift','longRest'), spell('short-gift','shortRest'), spell('limited','never')];
    const slots = getSpellSlotResources([{ classId:'classes.wizard', levels:1 }]).map(r => ({ ...r, current:1 }));
    const resources = [...slots, ...specialSpellResources(selections)];
    const incomplete = performRest(makeState(resources), { type:'long', restId:'magic-incomplete', startedAt:0, endedAt:480, completed:false, sleepMinutes:360, lightActivityMinutes:120 });
    expect(incomplete.stateAfter.resources).toEqual(resources);
    const complete = performRest(makeState(resources), { type:'long', restId:'magic-long', startedAt:0, endedAt:480, completed:true, sleepMinutes:360, lightActivityMinutes:120 });
    expect(complete.stateAfter.resources.find(r=>r.id==='spell-slot:standard:1')?.current).toBe(2);
    expect(applySpecialSpellResourceState(selections, complete.stateAfter.resources).map(s=>s.freeCasting?.current)).toEqual([1,0,0]);
    expect(() => performRest(makeState(resources), { type:'long', restId:'magic-invalid', startedAt:0, endedAt:400, completed:true, sleepMinutes:360, lightActivityMinutes:40 })).toThrow();
  });
});
