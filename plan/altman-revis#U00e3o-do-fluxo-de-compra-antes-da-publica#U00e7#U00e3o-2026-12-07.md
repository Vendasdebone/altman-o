# ALTMan — revisão do fluxo de compra antes da publicação

## Estado confirmado

- A migration 0011 está aplicada; as funções atuais do banco contêm suas proteções.
- Existem **2 produtos, ambos sem variações e sem estoque**, e **nenhum pedido**. Hoje nenhum deles pode ser comprado.
- Chave Pix e WhatsApp estão vazios; frete está **a combinar**.
- O agendamento de cancelamento está ativo e roda de hora em hora, mas `auto_cancel_hours` está vazio: **nenhum pedido expira atualmente**. Não foi possível consultar o histórico de execução pela ferramenta disponível.
- Mercado Pago foi escolhido, mas não há conexão disponível e as rotas de pagamento automático não estão implementadas.

**Método:** revisão somente de leitura dos arquivos e das funções/configurações reais do banco. Os casos abaixo decorrem do código; não criei pedidos, não fiz pagamentos nem reproduzi concorrência nesta revisão. Nenhum código ou dado foi alterado.

## 1. Bugs e casos de borda encontrados

### Alta prioridade — dinheiro, estoque e pagamento

1. **Pagamento recebido pode ser cancelado por falta de conferência.** O cancelamento verifica o status interno, não o recebimento bancário. Se a equipe atrasar a confirmação, o estoque e o uso do cupom voltam mesmo com dinheiro recebido. Depois de cancelado, `confirm_order_pix` recusa registrar esse pagamento. É um risco quando o prazo for ativado, não um cancelamento em curso hoje.
2. **Prazo e tela do Pix não são sincronizados.** O QR Code continua disponível enquanto o status carregado for pendente, mesmo após o prazo. Não há atualização periódica do pedido; uma aba aberta pode continuar oferecendo pagamento após cancelamento ou alteração do frete. A mensagem promete cancelamento no prazo, embora a execução seja horária.
3. **Cancelar pedido enviado/entregue devolve estoque imediatamente.** `set_order_status` permite esse cancelamento e insere devolução sem confirmar retorno físico. Também não registra ou executa reembolso. Cancelamento, devolução de mercadoria e devolução de dinheiro precisam ser separados.
4. **Pedido duplicado após falha de conexão.** `place_order` não recebe chave de idempotência. Se o pedido for gravado e a resposta se perder, uma nova tentativa pode criar outro pedido e reservar estoque novamente.
5. **Mudança de preço/frete pode divergir do resumo aceito.** O banco recalcula corretamente, mas a finalização não compara o total mostrado com o total vigente. O cliente pode confirmar um valor e receber outro. No checkout, a cotação de frete ainda carregando ou com erro é tratada como custo zero, sem bloquear confirmação.
6. **Carrinho com item ocultado/excluído pode finalizar parcialmente.** `useCartDetails` descarta itens ausentes sem classificá-los como problema. Se restar algum item válido, o pedido inclui só esse restante. Se todos desaparecerem, a tela pode mostrar total zero e o banco rejeita o pedido vazio. Erros de carregamento também não têm tratamento explícito nessa tela.

### Média prioridade — regras e experiência

7. **Cupons: respostas podem chegar fora de ordem.** Revalidar o cupom, remover ou aplicar outro não cancela a consulta anterior. Uma resposta atrasada pode restaurar um cupom removido ou exibir desconto antigo. A confirmação não espera a revalidação; o banco continua sendo a proteção final.
8. **Cupom de 100% + frete grátis gera total zero.** `buildPixPayload` omite o valor quando ele é zero; isso produz um Pix sem valor fixado, inadequado para um pedido gratuito. É necessário um fluxo próprio sem cobrança.
9. **QR Code antigo durante atualização.** `PixBox` mantém a imagem anterior até gerar a nova e não descarta respostas antigas. Código copia e cola e imagem podem divergir temporariamente após alteração do valor/chave.
10. **Dados Pix vêm das configurações atuais, não de uma cobrança preservada.** Mudar chave ou prazo da loja altera a apresentação dos pedidos existentes; mudar o prazo também modifica quais pedidos antigos o cancelamento considera vencidos. Pedidos com frete ainda a combinar consomem o mesmo prazo, mesmo sem poder pagar.
11. **Frete no carrinho é sempre “a combinar”.** Mesmo com frete fixo/grátis configurado, o carrinho mostra subtotal como total. Cupom e frete só são calculados na finalização.
12. **Limite fixo de 20 unidades contraria o documento mestre.** Está no produto, carrinho e `place_order`; o requisito diz respeitar apenas o estoque. Além disso, a leitura do carrinho aceita quantidades sem normalização completa e não sincroniza mudanças entre abas; acima de 50 variações, a consulta é rejeitada.
13. **Status incoerentes no painel.** O banco permite voltar de entregue/enviado para pago ou separando. O seletor começa em `paid`, mesmo quando essa opção foi removida para o pedido já pago, deixando seleção e ação desalinhadas.
14. **Validação insuficiente dos dados de entrega.** O banco exige campos preenchidos, mas não valida formato do CEP, telefone ou UF. Consultas de CEP concorrentes podem preencher endereço referente ao CEP anterior.

