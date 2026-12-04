# Homologação isolada — Jornada JA ponta a ponta com identidades fictícias

**Objetivo:** verificar em uma única execução do Supabase local/descartável a sequência de vínculo → triagem com consentimento → revisão profissional → prescrição aprovada → treino concluído → visibilidade de histórico e revogação do acesso profissional ao encerrar o vínculo.

## Implementação deste teste
A suíte `supabase/tests/integration/training_history.py` já exercita as operações PostgREST/RPC com Auth real, JWT e RLS. Esta entrega acrescenta `journey_snapshot()`, que consulta exclusivamente o status de `care_relationships`, `ja_intake_submissions`, `ja_training_plans` e `ja_training_sessions` com o JWT do ator; nenhum acesso `service_role` ou leitura arbitrária de prontuário é utilizado.

Marcos verificados:
1. Vínculo ativo do aluno, triagem ainda não recebida, histórico legado preservado e terceiro sem acesso.
2. Triagem consentida, revisão indicando informações adicionais, aluno e profissional vinculados capazes de consultar seu estado, outro profissional impedido.
3. Prescrição criada por profissional autorizado e ativada somente por sua aprovação.
4. Sessão concluída acrescentada ao histórico do titular, sem criar indicadores disponíveis a terceiros.
5. Encerramento do vínculo preserva o registro histórico do vínculo como encerrado para os participantes, mas remove do profissional o acesso assistencial à triagem, aos planos e às sessões; o aluno conserva o histórico permitido.

## Limitações e pontos relevantes
- Este teste **não comprova aptidão para treinar**, nem faz da triagem revisada condição automática de prescrição. O código atual ainda permite ao profissional prescrever independentemente de a triagem inicial estar marcada como `reviewed`. Essa regra clínica/operacional deve ser decidida e testada separadamente antes do uso real. O histórico sintético pré-existente no teste não é um fluxo de novos alunos.
- Não substitui teste visual E2E no navegador **com as feature flags de homologação ativas**; os testes existentes de navegador ainda se concentram em identidade e controle de acesso.
- Não libera produção: exigem-se validação da anamnese completa, consentimentos definitivos, validade temporal da prescrição, recuperação e correção auditada, biblioteca com mídia autorizada, restauração de backup, proteção LGPD e revisão profissional.
- Não há envio de mensagem pelo WhatsApp: este segue canal de atendimento externo, enquanto a Plataforma JA registra triagem, prescrição e execução.
- O script só roda pelo runner CI que utiliza serviços locais e dados sintéticos. Não usa banco hospedado, dados reais ou segredos de projeto externo.

**Resultado:** verificar no GitHub Actions do PR antes de considerar esta entrega aprovada.
