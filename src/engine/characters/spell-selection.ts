import { AbilityName } from '../rules/abilities';
import { CatalogRecord } from '../catalog/catalog-types';
import { CharacterSpell, ClassProgression } from './character';

export class SpellSelectionError extends Error {
  constructor(message: string, readonly code: 'invalid-choice' | 'incomplete' = 'invalid-choice') { super(message); this.name = 'SpellSelectionError'; }
}

/** Reads stable spell metadata; unsupported/incomplete catalog records are rejected instead of guessed. */
export function spellLevel(record: CatalogRecord): number | null {
  const value = record.mechanics['level'] ?? record.mechanics['spell_level'];
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 9 ? value as number : null;
}

export function validateSpellSelectionRules(
  selections: readonly CharacterSpell[], classes: readonly ClassProgression[], spellCatalog: readonly CatalogRecord[], requireComplete = false,
): void {
  const byId = new Map(spellCatalog.map(spell => [spell.id, spell]));
  const classIds = new Set(classes.map(item => item.classId));
  for (const selection of selections) {
    const record = byId.get(selection.spell.id);
    if (!record || record.category !== 'spells') throw new SpellSelectionError(`Referência de magia inexistente: ${selection.spell.id}.`);
    const level = spellLevel(record);
    if (level === null) throw new SpellSelectionError(`O catálogo não informa o círculo da magia ${record.id}.`);
    if (selection.kind === 'cantrip' && level !== 0 || selection.kind !== 'cantrip' && selection.kind !== 'feature' && level === 0) {
      throw new SpellSelectionError(`A categoria selecionada não corresponde ao círculo de ${record.name}.`);
    }
    if (selection.kind === 'spellbook' && selection.source.id !== 'class:classes.wizard') throw new SpellSelectionError('Magias em grimório exigem a origem da classe Mago.');
    if (selection.source.id.startsWith('class:')) {
      const classId = selection.source.id.slice('class:'.length);
      if (!classIds.has(classId)) throw new SpellSelectionError(`Origem de classe sem progressão: ${classId}.`);
      const lists = record.mechanics['lists'] ?? record.mechanics['spell_lists'];
      if (Array.isArray(lists) && !lists.includes(classId.replace('classes.', '').toLowerCase())) {
        throw new SpellSelectionError(`${record.name} não pertence à lista de magias de ${classId}.`);
      }
      const maxCircle = Math.ceil(classes.find(c => c.classId === classId)!.levels / 2);
      if (level > maxCircle) throw new SpellSelectionError(`${record.name} excede o círculo disponível para ${classId}.`);
    }
  }
  const groups = new Map<string, CharacterSpell[]>();
  for (const item of selections) {
    const list = groups.get(item.source.id) ?? []; list.push(item); groups.set(item.source.id, list);
  }
  for (const [source, items] of groups) {
    if (!source.startsWith('class:')) continue;
    const cls = classes.find(c => `class:${c.classId}` === source);
    const level = cls?.levels ?? 0;
    const cantrips = items.filter(s => s.kind === 'cantrip').length;
    const spells = items.filter(s => s.kind === 'prepared' || s.kind === 'spellbook').length;
    const maxCantrips = source.endsWith('classes.cleric') ? (level >= 10 ? 5 : level >= 4 ? 4 : 3)
      : source.endsWith('classes.wizard') ? (level >= 10 ? 5 : level >= 4 ? 4 : 3)
      : source.endsWith('classes.bard') || source.endsWith('classes.druid') || source.endsWith('classes.sorcerer') ? (level >= 10 ? 5 : level >= 4 ? 4 : 2) : null;
    if (maxCantrips !== null && cantrips > maxCantrips) throw new SpellSelectionError(`Quantidade de truques excede o limite de ${maxCantrips}.`);
    if (source.endsWith('classes.wizard') && spells > 6 + 2 * Math.max(0, level - 1)) throw new SpellSelectionError('Quantidade de magias no grimório excede as magias iniciais e aprendidas por nível.');
    if (requireComplete && maxCantrips !== null && cantrips !== maxCantrips) throw new SpellSelectionError(`Escolhas obrigatórias pendentes: selecione ${maxCantrips} truques.`, 'incomplete');
    if (requireComplete && source.endsWith('classes.wizard') && spells < 6 + 2 * Math.max(0, level - 1)) throw new SpellSelectionError('Escolhas obrigatórias pendentes no grimório do Mago.', 'incomplete');
  }
  if (requireComplete) for (const cls of classes) {
    const source = `class:${cls.classId}`;
    if (cls.classId === 'classes.wizard' && !groups.has(source)) throw new SpellSelectionError('Escolhas obrigatórias pendentes no grimório do Mago.', 'incomplete');
  }
}
