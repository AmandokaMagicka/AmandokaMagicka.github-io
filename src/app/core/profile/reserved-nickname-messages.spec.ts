import { createReservedNicknameMessagePicker, RESERVED_NICKNAME_MESSAGES } from './reserved-nickname-messages';

describe('reserved nickname messages (F01-R2)', () => {
  it('includes the 20 requested messages and selects each from its random slot', () => {
    expect(RESERVED_NICKNAME_MESSAGES).toHaveLength(20);
    expect(RESERVED_NICKNAME_MESSAGES).toContain('Você é fraco! Te falta ódio...');
    expect(RESERVED_NICKNAME_MESSAGES).toContain('A Criadora lançou Contramágica na sua tentativa.');
    let index = 0;
    const pick = createReservedNicknameMessagePicker(() => (index++ + 0.1) / 20);
    expect(Array.from({ length: 20 }, pick)).toEqual(RESERVED_NICKNAME_MESSAGES);
  });

  it('never repeats the previous message even when the random source selects the same slot', () => {
    const pick = createReservedNicknameMessagePicker(() => 0);
    const first = pick();
    const second = pick();
    expect(first).not.toBe(second);
  });

  it('rejects an invalid random sample', () => {
    expect(() => createReservedNicknameMessagePicker(() => 1)()).toThrow('Fonte aleatória inválida.');
  });
});
