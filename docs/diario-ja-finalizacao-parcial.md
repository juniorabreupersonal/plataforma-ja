# Diário JA — diferença entre rascunho e encerramento parcial

## Regra de produto
- **Rascunho**: treino iniciado, ainda retomável. Não gera sessão final nem entra em frequência ou gráficos.
- **Concluído**: aluno declara encerramento normal; a plataforma registra apenas exercícios/séries realmente realizados.
- **Parcial**: aluno declara encerramento definitivo antecipado; a plataforma registra as execuções efetivas, sem considerar prescrições não realizadas como executadas. **É uma sessão final**, não um rascunho retomável.
- **Descartado**: rascunho explicitamente descartado; não é treino final.

## Integração futura
O banco proposto já admite status `partial` em `ja_training_sessions`, mas a RPC atual `ja_training_record_session_once` grava sempre `completed` e escolhe a última versão aprovada, o que NÃO preserva necessariamente a versão do rascunho.

Antes de integrar, criar nova RPC transacional com parâmetros tipados de rascunho, revisão esperada, versão efetivamente prescrita, intenção de encerramento e chave idempotente. Deve travar rascunho, comprovar vínculo ativo e versão aprovada/autorizada, validar exercícios da versão fixada, validar campos numéricos em SQL, persistir somente trabalho executado e vincular o rascunho ao resultado final em uma única transação. Repetição idêntica retorna mesma sessão; intenção/payload diferente com a mesma chave é conflito.

**Atenção:** `partial` significa finalização voluntária com execução incompleta, não um diagnóstico automático de adesão. Um aluno pode ter realizado quantidade diferente da prescrita e encerrado normalmente; comparativos de aderência devem ser descritivos e separados do estado.

## Escopo desta PR
Apenas módulo puro e testes; sem tabela nova, alterações de RPC, acesso à produção, deployment, merge, flags, dados reais ou aprovação para uso clínico. Seguir com testes isolados e revisão LGPD/autorização.
