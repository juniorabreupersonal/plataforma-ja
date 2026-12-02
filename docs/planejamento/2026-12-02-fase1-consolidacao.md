# Fase 1 — consolidação antes da homologação (2026-12-02)

**Status:** plano técnico; não autoriza deploy, migrations, merge, criação de proprietário nem tratamento de dados reais.

## Base verificada
- PRs #4, #7 e #8 integrados à `main`.
- PR #9 (`feat/preparacao-homologacao`) aberto e em Draft, head `c59b75bc54fa632fe1bbc97b94312646ebb1984f`.
- Comparação direta `main...feat/preparacao-homologacao`: branches **divergentes**, 1 commit à frente e 4 atrás, 29 arquivos na comparação. **Não confundir** essa comparação com os 102 arquivos do PR contra sua base histórica.
- PR #9 possui guardas ambientais e testes de preparação, mas não demonstra homologação real nem implantação segura.

## Entregas em ordem

### A. Compatibilidade do PR #9 com a main atual
- [ ] Criar branch de integração descartável a partir do HEAD atualizado de `main`; não reescrever PR #9 diretamente.
- [ ] Integrar somente mudanças não presentes da preparação de homologação, com resolução explícita de eventuais conflitos, sem copiar migrações históricas já integradas.
- [ ] Confirmar que `vercel.json`, `src/config/homologation.json`, `src/lib/environment/*`, `src/proxy.ts`, `next.config.ts`, Auth e callbacks falham fechados em destino não aprovado.
- [ ] Reexecutar lint, build e todos os testes Node, Python, Supabase descartável e Chromium disponíveis. Registrar logs e versões dos commits.
- [ ] Documentar diferenças entre configuração Vercel real e controles apenas descritos no código; branch e PR separados, em Draft.

### B. Gestão administrativa delegada (requisitos aprovados, **não implementados**)
- [ ] Preservar proprietário único como responsável final e impedir autopromoção.
- [ ] Definir tabela de escopos por operação, incluindo a autorização individual para visualizar a lista de administradores; não ampliar acesso a dados assistenciais.
- [ ] Implementar concessão/revogação somente pelo proprietário autenticado, com MFA recente AAL2 e trilha de auditoria; negação por padrão em SQL/RLS, API e interface.
- [ ] Revisar explicitamente a sobreposição entre a migração-base `202610250001_identity_foundation.sql` e `202611140001_exclusive_owner_panels.sql`: a segunda desativa `ja_grant_admin` e restringe `platform_manager()` ao proprietário.
- [ ] Exigir testes negativos (usuário, aluno, profissional, administrador com escopo parcial, token AAL1, conta suspensa, revogação e concorrência) antes de considerar concluído.

### C. Proprietário, MFA e recuperação (requisitos aprovados, **não implementados integralmente**)
- [ ] Verificar matrícula e confirmação de MFA antes da criação do proprietário.
- [ ] Definir preferência configurável entre suporte e responsável de confiança **sem** transferência unilateral por terceiro.
- [ ] Especificar verificação independente de identidade, dupla aprovação quando apropriado, trilha de auditoria e bloqueio temporário em incidente.
- [ ] Exigir MFA recente em operação sensível; recuperação não remove MFA automaticamente.
- [ ] Tratar JWTs ainda válidos, revogação de refresh, suspensão de perfil e espera pelo prazo máximo dos tokens conforme runbook revisado.
- [ ] Ensaiar recuperação com identidades sintéticas e banco descartável; jamais presumir que documentação ou teste estático comprova procedimento operacional.

### D. Homologação e aprovação posterior
- [ ] Confirmar projeto Supabase **exclusivo de homologação**, referência e origem HTTPS aprovadas fora de segredos.
- [ ] Vercel Authentication / All Deployments e proteção adicional conferidas no projeto efetivo, não somente no padrão da equipe.
- [ ] Garantir dados sintéticos, ausência de service role no frontend, RLS e isolamento do Supabase principal.
- [ ] Conferir orçamento/consumo na Vercel: orçamento de recursos medidos não constitui teto absoluto de despesas.
- [ ] Solicitar aprovações **separadas** para aplicar migrações de homologação, criação de contas, publicação Preview e qualquer merge.

## Critérios de conclusão da Fase 1
1. Branch de integração atualizada com documentação das diferenças; CI aprovado e teste negativo de acesso.
2. Administração delegada e recuperação: requisitos rastreáveis a testes e implementação, ou pendências explicitamente bloqueadoras.
3. Checklist de homologação rastreável, com guardas de segurança verificadas antes da primeira conexão.
4. Nenhum acesso ou alteração ao Supabase principal, nem deploy/merge involuntário.

## Riscos e observações
- A indicação `administrator` em `ja_panel_context()` foi observada vinculada ao proprietário; não demonstra delegação.
- No SQL de painéis, `ja_grant_admin` passa a lançar `Global delegation disabled`; uma função na migração-base não basta para afirmar que gestão de admins está ativa.
- Os testes do PR #9 são evidências úteis, mas não substituem auditoria integrada, autorização de cada ação e homologação real.
- Este documento é uma especificação de trabalho, não uma declaração de funcionalidades concluídas.
