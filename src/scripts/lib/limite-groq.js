/**
 * limite-groq.js: como ler um "429" (limite atingido) do Groq.
 *
 * PORQUE EXISTE (02/12/2026): o Groq avisou que a 14/12/2026 o plano grátis passa a
 * 10 pedidos por minuto e 100 por dia, POR MODELO (Whisper: 30 min de áudio por hora
 * e 2 h por dia). Medido no `gastos-diarios.json`: a 01/12 os robôs fizeram 166
 * pedidos de texto ao gpt-oss-120b, e o vídeo longo levou 17 recusas "por minuto"
 * no Whisper (essas cenas caíram na Together, que devolve o texto SEM os tempos
 * das palavras: é a avaria das falas por cima de falas de 25/10).
 *
 * Há dois tipos de 429, e pedem respostas opostas:
 *   - POR MINUTO: passa em segundos. Espera-se o que o servidor manda
 *     (`retry-after`) e tenta-se o MESMO modelo outra vez.
 *   - POR HORA ou POR DIA: esperar não adianta nesta corrida. Salta-se logo
 *     para o seguinte, sem perder 20 s em cada pedido até ao fim do dia.
 * A mensagem do Groq diz qual é: "... on requests per minute (RPM)",
 * "... on requests per day (RPD)", "tokens per day (TPD)", "audio seconds per hour (ASH)".
 */

/** O 429 é de um limite que só volta daqui a horas (por hora ou por dia)? */
export function limiteLongo(textoDoErro) {
  return /per (day|hour)\b|\((RPD|TPD|ASD|ASH)\)/i.test(String(textoDoErro || ''));
}

/**
 * Quantos segundos esperar antes de tentar o mesmo modelo outra vez.
 * Usa o `retry-after` do servidor (+1 s de folga) quando vem; senão, 20 s × tentativa,
 * que era a espera que já existia. Nunca mais de `teto` segundos.
 */
export function segundosDeEspera(headers, tentativa, { teto = 60, base = 20 } = {}) {
  const pedido = Number(headers && typeof headers.get === 'function' ? headers.get('retry-after') : NaN);
  const s = Number.isFinite(pedido) && pedido > 0 ? Math.ceil(pedido) + 1 : base * tentativa;
  return Math.min(teto, Math.max(1, s));
}
