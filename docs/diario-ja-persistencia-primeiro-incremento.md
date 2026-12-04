# Diário JA — persistência isolada de rascunhos

Este incremento cria proposta SQL em `supabase/proposals/` (não é migration): tabela privada, validação independente no banco e RPCs `ja_training_save_draft` / `ja_training_get_draft`.

- Primeira gravação: `revision=0`, retorna revisão 1.
- Próximas gravações: exigem versão exata de revisão; rejeitam concorrência entre abas com `40001`.
- O aluno autenticado precisa ter vínculo assistencial ativo e prescrição aprovada. A versão do plano é fixada no rascunho.
- Sem permissões diretas nas tabelas e sem leitura de rascunho por outro aluno. Não usa `service_role` na aplicação.
- Conjunto de exercícios pode estar vazio ou com séries incompletas (valores nulos); limites e associação à versão são revalidados na RPC.
- `get_draft` exige vínculo ativo. Política de acesso após encerramento permanece pendente para revisão de produto/LGPD.
- Um rascunho não cria linha em `ja_training_sessions`: não entra em frequência nem gráficos.

**Não implementado neste incremento:** finalização transacional (complete/partial), integração no formulário, listagem de rascunhos, descarte, retomada offline, teste real JWT/PostgREST, E2E no navegador, decisão sobre exclusão/retenção. A RPC existente de concluir sessão ainda seleciona a última versão aprovada e não deve ser reutilizada diretamente para encerrar rascunho com prescrição fixada.

**Atenção:** uma falha de rede após o commit pode exigir reler por `get_draft` para reconciliar revisão antes de nova gravação. Sem essa verificação, retentativa recebe conflito e não sobrescreve conteúdo.

Sem merge, deploy ou aplicação em banco hospedado. Não habilitar com usuários reais antes de testes descartáveis e revisão de segurança/LGPD.