### Limites da confirmação manual

- `confirm_order_pix` bloqueia pedido próprio, exige frete definido, referência única, valor igual ao total e data válida; grava confirmação e status na mesma transação. **Essas proteções existem.**
- A referência é digitada pela equipe: **não é prova de recebimento consultada no banco**. Não confundir registro manual com confirmação automática.
- Dois cliques ou confirmação simultânea são protegidos pelo bloqueio do pedido, mas a repetição retorna erro em vez de reconhecer a confirmação já registrada.
- Não há fluxo para pagamento parcial, duplicado, recebido após cancelamento ou reembolso; esses casos precisam de tratamento explícito.

## 2. O que falta para publicar com segurança

**Bloqueadores para abrir vendas:**

- Cadastrar variações e estoque auditado nos produtos reais; revisar/remover o produto chamado “teste” antes de apresentá-lo ao público.
- O dono preencher chave, nome/cidade do recebedor e WhatsApp; validar QR Code e copia e cola com aplicativo bancário. Campo vazio hoje é configuração pendente, não vazamento ou erro de geração de Pix.
- Escolher a operação de lançamento: **Pix manual com conferência e prazo inicialmente desligado**, ou Mercado Pago conectado e pagamento automático concluído/testado. A escolha do Mercado Pago já foi registrada, mas sua implementação ainda depende da conexão.
- Corrigir os riscos de carrinho parcial, pedido duplicado, total divergente e cancelamento de pedidos enviados/entregues.
- Definir tratamento de pagamento tardio e reembolso antes de ativar expiração; confirmar execução e monitoramento do agendamento.
- Fazer uma compra completa com usuário cliente e produto real disponível, registrar pagamento com outra conta autorizada e conferir pedido, estoque, cupom e relatório. Depois testar cancelamento pendente, sem duplicar devoluções.

**Não tratar como erro:** o administrador poder definir frete grátis é uma permissão comercial já prevista. Não remover esse direito apenas para eliminar um alerta.

## 3. Ordem de correção proposta

| Prioridade | Correção | Resultado esperado |
|---|---|---|
| **P0 — 1** | Preparar produtos/configurações e estabelecer a operação de pagamento | Não abrir vendas sem produto comprável ou meio de pagamento operacional |
| **P0 — 2** | Separar expiração, cancelamento, devolução e reembolso; definir pagamento tardio | Não liberar estoque de mercadoria ainda com cliente nem perder pagamentos recebidos |
| **P0 — 3** | Idempotência no pedido e conferência do total antes de concluir | Uma tentativa corresponde a um pedido; valor alterado exige nova aceitação |
| **P0 — 4** | Bloquear checkout com itens ausentes, erro de leitura ou frete/cupom em validação | Nunca concluir compra parcial ou apresentar total provisório como final |
| **P1 — 5** | Atualizar pedido/Pix e preservar prazo/cobrança por pedido; tratar total zero | QR Code, valor, prazo e status permanecem coerentes |
| **P1 — 6** | Corrigir concorrência de cupons/QR/CEP, seletor e transições de status | Ações previsíveis, sem resultados atrasados sobrescrevendo escolhas |
| **P1 — 7** | Alinhar quantidade ao estoque, normalizar carrinho e corrigir resumo do frete | Cumprir a regra do documento mestre e mostrar valores corretamente |
| **P0 — liberação** | Testar o fluxo completo e os casos financeiros antes de publicar | Evidência de que compra, confirmação e cancelamento funcionam juntos |

### Detalhes técnicos e testes de aceitação

- Preservar o cálculo central em `place_order`, `resolve_coupon` e `shipping_quote`, e toda alteração de estoque via `stock_movements`.
- Preservar as restrições da migration 0011; confirmação manual continua em `confirm_order_pix` e mudanças de status em `set_order_status`.
- Testar concorrência: última unidade, último uso de cupom, repetição de finalização e confirmação versus cancelamento. Bloquear variações em ordem determinística para reduzir risco de deadlock entre carrinhos com os mesmos itens em ordens diferentes.
- Testar frete fixo/grátis/a combinar, cupom expirado/limite/uso por cliente, produto ocultado, total zero, mudança de preço, pagamento tardio e atualização de aba aberta.
- Para Mercado Pago: valores derivados do pedido no servidor, cobrança idempotente, confirmação consultada no provedor, verificação de valor/moeda/pedido e reconciliação sem repetir baixa de estoque. Nenhuma cobrança real será feita pela revisão.

**Recomendação final:** não publicar ainda como loja pronta para receber compras; concluir os bloqueadores P0 e o teste completo primeiro.