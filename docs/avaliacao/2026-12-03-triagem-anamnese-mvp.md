# Método JA — Etapa 01: Triagem + Anamnese JA — primeira implementação

**Data:** 03/12/2026. **Status:** MVP inicial em Draft, sem autorização para coletar dados reais.

## Fluxo
1. O aluno tem um vínculo de acompanhamento ativo; a triagem só é exibida na sessão autenticada e no ambiente marcado como homologação isolada.
2. O aluno preenche objetivo, experiência, disponibilidade, equipamento e três perguntas de segurança, com campo complementar opcional.
3. O aviso `JA-INTAKE-CONSENT-001` é apresentado antes do envio. Sem consentimento explícito, nada é submetido.
4. A submissão vai por RPC e fica associada ao aluno/vínculo, com registro de consentimento e evento de auditoria. Não há publicação nem compartilhamento público.
5. O profissional vinculado lê as respostas via RLS e registra análise técnica ou necessidade de avaliação complementar; a revisão é auditada.
6. O atendimento e retorno acontecem pelo **WhatsApp** (canal de comunicação), enquanto anamnese e avaliação permanecem no ambiente protegido da Plataforma JA.

## Regras clínicas/metodológicas
- Encaminhamento conservador `professional_review` para sintomas, restrições ou respostas incertas; `continue_to_professional_assessment` **não é liberação clínica**.
- Nenhum desvio fotográfico ou resposta isolada determina diagnóstico, causa, exercício ou prescrição.
- A análise profissional é soberana e pode requerer atendimento presencial/complementar.
- A triagem inicial ainda não é a anamnese completa e precisa ser ampliada antes de operação comercial.

## Restrições de publicação e LGPD
- As opções e a versão do consentimento são um protótipo; validação jurídica e da política de privacidade ainda pendentes. Consentimento para triagem não vale como autorização para uso de imagens em marketing.
- A RPC e a proposta de RLS dependem de teste com contas sintéticas e auditoria especializada de privilégios e schema. Não habilitar com dados reais.
- Evitar enviar fotos de postura, resultados clínicos e anamnese detalhada por mensagens automáticas do WhatsApp; a plataforma mantém os registros protegidos.
- Falta registrar dados mínimos do responsável pelo tratamento, política de retenção, direitos do titular, procedimento de revogação e confirmação de backup/recovery; esses elementos bloqueiam produção.
- Por desenho inicial há uma submissão por vínculo/versão; correção e reenvio auditados ainda não estão implementados.

## Entregas no PR
- `src/lib/intake/triagem-ja.mjs`: perguntas, valores permitidos e encaminhamento conservador.
- `tests/intake/triagem-ja.test.mjs`: testes unitários.
- `supabase/proposals/202612030002_intake_consent_draft.sql`: proposta de tabelas, privilégios, políticas de acesso e RPCs.
- `src/app/triagem/actions.ts`: ações autenticadas.
- `src/app/aluno/triagem/page.tsx` e `src/app/profissional/triagem/page.tsx`: telas protegidas.
- `src/components/triagem/triage-form.tsx`: formulário e revisão.
- Testes SQL isolados passam a carregar também a proposta de triagem.

**Ativação apenas com `JA_INTAKE_FEATURE_ENABLED=true` e `JA_INTAKE_ALLOWED_ENVIRONMENT=isolated-homologation`; nenhuma configuração, deploy ou banco hospedado foi alterado.**
