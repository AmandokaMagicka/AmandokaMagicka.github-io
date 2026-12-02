import { LegacyNotificationService } from './legacy-notification.service';
import { AchievementDefinition } from './achievement.service';

describe('LegacyNotificationService', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const definition: AchievementDefinition = { id: 'one', name: 'Uma conquista', description: 'Descrição', rarity: 'rare', scope: 'universal' };
  it('queues notifications and pauses the five-second timeout while focused or hovered', () => {
    const service = new LegacyNotificationService();
    service.enqueue({ definition, unlockedAt: '2026-01-01T00:00:00.000Z' });
    service.enqueue({ definition: { ...definition, id: 'two', name: 'Outra' }, unlockedAt: '2026-01-01T00:00:00.000Z' });
    vi.advanceTimersByTime(2000); service.pause(); vi.advanceTimersByTime(20_000);
    expect(service.current()?.definition.id).toBe('one');
    service.resume(); vi.advanceTimersByTime(3000);
    expect(service.current()?.definition.id).toBe('two');
  });
});
