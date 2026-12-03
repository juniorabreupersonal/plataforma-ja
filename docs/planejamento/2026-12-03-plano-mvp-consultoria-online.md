# Plataforma JA / JA Personal Online — plano de liberação do MVP e início da consultoria

**Data-base:** 03/12/2026. **Natureza:** decisão de escopo / planejamento; não autoriza merge, deploy, migração, custos, criação de conta nem abertura comercial.

## Diagnóstico técnico confirmado
- Integração de identidade, papéis, organização e painéis tem código e testes, mas os PRs encadeados de treino (#13, #14, #15, #16, #17, #23, #24, #25) permanecem Draft e fora de main.
- PR #25 validado com 8/8 workflows de ambiente isolado; isso não corresponde a homologação comercial, teste de dados reais ou recuperação de produção.
- Banco de produção não tem backup independente confirmado; Supabase homologação separado existe, mas sem esquema e fluxos publicados confirmados; ainda falta deploy Vercel isolado autorizado.
- Biblioteca tem inventários de imagens por grupos musculares, sem coleção homologada com mídia própria/licenciada; conteúdo de treino não deve depender dessas imagens sem direitos de uso.
- Avaliação postural assistida por IA, automação avançada de periodização, gamificação, marketplace B2B e todas as fichas completas ficam fora do MVP inicial.

## Metas independentes
1. **Operação do serviço JA Personal Online:** captar interessados e preparar contratos/TCLE, avaliação, anamnese, prescrição manual, calendário de feedback. Atendimento pago somente após segurança jurídica e fiscal; respeitar regras profissionais e LGPD.
2. **MVP Plataforma JA:** cadastrar aluno, coletar triagem/anamnese/TCLE de modo auditável e seguro, aprovar prescrição pelo profissional, disponibilizar exercícios com mídia autorizada, registrar sessão, apresentar histórico e feedback, com proteção de identidade/RLS e procedimentos de recuperação.

## Portões impeditivos (nenhum deve ser presumido concluído)
### J1 — Jurídico/fiscal/profissional
- Solicitar manifestação escrita ao sindicato/assessoria jurídica sobre compatibilidade do vínculo como professor municipal efetivo com atuação privada individual, possível sociedade/gestão e horários.
- Confirmar com contador prestação como pessoa física ou estrutura de CNPJ, nota fiscal municipal, impostos e adequação; MEI não deve ser presumido adequado.
- Confirmar aplicação dos requisitos da Resolução CONFEF nº 542/2024: identificação profissional visível, teleconsulta inicial com anamnese/objetivos, prazo máximo de prescrição por teleconsulta de 30 dias, plano individual com periodização assinado e identificação, consentimento livre e esclarecido e guarda segura.
- Definir forma legal de ofertas, contratação e cobrança antes de receber pagamentos.

### S1 — Dados e segurança
- Backup independente e restauração testada do Supabase **produção antes de qualquer operação sobre ele**; não tocar produção durante ensaios.
- Implantação isolada de homologação somente após autorização, com dados sintéticos e revisão das propostas SQL/RLS/RPC. Testar aluno A, aluno B, profissional vinculado, profissional desvinculado e conta externa.
- Ameaças: acesso transversal; falha de RLS; replay/idempotência e correções; exposição de dados sensíveis e de mídia; segredos; vazamento por logs; falha de restauração; exclusão/retensão; consentimentos diferenciados.
- Testar fluxo ponta a ponta e gestão de incidentes, incluindo fotos e dados sensíveis; garantir separação de painel aluno/profissional e ausência de acesso administrativo irrestrito a dados assistenciais.

### P1 — MVP clínico-profissional/operacional
- Triagem/anamnese com alertas e decisão profissional, registro de limites do remoto e encaminhamento presencial/médico quando necessário.
- Registros de consentimento e finalidade de uso de dados/imagens separados de autorização de divulgação pública.
- Prescrição versionada com período de validade, exercícios, metas, periodização básica e assinatura profissional; revisões periódicas.
- Biblioteca mínima com vídeos/fotos próprios ou licenciados e instruções originais, selecionada pelo profissional; não exigir análise IA automática para iniciar.
- Registro da conclusão de treino com PSE ao finalizar, histórico de séries com idempotência e possibilidade de correção auditada.
- Feedback por canal privado seguro, registro datado, controle de horário de atendimento e política de resposta.

### C1 — Comercial
- Delimitar uma oferta inicial: JA Personal Online / Método JA com avaliação inicial, treino individualizado, acompanhamento e reavaliações, sem promessas de resultados garantidos.
- Preparar página de apresentação, FAQ, termos de prestação, preço/duração após conferência jurídica, política de cancelamento, procedimento de contratação, cobrança fiscal compatível e onboarding.
- Captação e lista de interesse podem ser preparadas sem cobrança; ao captar dados usar aviso de privacidade adequado e coleta mínima.
- Piloto operacional pequeno somente depois dos portões de segurança jurídica, documentação e entrega segura do serviço. Não usar versão experimental conectada a produção.

## Sequência crítica para acelerar
**Faixa A — imediatamente, sem risco remoto:** revisar stack de PRs; consolidar/testar integração em branch isolada; corrigir gaps de schema, idempotência, sessões parciais, correções auditadas; desenhar UX mínima; preparar demonstrações com mídias próprias; rodar testes sintéticos.
**Faixa B — em paralelo:** obter parecer jurídico, consulta fiscal, revisar Res. CONFEF 542/2024 e documentação, estruturar a oferta e materiais de onboarding, criar lista de espera sem dados sensíveis.
**Faixa C — após autorização explícita:** montar Vercel + Supabase de homologação isolados, dados sintéticos; testar TLS, perfis, registros, backups e restauração; corrigir falhas; só depois planejar eventual promoção para produção.
**Faixa D — comercial:** formalização/contrato/pagamento válidos, primeiro atendimento remoto pelo WhatsApp, com modalidade compatível com as normas profissionais, prescrição assinada, acompanhamento e controle de satisfação com poucos alunos; expansão condicionada a capacidade e qualidade.

## Ordem técnica recomendada
1. Convergir PRs #13–#17/#23–#25 num único branch de integração SEM merge.
2. Testar banco proposto inteiro + RLS/RPC + autenticação com navegador; revisar idempotência da API antiga, segurança de funções definidoras e concorrência.
3. Implementar triagem/anamnese e TCLE auditável (antes de permitir onboarding real).
4. Biblioteca enxuta com mídia original/autorizada e prescrição versionada com validade.
5. Diário parcial + correção auditada + acompanhamento privado + dashboards úteis.
6. Homologação isolada, backups/restore, proteção de mídia, consentimento/LGPD, testes de recuperação.
7. Lançamento profissional controlado somente após portões.

## Não incluir no caminho crítico inicial
IA de postura autônoma, biblioteca completa de centenas de exercícios, prescrição automática sem aprovação profissional, relatórios estéticos sofisticados, integrações de pagamentos complexas, produto multiempresas/JA Corporate.

## Critérios de aceite para recomendar início pago
- Parecer jurídico/fiscal favorável à forma concreta de atuação; registro e obrigações profissionais atendidos.
- Uma jornada completa **usuário -> consentimento -> triagem/atendimento inicial pelo WhatsApp conforme normas aplicáveis -> plano profissional assinado -> treino -> registro -> feedback/reavaliação** concluída em ambiente seguro.
- Perfis e permissões isolados e testados; imagens e dados pessoais protegidos; backups/restauração e logs sem exposição; contrato e pagamentos regulares.
- Operador profissional capaz de atender manualmente as tarefas não automatizadas.
- Teste piloto inicialmente limitado, monitorado e reversível.

## Fontes públicas verificadas
- Estatuto de Fortaleza, Lei 6.794/1990: https://legislacao.pgm.fortaleza.ce.gov.br/index.php/Estatuto_dos_Servidores
- Resolução CONFEF nº 542/2024: https://www.confef.org.br/confefv2/includes/api/resolucoes/imprimir.php?id=627
- ANPD perguntas frequentes LGPD: https://www.gov.br/anpd/pt-br/acesso-a-informacao/perguntas-frequentes

**Este documento não substitui avaliação jurídica/contábil específica.**
