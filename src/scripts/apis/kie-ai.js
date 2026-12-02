/**
 * Groq API Wrapper + AI Image Generation (Multi-Provider)
 * Handles text generation for blog posts and AI-generated cover images
 * Image providers: Together.ai → SiliconFlow → SVG fallback
 */

import { generateCoverImage, generateCoverImageSync, generateInlineImage } from './image-router.js';
import { saveSVGImage } from './svg-generator.js';
import { config } from '../../../site.config.ts';
import { FACT_GUARD_PROMPT } from '../lib/fact-guard.js';
import { CURRENT_YEAR } from '../lib/year-guard.js';
import { postCoreRules, seedKeywordRules } from '../lib/prompt-post.js';
import { medir, fichasDaResposta } from '../lib/medidor.js';
import { limiteLongo, segundosDeEspera } from '../lib/limite-groq.js';

// Provedores de geração de texto (todos compatíveis com a API OpenAI), em
// ordem de prioridade/fallback. Cada um se auto-habilita conforme as
// credenciais presentes no ambiente. Ver getTextProviders() abaixo.

// Re-export image functions for backward compatibility
export { generateCoverImage, generateCoverImageSync, generateInlineImage };

/**
 * Retorna a lista ordenada de provedores de texto habilitados.
 * Ordem = prioridade de fallback: Cerebras → Groq → NVIDIA → Gemini → Groq 20b → Cloudflare.
 * Um provedor só entra na lista se suas credenciais existirem — assim,
 * adicionar/remover um secret ativa/desativa o provedor sem mudar código.
 */
function getTextProviders() {
  const providers = [];

  // 1. Cerebras — gpt-oss-120b, 1M tokens/dia e 60K TPM (requer CEREBRAS_API_KEY)
  //    (llama-3.3-70b saiu do endpoint gratuito padrão — retornava 404)
  if (process.env.CEREBRAS_API_KEY) {
    providers.push({
      name: 'cerebras',
      url: 'https://api.cerebras.ai/v1/chat/completions',
      apiKey: process.env.CEREBRAS_API_KEY,
      model: 'gpt-oss-120b',
      tpmLimit: 60000,
    });
  }

  // 2. Groq — substituto oficial do llama-3.3-70b (desligado em 16/08/2026)
  const groqKey = process.env.GROQ_API_KEY || process.env.KIE_API_KEY;
  if (groqKey) {
    providers.push({
      name: 'groq',
      url: 'https://api.groq.com/openai/v1/chat/completions',
      apiKey: groqKey,
      model: 'openai/gpt-oss-120b',
      tpmLimit: 8000,
    });
  }

  // 3. NVIDIA NIM — o substituto de CLASSE mais proxima da Cerebras (24/09/2026).
  //
  //    O plano era servir o MESMO gpt-oss-120b, para nao haver troca de
  //    qualidade a meio da fila — foi essa troca que fez o consumo QUADRUPLICAR
  //    quando a Cerebras caiu (o plano B escrevia pior, as travas reprovavam, e
  //    cada reprovacao mandava repetir). ⚠️ NAO DEU: a NVIDIA APOSENTOU o
  //    `openai/gpt-oss-120b` ("This NIM Endpoint has been deprecated", visto em
  //    24/09/2026). So sobrou o irmao pequeno, de 20B.
  //
  //    PERGUNTEI AO SERVIDOR em vez de adivinhar — `GET /v1/models` e publico e
  //    respondeu 82 modelos vivos. O escolhido, `nemotron-3-super-120b-a12b`, e
  //    o da classe mais parecida com o que a Cerebras dava (120B com 12B
  //    activos; o gpt-oss-120b sao 117B com 5,1B activos).
  //
  //    ⚠️ EU CHAMEI A ISTO "efeito de borda FELIZ" e estava ERRADO — corrigido
  //    no mesmo dia, depois de medir. O raciocinio dele NAO vem desligado: vem
  //    no MAXIMO quando ninguem lhe diz nada, e custa ~6x fichas por texto.
  //    A regra do `reasoning_effort` (mais abaixo, no corpo do pedido) passou a
  //    incluir o nemotron e a mandar-lhe 'none' por omissao. Nao mandar o campo
  //    nao era "seguro": era pagar 6x em silencio.
  //
  //    Fala OpenAI, sem cartao, `integrate.api.nvidia.com/v1`.
  //
  //    ⚠️ A FAMILIA DO DEFEITO: e o 5º modelo de camada gratuita a desaparecer
  //    em semanas (llama-3.3-70b, FLUX.1-schnell, llama-4-scout, qwen3.6-27b, e
  //    agora este). Quando este morrer, a lista viva pede-se ao servidor:
  //      curl -s https://integrate.api.nvidia.com/v1/models
  //    e troca-se por `NVIDIA_TEXT_MODEL`, sem tocar no codigo.
  if (process.env.NVIDIA_API_KEY) {
    providers.push({
      name: 'nvidia',
      url: 'https://integrate.api.nvidia.com/v1/chat/completions',
      apiKey: process.env.NVIDIA_API_KEY,
      model: process.env.NVIDIA_TEXT_MODEL || 'nvidia/nemotron-3-super-120b-a12b',
    });
  }

  // 4. Gemini — entra ANTES da Cloudflare de propósito (24/09/2026).
  //
  //    PORQUE EXISTE: a Cerebras deixou de responder a 19/09 (HTTP 402, e a
  //    camada gratuita permanente deles ACABOU — hoje é um teste de US$ 5 por
  //    30 dias). Sem ela, a carga toda caiu no Groq, que tem tecto de 200 mil
  //    fichas/dia: medido em `gastos-diarios.json`, 19/09 gastou 172.919 (86%
  //    do tecto) e 22/09 gastou 188.972 (94%). Nesses dois dias a Cloudflare
  //    tambem esgotou os 10.000 neurons e os Shorts morreram com "nenhuma
  //    situacao deu roteiro".
  //
  //    PORQUE AQUI E NAO EM PRIMEIRO: nos dias normais o Groq sozinho chega
  //    (70 mil de 200 mil) e o Gemini nem e chamado — logo esta mudanca NAO
  //    altera o dia-a-dia. Ele so acorda quando o Groq estoura, e nessa altura
  //    entra antes da Cloudflare, que e a mais fraca da fila. Poe-se socorro
  //    onde a casa cai, nao a frente de quem esta de pe.
  //
  //    Fala OpenAI pela camada de compatibilidade do Google (Bearer + o mesmo
  //    corpo), por isso nao precisa de formato proprio. Sem tpmLimit: o tecto
  //    do plano gratuito do Google varia por conta e nao e publicado — estimar
  //    um numero aqui saltaria o fornecedor sem prova. O 429 trata.
  if (process.env.GEMINI_API_KEY) {
    providers.push({
      name: 'gemini',
      url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      apiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_TEXT_MODEL || 'gemini-3.1-flash-lite',
    });
  }

  // 4b. Groq, IRMÃO PEQUENO (openai/gpt-oss-20b), 02/12/2026.
  //    A 14/12/2026 o Groq grátis passa a 100 pedidos por dia POR MODELO, e a 01/12
  //    os robôs fizeram 166 ao gpt-oss-120b. Outro modelo tem os SEUS 100 pedidos.
  //    Fica DEPOIS do Gemini, de propósito: escreve pior que o 120b, e um escritor
  //    fraco à frente faz as travas reprovar e repetir (ver a nota da NVIDIA acima).
  //    Aqui só entra quando o 120b, a NVIDIA e o Gemini já não deram; antes da
  //    Cloudflare, que é a mais fraca. Mesma família: leva o mesmo 'low' de raciocínio.
  if (groqKey) {
    providers.push({
      name: 'groq-20b',
      url: 'https://api.groq.com/openai/v1/chat/completions',
      apiKey: groqKey,
      model: process.env.GROQ_TEXT_MODEL_2 || 'openai/gpt-oss-20b',
      tpmLimit: 8000,
    });
  }

  // 5. Cloudflare Workers AI — rede de segurança (credenciais já existentes)
  //    sem tpmLimit: o teto do Cloudflare é neurons/dia, não tokens por requisição.
  if (process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_AI_TOKEN) {
    providers.push({
      name: 'cloudflare',
      url: `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/v1/chat/completions`,
      apiKey: process.env.CLOUDFLARE_AI_TOKEN,
      model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    });
  }

  return providers;
}

