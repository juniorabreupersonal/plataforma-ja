# Diário JA — Salvamento e retomada de treinos parciais

**Estado:** especificação em rascunho para implementação futura. Não habilitar para alunos reais.

## Objetivo
Permitir interromper e retomar uma sessão sem perder séries registradas, conservando a versão da prescrição, a identidade do aluno e o vínculo autorizado.

## Fluxo funcional
1. **Iniciar** cria rascunho identificado por UUID estável e vinculado à versão exata da prescrição.
2. **Salvar progresso** confirma persistência no servidor. Estados de interface: não salvo, salvando, salvo, falha ao salvar. A interface não deve afirmar que salvou antes da confirmação.
3. **Retomar** recupera apenas rascunhos autorizados pelo aluno, sem trocar silenciosamente exercícios ou versão caso o profissional tenha atualizado a prescrição.
4. **Concluir treino** valida uma ou mais séries de trabalho, solicita PSE e demais perguntas de encerramento apenas nesse momento, e finaliza transacionalmente uma única sessão. Reenvio idêntico usa chave de idempotência e não duplica o treino.
5. **Descartar rascunho** é uma ação explícita, distinta de concluir. Rascunhos não contam como frequência ou evolução de treino.
6. Revisões simultâneas em duas abas usam controle de versão otimista; conflito não pode sobrescrever séries silenciosamente.

## Dados propostos (a reconciliar com as propostas SQL existentes)
- Identidade: draft_id, student_id, relationship_id e prescription_version_id.
- Estado: draft/completed/discarded, revision, timestamps e completed_session_id opcional.
- Conteúdo: exercícios, tipos de séries, repetições, carga, descanso, RIR e RPE; campos ausentes representam null, diferente de zero.
- A sessão só recebe PSE de sessão ao concluir.
- Controle por JWT/RLS; aluno estranho e profissional não vinculado não podem acessar dados.
- Não guardar fotos, respostas de anamnese ou dados clínicos desnecessários no payload.

## Implementação sugerida (ainda não realizada)
1. Verificar as tabelas, RPCs, RLS e permissões das propostas #13–#17 e #23–#29 antes de definir nomes definitivos.
2. Adicionar persistência e RPCs para salvar, buscar e concluir rascunho com validação e concorrência transacional, aproveitando a conclusão idempotente da PR #25.
3. Integrar interface com estados explícitos de salvamento, retomada e conflito.
4. Criar testes unitários, SQL e integração com Supabase descartável, JWT/RLS e perfis fictícios.
5. Executar teste E2E de navegador com feature flags apenas em ambiente isolado.

## Critérios de aceitação
- Salvar treino incompleto, sair e reabrir: mesmos exercícios, ordem, séries e valores.
- Preservar null vs zero; aquecimento e aproximação podem existir sem conclusão.
- Alteração posterior da prescrição não reescreve o rascunho.
- Duas abas concorrentes: segunda revisão antiga rejeitada sem perda de dados.
- Falha de rede e duplo clique: uma só sessão concluída; replay idêntico retorna mesmo resultado.
- Rascunho nunca entra em gráficos, frequência ou histórico de conclusões.
- Encerramento do vínculo bloqueia novas alterações conforme política a definir, sem divulgação de dados.

## Segurança e escopo
Somente documentação. Não realizar merge, deploy, migrações remotas, ativação de feature flags, nem coleta de dados reais. Homologação e revisão LGPD obrigatórias antes do lançamento.