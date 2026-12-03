# Proposta aprovada — Periodização JA e Evolução do Treinamento JA
Data: 2026-12-02. **Status: requisitos funcionais e princípios aprovados; arquitetura técnica detalhada proposta, não implementada.**

## Decisão do proprietário
- Incorporar comparações visuais quantitativas de carga, séries, repetições, número de exercícios, pausas, PSE e outras variáveis; histórico por exercício, sessão e período.
- Tabelas, gráficos e diferenças entre **prescrito e realizado**. Cada profissional e cada aluno pode exibir/ocultar separadamente tabela e gráficos em seu próprio painel; ocultar **não exclui os registros** nem revoga acesso autorizado.
- Acrescentar **modelos de periodização selecionáveis pelo profissional**, com máximo de automação útil, mas sempre sujeitos à revisão e aprovação profissional.
- Não inferir automaticamente hipertrofia, ganho de força ou melhora de desempenho a partir de aumento da carga ou de qualquer métrica isolada. Redução planejada de carga/volume não é automaticamente regressão; aumento de PSE ou redução de descanso não é automaticamente melhora.

## Organização funcional recomendada
**1. Planejamento e Periodização JA** (profissional): objetivos, mesociclos, microciclos, sessões, distribuição de treino, metas por variável, modelo escolhido, fase atual, calendário, versão da prescrição e justificativas. **2. Evolução do Treinamento JA** (profissional + aluno autorizado): consulta comparativa de variáveis prescritas e realizadas, histórico e contexto dos ciclos. Ambos usam a **mesma fonte de dados** para evitar duplicação e cálculos contraditórios.

### Modelos iniciais selecionáveis (templates editáveis, não prescrições universais)
1. Progressão convencional/linear de variáveis: mudança gradual de um ou mais parâmetros.
2. Ondulatória semanal: variação intencional entre semanas/microciclos.
3. Ondulatória diária: variação intencional entre sessões.
4. Blocos: fases com ênfases diferentes e objetivos definidos pelo profissional.
5. Flexível/autoregulada: ajustes sugeridos com base em respostas e desempenho do aluno (RIR/RPE/PSE, fadiga, adesão, outros registros); **nenhum ajuste de prescrição ativo sem aprovação profissional**.
6. **Personalizada/livre**: sem imposição de template, preservando a liberdade metodológica do profissional.

Modelos são opções, não ranking. Não atribuir superioridade universal a um modelo.

## Variáveis e semântica obrigatória
- Sessão: data planejada, data executada, status, ciclo e versão; exercício/variante/equipamento, ordem, séries prescritas e executadas, repetições por série, carga externa com unidade explícita, descanso previsto e efetivo, duração, RIR, RPE, PSE (registrar **escala usada e ponto de coleta**; PSE da sessão não deve ser tratada como RPE de série), frequência e adesão.
- Registrar métricas opcionais futuras sem alterar registros passados: tempo sob tensão, velocidade quando medida, unilateralidade por lado, amplitude/técnica quando documentada, carga total ou por implemento, volume-carga quando aplicável.
- Séries de aquecimento, aproximação e trabalho precisam ser distinguíveis; faltas e dados não informados são **null/ausentes**, nunca zero presumido.
- Volume-carga convencional = soma de (carga × repetições executadas) nas séries elegíveis; exibir unidade e regra adotada, sem equiparar a estímulo hipertrófico. Não somar carga de máquinas distintas ou exercícios com configurações incompatíveis como se fossem equivalentes.
- Comparações devem respeitar variante, implemento, amplitude quando padronizada, fase, objetivo, escalas e unidade. Converter unidades com rastreabilidade; não inferir equivalência biomecânica.
- Variações: absoluta e percentual somente quando denominador válido; não usar porcentagem para base zero; selecionar intervalos com valores faltantes explícitos.

## Visualização
- Abas/alternadores: **Tabela**, **Gráfico**, **Prescrito × realizado**, **Plano do ciclo**; estado inicial pode ser fechado, com preferência pessoal persistida por usuário, organização, painel e componente.
- Comparar sessão-sessão, semana-semana, microciclo, mesociclo, ciclos ou datas selecionadas.
- Gráfico pode mostrar **faixa/meta programada** junto com desempenho registrado; mudanças planejadas devem ser marcadas como “fase de volume”, “fase de maior intensidade”, “semana de recuperação”, ou texto livre definido pelo profissional, e não sinais visuais de “queda negativa”.
- Quando as condições de comparação não forem equivalentes, informar "Comparação contextual, não direta" e motivo.
- Aluno vê apenas seus dados; profissional apenas de aluno com vínculo e autorização válidos. Preferências independentes afetam apresentação, não autorização, retenção nem compartilhamento.
- Acessibilidade: além das cores, usar etiquetas, texto, tabela navegável por teclado e descrições legíveis.