/**
 * O PROVEDOR PAGO — kie.ai, e só para quem PEDIR (02/08/2026).
 *
 * ⚠️ ISTO É OPT-IN, E A RAZÃO É DINHEIRO. Esta mesma `generateText` serve os 27 robôs
 * do blog. Se o pago entrasse por omissão, **todos os posts do blog passavam a ser
 * pagos** — e um post é ~10× maior que um vídeo. Só quem passar `pago:` o usa; hoje
 * são dois sítios, ambos do vídeo curto: o escritor e o segundo leitor.
 *
 * ⚠️ A CHAVE CHAMA-SE `KIE_AI_KEY` E NÃO `KIE_API_KEY`. A segunda já existe em ~25
 * workflows deste repositório e aponta para o **Groq** (ver `getTextProviders`).
 * Reaproveitar o nome mandaria a chave do kie.ai para a porta do Groq.
 *
 * QUEM FAZ O QUÊ, e é decisão medida em 02/08 (IMPLEMENTACAO20 §25.6), não gosto:
 *  · ESCRITOR = gpt-5-2. Num duelo de 5 rondas contra 3, o Sonnet foi reprovado
 *    SEMPRE por tamanho (187, 181, 176, 159 e 152 palavras, com o limite em 140);
 *    o GPT saiu com 140 e 137. O escritor tem de caber no número.
 *  · LEITOR = claude-sonnet-5. Ele não tem número para cumprir (só pode crescer 5%),
 *    é ele que julga o tom, e se a versão dele partir uma trava fica o original.
 *
 * As duas famílias falam LÍNGUAS diferentes (o kie revende cada uma ao dono original),
 * daí o campo `formato`. A chave é a mesma para as duas.
 *
 * 🔴 UMA CHAVE POR PRODUTO — 28/09/2026, pedido do dono depois da conta pessoal
 * ficar negativa em silêncio (ver `saldo-kie.js`). Antes, os 3 vídeos (Short 16s,
 * Short 50s, vídeo longo) bebiam da MESMA `KIE_AI_KEY` — um produto sozinho podia
 * secar o crédito dos outros dois sem ninguém saber QUAL foi. Agora cada `servico`
 * tem a sua própria chave (`KIE_AI_KEY_SHORT16`, `KIE_AI_KEY_SHORT50`,
 * `KIE_AI_KEY_LONGO`), com teto próprio no painel do kie.ai — um produto pirado só
 * gasta até o teto DELE. Quem não passar `servico` (ou cuja chave específica não
 * estiver configurada) cai na `KIE_AI_KEY` velha, de propósito: nada quebra
 * enquanto as 3 novas não existirem em todos os workflows.
 */
