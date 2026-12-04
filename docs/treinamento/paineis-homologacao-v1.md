# Painéis de Treinamento JA — interface inicial de homologação

**Estado:** experimental, isolado, não publicado. A branch depende dos PRs #13, #14, #15 e #16. Nenhuma proposta SQL foi aplicada aos Supabase hospedados.

## Fluxo disponível no código
- `/profissional/treinamento`: exige perfil profissional pelo servidor; lista vínculos ativos e planos acessíveis por RLS; cria plano em rascunho com exercício/variante, meta de séries e repetições, carga, descanso e um modelo inicial de periodização; aprova a primeira versão com RPC.
- `/aluno/treinamento`: exige perfil aluno; lista planos aprovados com base em RLS, permite enviar **uma série por sessão** e consultar sessões recentes; PSE de sessão CR10 opcional.
- Ações de escrita verificam permissões novamente no servidor e no banco. O navegador não pode indicar um papel para elevá-lo.

## Bloqueio operacional
As rotas exibem apenas um aviso de indisponibilidade, e as server actions recusam operações, a menos que **ambas** as variáveis server-side sejam configuradas intencionalmente:
- `JA_TRAINING_FEATURE_ENABLED=true`
- `JA_TRAINING_ALLOWED_ENVIRONMENT=isolated-homologation`

Essas opções nunca devem ser colocadas no ambiente principal sem revisão formal. Não habilitar em deploys conectados ao projeto Supabase principal. Não adicionar dados reais na homologação.

## Limites importantes
- Um único exercício na criação inicial; uma única série por envio de execução; o envio é classificado como sessão concluída e não é adequado para um diário completo de treinamento.
- Não suporta ainda salvar múltiplas séries na mesma sessão, rascunho editável, correções auditadas, novas versões pós-aprovação, periodização automática, persistência de preferências visuais na UI ou gráficos de dados reais.
- Os registros não são mostrados em modo comparativo nesta entrega: a tela de gráfico segue sendo uma demonstração com dados fictícios.
- Não misturar dados entre alunos, organizações ou vínculos; revisar a consistência e a visibilidade do histórico antes de habilitar.
- Não basta o CI geral passar: exigem-se teste de navegador específico com `JA_TRAINING_FEATURE_ENABLED` ativado em **Supabase local descartável**, teste de rollback e revisão de LGPD/segurança.
- Sem merge, deploy ou execução de migrações remotas por este PR.

## Aceite sugerido para o próximo incremento
1. Testar os formulários com navegador real em ambiente descartável e validação do estado disabled.
2. Adicionar sessões com várias séries, salvamento de execução parcial, validação de duplicações e registro idempotente.
3. Criar correção versionada e auditoria consistente antes de permitir uso real.
4. Integrar dados retornados por RLS à comparação com periodização e preferências separadas.
