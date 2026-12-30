# Segurança e privacidade

[English](en/security.md)

| Risco | O que protege |
| --- | --- |
| Texto malicioso em e-mail, página ou convite | Tratado como dado nos prompts; agentes com escrita limitada; mudança de agenda só com clique |
| A IA inventar um compromisso | Só aceita id que foi lido naquela sessão |
| Escrever na agenda errada | Itens da segunda agenda são recusados em código |
| Conteúdo de fora quebrar a tela | Textos passam por escape; links só `https` |
| Perder dados | Duas cópias alternadas, a cada 7 dias, mais exportação em arquivo |
| Gasto fora de controle | Só acompanhamento: o painel mostra execuções e minutos por semana, avisa quando uma execução foge da média, e cada agente pode ser desligado ali. Não há limite automático |
| Vazar dado pessoal neste repositório | Configuração privada fora do Git e busca automática por padrões pessoais no CI |

## O que ainda depende de confiança

- "Tratar como dado" é uma instrução ao modelo, não uma garantia. A garantia é o clique antes de gravar na agenda.
- Os limites de escrita das tarefas agendadas estão no prompt delas. A permissão técnica do conector é mais ampla.
- A cópia automática mora no mesmo banco. Ela protege de erro de uso, não da perda do banco. Para isso existe a exportação.

Achou um problema? Abra um aviso privado na aba **Security** do repositório.