/**
 * ♦ O LEITOR GANHOU SUBSTITUTOS (03/08/2026, ordem do dono) — e a causa foi vivida
 * no próprio dia: o claude-sonnet-5 do kie.ai ficou AVARIADO (HTTP 500 em 16+
 * pedidos, duas verificações com horas de intervalo) e as duas gerações do dia
 * saíram SEM polimento, porque a rede por baixo era só o Groq gratuito (que no
 * ambiente local nem chave válida tem). Num dia de avaria, o robô diário
 * publicaria texto áspero sem ninguém saber.
 *
 * A fila do leitor: claude-sonnet-5 → gemini-3-pro → gpt-5-2.
 *  · O Gemini vem ANTES do GPT de propósito: o escritor É o gpt-5-2, e quem relê
 *    não deve ser da família de quem escreveu (o aluno a corrigir a própria
 *    prova). O Gemini mantém o olhar independente e ainda é mais barato que o
 *    Sonnet (0,38 vs 0,72 cêntimos por leitura).
 *  · O GPT fica como último recurso pago: reler com o mesmo modelo ainda é melhor
 *    do que publicar sem releitura.
 * O ESCRITOR continua um só (gpt-5-2, decisão medida em §25.6 — o Sonnet estourava
 * o tamanho 5 vezes em 5); a rede gratuita continua por baixo, como sempre.
 */
/**
 * 🔴 O GEMINI FLASH GRÁTIS LOGO A SEGUIR AOS PAGOS — 08/10/2026, pedido do dono: *"não tem
 * como vermos a free do Gemini do google?"*. Medido nesse dia: o kie.ai ficou SEM SALDO
 * (claude-sonnet-5 "Credits insufficient" ×15, gpt-5-2 "resposta vazia" ×46) e o guião do
 * longo de 11/10 foi escrito pelo nemotron/gpt-oss — saiu com "Em 2023" e contradições.
 *
 * Perguntado ao servidor com a chave do projeto "FinMoovi Blog" (NÍVEL GRATUITO, sem
 * cartão — não há como cobrar): os Pro dão 429 (cota zero no grátis); os Flash respondem.
 * O mais novo é o `gemini-3.8-flash`. ⚠️ Às vezes devolve 503 "high demand" — por isso
 * `insistir` e, se falhar, a fila segue para os grátis de sempre.
 * ⚠️ A chave pré-paga ("...ItTw", projeto finmoovi-youtube) NUNCA vai para o segredo.
 */
/**
 * 🔴 CONGESTIONADO = ESPERAR E TENTAR DE NOVO — 08/10/2026, regra do dono: *"quando
 * acontecer isso ele espera alguns minutinhos e tenta novamente!"*. O 503 "high demand"
 * do Gemini grátis passa em minutos; saltar logo para o seguinte (2s, como os outros
 * 5xx) entregava o texto ao modelo mais fraco por um engasgo de um minuto.
 * ⚠️ E O TETO, que é o que impede isto de virar horas: o guião faz dezenas de pedidos;
 * se cada um esperasse 9 minutos, a corrida não acabava. Esgotadas as esperas, o Gemini
 * DESCANSA `DESCANSO_DO_CONGESTIONADO_MIN` (os pedidos seguintes passam-lhe à frente) e
 * depois volta a ser tentado.
 */
const ESPERAS_NO_CONGESTIONAMENTO_SEG = [120, 180, 240];
const DESCANSO_DO_CONGESTIONADO_MIN = 15;
const congestionadoAte = new Map();

/**
 * 🔴 VÁRIOS FLASH, NÃO UM — 08/10/2026, medido no ensaio do guião da semana seguinte: à
 * tarde o 3.8 e o 3.7 deram 503 durante MAIS de 9 minutos seguidos, enquanto o 3.5 e o 3
 * respondiam em 2–3 segundos. O congestionamento é POR MODELO. Por isso cada um é tentado
 * na hora (503 → o próximo, sem esperar) e só quando TODOS estão cheios é que se espera
 * os minutos da regra do dono — e aí no último, com as esperas.
 * ⚠️ Os nomes foram perguntados ao servidor com a chave gratuita (`/v1beta/models`); os
 * Pro dão 429 (cota zero no nível gratuito) e o 2.5-flash dá 404.
 */
const GEMINI_FLASH_GRATIS = ['gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-3.7-flash'];

function geminiGratisParaOPapel() {
  if (!process.env.GEMINI_API_KEY) return [];
  const base = {
    url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    apiKey: process.env.GEMINI_API_KEY,
    formato: 'openai',
  };
  const modelos = process.env.GEMINI_ESCRITOR_MODEL ? [process.env.GEMINI_ESCRITOR_MODEL] : GEMINI_FLASH_GRATIS;
  const rapidos = modelos.map((model) => ({ ...base, name: `gemini-gratis/${model}`, model }));
  // O último volta ao primeiro da lista, agora COM as esperas (2, 3 e 4 minutos).
  const comEspera = {
    ...base,
    name: 'gemini-gratis/espera',
    model: modelos[0],
    insistir: ESPERAS_NO_CONGESTIONAMENTO_SEG.length + 1,
    esperasNoCongestionamento: ESPERAS_NO_CONGESTIONAMENTO_SEG,
  };
  return [...rapidos, comEspera];
}

function provedoresPagos(papel, servico) {
  if (!papel) return [];
  return [...provedoresDoKie(papel, servico), ...geminiGratisParaOPapel()];
}

function provedoresDoKie(papel, servico) {
  const chaveDoServico = servico && process.env[`KIE_AI_KEY_${String(servico).toUpperCase()}`];
  const chave = chaveDoServico || process.env.KIE_AI_KEY;
  if (!chave || !papel) return [];
  if (papel === 'leitor') {
    return [
      {
        name: 'kie/claude-sonnet-5',
        url: 'https://api.kie.ai/claude/v1/messages',
        apiKey: chave,
        model: 'claude-sonnet-5',
        formato: 'anthropic',
        insistir: 8,
      },
      {
        name: 'kie/gemini-3-pro',
        url: 'https://api.kie.ai/gemini-3-pro/v1/chat/completions',
        apiKey: chave,
        model: 'gemini-3-pro',
        formato: 'openai',
        insistir: 8,
      },
      {
        name: 'kie/gpt-5-2',
        url: 'https://api.kie.ai/gpt-5-2/v1/chat/completions',
        apiKey: chave,
        model: 'gpt-5-2',
        formato: 'openai',
        insistir: 8,
      },
    ];
  }
  return [{
    name: 'kie/gpt-5-2',
    url: 'https://api.kie.ai/gpt-5-2/v1/chat/completions',
    apiKey: chave,
    model: 'gpt-5-2',
    formato: 'openai',
    insistir: 8,
  }];
}

