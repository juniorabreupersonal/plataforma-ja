# Diário JA — Interface experimental de rascunhos

**Esta PR não deve ser integrada ao ambiente comercial.** A nova interface só é exibida quando `JA_TRAINING_FEATURE_ENABLED=true`, `JA_TRAINING_ALLOWED_ENVIRONMENT=isolated-homologation` e `JA_TRAINING_DRAFT_UI_ENABLED=true`. Por padrão permanece desativada. As ações no servidor também exigem a flag de rascunhos.

O aluno autorizado pode:
1. Marcar exercícios, registrar séries e salvar até mesmo um rascunho incompleto.
2. Copiar o UUID do rascunho, depois recuperar seus dados no servidor e continuar na revisão confirmada.
3. Encerrar explicitamente como `completed` ou `partial`, informando a PSE da sessão apenas no encerramento.
4. Recuperar rascunhos iniciados sob versão `superseded`, sem abrir novos rascunhos dessa versão.

### Comportamento importante
- A interface não diz que salvou até a RPC confirmar. Falha de rede exige recuperação antes de tentar novamente.
- O navegador não armazena dados do aluno em `localStorage`. Para a retomada, o usuário deve conservar o UUID do rascunho.
- Um conflito de revisão requer recarregar. Não há mesclagem automática de duas abas.
- O encerramento usa uma chave UUID estável para repetição idempotente; a função SQL registra a mesma sessão uma única vez.
- A interface evita que um rascunho apareça na lista de sessões concluídas; as tabelas finais são acessadas pelo RLS.
- O layout e o formulário são incrementais; ainda não foi realizado teste E2E de navegação, usabilidade ou acessibilidade.
- Um rascunho encerrado não pode ser retomado como rascunho.
- **Pendências**: selecionar rascunhos sem copiar UUID, mensagens de recuperação após timeout, fluxo de descarte, teste de concorrência real, política de retenção após encerramento do vínculo e revisar as opções da PSE e das perguntas pós-treino.

### Validação
O fluxo SQL e o fluxo JWT/PostgREST estão aprovados em propostas de PRs empilhadas (#36–#37). Esta PR acrescenta somente UI e ações protegidas. CI de TypeScript, lint e testes puros é necessário; homologação em navegador e revisão de segurança ainda pendentes.

Nunca aplicar migração ou ativar as flags de produção com esta PR. Nenhum dado real de saúde, treinamento ou cadastro deve ser usado durante os testes.
