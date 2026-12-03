# Persistência do Treinamento JA — proposta inicial (02/12/2026)

**Status:** proposta SQL para revisão, **não migração**. O arquivo fica em `supabase/proposals`, não em `supabase/migrations`, justamente para não ser aplicado nos testes ou deploys existentes.

## Entidades previstas
| Entidade | Função |
| --- | --- |
| `ja_training_plans` | Plano atrelado ao vínculo aluno–profissional existente |
| `ja_training_plan_versions` | Versões da prescrição e fase de periodização |
| `ja_training_plan_exercises` | Exercícios e metas por versão |
| `ja_training_sessions` | Sessões e referência à versão prescrita |
| `ja_training_executions` | Exercício executado vinculado à versão da sessão |
| `ja_training_sets` | Série efetiva, carga, repetições, descanso, RIR/RPE |
| `ja_training_view_preferences` | Preferência independente de exibição por identidade/painel |

## Limites deliberados de segurança
- A proposta não oferece escrita direta nos planos, prescrições, sessões ou séries aos papéis `authenticated` ou `anon`; nenhum endpoint de registro/publicação está implementado.
- O acesso de leitura depende do usuário autenticado, perfil ativo e vínculo. O aluno mantém acesso ao próprio histórico; o profissional depende de vínculo, associação e organização ativos. O administrador global não ganha leitura de dados assistenciais automaticamente.
- Preferências visuais podem ser alteradas apenas pela própria identidade autenticada. Esconder gráfico/tabela não remove dados e não altera autorização.
- A criação, aprovação, revisão e encerramento de prescrições devem passar por operações auditadas, com validação transacional dos vínculos, da versão e dos estados. **Não implementadas.**
- Não usar este SQL diretamente no Supabase principal. Nunca adicionar `service_role` ao frontend.

## Pontos obrigatórios antes de promover a migração
1. Executar a proposta em Supabase local descartável e PostgreSQL 17 com contrato Supabase Auth real, verificando sintaxe e referências.
2. Testar RLS e funções com JWTs sintéticos e identidades independentes: aluno, profissional vigente, vínculo encerrado, profissional estranho, administrador global, organização suspensa e usuário sem sessão.
3. Garantir integridade da identidade/autor no plano: `created_by` deve corresponder ao profissional autorizado do vínculo, por RPC/trigger de validação; o esquema sozinho ainda não prova isso.
4. Projetar RPCs para prescrever, aprovar, registrar, corrigir e encerrar; autorização por operação, estados imutáveis e auditoria sem conteúdo sensível.
5. Especificar política de edição/correção: sessões e séries não devem ser apagadas ou sobrescritas silenciosamente; incluir evento de correção e identificação do autor.
6. Examinar índices, limites, escala de PSE por fonte/ponto de coleta, uso em exercícios unilaterais, séries diferentes e seleção das versões por data.
7. Revisar consentimento, retenção, exportação e governança LGPD; cargas e treinamento podem compor informações pessoais sensíveis conforme o contexto.
8. Exigir autorização separada para aplicar SQL **somente ao ambiente de homologação**, após checklist e backup apropriado.

## Relação com os PRs
- PR #11: infraestrutura de homologação.
- PR #12: especificação de periodização e gráficos.
- PR #13: comparador visual demonstrativo.
- PR #14: modelo puro de séries e versões (dependência desta proposta).

**Os testes `schema-proposal.test.mjs` são verificações estáticas e não comprovam a segurança operacional do SQL.**
