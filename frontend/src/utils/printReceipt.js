/**
 * Utilitário para formatação e impressão de cupons térmicos (80 colunas / 80mm)
 */

/**
 * Envia o conteúdo HTML para um iframe oculto e dispara a impressão nativa.
 * @param {string} htmlContent - Conteúdo HTML completo do cupom.
 */
const enviarIframePrint = (htmlContent) => {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(htmlContent);
  doc.close();

  iframe.contentWindow.focus();
  
  // Aguarda um pequeno intervalo para garantir a renderização e carrega a janela de impressão
  setTimeout(() => {
    iframe.contentWindow.print();
    // Remove o iframe do DOM após a abertura do diálogo de impressão
    setTimeout(() => {
      document.body.removeChild(iframe);
    }, 1000);
  }, 500);
};

/**
 * Formata a data no padrão brasileiro DD/MM/AAAA HH:MM:SS
 */
const formatarData = (dataString) => {
  if (!dataString) return 'N/A';
  const data = new Date(dataString);
  return data.toLocaleString('pt-BR');
};

/**
 * Imprime o cupom de cozinha de um pedido específico (sem valores).
 * @param {object} pedido - Dados do pedido.
 */
export const imprimirCupomCozinha = (pedido) => {
  if (!pedido) return;

  const dataCriacao = formatarData(pedido.created_at || pedido.tempos?.criacao);
  const tipoPedido = pedido.tipo === 'online' ? 'DELIVERY' : `MESA ${pedido.mesa?.numero || 'N/A'}`;
  
  // Formata os itens para a cozinha
  const itensHtml = pedido.itens.map(item => {
    const adicionaisText = item.adicionais && item.adicionais.length > 0
      ? `<div style="font-size: 11px; padding-left: 15px; margin-top: 2px;">
           ${item.adicionais.map(ad => `+ ${ad.nome}`).join('<br/>')}
         </div>`
      : '';
    
    const obsText = item.observacoes
      ? `<div style="font-size: 11px; font-weight: bold; background-color: #eee; border: 1px solid #ccc; padding: 2px 5px; margin-top: 3px; display: inline-block;">
           ⚠️ OBS: ${item.observacoes.toUpperCase()}
         </div>`
      : '';

    return `
      <div style="margin-bottom: 8px; border-bottom: 1px dashed #000; padding-bottom: 8px;">
        <div style="display: flex; font-size: 14px; font-weight: bold;">
          <span style="margin-right: 10px; font-size: 16px;">[ ${item.quantidade}x ]</span>
          <span>${item.produto?.nome || 'Item'}</span>
        </div>
        ${adicionaisText}
        ${obsText}
      </div>
    `;
  }).join('');

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Cozinha - Pedido #${pedido.codigo}</title>
      <style>
        @page {
          margin: 0;
        }
        body {
          font-family: 'Courier New', Courier, monospace;
          width: 80mm;
          margin: 0;
          padding: 4mm 5mm;
          box-sizing: border-box;
          color: #000;
          background-color: #fff;
          font-size: 12px;
          line-height: 1.3;
        }
        .text-center {
          text-align: center;
        }
        .bold {
          font-weight: bold;
        }
        .header {
          border-bottom: 2px solid #000;
          padding-bottom: 5px;
          margin-bottom: 10px;
        }
        .title {
          font-size: 16px;
          margin: 5px 0;
          letter-spacing: 1px;
        }
        .destaque {
          font-size: 20px;
          border: 2px solid #000;
          padding: 6px;
          margin: 8px 0;
        }
        .info-table {
          width: 100%;
          margin-bottom: 8px;
          font-size: 11px;
        }
        .info-table td {
          padding: 2px 0;
        }
        .divider {
          border-top: 1px dashed #000;
          margin: 10px 0;
        }
        .obs-geral {
          border: 1px solid #000;
          padding: 6px;
          margin-top: 10px;
          background-color: #fff;
        }
      </style>
    </head>
    <body>
      <div class="header text-center">
        <div class="bold">*** HAMBURGUERIA ***</div>
        <div class="bold title">CUPOM DE COZINHA</div>
      </div>

      <div class="text-center bold destaque">
        ${tipoPedido}
      </div>

      <table class="info-table">
        <tr>
          <td class="bold" style="width: 35%;">CÓDIGO:</td>
          <td>#${pedido.codigo}</td>
        </tr>
        <tr>
          <td class="bold">DATA/HORA:</td>
          <td>${dataCriacao}</td>
        </tr>
        ${pedido.garcom?.nome ? `
        <tr>
          <td class="bold">GARÇOM:</td>
          <td>${pedido.garcom.nome}</td>
        </tr>
        ` : ''}
        ${pedido.cliente?.nome ? `
        <tr>
          <td class="bold">CLIENTE:</td>
          <td>${pedido.cliente.nome}</td>
        </tr>
        ` : ''}
      </table>

      <div class="divider"></div>
      <div class="bold text-center" style="font-size: 13px; margin-bottom: 8px; letter-spacing: 2px;">ITENS DO PEDIDO</div>
      <div class="divider"></div>

      <div class="itens-container">
        ${itensHtml}
      </div>

      ${pedido.observacoes ? `
        <div class="obs-geral">
          <div class="bold">OBS. DO PEDIDO:</div>
          <div style="font-size: 12px; margin-top: 3px;">${pedido.observacoes}</div>
        </div>
      ` : ''}

      <div class="divider" style="margin-top: 20px;"></div>
      <div class="text-center" style="font-size: 9px; color: #333;">
        Impresso em: ${new Date().toLocaleString('pt-BR')}
      </div>
      <div style="height: 15mm;"></div>
    </body>
    </html>
  `;

  enviarIframePrint(htmlContent);
};

/**
 * Imprime a conta/pré-conta consolidada de uma mesa (todos os pedidos ativos agrupados).
 * @param {object} mesa - Dados da mesa.
 * @param {array} pedidos - Lista de pedidos da mesa.
 * @param {array} pagamentos - Lista de pagamentos já efetuados (caso seja cupom de fechamento).
 */
export const imprimirContaMesa = (mesa, pedidos, pagamentos = []) => {
  if (!mesa || !pedidos || pedidos.length === 0) return;

  const dataImpressao = new Date().toLocaleString('pt-BR');
  const tempoInicio = mesa.tempo_ocupacao_inicio || mesa.tempoOcupacao?.inicio;
  const tempoOcupacaoText = tempoInicio 
    ? new Date(tempoInicio).toLocaleString('pt-BR')
    : 'N/A';

  // Consolidação/agrupamento de itens de múltiplos pedidos da mesma mesa
  const itensAgrupados = [];
  let subtotal = 0;

  pedidos.filter(p => p.status !== 'cancelado').forEach(pedido => {
    pedido.itens.forEach(item => {
      const precoUnit = parseFloat(item.preco_unitario || item.precoUnitario || 0);
      const qtd = parseInt(item.quantidade || 1);
      
      // Calcular valor de adicionais
      const precoAdicionais = (item.adicionais || []).reduce((sum, ad) => sum + parseFloat(ad.preco || 0), 0);
      const precoTotalUnit = precoUnit + precoAdicionais;
      const valorItemTotal = precoTotalUnit * qtd;
      
      // Chave de agrupamento: ID do produto + preço total unitário (produto + adicionais)
      const prodId = item.produto?.id || item.produto_id || item.produto?._id;
      const key = `${prodId}-${precoTotalUnit.toFixed(2)}`;
      
      const existente = itensAgrupados.find(x => x.key === key);
      if (existente) {
        existente.quantidade += qtd;
        existente.valorTotal += valorItemTotal;
      } else {
        itensAgrupados.push({
          key,
          produto: item.produto,
          quantidade: qtd,
          precoUnitario: precoTotalUnit,
          adicionais: item.adicionais || [],
          valorTotal: valorItemTotal
        });
      }
      subtotal += valorItemTotal;
    });
  });

  // HTML dos itens de consumo
  const itensHtml = itensAgrupados.map(item => {
    const adicionaisText = item.adicionais && item.adicionais.length > 0
      ? `<div style="font-size: 10px; color: #444; padding-left: 15px;">
           ${item.adicionais.map(ad => `+ ${ad.nome} (R$ ${parseFloat(ad.preco).toFixed(2)})`).join('<br/>')}
         </div>`
      : '';

    return `
      <div style="margin-bottom: 6px; font-size: 11px;">
        <div style="display: flex; justify-content: space-between;">
          <span style="font-weight: bold;">${item.quantidade}x ${item.produto?.nome || 'Item'}</span>
          <span style="font-family: monospace;">R$ ${item.valorTotal.toFixed(2)}</span>
        </div>
        <div style="font-size: 10px; color: #555; padding-left: 15px;">
          Valor unit.: R$ ${item.precoUnitario.toFixed(2)}
        </div>
        ${adicionaisText}
      </div>
    `;
  }).join('');

  // HTML dos pagamentos (se houver)
  let pagamentosHtml = '';
  if (pagamentos && pagamentos.length > 0) {
    pagamentosHtml = `
      <div class="divider"></div>
      <div class="bold" style="font-size: 12px; margin-bottom: 5px;">PAGAMENTOS</div>
      ${pagamentos.map(p => `
        <div style="display: flex; justify-content: space-between; font-size: 11px;">
          <span>${p.nomeFormaPagamento || p.formaPagamento || 'Forma Pag.'}</span>
          <span style="font-family: monospace;">R$ ${parseFloat(p.valor).toFixed(2)}</span>
        </div>
      `).join('')}
    `;
  }

  const valorPagoTotal = pagamentos.reduce((soma, p) => soma + parseFloat(p.valor || 0), 0);
  const valorRestante = Math.max(0, subtotal - valorPagoTotal);

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Conta Mesa ${mesa.numero}</title>
      <style>
        @page {
          margin: 0;
        }
        body {
          font-family: 'Courier New', Courier, monospace;
          width: 80mm;
          margin: 0;
          padding: 4mm 5mm;
          box-sizing: border-box;
          color: #000;
          background-color: #fff;
          font-size: 12px;
          line-height: 1.3;
        }
        .text-center {
          text-align: center;
        }
        .bold {
          font-weight: bold;
        }
        .header {
          border-bottom: 2px solid #000;
          padding-bottom: 5px;
          margin-bottom: 10px;
        }
        .title {
          font-size: 15px;
          margin: 5px 0;
          letter-spacing: 1px;
        }
        .mesa-destaque {
          font-size: 18px;
          padding: 4px;
          margin: 6px 0;
          border: 1px solid #000;
        }
        .info-table {
          width: 100%;
          margin-bottom: 8px;
          font-size: 11px;
        }
        .info-table td {
          padding: 2px 0;
        }
        .divider {
          border-top: 1px dashed #000;
          margin: 8px 0;
        }
        .totais-table {
          width: 100%;
          margin-top: 8px;
          font-size: 12px;
        }
        .totais-table td {
          padding: 2px 0;
        }
        .total-geral {
          font-size: 14px;
          font-weight: bold;
          border-top: 1px double #000;
          border-bottom: 1px double #000;
          padding: 4px 0;
        }
      </style>
    </head>
    <body>
      <div class="header text-center">
        <div class="bold">*** HAMBURGUERIA ***</div>
        <div class="bold title">EXTRATO DE CONTA</div>
        <div class="bold mesa-destaque">MESA ${mesa.numero}</div>
      </div>

      <table class="info-table">
        <tr>
          <td class="bold" style="width: 35%;">ABERTURA:</td>
          <td>${tempoOcupacaoText}</td>
        </tr>
        <tr>
          <td class="bold">IMPRESSÃO:</td>
          <td>${dataImpressao}</td>
        </tr>
        ${mesa.garcom?.nome ? `
        <tr>
          <td class="bold">GARÇOM:</td>
          <td>${mesa.garcom.nome}</td>
        </tr>
        ` : ''}
      </table>

      <div class="divider"></div>
      <div class="bold text-center" style="font-size: 12px; margin-bottom: 5px;">CONSUMO DETALHADO</div>
      <div class="divider"></div>

      <div class="itens-container">
        ${itensHtml}
      </div>

      <div class="divider"></div>

      <table class="totais-table">
        <tr>
          <td>SUBTOTAL CONSUMO</td>
          <td style="text-align: right; font-family: monospace; font-weight: bold;">R$ ${subtotal.toFixed(2)}</td>
        </tr>
        <tr class="total-geral">
          <td>TOTAL DA CONTA</td>
          <td style="text-align: right; font-family: monospace; font-weight: bold;">R$ ${subtotal.toFixed(2)}</td>
        </tr>
      </table>

      ${pagamentosHtml}

      ${pagamentos.length > 0 ? `
        <table class="totais-table" style="margin-top: 6px;">
          <tr>
            <td>TOTAL PAGO</td>
            <td style="text-align: right; font-family: monospace; font-weight: bold; color: #000;">R$ ${valorPagoTotal.toFixed(2)}</td>
          </tr>
          ${valorRestante > 0.01 ? `
          <tr>
            <td style="font-weight: bold; color: red;">SALDO RESTANTE</td>
            <td style="text-align: right; font-family: monospace; font-weight: bold; color: red;">R$ ${valorRestante.toFixed(2)}</td>
          </tr>
          ` : `
          <tr>
            <td colspan="2" class="text-center bold" style="padding-top: 12px; font-size: 12px;">*** CONTA PAGA / MESA LIBERADA ***</td>
          </tr>
          `}
        </table>
      ` : `
        <div class="text-center bold" style="margin-top: 15px; font-size: 11px; border: 1px solid #000; padding: 4px;">
          PRÉ-CONTA - SEM VALOR FISCAL
        </div>
      `}

      <div class="divider" style="margin-top: 20px;"></div>
      <div class="text-center bold" style="font-size: 11px;">
        Obrigado pela preferência!
      </div>
      <div style="height: 15mm;"></div>
    </body>
    </html>
  `;

  enviarIframePrint(htmlContent);
};

