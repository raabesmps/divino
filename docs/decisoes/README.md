# Decisões

[English](../en/decisions.md)

Registros curtos: o contexto, o que foi escolhido e o que isso custa.

## 1. A IA propõe e uma pessoa aprova

**Contexto.** A agenda mistura compromissos, saúde e entrevistas. Um erro silencioso custa mais que um clique.
**Decisão.** A ferramenta da Muricy não grava: só monta uma lista. Gravar é um botão, em outro trecho de código.
**Custo.** Todo pedido tem um passo a mais, até os óbvios.

## 2. Regra que pode ser código não fica só no prompt

**Contexto.** O prompt pede para não marcar em cima de entrevista, mas um modelo pode errar.
**Decisão.** Choques, datas, ids e permissão por agenda são conferidos em `src/core`, com testes.
**Custo.** Algumas regras existem duas vezes: no prompt, para guiar, e no código, para garantir.

## 3. A segunda agenda é só leitura

**Contexto.** É lá que caem os convites de entrevista.
**Decisão.** O Divino lê as duas e escreve em uma.
**Custo.** Remarcar entrevista continua manual.

## 4. Um dono por fonte de dados

**Contexto.** Dois agentes escrevendo pautas geravam repetição e conflito.
**Decisão.** Um agente escreve no repositório, os outros leem.
**Custo.** Correção de pauta feita no painel não volta para o repositório.

## 5. Plano B que não disfarça a falha

**Contexto.** Modelo e agenda caem.
**Decisão.** Tentar outro modelo só em falha passageira. Depois, oferecer copiar e colar em outra IA, com a mesma validação. Agenda antiga aparece com a data da cópia. Limite de uso e falta de permissão não disparam nova tentativa.
**Custo.** Mais estados de tela para manter e testar.

## 6. Sem custo em tokens, medir o tempo

**Contexto.** Eu queria saber qual agente pesa mais. O piloto de 30/12/2026 falhou: a tarefa agendada não tem acesso aos tokens que gastou.
**Decisão.** Não estimar o custo. O painel guarda o início e o fim da última execução de cada agente, que a plataforma informa, e soma por semana. Quem roda várias vezes por dia anota a própria duração. Se uma execução leva mais que o dobro da média, aparece um aviso.
**Custo.** Tempo não é dinheiro: um agente rápido pode ler muito texto. E, como a plataforma só informa a última execução, uma rodada pode ficar sem tempo se o painel não for aberto antes da próxima. Nesse caso ele diz quantas foram medidas.

## 7. Demonstração sem IA de verdade

**Contexto.** Uma demo pública com chave exposta geraria custo e abuso. Com os meus dados, nem pensar.
**Decisão.** Pessoa inventada, conectores de mentira e respostas roteirizadas, com aviso na tela. A validação e a aprovação são as reais.
**Custo.** A demo prova a interface e as regras, não a qualidade do modelo. Para isso existe a avaliação.

## 8. Avaliação corrigida por regra

**Contexto.** Usar outro modelo como juiz acrescenta custo e mais uma fonte de erro.
**Decisão.** Cada caso diz quais mudanças são esperadas. O corretor compara o que faltou e o que sobrou.
**Custo.** Tom e simpatia não são medidos, e as checagens de texto são simples.

## 9. Um HTML só, sem framework

**Contexto.** O painel nasceu como artefato, que é uma página única.
**Decisão.** Manter a tela em JavaScript puro e tirar as regras para TypeScript.
**Custo.** O arquivo da tela ficou grande. Dividi-lo é a próxima dívida a pagar.

## 10. Inglês como camada sobre a demonstração

**Contexto.** O painel é usado em português, mas o case precisa ser lido em inglês.
**Decisão.** Traduzir o que aparece na tela a partir de uma tabela, sem mexer nos valores gravados. Um teste reprova se alguma tela da demonstração mostrar texto sem tradução.
**Custo.** Toda frase nova pede uma linha na tabela, e um aviso raro ainda pode escapar.

## 11. Regras do Zernio num lugar só, ainda na v1

**Contexto.** O Zernio muda o endereço padrão para a v2 em 07/03/2027, e a coleta estava no arquivo da tela, sem teste.
**Decisão.** Levar nomes de ferramentas, identificadores, paginação e números para `src/core/zernio.ts`. Não escrever leitor de v2 sem ter uma resposta real para conferir.
**Custo.** A migração continua pendente.

## 12. Na dúvida, não ligar o post

**Contexto.** O palpite pela data podia colocar os números de um post na linha de outro quando havia dois no mesmo dia.
**Decisão.** Só ligar pela data quando há um post e uma linha sem vínculo.
**Custo.** Uma linha anotada à mão pode ficar duplicada e precisar de ajuste.

## 13. Projeto 5K sem dado preenchido

**Contexto.** O acompanhamento até 5.000 seguidores precisa de metas, resultados e projeções na mesma tela.
**Decisão.** Ficar na coleção `seguidores` e em `config`, calcular em `src/core/projeto5k.ts` e mostrar ausência como indisponível, sem interpolar.
**Custo.** Semanas sem leitura aparecem vazias, e projeções só surgem depois de alguns dias de dados.

## 14. Snapshot vem da série diária, não da leitura do momento

D+1, D+7 e D+28 só são gravados com o valor daquele dia na série da fonte. Se o dia não está lá, o post fica sem o número. Preencher com a leitura atual daria um histórico completo e falso.

## 15. Um documento de histórico por post, gravado sob trava

O banco não tem transação. Um documento por snapshot evitaria a trava, mas multiplicaria documentos e cópias de segurança; um por post, com trava curta e releitura, mantém o original intocado.
