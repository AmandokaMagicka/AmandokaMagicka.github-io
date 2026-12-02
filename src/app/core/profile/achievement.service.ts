import { Injectable, signal } from '@angular/core';
import { LocalStorageService } from '../storage/local-storage.service';
import { LocalAccountService } from './local-account.service';
import { normalizeNickname } from './reserved-nickname';

export type AchievementRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';
export interface AchievementDefinition { id: string; name: string; description: string; rarity: AchievementRarity; scope: 'universal' | 'campaign'; campaignId?: string; }
export interface GameIntegrationEvent { id: string; type: string; campaignId: string; occurredAt: string; }
export interface UnlockedAchievement { achievementId: string; unlockedAt: string; campaignId?: string; sourceEventId: string; }

export const ACHIEVEMENT_CATALOG: readonly AchievementDefinition[] = [
  ['first-chapter', 'Primeiro Capítulo', 'Criar o primeiro personagem e iniciar uma campanha.', 'common'],
  ['blood-on-blade', 'Sangue na Lâmina', 'Derrotar o primeiro inimigo.', 'common'],
  ['destiny-smiled', 'O Destino Sorriu', 'Obter 20 natural em teste de D20 durante uma campanha.', 'uncommon'],
  ['destiny-spat', 'O Destino Cuspiu', 'Obter 1 natural em teste de D20 durante uma campanha.', 'uncommon'],
  ['by-a-thread', 'Por um Fio', 'Sobreviver a um combate com exatamente 1 PV.', 'rare'],
  ['beyond-the-grave', 'Além do Túmulo', 'Ser ressuscitado.', 'epic'],
  ['silver-tongue', 'Língua de Prata', 'Resolver um conflito através de diálogo.', 'rare'],
  ['living-legend', 'Lenda Viva', 'Alcançar o nível 20.', 'legendary'],
  ['until-the-end', 'Até o Fim', 'Concluir uma campanha.', 'epic'],
  ['against-fate', 'Contra o Destino', 'Desbloquear todos os finais registrados de campanha elegível.', 'mythic'],
].map(([id, name, description, rarity]) => ({ id, name, description, rarity, scope: 'universal' }) as AchievementDefinition);

const PLATFORM_TIME_ACHIEVEMENTS: readonly AchievementDefinition[] = [
  ['platform-newcomer', 'Recém-chegado', 'Utilizar a plataforma por 10 minutos visíveis.', 'common'],
  ['platform-apprentice', 'Aprendiz Arcano', 'Utilizar a plataforma por 1 hora visível.', 'common'],
  ['platform-tavern-regular', 'Habitante da Taverna', 'Utilizar a plataforma por 5 horas visíveis.', 'uncommon'],
  ['platform-time-traveler', 'Viajante do Tempo', 'Utilizar a plataforma por 10 horas visíveis.', 'rare'],
  ['platform-grimoire-devotee', 'Devoto do Grimório', 'Utilizar a plataforma por 25 horas visíveis.', 'epic'],
  ['platform-chronicle-keeper', 'Guardião das Crônicas', 'Utilizar a plataforma por 50 horas visíveis.', 'legendary'],
  ['platform-immortal-adventurer', 'Aventureiro Imortal', 'Utilizar a plataforma por 100 horas visíveis.', 'mythic'],
  ['platform-eternity', 'A Eternidade é Pouco', 'Utilizar a plataforma por 500 horas visíveis.', 'mythic'],
  ['platform-usucapiao', 'Já Pode Pedir Usucapião', 'Utilizar a plataforma por 1.000 horas visíveis.', 'mythic'],
].map(([id, name, description, rarity]) => ({ id, name, description, rarity, scope: 'universal' }) as AchievementDefinition);

export const ALL_ACHIEVEMENTS = [...ACHIEVEMENT_CATALOG, ...PLATFORM_TIME_ACHIEVEMENTS] as const;
const KEY = 'amandoka-magicka.legacy';
interface LegacyState { version: 1; processedEventIds: string[]; unlocked: UnlockedAchievement[]; stats?: { campaignsStarted: number; campaignsCompleted: number; charactersCreated: number }; }

@Injectable({ providedIn: 'root' })
export class AchievementService {
  readonly unlockedRecords = signal<readonly UnlockedAchievement[]>([]);
  constructor(private readonly storage: LocalStorageService, private readonly accounts: LocalAccountService) {
    this.unlockedRecords.set([...this.state().unlocked]);
    accounts.onSessionChange(() => this.unlockedRecords.set([...this.state().unlocked]));
  }
  get unlocked(): readonly UnlockedAchievement[] { return this.unlockedRecords(); }
  get gameStats(): { campaignsStarted: number; campaignsCompleted: number; charactersCreated: number } {
    const stats = this.state().stats;
    return { campaignsStarted: stats?.campaignsStarted ?? 0, campaignsCompleted: stats?.campaignsCompleted ?? 0, charactersCreated: stats?.charactersCreated ?? 0 };
  }