/**
 * Provedores que já recusaram por CONTA/CHAVE nesta corrida. Vive no módulo de
 * propósito: vale para todas as chamadas do mesmo processo, e morre com ele —
 * a corrida seguinte volta a experimentar (a conta pode ter sido paga).
 */
const contasFechadas = new Set();

/**
 * Provedores que já disseram "429 por HORA ou por DIA" nesta corrida (02/12/2026).
 * Esperar não adianta: o limite só volta daqui a horas. Saltam-se logo, sem os 20 s
 * de espera em cada pedido. Ver `lib/limite-groq.js`.
 */
const esgotadosNaCorrida = new Set();

/**
 * O provedor recusou por conta/chave, e não por avaria ou excesso de pedidos?
 *   401 chave inválida · 402 sem créditos · 403 sem permissão
 * Nenhum destes muda de resposta por se tentar outra vez a seguir.
 * 429 (limite de taxa) e 5xx (avaria) ficam DE FORA: esses passam.
 */
function contaFechada(status) {
  return status === 401 || status === 402 || status === 403;
}

/**
 * Gera texto com roteamento entre múltiplos provedores (API compatível OpenAI).
 * Tenta cada provedor na ordem; em rate limit (429) faz backoff curto e retenta
 * o mesmo; em erro/queda ou 429 esgotado, cai para o próximo provedor. Só lança
 * exceção se TODOS falharem. Mesma assinatura/retorno de antes (string).
 */
/**
 * ♦ 14/10/2026 — O CLAUDE (Sonnet 5.5) À FRENTE DA FILA DOS QUE ESCREVEM.
 *
 * O dono tem US$ 100/mês de crédito de API que vêm com o plano Max (*"será q tem algo
 * aqui q dariamos pra usar?"* → *"podemos usar o sonnet mesmo"*). A chave vive num
 * espaço de trabalho PRÓPRIO do FinMoovi no Console, e a organização **não tem cartão
 * cadastrado**: quando o crédito ou o limite de gasto acabam, a API recusa — não cobra.
 *
 * Só entra para quem pede `pago:` (os escritores e leitores que já usavam o kie.ai, que
 * está sem saldo) e só nos workflows que passam `ANTHROPIC_API_KEY`. Se falhar por
 * qualquer motivo, a fila de sempre continua por baixo (kie → Gemini grátis → …).
 * Chamado pelo SDK oficial (`@anthropic-ai/sdk`), como manda a casa da Anthropic.
 */
const MODELO_CLAUDE = process.env.CLAUDE_TEXT_MODEL || 'claude-sonnet-5-5';
let claudeFechado = false; // conta sem crédito/limite → não insistir nesta corrida

