# Plataforma JA — jornada integrada do MVP (03/12/2026)

## Objetivo
Disponibilizar uma visão de acompanhamento **somente de status administrativo**, nos dois perfis, com a sequência: vínculo ativo → Triagem + Anamnese JA → prescrição → registro de sessões e evolução. A comunicação individual ocorre pelo **WhatsApp**, e os registros ficam no banco protegido da Plataforma JA.

## Componentes
- `src/lib/journey/status.mjs`: projeção pura de estados; jamais infere diagnóstico, aptidão, prescrição ou autorização por triagem.
- `src/lib/journey/read.ts`: consultas autenticadas de vínculos, status de triagem, planos e sessões, dependentes de RLS. Resultados se restringem aos vínculos atualmente ativos e às tabelas autorizadas; se erro, dados parciais ou limite atingido, falha fechada.
- `src/components/journey/overview.tsx`: quadros de status sem respostas sensíveis.
- Rotas `/aluno/jornada` e `/profissional/jornada` com `requirePanel` e bloqueio até as duas flags de homologação isolada estarem ativas.
- Atalhos no painel principal e testes `tests/journey/status.test.mjs`.

## Critérios e limites
1. **NÃO LIBERA** automaticamente o aluno para treino, nem substitui triagem/anamnese completas, autorização do profissional, avaliação complementar ou checagem médica quando indicada.
2. O profissional precisa estar vinculado e autorizado para consultar; contas externas não têm acesso. O registro de relacionamento continua sob as regras de RLS.
3. Consulta limitada e fail-closed até implementar paginação; não mostrar resultado truncado como se fosse completo.
4. O status `reviewed` indica apenas revisão registrada, não aprovação clínica nem prontidão de prescrição.
5. Existência de plano ativo indica plano aprovado, mas não garante validade do período, aptidão ou que a avaliação seja atual. Revisar as datas de validade e a política de vencimento **antes do MVP pago**.
6. Visão não salva nem envia mensagens no WhatsApp. Registro e comunicação são processos separados.
7. A leitura individual da triagem e das séries permanece nas respectivas telas protegidas. Esta visão exibe somente indicadores globais.
8. MVP completo ainda requer integração de PRs em sequência, anamnese completa, consentimentos e documentos definitivos, biblioteca mínima com mídias autorizadas, feedback estruturado, recuperação, retificação auditada e backup.

**Status:** desenvolvimento em PR Draft, com contas fictícias e sem alterações em Supabase/Vercel hospedados, merge ou publicação.
