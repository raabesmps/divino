# Projeto 5K

Subseção de Métricas que acompanha os seguidores do LinkedIn de 585 (29/12/2026) a 5.000 (31/12/2027). Contas em `src/core/projeto5k.ts`, tela em `src/app/projeto5k.js`.

## Dados

- Coleção `seguidores`, a mesma de antes. A tela só lê.
- Configuração em `config/projeto5k`: baseline, período, meta, fuso e versões da curva. É gravada na primeira abertura, só se não existir.
- Revisões trimestrais acrescentam uma versão (`revisarMetas`). A versão 1 é o plano original. Ainda não há tela para revisar.

## Regras

- Leitura com `fonte: "zernio"` é oficial; sem fonte é manual. As contas usam a oficial. A manual só entra num período sem nenhuma oficial, identificada como tal.
- Ausência é "indisponível", nunca zero. Nada é interpolado: lacunas de mais de 14 dias ficam sem linha no gráfico.
- Crescimento do mês só existe com leitura no mês e no mês anterior (em janeiro, a baseline).
- Um mês abaixo da meta só é "não atingido" com leitura nos 3 últimos dias dele; senão, "sem fechamento".
- Dado oficial com mais de 7 dias é marcado como desatualizado.
- Dias restantes contam hoje. O dia é o de America/Sao_Paulo.

## Projeções

Janelas de 7, 14 e 30 dias: variação entre a leitura mais antiga dentro da janela e a atual, na mesma origem, cobrindo ao menos 80% dela. O ritmo é repetido até 31/12. É estimativa, não garantia. O "ritmo observado" é o da maior janela disponível.

## Limites

- Registro manual guarda só o dia, não a hora.
- A curva configurada vale para 2027.

## Rollback

Republicar a versão anterior do artefato. `config/projeto5k` fica no banco e é ignorado pela versão antiga.

A comparação por post e os snapshots D+1, D+7 e D+28 estão em [historico.md](historico.md).
