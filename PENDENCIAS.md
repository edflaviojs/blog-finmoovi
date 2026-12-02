# 📋 Pendências

Este arquivo alimenta a seção **📋 Pendências** do Relatório do Dia (e-mail diário das ~6h40 de Lisboa).

- **Adicionar pendência:** crie uma linha `- [ ] descrição` abaixo → aparece no próximo relatório.
- **Concluir pendência:** marque o checkbox (`- [x]`) ou apague a linha → some do relatório.

## Abertas

- [x] ~~**Pinterest: renovar o refresh token**~~ — FEITO em 16/09/2026. Tinha **vencido no dia 15**: na corrida de 14/09 o próprio robô escreveu *«válido por mais ~1 dia»*. Renovado e provado com uma corrida à mão: *«válido por mais ~59 dias»* e **3/3 pins publicados**. Vence outra vez por volta de **15/11/2026**; a issue de aviso abre-se sozinha 7 dias antes.
  - ⚠️ Para a próxima vez: o link de autorização **não pode ser copiado do terminal** — vão espaços no meio e o Pinterest devolve 400 («URI de redirecionamento não corresponde»). Abrir com `Start-Process` a partir do terminal.
  - ⚠️ E **nunca** carregar em «Redefinir o segredo do aplicativo» no portal: isso mata o segredo em uso e parte a automação.
- [x] ~~**Acompanhar o VIGIA DO AR na 1ª semana**~~ — FECHADO em 16/09/2026: no ar há 22 dias, corre todas as noites às 21:00 e as corridas agendadas estão verdes (as 2 vermelhas de 14/09 foram disparos à mão). A semana de observação acabou; o vigia fica a trabalhar.
- [x] ~~**Acompanhar a limpeza das capas com letras**~~ — FECHADO em 16/09/2026: **159/159 refeitas, 973 de 973 imagens auditadas, nada na fila** e o robô correu esta madrugada. A partir de hoje a secção 🖼️ do e-mail só reaparece se surgir capa nova com letras (ou se o robô parar).
- [x] ~~**Auditar as capas que o robô refizer**~~ — FECHADO em 16/09/2026 pelo próprio ficheiro `data/capas-auditadas.json`: **150 das 159** trazem a citação literal do texto que a IA leu na capa (ex.: *"Investing in the future, one coin at a time."*) — prova, não opinião. As outras 9 foram por borrão, com a medida ao lado (nitidez local 12 a 19). A régua da prova apertou o critério: os 36 falsos alarmes em 60 eram de antes dela. Auditoria retroativa às originais já não é possível — foram substituídas.
- [x] ~~**Confirmar no painel do Railway qual repo alimenta `app.finmoovi.com`.**~~ FECHADO em 02/12/2026: lido no próprio Railway (`railway status`): serviço `backup-app-22052025`, repositório `edflaviojs/backup-app-22052025`, ramo `main`.
- [x] ~~**Decidir qual conta é a PADRÃO desta máquina.**~~ FECHADO em 02/12/2026: já não é preciso trocar de conta. Desde 16/10 o `~/.gitconfig` usa sozinho a conta certa de cada projeto (edflaviojs para o FinMoovi), e trocar a conta ativa passou a ser proibido porque parte os outros terminais.
- [ ] **O contador de cliques do blog não grava nada** (achado a 02/12/2026, ao medir a gaveta de idioma). A tabela `cta_clicks` está VAZIA, nem a gaveta (`lang-*`) nem os outros botões, e o `/api/cta-track` responde `{"ok":true,"stored":false}` a um evento de teste. Suspeita, por confirmar: a chave `SUPABASE_ANON_KEY` do Cloudflare Pages é das antigas, desligadas depois do ataque de 23/10. Com o banco a mudar para a Cloudflare, o Ed decide se se conserta já ou se o contador vai junto na mudança.
- [x] Auditoria YouTube API: APROVADA — uploads passaram de private para public em 03/08/2026 (upload-short.js)
- [x] ~~**ESTUDO APIFY das transcrições (vídeo longo)**~~ FECHADO em 02/12/2026: o Ed adiou-o a 03/08 e não voltou a pedir; o Apify só tapa 2 buracos (legendas de vídeos alheios, TikTok/Instagram). Método guardado em IMPLEMENTACAO20 §33.6, reabre-se se o Ed pedir.
- [x] ~~**~18/08/2026 — RE-MEDIR A RETENÇÃO**~~ — FECHADO em 16/09/2026: já não é disparo à mão, passou a correr sozinho todas as semanas (última medição 14/09). A audiência deixou de ser pequena de mais: **124 vídeos, 115 com audiência, 3.200 visualizações** contra as 97 de 03/08. O número já existe — o que falta é decidir o que fazer com ele, e isso é outra conversa (metade das pessoas sai aos **10 segundos**).
- [x] ~~Google Cloud billing (perfil de pagamentos Portugal) para vozes premium~~ FECHADO em 02/12/2026: só servia para vozes pagas, e a 04/08 o Ed decidiu ficar com a voz grátis (IMPLEMENTACAO20 §42).
- [x] ~~Escolher voz definitiva do canal~~ FECHADO em 02/12/2026: decidido a 04/08, a voz fica a `pt-BR-AntonioNeural` (o Ed: «não queria trocar de voz», IMPLEMENTACAO20 §42). Os 2 Shorts com Piper ficam.
- [x] ~~Pinterest: avaliar o 1º pin com descrição rica SEO (24/07)~~ FECHADO em 02/12/2026: passou o prazo há 4 meses e o robô publica desde então 3 vezes por semana (seg, qua, sex). Se interessar, avalia-se a cadência no item abaixo.
<!-- A renovação do refresh token do Pinterest subiu para o topo desta lista em 16/09/2026: o prazo é hoje. -->

- [x] ~~Upgrade Pinterest p/ cadência diária?~~ FECHADO em 02/12/2026: o prazo (07/08) passou sem pedido de mudança; o robô publica 3 vezes por semana (seg, qua, sex) desde julho. Reabre-se se o Ed quiser mais.
