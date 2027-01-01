# Operação estratégica do Projeto 5K

Fica em **Métricas → Projeto 5K**. As regras estão em `src/core/avaliacoes.ts` e são determinísticas: ausência é “indisponível”, nunca zero.

## Avaliações

- Quinzenais: 12/01/2027 (parcial), 26/01/2027 (ciclo de 28 dias) e depois a cada 14 dias (de 7 a 92, ajustável). O acompanhamento mensal continua em **Metas**.
- Trimestrais: 31/03, 30/06, 30/09 e 31/12, comparados à versão das metas que valia no período.
- Rascunho pode ser salvo e ter os números atualizados. **Finalizar** exige confirmação e só vale depois do fim do período. Finalizada não muda; **Criar revisão** abre a versão seguinte e mantém a anterior.
- Revisar metas cria uma versão nova, com motivo e aprovação, sem valer para o passado.

## Como os números são contados

- Orgânico, pago, misto e desconhecido nunca se somam entre si.
- Totais são o acumulado de cada post, sempre com “posts com número / posts”.
- Medianas comparam a idade D+7 e exigem cinco valores.
- Seguidor inicial e final precisam de leitura a até 3 dias das bordas do período.
- Post só de anúncio não tem total agregado. Impressões, cliques e investimento publicitários vêm só dos campos do anúncio, com a origem informada.
- Totais são da coorte de publicações: o acumulado observado até a leitura. Data de corte, data de leitura e data de sincronização aparecem separadas.
- Marco (D+1, D+7, D+28) posterior à data de corte não entra no fechamento.

## Relatórios

Diário, semanal, quinzenal e trimestral, em JSON ou Markdown. Trazem identificador, versão, período, data, versão da curva, fonte, última sincronização, indicadores, cobertura, métricas ausentes, limitações, experimentos, recomendações e decisões. Não levam texto de post, token nem backup. Período finalizado usa os números congelados.

## Checklist do perfil e decisões

Os 22 itens começam como “não avaliado” e cada verificação fica no histórico. Nada muda o perfil no LinkedIn. Recomendação aceita ou recusada exige a decisão escrita; registrar não altera calendário, metas, agendamentos nem investimentos.

## Dados e rollback

Coleções novas: `avaliacoes`, `recomendacoes`, `perfil`; documentos novos: `config/avaliacoes` e `config/cadinho`. Todas entram no backup e na restauração. Voltar à versão anterior do painel não apaga esses dados: a versão antiga apenas não os mostra.
