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

## 6. Sem medida, sem número

**Contexto.** Eu queria mostrar o custo de cada agente. O piloto de 30/12/2026 falhou: a tarefa agendada não tem acesso aos tokens que gastou.
**Decisão.** Mostrar só o que se sabe: execuções e tempo. O chat do painel tem uma estimativa pelo tamanho do texto, com esse aviso ao lado. A conta por tokens continua no código, para quando houver o número.
**Custo.** Não dá para comparar agentes por preço nem avisar quando o gasto passa de um limite.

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