/**
 * Imprime a conta/recibo de um pedido individual (especialmente para Delivery/Balcão).
 * @param {object} pedido - Dados do pedido.
 */
export const imprimirContaPedido = (pedido) => {
  if (!pedido) return;

  const dataImpressao = new Date().toLocaleString('pt-BR');
  const dataPedido = formatarData(pedido.created_at || pedido.tempos?.criacao);
  const tipoPedido = pedido.tipo === 'online' ? 'DELIVERY' : `MESA ${pedido.mesa?.numero || 'N/A'}`;
  
  let subtotal = 0;
  
  // HTML de itens
  const itensHtml = pedido.itens.map(item => {
    const precoUnit = parseFloat(item.preco_unitario || item.precoUnitario || 0);
    const qtd = parseInt(item.quantidade || 1);
    
    // Calcular adicionais
    const precoAdicionais = (item.adicionais || []).reduce((sum, ad) => sum + parseFloat(ad.preco || 0), 0);
    const precoTotalUnit = precoUnit + precoAdicionais;
    const valorItemTotal = precoTotalUnit * qtd;
    subtotal += valorItemTotal;

    const adicionaisText = item.adicionais && item.adicionais.length > 0
      ? `<div style="font-size: 10px; color: #444; padding-left: 15px;">
           ${item.adicionais.map(ad => `+ ${ad.nome} (R$ ${parseFloat(ad.preco).toFixed(2)})`).join('<br/>')}
         </div>`
      : '';
    
    const obsText = item.observacoes
      ? `<div style="font-size: 10px; font-style: italic; color: #c00; padding-left: 15px;">
           Obs: ${item.observacoes}
         </div>`
      : '';

    return `
      <div style="margin-bottom: 6px; font-size: 11px;">
        <div style="display: flex; justify-content: space-between;">
          <span style="font-weight: bold;">${qtd}x ${item.produto?.nome || 'Item'}</span>
          <span style="font-family: monospace;">R$ ${valorItemTotal.toFixed(2)}</span>
        </div>
        <div style="font-size: 10px; color: #555; padding-left: 15px;">
          Valor unit.: R$ ${precoTotalUnit.toFixed(2)}
        </div>
        ${adicionaisText}
        ${obsText}
      </div>
    `;
  }).join('');

  // Mapear forma de pagamento
  const formaPagamentoText = {
    dinheiro: 'Dinheiro',
    cartao_credito: 'Cartão de Crédito',
    cartao_debito: 'Cartão de Débito',
    pix: 'PIX',
    vale_refeicao: 'Vale Refeição',
    pendente: 'Pendente'
  }[pedido.forma_pagamento || pedido.formaPagamento] || pedido.forma_pagamento || 'Pendente';

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Pedido #${pedido.codigo}</title>
      <style>
        @page {
          margin: 0;
        }
        body {
          font-family: 'Courier New', Courier, monospace;
          width: 80mm;
          margin: 0;
          padding: 4mm 5mm;
          box-sizing: border-box;
          color: #000;
          background-color: #fff;
          font-size: 12px;
          line-height: 1.3;
        }
        .text-center {
          text-align: center;
        }
        .bold {
          font-weight: bold;
        }
        .header {
          border-bottom: 2px solid #000;
          padding-bottom: 5px;
          margin-bottom: 10px;
        }
        .title {
          font-size: 15px;
          margin: 5px 0;
          letter-spacing: 1px;
        }
        .destaque {
          font-size: 18px;
          padding: 4px;
          margin: 6px 0;
          border: 1px solid #000;
        }
        .info-table {
          width: 100%;
          margin-bottom: 8px;
          font-size: 11px;
        }
        .info-table td {
          padding: 2px 0;
        }
        .divider {
          border-top: 1px dashed #000;
          margin: 8px 0;
        }
        .totais-table {
          width: 100%;
          margin-top: 8px;
          font-size: 12px;
        }
        .totais-table td {
          padding: 2px 0;
        }
        .total-geral {
          font-size: 14px;
          font-weight: bold;
          border-top: 1px double #000;
          border-bottom: 1px double #000;
          padding: 4px 0;
        }
      </style>
    </head>
    <body>
      <div class="header text-center">
        <div class="bold">*** HAMBURGUERIA ***</div>
        <div class="bold title">CUPOM DE PEDIDO</div>
        <div class="bold destaque">${tipoPedido}</div>
      </div>

      <table class="info-table">
        <tr>
          <td class="bold" style="width: 35%;">PEDIDO:</td>
          <td>#${pedido.codigo}</td>
        </tr>
        <tr>
          <td class="bold">DATA PEDIDO:</td>
          <td>${dataPedido}</td>
        </tr>
        <tr>
          <td class="bold">IMPRESSÃO:</td>
          <td>${dataImpressao}</td>
        </tr>
        ${pedido.garcom?.nome ? `
        <tr>
          <td class="bold">GARÇOM:</td>
          <td>${pedido.garcom.nome}</td>
        </tr>
        ` : ''}
        ${pedido.cliente?.nome ? `
        <tr>
          <td class="bold">CLIENTE:</td>
          <td>${pedido.cliente.nome}</td>
        </tr>
        ` : ''}
        ${pedido.cliente?.telefone ? `
        <tr>
          <td class="bold">TELEFONE:</td>
          <td>${pedido.cliente.telefone}</td>
        </tr>
        ` : ''}
        ${pedido.cliente?.endereco?.rua ? `
        <tr>
          <td class="bold" valign="top">ENDEREÇO:</td>
          <td>
            ${pedido.cliente.endereco.rua}, ${pedido.cliente.endereco.numero}<br/>
            ${pedido.cliente.endereco.bairro} - ${pedido.cliente.endereco.cidade}<br/>
            ${pedido.cliente.endereco.complemento ? `Obs: ${pedido.cliente.endereco.complemento}` : ''}
          </td>
        </tr>
        ` : ''}
      </table>

      <div class="divider"></div>
      <div class="bold text-center" style="font-size: 12px; margin-bottom: 5px;">CONSUMO</div>
      <div class="divider"></div>

      <div class="itens-container">
        ${itensHtml}
      </div>

      <div class="divider"></div>

      <table class="totais-table">
        <tr>
          <td>SUBTOTAL</td>
          <td style="text-align: right; font-family: monospace; font-weight: bold;">R$ ${subtotal.toFixed(2)}</td>
        </tr>
        <tr class="total-geral">
          <td>TOTAL GERAL</td>
          <td style="text-align: right; font-family: monospace; font-weight: bold;">R$ ${parseFloat(pedido.valor_total || subtotal).toFixed(2)}</td>
        </tr>
        <tr>
          <td>FORMA PAGTO.</td>
          <td style="text-align: right; font-weight: bold;">${formaPagamentoText}</td>
        </tr>
      </table>

      ${pedido.observacoes ? `
        <div style="border: 1px dashed #000; padding: 6px; margin-top: 10px; font-size: 11px;">
          <div class="bold">OBS. DO PEDIDO:</div>
          <div style="margin-top: 3px;">${pedido.observacoes}</div>
        </div>
      ` : ''}

      <div class="divider" style="margin-top: 20px;"></div>
      <div class="text-center bold" style="font-size: 11px;">
        Obrigado pela preferência!
      </div>
      <div style="height: 15mm;"></div>
    </body>
    </html>
  `;

  enviarIframePrint(htmlContent);
};