  processPlatformTime(totalVisibleMs: number, unlockedAt: string): readonly AchievementDefinition[] {
    if (!this.accounts.signedIn || !Number.isFinite(totalVisibleMs) || totalVisibleMs < 0 || !Number.isFinite(Date.parse(unlockedAt))) return [];
    const thresholds = [
      ['platform-newcomer', 10 * 60_000], ['platform-apprentice', 60 * 60_000], ['platform-tavern-regular', 5 * 60 * 60_000],
      ['platform-time-traveler', 10 * 60 * 60_000], ['platform-grimoire-devotee', 25 * 60 * 60_000], ['platform-chronicle-keeper', 50 * 60 * 60_000],
      ['platform-immortal-adventurer', 100 * 60 * 60_000], ['platform-eternity', 500 * 60 * 60_000], ['platform-usucapiao', 1000 * 60 * 60_000],
    ] as const;
    const current = this.state();
    const unlocked = new Set(current.unlocked.map((entry) => entry.achievementId));
    const newlyUnlocked: AchievementDefinition[] = [];
    for (const [id, milliseconds] of thresholds) {
      if (totalVisibleMs < milliseconds || unlocked.has(id)) continue;
      const definition = PLATFORM_TIME_ACHIEVEMENTS.find((item) => item.id === id)!;
      current.unlocked.push({ achievementId: id, unlockedAt, sourceEventId: `platform-time:${id}` });
      unlocked.add(id); newlyUnlocked.push(definition);
    }
    if (newlyUnlocked.length) { this.storage.set(this.storageKey(), current); this.unlockedRecords.set([...current.unlocked]); }
    return newlyUnlocked;
  }

  /** Called only by future game systems with legitimate campaign events. Replays are idempotent. */
  processEvent(event: GameIntegrationEvent): readonly UnlockedAchievement[] {
    if (!this.accounts.signedIn || !event.id || !event.campaignId || !event.occurredAt || !Number.isFinite(Date.parse(event.occurredAt))) return [];
    const current = this.state();
    if (current.processedEventIds.includes(event.id)) return [];
    const definition = EVENT_ACHIEVEMENTS[event.type];
    const result: UnlockedAchievement[] = [];
    if (definition && !current.unlocked.some((entry) => entry.achievementId === definition)) {
      result.push({ achievementId: definition, unlockedAt: event.occurredAt, campaignId: event.campaignId, sourceEventId: event.id });
    }
    current.processedEventIds = [...current.processedEventIds, event.id].slice(-2000);
    current.unlocked.push(...result);
    current.stats ??= { campaignsStarted: 0, campaignsCompleted: 0, charactersCreated: 0 };
    if (event.type === 'campaign.started' || event.type === 'campaign.started-with-first-character') current.stats.campaignsStarted++;
    if (event.type === 'campaign.completed') current.stats.campaignsCompleted++;
    if (event.type === 'character.created' || event.type === 'campaign.started-with-first-character') current.stats.charactersCreated++;
    this.storage.set(this.storageKey(), current);
    this.unlockedRecords.set([...current.unlocked]);
    return result;
  }

  private state(): LegacyState {
    const nickname = this.accounts.activeNickname;
    if (!nickname) return { version: 1, processedEventIds: [], unlocked: [] };
    const key = this.storageKey();
    const value = this.storage.get<unknown>(key);
    if (isLegacyState(value)) return value;
    const empty: LegacyState = { version: 1, processedEventIds: [], unlocked: [] };
    if (value !== null) this.storage.set(key, empty);
    return empty;
  }
  private storageKey(): string { const nickname = this.accounts.activeNickname; return `${KEY}.${nickname ? normalizeNickname(nickname) : ''}`; }
}

const EVENT_ACHIEVEMENTS: Record<string, string> = {
  'campaign.started-with-first-character': 'first-chapter', 'enemy.defeated': 'blood-on-blade',
  'campaign.d20-natural-20': 'destiny-smiled', 'campaign.d20-natural-1': 'destiny-spat',
  'combat.survived-at-one-hp': 'by-a-thread', 'character.resurrected': 'beyond-the-grave',
  'dialogue.conflict-resolved': 'silver-tongue', 'character.reached-level-20': 'living-legend',
  'campaign.completed': 'until-the-end', 'campaign.all-eligible-endings-unlocked': 'against-fate',
};
function isLegacyState(value: unknown): value is LegacyState {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<LegacyState>;
  return item.version === 1 && Array.isArray(item.processedEventIds) && Array.isArray(item.unlocked);
}
