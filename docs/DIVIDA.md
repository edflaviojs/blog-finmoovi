# DÍVIDA, o que ficou por fazer no blog e no canal, e por quê

> **Para que serve este ficheiro:** guardar o que foi **decidido deixar para
> depois**, com o motivo e com a data em que vale a pena voltar. Não é lista de
> desejos nem de ideias, só entra aqui o que já foi diagnosticado, medido, e
> conscientemente adiado.
>
> **Regra:** item sem *porquê* e sem *quando reavaliar* não entra. Item
> resolvido **sai daqui** (vai para o histórico do git), não fica marcado como feito.

**Criado em:** 2026-10-03 · **Última atualização:** 2026-11-06

> Irmão deste ficheiro, do lado do aplicativo:
> `backup-app-22052025/.claude/docs/DIVIDA-TECNICA.md`.
> A régua de leitura dos números vive na skill `.claude/skills/finmoovi-crescimento/`.

---

## A. Dívida técnica

### A1. 🟡 O registo de vídeos publicados está incompleto, e mente no título

**Estado:** contornado, **não** consertado · **Reavaliar:** se outro robô voltar a
confiar no registo

Medido a 03/10/2026: `.github/data/youtube-longos-published.json` tem **8** vídeos
e o canal tem **11**. Os **3 que faltam são os de maior alcance**, somam 13.207
das 17.825 impressões de capa. E para `WaXL2ST00eE` o registo guarda o título
*planeado* (*"Mesmo salário por 30 anos…"*), não o que está no ar (*"Por que um
amigo já aposentou…"*).

**O que foi feito:** `retencao.js` deixou de confiar no ficheiro e passa a ler a
lista de envios do **próprio canal**, quem decide o que existe é o canal. Os que o
registo não conhece saem marcados com ⚠️ no relatório.

**Por que não foi consertado:** encher o registo à mão arranja o sintoma de hoje e
não impede que volte a acontecer, não se sabe **porquê** aqueles três ficaram de
fora (publicados à mão? fluxo antigo?). Sem essa resposta, o conserto é adivinhação.

**Como fazer quando chegar a hora:** descobrir o caminho por onde aqueles três
foram publicados, e só então decidir se o registo se enche ou se se deita fora.

---

### A2. 🟡 Duas tabelas de tradução que não conversam

**Estado:** aberto, com aviso escrito no código · **Reavaliar:** no próximo
trabalho grande de tradução

O aviso está no topo de `src/i18n/translations.ts`. São **36 chaves × 3 idiomas**.

**Por que foi adiado:** é remexer em coisa que funciona, e tradução neste
repositório tem um gate que tranca o blog inteiro quando falha. O ganho é
arrumação; o risco é o blog parar.

---

### A3. 🟡 Seis cópias do renovador de acesso ao YouTube

**Estado:** aberto, declarado no código · **Reavaliar:** quando for preciso mexer
na autenticação do YouTube por outra razão

A mesma função de renovar o acesso existe em **seis** ficheiros:
`apis/youtube-reporting.js`, `youtube/retencao.js`, `youtube/upload-short.js`,
`youtube/comentarios.js`, `youtube/capas-em-atraso.js`,
`youtube/corrigir-creditos-musica.js`.

A dívida está escrita no cabeçalho dos dois primeiros. `youtube-reporting.js`
**exporta** a função, para que o próximo ficheiro a importe em vez de criar a
sétima cópia.

**Por que foi adiado:** juntar as seis obriga a mexer em seis robôs já provados,
incluindo o que publica vídeo. Risco alto, ganho nenhum para quem lê os números.

---

### A4. 🟡 De onde vem a audiência do canal não é medido

**Estado:** aberto · **Reavaliar:** depois de a medição da capa dar o primeiro
resultado (ver B2)

Sabemos agora **quanta** gente vê a capa e **quanta** clica. Não sabemos de onde
ela vem, busca, página inicial, sugeridos, fora do YouTube. Sem isso, um CTR
baixo pode ser capa fraca **ou** o YouTube a mostrar o vídeo a quem não interessa.

**Como fazer:** é o mesmo relatório que já ligamos, na variante
`channel_reach_combined_a1`, que traz `traffic_source_type`. Extensão pequena de
`src/scripts/apis/youtube-reporting.js`.

**Por que foi adiado:** primeiro ver se o relatório simples chega mesmo e o que diz.

---

### A5. 🟡 O guarda das capas tem UM olho só que funciona

**Estado:** aberto, sem dano até hoje · **Reavaliar:** no dia em que aparecer
`publicada SEM a trava de letras` no registo de um robô de capas

Medido a 14/10/2026 em 7 dias de corridas: o guarda (`lib/guardiao-da-capa.js`)
**vê e recusa**, barrou "PERSONAL FINANCE", "$100", "Goals"…, e as capas que ele
marca "proeminente" mas aprova **não têm letras** (6 abertas e vistas, 0 com texto:
é a 2ª leitura a corrigir a triagem barulhenta, de propósito). Mas quem responde é
**sempre** a Cloudflare. A reserva é o Groq (`qwen/qwen3.8-27b`), **nunca testado**
,  e o Groq já aposentou um modelo de visão em silêncio (24/09). O Gemini não recebe
chave na varredura.

**Por que foi adiado:** não falhou uma única vez; pôr outro olho é gastar para
prevenir o que ainda não aconteceu.

**Como fazer quando chegar a hora:** o Claude (crédito de API do plano Max, ver B4)
como olho de reserva custa centavos por mês, capas são poucas.

### A6. 🟢 O molde novo dos Shorts, o que ficou para depois (16/10/2026)

**Contexto:** desde 16/10 o Short de 16s é feito no molde novo (`youtube-molde/`, sem Remotion), ligado pela
variável `MOLDE_NOVO=sim` do repositório. O Remotion ficou de **estepe** (corre se o molde falhar).
Documento da frente: `docs/MOLDE-NOVO-DOS-SHORTS.md`.

Ficou adiado, de propósito:
1. **Retirar o Remotion dos Shorts de 16s.** **Porquê:** é o estepe. **Reavaliar:** depois de 2 semanas sem o
   molde falhar (o log diz se o passo do Remotion correu).
2. **Afinar objetos fracos do catálogo** (tesoura, emprestar, caixa-eletrônico, fogão: desenho simples).
   **Porquê:** funcionam, só são menos bonitos. **Reavaliar:** quando o Ed apontar algum num vídeo.

### A7. 🟢 A prova do vídeo piloto "sair do vermelho" já não protege nada (02/11/2026)

**Estado:** aberto, o Ed disse «pode ser mais tarde» · **Reavaliar:** na próxima vez que se mexer
nas provas do vídeo longo

`src/scripts/validacao/validar-publicacao-longo.js`, bloco 6 ("contra o vídeo que foi entregue"):
compara com o vídeo medido em agosto (10431 fotogramas). No GitHub nunca corre (a narração do
piloto não vai ao git). Neste PC dava 2 vermelhas porque a narração de 04/08 e o roteiro de 08/10
já não combinavam. Os 2 ficheiros velhos foram MOVIDOS (não apagados) para
`FINMOOVI/_guardados-provas-velhas-02-11/`. Decidir: aposentar a prova ou medir um vídeo atual.

---

## B. Provas marcadas no tempo, nada a fazer até à data

### B2. ⏳ A medição da capa está à espera do Google

**Quando:** a partir de **05/10/2026**.

Trabalho criado a 03/10 (`ef3f8783-87b9-4bcf-9e25-f3febc18fbe6`). A Reporting API
leva **até 48h** a despejar o primeiro ficheiro, e traz os ~30 dias anteriores.
Enquanto não houver ficheiro, o relatório diz *"à espera"*, não inventa número.

⚠️ (16/10) a data já passou, conferir se o relatório já traz o número antes de considerar isto aberto.

### B4. ⏳ A 1ª semana do Claude a escrever os robôs

**Data:** até **21/10/2026** · **O que olhar:** linhas `::medidor::{"f":"claude"…}`
nas corridas do longo, do Short de 16s e dos posts

Desde 14/10 (`82992729`) o Claude Sonnet 5.5 escreve primeiro, pago pelo crédito de
API do plano Max (US$ 100/mês; a organização **não tem cartão**, sem crédito, recusa,
não cobra). Ensaio medido: 2 chamadas dos posts = **US$ 0,035**. A estimativa para o
mês é US$ 5-10. Conferir o gasto real e se os roteiros passam mais à primeira.

⚠️ (28/10) provavelmente já feito: o medidor do longo de 28/10 mostra 1 chamada `claude`, e a tentativa de quarta disparou a sério a 28/10 (falhou pela voz, não pela tentativa). Conferir o gasto real antes de considerar aberto.

Também a provar nesta janela: **a tentativa de quarta do longo** (`a3088fd2`), só
corre a sério numa semana em que a terça falhe; numa semana boa tem de sair "nada a
fazer" em verde, sem segundo vídeo.

---

### B5. ⏳ Apexi Team, Multipost e travessões: as conferências marcadas (06/11/2026)

Cada data abaixo também é um lembrete em `.github/data/lembretes.json`: aparece no e-mail
das 7h e como tarefa no Apexi Team. Fechou no Team, sai do e-mail.

| Data | O que conferir | Se estiver bem |
|---|---|---|
| ✅ **07/11** | Os robôs renomeados rodaram sozinhos com o nome novo (ex.: «Capas · varrer», 22:30 UTC de 06/11; «Multipost · Vigia», 04:00 UTC). Ver em Actions se correram e ficaram verdes. | Fazer o **lote 3b**: os 8 robôs que publicam (`instagram-carteiro`, `multipost-carteiro-16s`, `multipost-carteiro-longo`, `youtube-longo`, `youtube-short16-publish`, `youtube-short16-render`, `youtube-short-publish`, `youtube-short-render`) com `node .github/scripts/renomear-robo.cjs <ficheiros>` (troca só a linha `name:` e confere o YAML), e tirar o `skip` da prova dos nomes em `tests/sem-travessao.test.js`. |
| ✅ **09/11** | 1ª tarefa dos posts no Team: `finmoovi-posts-2026-w46`, 10 passos (6 posts + 4 imagens), prazo 09/11 12h. O e-mail de reserva também chegou. Log do robô: linha `🤖 Apexi Team: tarefa ... criada`. | Nada. |
| ✅ **13/11** | Se o Multipost travou de novo, o robô repetiu o envio? Procurar `nova tentativa em` e `o ficheiro subiu à 2ª tentativa` nas corridas dos carteiros. Sem travões nesta semana, fica para a próxima. | Nada. |
| ✅ **16/11** | 2ª tarefa dos posts: `finmoovi-posts-2026-w47`. Conferido a 17/11: chegou com os 10 passos, no nome do Matheus; a w46 fechou com 10 de 10. Desde 16/11 nasce no nome do **Matheus** (pedido do Ed; regra em `team_tipos_de_robo` do GoApexi, tipo `posts-da-semana`): conferir também isso. | Fechar o cartão `lembrete-2026-11-16-...` no Team. |
| ✅ **20/11** | ✅ 02/12/2026: e-mail dos posts desligado, só sai se o Team falhar (commit 6cda54f1). Duas semanas certas no Team: desligar o e-mail dos posts (`enviar` em `posts-semana.js`). ⚠️ A 18/11 o formato da tarefa mudou (ver 23/11): a w48 é a 1ª no formato novo. O Ed decide se desliga já a 20/11 ou só depois de a w48 chegar certa. | Tirar o e-mail e o passo do workflow. |
| ✅ **23/11** | ✅ 02/12/2026: fechado em `lembretes.json` (w48 conferida; robô dos posts desligado à mão desde 25/11 por decisão do Ed). 1ª tarefa no formato novo (commit 3885be3d, 18/11): `finmoovi-posts-2026-w48` com 6 passos `post-<data>`, cada um com `copias` (texto + prompt Meta AI; enquete de terça com imagem, de sexta só de texto), no nome do Matheus. Conferir com o GET da porta. Piloto `finmoovi-posts-2026-w47-piloto` já conferido pela janela do Team e fechado. | Nada. |
| **09/12** | Gaveta de idioma: o contador de cliques só grava desde 02/12 (faltava regra no banco, `db/cta-clicks-so-gravar.sql`, commit 5cf8eb0c). Contar na tabela `cta_clicks` quantos viram a gaveta e quantos trocaram de idioma. Porquê esperar: antes de 02/12 nada era gravado. | Dizer ao Ed os números e se a gaveta fica. |
| **15/12** | Groq grátis passa a 100 pedidos/dia por modelo a 14/12 (commit 38beb833). Ver no `gastos-diarios.json` (campo `relatorio`) as recusas do `groq` e se `groq-20b`, `gemini` e `cloudflare` escreveram; no longo de terça, ver que o Whisper não caiu na Together. | Nada. Se o texto piorar, avisar o Ed. |

**Baixa a 16/11/2026:** 07/11 feito (os renomeados rodam verdes; lote 3b dos 8 que publicam feito, prova dos nomes ligada e com caso falso de controle). 09/11 feito (a w46 chegou com 10 passos). 13/11 feito (a 07/11 o robô repetiu após um 504; a 2ª tentativa deu 499 e o Short saiu na corrida da noite). Os cartões fechados no Team. Faltam 16/11 (w47) e 20/11.

Também por fazer, sem data: `src/scripts/youtube/lib/promessa-gratis.js` escreve travessão em
frases que vão ao ar (linhas 39 e 67). Fazer com o mesmo cuidado do `entregar.js` (esqueleto
idêntico + ensaio antes e depois).

---

## C. Só o Ed pode fazer

### C1. 🔴 Contacto por pessoa no LinkedIn, o gargalo do blog

**Estado:** aberto desde 02/10/2026

Medido: o blog **não tem problema de CTR, tem problema de não aparecer**, no
Brasil as páginas estão na posição 70 a 90. O que muda isso são backlinks, e já se
provou o que **não** funciona: diretório dá `nofollow` (medido em webcatalog e
sitelike) e **e-mail frio deu 0 respostas em 6**.

O próprio `docs/EMBEDS-OFERECER-AOS-PORTAIS.md` diz para **não repetir nem aumentar
o volume** de e-mails. O que falta é contacto humano: Tamires Silva (financeone) e
Renata Nunes (bmcnews).

### C2. 🟡 Dois cadastros por confirmar

- **mate.tools**, conversor submetido a 15/09, ainda não publicado
- **AlternativeTo**, na fila gratuita; dá 403 a robô, **só o Ed consegue ver**

---

### C3. 🟡 O limite de gasto da API do Claude está em US$ 15/mês

**Reavaliar:** quando B4 der o gasto real

Posto pelo Ed a 14/10 no Console: **US$ 15/mês** (corrigido pelo Ed a 15/10, aqui
estava US$ 5 por engano meu). A estimativa dos robôs é US$ 5-10/mês, logo deve
chegar ao fim do mês; se cortar, os robôs voltam sozinhos à IA grátis (não quebra
nada). Como não há cartão na organização, o limite não arrisca dinheiro.

**De arrumação, sem pressa:** o segredo `MISTRAL_API_KEY` ficou no cofre sem uso, o
plano Free da Mistral não liberta a chave (14/10). Pode ser apagado.

---

## Como este ficheiro foi usado

- **03/10/2026**, criado a pedido do Ed, nos moldes do registo que o aplicativo já
  tinha. Entraram os itens que sobraram do levantamento dos 7 buracos dos robôs
  (02-03/10) e as pendências que viviam só nas conversas.
- **03/10/2026**, **os sete buracos do mapa fechados**: medir o clique
  na capa, filtro de realidade nos robôs, longos na medição, régua por formato,
  o relatório que o dono lê, o Fact Firewall afinado e no e-mail, e o raio-X com
  as datas calculadas.

  **O raio-X entrou neste ficheiro e saiu no mesmo dia**, e é assim que ele deve
  funcionar: item resolvido não fica marcado como feito, sai e vai para o histórico
  do git. Os outros seis nunca chegaram a entrar, pela mesma regra.
- **14/10/2026**, entraram A5 (guarda das capas com um olho só), B4 (1ª semana do
  Claude nos robôs + tentativa de quarta do longo) e C3 (limite de US$ 15 da API e o
  segredo da Mistral sem uso). Resolvidos no mesmo dia e por isso **não** entraram:
  voz da Microsoft com 403 (`c3d9e12d`), Short da noite sem Gemini (`f56d8156`),
  vídeo de 18/10 subido à mão, posts semanais por e-mail, primeiro comentário (já
  funcionava pelo robô de hora a hora).
- **16/10/2026**, entraram A6 (o que ficou para depois no molde novo dos Shorts) e B5 (a 1.ª corrida real
  dele, a 17/10). Marcados como *provavelmente feitos, conferir*: A0 itens 1 e 2 (newsletter, outro terminal),
  B1 e B2 (datas já passadas).
- **28/10/2026**, saíram B5 (molde novo dos Shorts corre verde, Remotion saltado, corrida de 28/10), B1 (filtro de
  realidade correu a 27/10: 2 de 12 páginas passaram) e os itens 1 e 2 da A6 (longo e Short de 50s já no molde novo).
  B4 marcado como provavelmente feito. Resolvido no mesmo dia e por isso **não** entrou: voz da Microsoft com
  `Unexpected server response: 200` (msedge-tts 2.1.1, `a9b538b2`); longo de 01/11 subido (`mjORPpfeQzs`).
