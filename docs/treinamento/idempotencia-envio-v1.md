# Diário JA — idempotência de envio (proposta isolada)

**Estado:** implementação em Draft, dependente dos PRs #13–#24, não aplicada a Supabase hospedado.

## Contrato
- Cada tentativa de **finalização** recebe um UUID novo e estável no formulário. A mesma tentativa enviada novamente deve levar o mesmo `requestId` com os mesmos dados.
- RPC `ja_training_record_session_once` valida autorização do aluno ao plano *mesmo para reenviar*, serializa simultaneidade pela dupla usuário/chave, calcula hash do conteúdo e registra uma única sessão associada ao ID de requisição. Retentativa idêntica retorna o ID original.
- Se a chave for reutilizada com conteúdo diferente, a operação falha, sem alterar a primeira sessão.
- A tabela `ja_training_submission_keys` tem RLS forçado e nenhuma permissão direta ao frontend.

## Escopo ainda inseguro para produção
A RPC antiga `ja_training_record_session` **continua com EXECUTE para authenticated** para preservar os testes/contratos existentes. Ela ainda pode ser chamada sem uma chave idempotente. É imprescindível:
1. Migrar os chamadores restantes (inclusive `recordTrainingSession` e demais clientes de teste) para a nova RPC.
2. Revogar `EXECUTE` da função antiga para `authenticated` e demais papéis de API e testar negativamente com JWT.
3. Garantir que a função antiga permaneça executável somente pela wrapper `SECURITY DEFINER` de forma auditada, ou incorporar diretamente seu corpo à função nova e eliminar a assinatura antiga.
4. Executar testes concorrentes de mesma chave, políticas de RLS e cenários com timeout/retentativa.
5. Projetar política de retenção de chaves e correções auditadas, considerando LGPD e preservação do histórico.

A atualização de interface só aumenta a segurança do caminho novo; **não torna a API inteira idempotente** enquanto existir o caminho antigo.

## Proteções complementares pendentes
- Sessão parcial e retomada com armazenamento seguro no servidor e vínculo com versão histórica.
- Correção auditada, sem remoção silenciosa de dados.
- Paginação de histórico e persistência das preferências por papel.
- Confirmação visual de sessão antes de permitir reenvio, inclusive após falha de conexão.

**Nenhum dado real, deployment, merge, imagem protegida ou migração remota nesta entrega.**