async function escreverComClaude(prompt) {
  if (claudeFechado || !process.env.ANTHROPIC_API_KEY) return null;
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const client = new Anthropic();
  try {
    const r = await client.beta.messages.create({
      model: MODELO_CLAUDE,
      // A margem é para o raciocínio (conta no mesmo teto). Só se paga o que é gerado.
      max_tokens: 16000,
      system: config.ai.personality,
      messages: [{ role: 'user', content: prompt }],
      thinking: { type: 'adaptive' },
      output_config: { effort: 'medium' },
      // Se o Sonnet recusar por política, o próprio servidor tenta outro modelo.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    });
    medir({ fornecedor: 'claude', tipo: 'texto', modelo: r.model || MODELO_CLAUDE, entrada: r.usage?.input_tokens, saida: r.usage?.output_tokens });
    if (r.stop_reason === 'refusal') {
      console.log(`⚠️ claude recusou (${r.stop_details?.category || 'sem categoria'}) — segue a fila de sempre.`);
      return null;
    }
    if (r.stop_reason === 'max_tokens') {
      console.log('⚠️ claude: resposta cortada no teto — segue a fila de sempre.');
      return null;
    }
    const texto = r.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    if (!texto) {
      console.log('⚠️ claude: resposta vazia — segue a fila de sempre.');
      return null;
    }
    console.log(`🤖 Texto gerado via claude — ${r.model || MODELO_CLAUDE} (primário)`);
    return texto;
  } catch (err) {
    medir({ fornecedor: 'claude', tipo: 'texto', modelo: MODELO_CLAUDE, falhou: true });
    // 401/403 (chave), 400 de crédito, 429 do limite de gasto: não muda nesta corrida.
    if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError
      || err instanceof Anthropic.BadRequestError || err instanceof Anthropic.RateLimitError) {
      claudeFechado = true;
    }
    const estado = err instanceof Anthropic.APIError ? `HTTP ${err.status}` : 'rede';
    console.log(`⚠️ claude falhou (${estado}: ${String(err.message).slice(0, 160)}) — segue a fila de sempre.`);
    return null;
  }
}

export async function generateText(prompt, options = {}) {
  const {
    maxTokens = 4000,
    temperature = 0.7,
    model,             // override opcional — aplicado apenas ao provedor primário
    retries = 2,       // tentativas por provedor em caso de 429
    pago = null,       // 'escritor' | 'leitor' — opt-in dos modelos pagos (ver provedoresPagos)
    // 'short16' | 'short50' | 'longo' — qual produto está a pagar, para escolher
    // a chave DELE (KIE_AI_KEY_<SERVICO>) em vez da KIE_AI_KEY partilhada. Sem
    // efeito se `pago` não estiver definido. Ver a nota de 28/09 em cima de
    // `provedoresPagos`.
    servico = null,
    // ── 'low' | 'medium' | 'high' — quanto o modelo pensa ANTES de responder ──
    //
    // OPT-IN, e a razão é não estragar os outros robôs. A Cerebras e o Groq
    // correm `gpt-oss-120b`, que raciocina antes de escrever, e o raciocínio
    // GASTA DO MESMO `max_tokens` da resposta. Medido em 15/09/2026 com o prompt
    // real do `gsc-otimizar-ctr` (que pede 400 fichas): 397 das 400 fichas foram
    // para o raciocínio, `finish_reason: "length"` e `message.content` VAZIO —
    // que é o "resposta vazia" que pulou 5 páginas por corrida.
    //
    // ⚠️ Deixar isto ligado por omissão poria os 27 robôs a pensar menos, e há
    // quem PRECISE de pensar: escrever um post de 1.500 palavras não é escolher
    // um título de 60 caracteres. Quem quer o corte, pede-o.
    esforcoRaciocinio = null,
  } = options;

  // O Claude primeiro (ver `escreverComClaude`); qualquer falha cai na fila de sempre.
  if (pago) {
    const doClaude = await escreverComClaude(prompt);
    if (doClaude) return doClaude;
  }

  const providers = getTextProviders();
  // Os pagos entram à FRENTE (na ordem da fila), e os gratuitos ficam como rede
  // por baixo: se todos falharem, o vídeo sai à mesma com um gratuito.
  const pagos = provedoresPagos(pago, servico);
  if (pagos.length) providers.unshift(...pagos);
  const oPago = pagos.length > 0;
  if (providers.length === 0) {
    throw new Error('Nenhum provedor de IA configurado (defina CEREBRAS_API_KEY, GROQ_API_KEY/KIE_API_KEY, NVIDIA_API_KEY, GEMINI_API_KEY ou CLOUDFLARE_ACCOUNT_ID+CLOUDFLARE_AI_TOKEN).');
  }

  const errors = [];

  for (let p = 0; p < providers.length; p++) {
    const provider = providers[p];

    // Provedor que já disse "a tua conta não paga isto" nesta mesma corrida não
    // é tentado outra vez. 401/402/403 não muda de resposta em cinco minutos —
    // muda quando o dono acerta a conta ou a chave, e isso não acontece a meio
    // de uma corrida. Medido em 18/08/2026: o Cerebras devolveu HTTP 402 em
    // TODAS as chamadas de todas as corridas, uma por cada texto gerado, só
    // para cair no Groq a seguir. Ver contaFechada() mais abaixo.
    if ((congestionadoAte.get(provider.name) || 0) > Date.now()) {
      const faltam = Math.ceil((congestionadoAte.get(provider.name) - Date.now()) / 60000);
      errors.push(`${provider.name}: a descansar do congestionamento (mais ${faltam} min)`);
      console.log(`⏭️ ${provider.name}: congestionado há pouco — descansa mais ${faltam} min, segue o próximo.`);
      continue;
    }
    if (esgotadosNaCorrida.has(provider.name)) {
      errors.push(`${provider.name}: pulado, limite do dia/hora já atingido nesta corrida`);
      console.log(`⏭️ ${provider.name}: limite do dia/hora atingido, segue o próximo.`);
      continue;
    }
    if (contasFechadas.has(provider.name)) {
      errors.push(`${provider.name}: pulado — já recusou por conta/chave nesta corrida`);
      console.log(`⏭️ ${provider.name}: pulado — já recusou por conta/chave nesta corrida.`);
      continue;
    }
    // o override de modelo continua a valer só para o primário GRATUITO — com o pago
    // à frente, `p === 0` deixaria de ser quem o chamador julga que é.
    const useModel = (p === 0 && model && !oPago) ? model : provider.model;
    /**
     * ⚠️ INSISTIR MUITO NO PAGO, e é medição: em 16 pedidos iguais ao kie.ai, 15
     * falharam com HTTP 500 ("Network error") — avaria do lado deles, nunca um 429 de
     * limite de taxa. E **as falhas NÃO consomem créditos** (medido: 15 falhas = 0).
     * Logo insistir custa tempo e não dinheiro. Sem isto, o vídeo caía no gratuito
     * quase sempre e o pago não servia para nada.
     */
    const maxTentativas = provider.insistir || retries;
    // 429 POR MINUTO passa em segundos (o Groq grátis fica em 10 pedidos/minuto a
    // 14/12/2026): até 4 tentativas no MESMO modelo, esperando o que o servidor pede.
    const tentativas429 = Math.max(maxTentativas, 4);

    // Orçamento por requisição: provedores com tier de tokens-por-minuto contam
    // prompt + max_tokens contra o MESMO teto. Estimar antes evita queimar uma
    // chamada (e um 413 opaco) num provedor que comprovadamente não cabe.
    // O divisor 8 é deliberadamente generoso: os prompts REAIS deste projeto
    // comprimem a ~3,3 chars/token (medido pelo 413 do Groq em 26/07 — 21.362
    // chars de prompt = 6.408 tokens), então /8 SUBestima com folga e nunca
    // pula um provedor que caberia. O preço é o inverso: pode deixar passar
    // uma chamada que estoura de verdade — mas aí o 413 cai no tratamento de
    // erro logo abaixo e segue pro próximo provedor, como já era antes.
    if (provider.tpmLimit) {
      const estPrompt = Math.ceil((config.ai.personality.length + prompt.length) / 8);
      const estRequest = estPrompt + maxTokens;
      if (estRequest > provider.tpmLimit) {
        errors.push(`${provider.name}: pulado — request ~${estRequest} tok excede o teto de ${provider.tpmLimit} tok`);
        console.log(`⏭️ ${provider.name}: pulado — request ~${estRequest} tok > teto ${provider.tpmLimit} tok do plano`);
        continue;
      }
    }

    for (let attempt = 1; attempt <= tentativas429; attempt++) {
      let response;
      try {
        // Cada família fala a sua língua. A do Claude no kie.ai exige `max_tokens`,
        // `stream:false` e `thinkingFlag:false`, e leva o sistema num campo próprio.
        const corpo = provider.formato === 'anthropic'
          ? {
            model: useModel,
            system: config.ai.personality,
            messages: [{ role: 'user', content: prompt }],
            max_tokens: maxTokens,
            temperature,
            thinkingFlag: false,
            stream: false,
          }
          : {
            model: useModel,
            messages: [
              { role: 'system', content: config.ai.personality },
              { role: 'user', content: prompt },
            ],
            max_tokens: maxTokens,
            temperature,
            // Só vai no corpo quando o modelo o entende. Mandá-lo a um modelo
            // que não raciocina (o llama do Cloudflare) é arriscar um 400 por
            // parâmetro desconhecido, e a rede de segurança é justamente quem
            // não pode falhar.
            //
            // 🔴 O NEMOTRON LEVA 'none' POR OMISSÃO, e é MEDIÇÃO (24/09/2026).
            // Ele raciocina no máximo quando ninguém lhe diz nada, e isso sai
            // caro: a MESMA tarefa, medida na API real,
            //    sem dizer nada → 385 fichas de saída (1.339 chars de
            //                     raciocínio) para 56 palavras de texto;
            //    com 'none'     → 106 fichas para 70 palavras.
            // Num teste de escrita a sério (abertura de post, 140 palavras):
            // 1.089 fichas contra 170 — **6,4x**. E o texto com 'none' não saiu
            // pior: saiu MELHOR (o outro chegou a inventar o nome de um app).
            //
            // Isto importa porque o consumo JÁ é o problema desta casa: quando
            // a Cerebras caiu, os dias de pico passaram de ~80 mil para ~350
            // mil fichas. Pôr um fornecedor que gasta 6x por texto seria trocar
            // uma avaria por outra.
            //
            // ⚠️ E só UM chamador em todo o projeto passa `esforcoRaciocinio`
            // (o `gsc-otimizar-ctr.js`, com 'low'). Sem esta omissão, **todas
            // as outras chamadas** ao nemotron raciocinariam ao máximo.
            // Quem pedir um esforço continua a mandar no que pediu.
            //
            // 🔴 O GPT-OSS (Cerebras e Groq) LEVA 'low' POR OMISSÃO — MEDIDO
            // 28/09/2026, com o `diagnostico-provedores-texto.yml` ao vivo,
            // no mesmo dia em que a Cerebras morreu de vez (HTTP 402 em 100%
            // das chamadas) e o Groq passou a levar toda a carga sozinho.
            // Sem reasoning_effort, um pedido de 400 fichas devolvia "resposta
            // vazia" — o modelo gastava as 400 inteiras "pensando" (398 fichas
            // de raciocínio) e não sobrava nada para escrever. Era exactamente
            // o silêncio que o Short de 16s vinha sofrendo há 3 dias.
            // Com 'low' e ainda 400 fichas, CONTINUAVA vazio (o corte sozinho
            // não bastava); só com 'low' + mais espaço de resposta (1000+
            // fichas) é que o texto saiu — e o `roteiro-loop.js` já pede 1200,
            // então esta omissão passa a bastar para ele sem tocar mais nada.
            // Por isso aqui não é só "ligar o corte": é o PAR (corte + espaço)
            // que sana o silêncio, e o espaço cada chamador já decide sozinho
            // via `maxTokens`.
            // 🔴 E O GEMINI FLASH LEVA 'none' — MEDIDO 08/10/2026 no ensaio do guião:
            // sem o campo, o 3.5-flash e o 3-flash gastavam ~2900 de 3000 fichas a
            // "pensar" e devolviam 31–82 palavras de um pedido de 230 (finish_reason
            // "length") — JSON cortado, 5 tentativas, guião nenhum. Com 'low' igual.
            // Com 'none': 214 e 230 palavras, "stop". O lite nunca pensou; fica igual.
            ...(() => {
              const entende = /gpt-oss|nemotron|gemini/i.test(useModel);
              if (!entende) return {};
              const esforco = esforcoRaciocinio
                || (/nemotron|gemini/i.test(useModel) ? 'none'
                  : /gpt-oss/i.test(useModel) ? 'low' : null);
              return esforco ? { reasoning_effort: esforco } : {};
            })(),
          };
        response = await fetch(provider.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${provider.apiKey}`,
          },
          body: JSON.stringify(corpo),
        });
      } catch (err) {
        errors.push(`${provider.name}: erro de rede (${err.message})`);
        console.log(`⚠️ ${provider.name}: erro de rede — tentando próximo provedor...`);
        break; // queda de rede → próximo provedor
      }

      if (response.ok) {
        const data = await response.json();
        // ⚠️ O kie.ai devolve HTTP 200 com um corpo de erro quando a chave é inválida
        // (medido: `{"code":401,...}` com estado 200). Sem esta linha, uma chave errada
        // parecia "resposta vazia" e caía em silêncio para o gratuito — a conta certa
        // seria descobrir isso semanas depois, a olhar para vídeos piores.
        if (provider.formato === 'anthropic' && data.code && Number(data.code) !== 200) {
          errors.push(`${provider.name}: ${data.msg || `código ${data.code}`}`);
          console.log(`⚠️ ${provider.name} recusou (${data.msg || data.code}) — tentando próximo provedor...`);
          break;
        }
        const content = provider.formato === 'anthropic'
          ? (data.content || []).filter((c) => c && c.type === 'text').map((c) => c.text).join('')
          : (data.choices?.[0]?.message?.content || '');
        if (content) {
          // Medidor: fichas REAIS quando a API as devolve; senão a estimativa
          // grosseira (mesma divisão por 4 usada em toda a casa), para o
          // relatório nunca ficar sem número.
          const fichas = fichasDaResposta(data) || {
            entrada: Math.ceil((config.ai.personality.length + prompt.length) / 4),
            saida: Math.ceil(content.length / 4),
          };
          medir({ fornecedor: provider.name, tipo: 'texto', modelo: useModel, ...fichas });
          const via = p > 0 ? ` (fallback #${p})` : ' (primário)';
          console.log(`🤖 Texto gerado via ${provider.name} — ${useModel}${via}`);
          return content;
        }
        errors.push(`${provider.name}: resposta vazia`);
        console.log(`⚠️ ${provider.name}: resposta vazia — tentando próximo provedor...`);
        break; // resposta vazia → próximo provedor
      }

      if (response.status === 429) {
        // O corpo diz QUAL limite foi: por minuto (esperar e repetir) ou por hora/dia (saltar).
        const texto429 = await response.text().catch(() => '');
        const longo = limiteLongo(texto429);
        if (!longo && attempt < tentativas429) {
          const wait = segundosDeEspera(response.headers, attempt);
          console.log(`⏳ ${provider.name}: rate limit (429). Aguardando ${wait}s (tentativa ${attempt}/${tentativas429})...`);
          await new Promise(r => setTimeout(r, wait * 1000));
          continue; // retenta o MESMO provedor
        }
        if (longo) esgotadosNaCorrida.add(provider.name);
        errors.push(`${provider.name}: HTTP 429 ${texto429.slice(0, 200)}`);
        medir({ fornecedor: provider.name, tipo: 'texto', modelo: useModel, falhou: true });
        console.log(longo
          ? `⚠️ ${provider.name}: limite do dia/hora atingido (429), não volta a ser tentado nesta corrida.`
          : `⚠️ ${provider.name}: 429 depois de ${tentativas429} tentativas, tentando próximo provedor...`);
        break;
      }
      // Avaria do fornecedor (5xx): retentar o MESMO, e depressa. Só para quem declara
      // `insistir` — ou seja, hoje só o pago. Nos gratuitos um 5xx continua a saltar
      // para o seguinte, que é o que sempre fez.
      // 🔴 Congestionado (503): espera MINUTOS e tenta o mesmo — ver `ESPERAS_NO_CONGESTIONAMENTO_SEG`.
      if (provider.esperasNoCongestionamento && response.status === 503) {
        const espera = provider.esperasNoCongestionamento[attempt - 1];
        if (espera && attempt < maxTentativas) {
          console.log(`⏳ ${provider.name}: congestionado (503). Espero ${Math.round(espera / 60)} min e tento de novo (${attempt}/${provider.esperasNoCongestionamento.length}).`);
          await new Promise(r => setTimeout(r, espera * 1000));
          continue;
        }
        congestionadoAte.set(provider.name, Date.now() + DESCANSO_DO_CONGESTIONADO_MIN * 60000);
        console.log(`😴 ${provider.name}: continua congestionado depois de esperar — descansa ${DESCANSO_DO_CONGESTIONADO_MIN} min.`);
      }
      if (provider.insistir && response.status >= 500 && !(provider.esperasNoCongestionamento && response.status === 503) && attempt < maxTentativas) {
        console.log(`🔁 ${provider.name}: avaria do fornecedor (HTTP ${response.status}). Tentativa ${attempt}/${maxTentativas} — falhas não custam créditos.`);
        await new Promise(r => setTimeout(r, 2000));
        continue;
      }

      const errText = await response.text().catch(() => '');
      errors.push(`${provider.name}: HTTP ${response.status} ${errText.slice(0, 200)}`);
      // Recusa também é medida: costuma não custar, mas mostra desperdício e
      // avaria — foi assim que a Cerebras esteve morta sem ninguém reparar.
      medir({ fornecedor: provider.name, tipo: 'texto', modelo: useModel, falhou: true });
      if (contaFechada(response.status)) {
        contasFechadas.add(provider.name);
        // O MOTIVO vai para o registo, não só o número. Em 18/08/2026 o Cerebras
        // passou de 100% de sucesso (dia 17 inteiro) a 100% de HTTP 402 antes
        // das 5h — e ninguém conseguia dizer PORQUÊ, porque o corpo da resposta
        // era deitado fora e só o número aparecia. "402" não distingue créditos
        // no fim, plano mudado, chave expirada ou modelo fora do plano.
        console.log(`⚠️ ${provider.name} recusou por conta/chave (HTTP ${response.status}) — não volta a ser tentado nesta corrida.`);
        console.log(`   ↳ o servidor explicou: ${errText.slice(0, 300) || '(resposta vazia)'}`);
      } else {
        console.log(`⚠️ ${provider.name} falhou (HTTP ${response.status}) — tentando próximo provedor...`);
      }
      break; // erro não-recuperável nesse provedor → próximo
    }
  }

  throw new Error(`Todos os provedores de IA falharam:\n- ${errors.join('\n- ')}`);
}

/**
 * Generate a complete blog post (text + cover image)
 */
export async function generateBlogPost(topic, options = {}) {
  const {
    category = 'dicas',
    keywords = [],
    avoidThemes = '',   // bloco anti-canibalização opcional (temas já cobertos)
    // Keyword CRUA da fila, quando o `topic` veio de lá. Nesse caso `topic` É a
    // semente de busca (ex.: "poupar dinheiro dicas") e, sem tratamento, o LLM
    // a cola literalmente no título. Ausente = tema do pool interno (já em
    // português natural), e a regra não é injetada.
    seedKeyword = '',
  } = options;

  const ctaVariations = [
    `Quer colocar isso em prática? [Teste o ${config.app.name} grátis por 7 dias](${config.app.url}) e veja como é fácil controlar suas finanças com categorização automática e relatórios visuais.`,
    `Pronto para organizar suas finanças? [Experimente o ${config.app.name} grátis por 7 dias](${config.app.url}) — em 5 minutos você já tem uma visão clara de para onde vai seu dinheiro.`,
    `Quer sair da teoria? [Baixe o ${config.app.name} grátis por 7 dias](${config.app.url}) e comece a registrar seus gastos hoje. Sem cartão, sem compromisso.`,
    `Cansado de planilha? [Teste o ${config.app.name} grátis por 7 dias](${config.app.url}) e controle seus gastos com IA, multi-moeda e relatórios que fazem sentido.`,
    `Quer ver isso funcionando na prática? [Comece grátis com o ${config.app.name}](${config.app.url}) — 7 dias para organizar suas finanças sem complicação.`,
    `O próximo passo é seu. [Teste o ${config.app.name} grátis por 7 dias](${config.app.url}) e descubra para onde seu dinheiro está indo de verdade.`,
  ];

  const ctaIndex = Math.floor(Math.random() * ctaVariations.length);
  const selectedCta = ctaVariations[ctaIndex];

  const textPrompt = `
${avoidThemes}
${FACT_GUARD_PROMPT}
Escreva um artigo de blog sobre: "${topic}"

${postCoreRules({ appName: config.app.name })}
${seedKeywordRules(seedKeyword)}

REGRAS DE FORMA (mantidas):
- NÃO use "Introdução" ou "Conclusão" como títulos de seção
- Inclua pelo menos uma "Dica prática" destacada com negrito (ex: **Dica prática:** ...)
- Pode usar listas, mas não abuse — alterne com parágrafos densos
- Headers H2 devem ser frases curtas e diretas, não perguntas genéricas
- O último H2 deve ser "Comece hoje" com um parágrafo motivacional curto e direto
- Depois de "Comece hoje", encerre com a seção "## Perguntas frequentes": 3-4 perguntas como H3 (###) com respostas diretas de 2-3 frases cada
- Inclua 1-2 links externos para fontes autoritativas UNIVERSAIS relevantes ao tema (ex: Investopedia https://www.investopedia.com, OECD https://www.oecd.org, World Bank https://www.worldbank.org). Use formato markdown [texto](url). Escolha fontes reais e URLs que existam.
- Após o último parágrafo, inclua esta CTA exata (com a linha horizontal antes):

---

**${selectedCta}**

ESTRUTURA:
- Título SEO (50-60 caracteres${seedKeyword ? ' — o título NÃO pode COMEÇAR pela keyword-semente (ver a regra acima); reescreva-a em português natural' : ', keyword no início'}; se mencionar ano, use ${CURRENT_YEAR})
- Meta descrição (150-160 caracteres)
- Headline de ticker: chamada ultra curta (MÁXIMO 40 caracteres) estilo manchete que desperta curiosidade sem entregar a resposta (ex: "O erro que suga seu salário")
- Conteúdo com 800-1200 palavras, 4-6 seções com H2
- Keywords para SEO: ${keywords.join(', ')}

Formato de saída (use exatamente este formato):
---TITULO---
[título aqui — se mencionar ano, use ${CURRENT_YEAR}]
---META---
[meta descrição aqui]
---HEADLINE---
[headline de ticker, máximo 40 caracteres]
---KEYWORDS---
[keyword1, keyword2, keyword3]
---CONTEUDO---
[conteúdo em markdown aqui]
`;

  const textResult = await generateText(textPrompt, { maxTokens: 4000, temperature: 0.7 });

  const parsed = parsePostContent(textResult);

  // No longer generate images here — caller handles SVG generation
  // after knowing the slug

  return {
    ...parsed,
    category,
  };
}

/**
 * Parse the structured post content from AI response
 */
function parsePostContent(text) {
  const sections = {
    title: '',
    meta: '',
    headline: '',
    keywords: [],
    content: '',
  };

  const titleMatch = text.match(/---TITULO---\s*([\s\S]*?)(?=---META---|$)/);
  // lookahead para HEADLINE (novo bloco entre META e KEYWORDS); respostas
  // antigas sem o bloco caem no |$ e a headline fica '' (opcional)
  const metaMatch = text.match(/---META---\s*([\s\S]*?)(?=---HEADLINE---|---KEYWORDS---|$)/);
  const headlineMatch = text.match(/---HEADLINE---\s*([\s\S]*?)(?=---KEYWORDS---|$)/);
  const keywordsMatch = text.match(/---KEYWORDS---\s*([\s\S]*?)(?=---CONTEUDO---|$)/);
  const contentMatch = text.match(/---CONTEUDO---\s*([\s\S]*?)$/);

  if (titleMatch) sections.title = titleMatch[1].trim();
  if (metaMatch) sections.meta = metaMatch[1].trim();
  if (headlineMatch) sections.headline = headlineMatch[1].trim().replace(/^["']|["']$/g, '').slice(0, 40);
  if (keywordsMatch) sections.keywords = keywordsMatch[1].trim().split(',').map(k => k.trim());
  if (contentMatch) sections.content = contentMatch[1].trim();

  if (!sections.title && !sections.content) {
    const lines = text.split('\n').filter(l => l.trim());
    sections.title = lines[0]?.replace(/^#\s*/, '') || 'Post sem título';
    sections.content = text;
    sections.meta = text.substring(0, 155);
  }

  return sections;
}

/**
 * Generate SEO-optimized title variations
 */
export async function generateTitleVariations(topic, count = 5) {
  const prompt = `
Gere ${count} variações de títulos SEO para um artigo sobre: "${topic}"

Requisitos:
- 50-60 caracteres cada
- Keyword principal no início
- Use números quando possível
- Inclua power words (guia, completo, definitivo, simples, prático)
- Um título com colchetes [2025] ou [Guia Completo]

Formato: um título por linha, sem numeração.
`;

  const result = await generateText(prompt, { maxTokens: 500, temperature: 0.8 });
  return result.split('\n').filter(line => line.trim().length > 10).slice(0, count);
}

export default {
  generateText,
  generateBlogPost,
  generateTitleVariations,
};
