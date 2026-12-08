# ALTMan — Roadmap

## Revisão aprovada antes de publicar
- [x] Escopo final: checkout compatível com 0012, bloqueios, entrega, resoluções no painel e Pix salvo no pedido; banco verificado somente por leitura e testes sem alterar dados
- [x] Pedido idempotente, total aceito e validação de entrega alinhados à migration 0012 já aplicada
- [x] Carrinho sem compra parcial; frete/cupom resolvidos antes de confirmar
- [x] Prazo e recebedor preservados por pedido; Pix atualizado e sem cobrança de total zero
- [x] Painel alinhado ao cancelamento pendente e ao registro separado de devolução física, reembolso e pagamento tardio
- [ ] Testes reais de compra, concorrência, confirmação e cancelamento — bloqueados nesta etapa pela proibição de criar/alterar dados; finalização verificada com respostas simuladas
- [ ] Configuração real e compra bancária de lançamento — dependem do dono e conexão Mercado Pago

## Correções de segurança selecionadas
- [x] Proteger consulta de papéis, exportação e revogação de acesso às fotos; impedir alteração direta de status
- [ ] Aplicar e testar restrições comerciais autorizadas e registro obrigatório de Pix — migration 0011 já aplicada no banco; falta o teste real de compra
- [ ] Confirmação bancária automática — depende de escolha e conexão de provedor Pix; registro manual não comprova recebimento automaticamente
- [ ] Alerta de frete global — administrador continua autorizado a definir a política comercial da própria loja
- [x] Bloquear assinatura direta de fotos por visitantes e verificar a exibição autorizada pela loja
- [x] Restringir leitura direta das configurações e preservar os campos públicos da loja
- [x] Restringir fotos internas à equipe e liberar somente fotos vinculadas ao catálogo visível
- [x] Verificar acessos e atualizar os dois alertas selecionados

## Fase 1 — Painel admin (feito)
- [x] Login, papéis (admin/funcionário/cliente), primeiro cadastro vira admin
- [x] Produtos, cores/variações, fotos, status
- [x] Categorias/subcategorias com reordenação, marcas, fornecedores
- [x] Estoque: entradas, ajustes, perdas, histórico com responsável, alertas

## Fase 2 — Loja e pedidos (feito)
- [x] Vitrine, catálogo com busca/filtros/ordenação, página do produto
- [x] Carrinho, finalizar pedido (com busca de CEP), "Minha conta" com pedidos
- [x] Pedidos no painel: status, rastreio, histórico, cancelamento devolve estoque

## Fase 3 — Gestão (feito)
- [x] Clientes: lista com pedidos, total pago, WhatsApp
- [x] Equipe: administrador dá/remove acesso de funcionário e administrador por e-mail
- [x] Relatórios: faturamento, ticket médio, lucro estimado, mais vendidos, exportar planilha

## Próximas fases
- [ ] Continuação solicitada: concluir verificações pendentes e completar acesso à conta sem depender de serviços externos
- [x] Filtros da loja por faixa de preço, disponibilidade e promoções
- [x] Pix direto na chave da loja (QR Code + copia e cola com o valor do pedido; confirmação manual)
- [x] Frete: a combinar (definido por pedido) ou valor fixo com frete grátis a partir de um valor
- [x] Configurações: contatos, faixa de aviso, páginas Sobre / Trocas / Privacidade
- [ ] Preencher configurações reais (chave Pix, frete, contatos, textos) — aguardando o dono da loja
- [ ] Pix com confirmação automática pelo Mercado Pago — escolhido; aguardando conexão da conta de recebimento
- [ ] Cálculo pelos Correios — opcional, precisa de contrato
- [x] Cancelamento opcional de pedidos sem pagamento confirmado, com devolução de estoque e cupom
- [x] Minha conta: edição de nome, telefone e CPF
- [x] Sitemap e instruções de indexação das páginas públicas
- [x] Cupons de desconto (porcentagem ou valor fixo, mínimo, limite, validade, 1 por cliente)
- [ ] Temas da loja
- [ ] Notificações e-mail / WhatsApp — precisa de provedor autorizado
- [x] Recuperação de senha ("Esqueci minha senha") e páginas de erro em português
- [ ] Bonés cadastrados no painel (11 produtos): falta registrar o estoque de cada um e enviar as fotos
- [ ] Fotos reais e logotipo — aguardando envio
