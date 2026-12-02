-- 02/12/2026: o contador de cliques do blog (/api/cta-track) nunca gravava nada.
-- A tabela tinha a tranca (RLS) ligada e NENHUMA regra: todo o INSERT da chave publica
-- era recusado, e a funcao respondia {"stored":false} sem ninguem ver. A tabela estava vazia.
-- Aplicado no Supabase a 02/12/2026 (teste: stored:true, linha de teste apagada).
create policy cta_clicks_so_gravar on public.cta_clicks
  for insert to anon
  with check (char_length(variant) <= 100 and char_length(page) <= 300 and (title is null or char_length(title) <= 200));
-- De fora so se grava: ninguem le, muda ou apaga.
revoke select, update, delete on public.cta_clicks from anon, authenticated;