### Modos de representação comparativa — complemento aprovado pelo proprietário
- **Tipos de gráfico selecionáveis:** linhas (tendência temporal), colunas/barras (comparação entre sessões e períodos) e combinações adequadas entre séries de dados; incluir comparação visual **prescrito × realizado** e metas/faixas da periodização quando disponíveis. Outros tipos somente quando forem adequados à natureza e escala das variáveis.
- **Valores absolutos detalhados:** valor observado, unidade, data/período, exercício e variante, séries/repetições, fonte do registro, meta/prescrição vigente e diferença absoluta. Permitir tabela detalhada com totais e agregações explicadas.
- **Valores percentuais:** variação entre dois registros ou períodos, e percentual de cumprimento de uma meta quando matematicamente válido e metodologicamente interpretável. Exibir fórmula/base de comparação; não calcular percentual com denominador zero, ausente ou inadequado. Não substituir dados absolutos pelos percentuais.
- **Combinação e alternância:** aluno e profissional escolhem por conta própria **tabela, gráfico de linhas, gráfico de barras/colunas, valores absolutos, percentuais ou uma combinação**, com controles independentes de exibir/ocultar e preferências persistentes por usuário/painel. O estado de exibição não afeta permissões nem dados armazenados.
- **Interpretação contextual:** títulos, legendas e alertas distinguem “aumento”, “redução”, “estabilidade”, “não comparável” e “sem dados suficientes”. Só apresentar “melhora”, “piora”, “evolução” ou “regressão” quando existir critério de avaliação definido e validado para aquela variável e fase, sem inferir ganhos de força/hipertrofia ou qualidade do treinamento a partir de mudanças isoladas.
- **Periodização:** sobrepor, quando houver, metas e faixas programadas para microciclos, deloads e mudanças de foco; uma redução prevista na fase de recuperação não é mostrada como regressão.
- **Escalas:** RIR, RPE e PSE têm direção de interpretação dependente do contexto; não converter pontuação bruta em “percentual de evolução” ou desempenho de forma automática. Comparar apenas registros com escalas e pontos de coleta compatíveis.
- **Acessibilidade:** tabelas fornecem alternativa textual aos gráficos, unidades e períodos devem estar explícitos, e cores não podem ser o único recurso para expressar diferenças.
- **Exemplos de teste:** 20 kg → 25 kg = +5 kg e +25% de carga utilizada (não “+25% de força”); 25 kg → 20 kg = −5 kg e −20% de carga, podendo ser decisão planejada; sem referência anterior, indicar variação percentual indisponível.

## Motor de automação — operação em dois níveis
**Determinístico**: após escolha de template e parâmetros **definidos pelo profissional**, gerar proposta de calendário, distribuição semanal, metas e faixas por microciclo; calcular resumos e gráficos; emitir alertas de discrepâncias e dados ausentes. Cálculos rastreáveis, versionados e testados.
**Assistivo por IA (futuro)**: sumarizar tendências, alertar para limites de comparação e sugerir revisões justificadas, sempre sujeito à validação profissional. Não diagnosticar, não predizer hipertrofia/força com certeza, não modificar automaticamente prescrição publicada.

Ajuste automático sem aprovação é proibido nesta fase. O aluno pode registrar o realizado, mas não alterar a prescrição do profissional.

## Prescrição, versionamento e auditoria
- Templates versionados; uma instância pertence ao aluno e à organização/autorização pertinente. Registrar início/fim, modelo, parâmetros, objetivo, meso/microciclo, autoria e modificações.
- Prescrição salva como versões imutáveis (ou histórico equivalente); ao mudar a prescrição, preservar metas anteriores para confrontá-las com o que foi realizado naquela data.
- Exigir estados **rascunho → proposta calculada → revisão profissional → publicação autorizada → sessão registrada**.
- Mudanças retroativas são eventos corretivos auditados, nunca sobrescritas silenciosas.
- Desvios entre prescrito e realizado não significam descumprimento automaticamente: distinguir adaptação autorizada, condição relatada e execução divergente.
- Personalização por aluno e exercício; múltiplos vínculos não implicam acesso cruzado.

## Critérios de aceite e testes propostos
1. Simular microciclo ondulatório: queda planejada de volume/carga não gera alerta de regressão; aumento não gera afirmação de hipertrofia/força.
2. Três modelos + modelo livre geram calendários editáveis; nenhuma proposta é disponibilizada ao aluno sem aprovação profissional.
3. Alterações de prescrição preservam comparação da versão vigente em cada sessão; recalcular não sobrescreve histórico.
4. Escolhas independentes de exibição aluno/profissional persistem sem mudar acesso nem dados.
5. Testes de isolamento RLS, aluno sem vínculo, profissional de outra organização, sessão de outro aluno e acesso direto a endpoints negados.
6. Testes de dados ausentes, pesos/unidades, valores zero, descanso, PSE/RPE/RIR em escalas diferentes, variantes não comparáveis e sessões não realizadas.
7. Gráficos e tabela acessíveis, exportação autorizada e dados sintéticos em homologação.

## Ordem sugerida de entrega
A. Esquema mínimo e registro por série/sessão + histórico de prescrição.
B. Comparador e preferências de exibição.
C. Motor de templates (linear, ondulatória semanal, ondulatória diária, livre), depois blocos e autorregulação.
D. Regras de alerta contextual, gráficos do ciclo e revisão profissional.
E. IA assistiva opcional, mediante controles de privacidade.

**Bloqueios**: não aplicar migrations nem merge nem deploy sem revisão; priorizar integração da branch de homologação PR #11 e permissões de acesso. Este documento não altera código executável, ambiente ou dados.

## Fundamentação científica e cautelas
- ACSM Position Stand, *Resistance Training Prescription for Muscle Function, Hypertrophy, and Physical Performance in Healthy Adults* (2026): variação intencional é ferramenta de programação, mas periodização não demonstrou superioridade significativa universal sobre treinamento não periodizado com sobrecarga apropriada.
- *Effects of Periodization on Strength and Muscle Hypertrophy in Volume-Equated Resistance Training Programs*, revisão sistemática/metanálise (2022), PMID 35044672.
- Hickmott et al., *The Effect of Load and Volume Autoregulation on Muscular Strength and Hypertrophy*, Sports Medicine Open 2022, PMID 35038063: comparação autoregulação vs padronização sem vantagem geral significativa para força 1RM nos estudos agrupados.
- ACSM *Progression Models in Resistance Training for Healthy Adults* (2009), PMID 19204579.
