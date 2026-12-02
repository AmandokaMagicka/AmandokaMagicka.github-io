export const RESERVED_NICKNAME_MESSAGES = [
  'Você é fraco! Te falta ódio... Esse nickname pertence apenas à Criadora.',
  'Tentou roubar a identidade de uma divindade? Corajoso. Burro, mas corajoso.',
  'Imitação detectada. Role um d20 para recuperar sua dignidade.',
  'Nem com um 20 natural você consegue esse nickname.',
  'A Criadora rejeitou sua oferenda. Escolha outro nome.',
  'Falha crítica no teste de originalidade.',
  'Você não possui proficiência para utilizar esse nome.',
  'O grimório reconheceu sua tentativa de falsificação.',
  'Parabéns! Você desbloqueou a conquista: falta de criatividade.',
  'Esse nome é um artefato lendário. Você não atende aos requisitos.',
  'Seu teste de Enganação falhou miseravelmente.',
  'A audácia é grande. A criatividade, nem tanto.',
  'Você encontrou um nome lendário, mas falhou no teste de Carisma.',
  'Imitar a Criadora não concede poderes divinos.',
  'Nem a magia de Desejo poderia conceder esse nickname.',
  'A Criadora observou sua tentativa. Ela não ficou impressionada.',
  'Você sofreu 1d20 de dano emocional.',
  'A entidade responsável por este universo negou sua solicitação.',
  'Existem milhares de nomes disponíveis. E você escolheu justamente o proibido?',
  'Acesso negado. Volte quando desbloquear a habilidade Originalidade.',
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
