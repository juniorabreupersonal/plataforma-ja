# Diário JA — idempotência de envio (proposta isolada)

**Estado:** implementação em Draft, dependente dos PRs #13–#24, não aplicada a Supabase hospedado.

## Contrato
- Cada tentativa de **finalização** recebe um UUID novo e estável no formulário. A mesma tentativa enviada novamente deve levar o mesmo `requestId` com os mesmos dados.
- RPC `ja_training_record_session_once` valida autorização do aluno ao plano *mesmo para reenviar*, serializa simultaneidade pela dupla usuário/chave, calcula hash do conteúdo e registra uma única sessão associada ao ID de requisição. Retentativa idêntica retorna o ID original.
- Se a chave for reutilizada com conteúdo diferente, a operação falha, sem alterar a primeira sessão.
- A tabela `ja_training_submission_keys` tem RLS forçado e nenhuma permissão direta ao frontend.

## Escopo ainda inseguro para produção
A RPC antiga `ja_training_record_session` agora tem o privilégio de execução **revogado** para papéis de API. As operações de gravação dos testes foram migradas à nova chamada com chave e o formulário antigo retorna indisponibilidade. A função antiga permanece como detalhe interno, executada apenas pela nova wrapper privilegiada. A revogação deve ser confirmada com JWT real e revisada antes de promoção.

## Validação ainda necessária
1. Confirmar a revogação com Auth/PostgREST de aluno autenticado e a conclusão de todas as verificações CI.
2. Executar testes concorrentes de mesma chave e em situações de timeout/retentativa.
3. Revisar permissão de `EXECUTE` em funções privadas, ownership das wrappers e o desenho de auditoria.
4. Definir política de retenção das chaves e dos registros conforme LGPD.

## Proteções complementares pendentes
- Sessão parcial e retomada com armazenamento seguro no servidor e vínculo com versão histórica.
- Correção auditada, sem remoção silenciosa de dados.
- Paginação de histórico e persistência das preferências por papel.
- Confirmação visual de sessão antes de permitir reenvio, inclusive após falha de conexão.

**Nenhum dado real, deployment, merge, imagem protegida ou migração remota nesta entrega.**
