export const RESERVED_NICKNAME_MESSAGES = [
  'Você é fraco! Te falta ódio...',
  'Falha crítica no teste de originalidade.',
  'Nem com um 20 natural você consegue esse nickname.',
  'A Criadora rejeitou sua oferenda.',
  'Role um d20 para recuperar sua dignidade.',
  'A audácia é grande. A criatividade, nem tanto.',
  'Você não possui proficiência para utilizar esse nome.',
  'Parabéns! Você desbloqueou a conquista: falta de criatividade.',
  'Seu teste de Enganação falhou miseravelmente.',
  'Nem a magia de Desejo poderia conceder esse nickname.',
  'Você sofreu 1d20 de dano emocional.',
  'Imitar a Criadora não concede poderes divinos.',
  'Esse nome é um artefato lendário. Você não atende aos requisitos.',
  'A Criadora observou sua tentativa. Ela não ficou impressionada.',
  'Acesso negado. Volte quando desbloquear a habilidade Originalidade.',
  'Sua tentativa de falsificação foi patética, aventureiro.',
  'O grimório detectou uma cópia de qualidade duvidosa.',
  'Você tentou enfrentar uma divindade no nível 1.',
  'Nem todos os tesouros deste mundo estão disponíveis para você.',
  'A Criadora lançou Contramágica na sua tentativa.',
] as const;

export function createReservedNicknameMessagePicker(random: () => number = Math.random): () => string {
  let previousIndex = -1;
  return () => {
    const sample = random();
    if (!Number.isFinite(sample) || sample < 0 || sample >= 1) throw new Error('Fonte aleatória inválida.');
    let index = Math.floor(sample * RESERVED_NICKNAME_MESSAGES.length);
    if (index === previousIndex) {
      const offset = Math.floor(sample * (RESERVED_NICKNAME_MESSAGES.length - 1)) + 1;
      index = (previousIndex + offset) % RESERVED_NICKNAME_MESSAGES.length;
    }
    previousIndex = index;
    return RESERVED_NICKNAME_MESSAGES[index];
  };
}
