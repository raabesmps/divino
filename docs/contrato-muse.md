# Contrato das pautas, versão 2.0 (instruções para o Muse)

Quem escreve no repositório de pautas é só o Muse. Quem define o que é aceito é o Divino:
`contratos/pauta.v2.schema.json` e `src/core/contrato.ts`. Um schema guardado no repositório de
conteúdo não muda o que o importador aceita.

## O que continua igual

Arquivo sem o campo `contrato` é versão 1 e entra como sempre: mesmos campos obrigatórios, mesmas
categorias e o mesmo `id`. Nada antigo precisa ser reescrito.

## Versão 2.0

Acrescente `"contrato": "2.0"` e, se fizer sentido, os campos editoriais opcionais:
`semana_editorial`, `pilar`, `serie`, `formato`, `objetivo`, `prioridade` (`alta`, `média`, `baixa`),
`horario_sugerido` (`HH:MM`, São Paulo), `idioma`, `canal`, `experimento`, `revisao` (1, 2, 3…),
`artigos` e `materiais`. Campo fora desta lista torna o arquivo inválido.

O `id` nunca muda. Correção de conteúdo mantém o `id` e aumenta `revisao`: o Divino mostra a
diferença e a Raabe decide. Aprovação, status de publicação e resultado não vêm do repositório.

```json
"artigos": [{ "canal": "medium", "arquivo": "artigos/2027-01-06-exemplo-medium.md" }],
"materiais": [
  { "nome": "GIF da sequência", "tipo": "gif", "idioma": "pt", "versao": 1,
    "arquivo": "materiais/exemplo.gif", "alt": "Descrição do que o GIF mostra", "bytes": 120000 }
]
```

- `tipo`: `capa`, `gif`, `diagrama`, `imagem`, `video` ou `documento`.
- `arquivo`: caminho dentro do repositório (nunca endereço de fora), em png, jpg, jpeg, gif, webp,
  mp4, pdf ou md, até 10 MB.
- O painel não baixa o arquivo: o material aparece como pendente para anexar à mão.

## Banco de ideias e planejamento anual

Arquivos `banco/*.json` (ideias, vão para o Radar) e `planejamento/*.json` (com data, aparecem no
calendário). Nenhum item vira post sozinho.

```json
{ "contrato": "2.0", "tipo": "ideias",
  "itens": [{ "id": "I-0001", "titulo": "Tema", "resumo": "Uma linha", "pilar": "…", "prioridade": "média" }] }
```

No planejamento, `tipo` é `planejamento` e cada item precisa de `dia_sugerido`. Campos aceitos por
item: `id`, `titulo`, `resumo`, `categoria`, `dia_sugerido`, `fontes`, `tipo_publicacao`
(`principal` ou `opcional`) e os editoriais acima (menos `artigos`, `materiais` e `revisao`). Sem
`tipo_publicacao`, vale o rótulo `Tipo: Principal.` no começo do `resumo`, só como informação. Itens
com status, aprovação ou resultado são recusados.

## Identidade

Um item é o mesmo quando tem a mesma origem, o mesmo tipo (pauta, ideia ou planejamento) e o mesmo
`id`. Título igual com `id` diferente não é repetição. Dois itens que resultam no mesmo identificador
no painel são bloqueados e viram uma divergência para conferir.

## Reconciliação com a operação

Vínculos e substituições não são lidos do texto. Eles ficam no painel, em
`config/reconciliacao_importacao`:

```json
{ "vinculos": { "P000": "2027-01-01-id-da-pauta" }, "substituidos": { "P000": "motivo" } }
```

Item vinculado ou substituído fica registrado em `importados`, com o conteúdo original, e não cria
item no painel. Sem esse documento, o planejamento inteiro fica retido.

## Carga

A carga de `banco/` e `planejamento/` no painel real precisa de autorização própria.
