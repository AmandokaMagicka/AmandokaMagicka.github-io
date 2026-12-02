import type { ConditionId } from './conditions';

/** Interface localization kept separate from the rules engine. */
export const CONDITION_LABELS_PT: Readonly<Record<ConditionId, string>> = {
  blinded: 'Cego', charmed: 'Enfeitiçado', deafened: 'Surdo', exhaustion: 'Exaustão', frightened: 'Amedrontado',
  grappled: 'Agarrado', incapacitated: 'Incapacitado', invisible: 'Invisível', paralyzed: 'Paralisado',
  petrified: 'Petrificado', poisoned: 'Envenenado', prone: 'Caído', restrained: 'Restringido', stunned: 'Atordoado',
  unconscious: 'Inconsciente',
};
