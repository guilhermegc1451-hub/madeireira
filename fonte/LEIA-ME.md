# Meus Apps (QG)

Clientes ativos, atrasados, grátis e cancelados do VEIO e do BRINCAZ, na área Apps > Meus Apps. Só o Proprietário vê. Só consulta: não cobra, não cancela e não altera nada.

- `../index.html`: o sistema, já com a parte nova encaixada por `aplicar.py`
- `../api/meus-apps.mjs`: servidor, gerado a partir de `servidor/porta.ts`
- `tela/`: a tela · `servidor/`: regras e leitura · `banco/`: consultas já criadas nos dois bancos · `tests/`: testes

## Chaves (Vercel > projeto madeireira > Settings > Environment Variables, só em Production)

- `STRIPE_CHAVE_LEITURA`: chave restrita do modo real (`rk_live_`), com Leitura em Subscriptions, Invoices, Customers, Checkout Sessions, PaymentIntents e Charges
- `VEIO_CHAVE_SECRETA`: chave secreta (`sb_secret_`) do Supabase do VEIO
- `BRINCAZ_CHAVE_SECRETA`: chave secreta (`sb_secret_`) do Supabase do BRINCAZ
- `META_CHAVE_LEITURA`: token do usuário do sistema QG na Meta, só com `ads_read`

Depois de cadastrar, publicar de novo (Redeploy). As chaves nunca vão para o GitHub nem para conversas.

## Notificações no celular

O banco anota cadastros, pagamentos e recados numa fila (`banco/*-notificacoes.sql`) e dá um toque em `/api/avisar`, que envia. Atrasos: uma vez por dia, pelo agendamento em `vercel.json`. `/api/avisos` liga, ajusta e desliga cada celular (só o Proprietário). As chaves de envio nascem sozinhas e ficam no banco do VEIO. Se o aviso falhar, o cadastro do cliente continua normal.

## Área Apps: Funil e Gastos

`api/funil.mjs` (de `servidor/funil.ts`) soma por dia: visitas (`painel_visitas` nos dois bancos), cadastros e vendas (primeira cobrança paga na Stripe ou Vitalício). Os gastos anotados ficam no banco do VEIO (`banco/veio-gastos.sql`). O contador dos sites está em `src/lib/visitas.ts` de cada app e soma só a quantidade por dia. Cliques e gasto vêm da Meta (`servidor/meta.ts`, só leitura, a cada 5 minutos), separados pelo nome da campanha.

A Empresa mostra só Dashboard, Leads, Vendas e Tabela de Preços. As outras páginas saíram do menu, mas os dados e os endereços continuam.
