# Importação das pautas

Muse produz, mas não aprova. Max importa, mas não agenda. Carminha homologa editorialmente. Raabe
mantém a aprovação final.

| Fonte | Vale para |
| --- | --- |
| GitHub | ideias propostas, planejamento, textos do Muse, fontes, materiais e versões |
| Divino | status, aprovação, edições da Raabe, agendamentos, publicações, métricas e decisões |

- O importador (`src/core/importacao.ts`) só calcula o que gravar e nunca sobrescreve.
- Cada item ganha um registro em `importados`: id de origem, arquivo, versão do contrato, commit,
  hash, data e resultado.
- Conteúdo que mudou no GitHub vira um documento em `conflitos`, decidido na aba Radar › Importação.
  Post aprovado, agendado ou publicado não é trocado.
- Item apagado no painel não volta sozinho.
- Documentos antigos, sem registro, são reconhecidos pelo id; só divergência de conteúdo vira conflito.
- Agendamento a até 60 minutos do horário planejado gera aviso, não repetição, e nada é movido.
- Identificador repetido entre origens não grava nenhum dos envolvidos.
- Na importação manual, o painel relê o banco antes de gravar; se algo mudou, mostra outra prévia.
- O agente grava sem `ifVersion`: o banco recusa a escrita se o documento já existir.
- Material trocado (nome, versão ou texto) volta a pedir conferência. Arquivo binário trocado sem
  mudar a versão não é detectável.

## Voltar atrás

Restaurar a versão anterior do painel e o prompt anterior do agente. As coleções `importacoes`,
`importados` e `conflitos` ficam sem uso; os documentos importados têm o mesmo formato de antes.
