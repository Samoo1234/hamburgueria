/**
 * Utilitário seguro para formatação e impressão de cupons térmicos (80mm)
 * Todas as strings dinâmicas passam por escapeHtml() para eliminar DOM XSS.
 */

const escapeHtml = (value) => {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

const toMoney = (value) => {
  const num = parseFloat(value);
  return Number.isFinite(num) ? num.toFixed(2) : '0.00';
};

const formatarData = (dataString) => {
  if (!dataString) return 'N/A';
  const data = new Date(dataString);
  if (Number.isNaN(data.getTime())) return 'N/A';
  return data.toLocaleString('pt-BR');
};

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

  const cleanup = () => {
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  };

  iframe.contentWindow.onafterprint = cleanup;

  setTimeout(() => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } finally {
      setTimeout(cleanup, 5000);
    }
  }, 300);
};

export const imprimirCupomCozinha = (pedido) => {
  if (!pedido) return;

  const dataCriacao = formatarData(pedido.created_at || pedido.tempos?.criacao);
  const tipoPedido = pedido.tipo === 'online' ? 'DELIVERY' : `MESA ${escapeHtml(pedido.mesa?.numero || 'N/A')}`;
  const itens = Array.isArray(pedido.itens) ? pedido.itens : [];

  const itensHtml = itens.map((item) => {
    const adicionais = Array.isArray(item.adicionais) ? item.adicionais : [];
    const adicionaisText = adicionais.length > 0
      ? `<div style="font-size: 11px; padding-left: 15px; margin-top: 2px;">
           ${adicionais.map((ad) => `+ ${escapeHtml(ad.nome)}`).join('<br/>')}
         </div>`
      : '';

    const obsText = item.observacoes
      ? `<div style="font-size: 11px; font-weight: bold; background-color: #eee; border: 1px solid #ccc; padding: 2px 5px; margin-top: 3px; display: inline-block;">
           OBS: ${escapeHtml(String(item.observacoes).toUpperCase())}
         </div>`
      : '';

    return `
      <div style="margin-bottom: 8px; border-bottom: 1px dashed #000; padding-bottom: 8px;">
        <div style="display: flex; font-size: 14px; font-weight: bold;">
          <span style="margin-right: 10px; font-size: 16px;">[ ${escapeHtml(item.quantidade || 1)}x ]</span>
          <span>${escapeHtml(item.produto?.nome || 'Item')}</span>
        </div>
        ${adicionaisText}
        ${obsText}
      </div>
    `;
  }).join('');

  const clienteNome = typeof pedido.cliente === 'string' ? pedido.cliente : pedido.cliente?.nome;

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Cozinha - Pedido #${escapeHtml(pedido.codigo)}</title>
      <style>
        @page { margin: 0; }
        body { font-family: 'Courier New', Courier, monospace; width: 80mm; margin: 0; padding: 4mm 5mm; box-sizing: border-box; color: #000; background-color: #fff; font-size: 12px; line-height: 1.3; }
        .text-center { text-align: center; }
        .bold { font-weight: bold; }
        .header { border-bottom: 2px solid #000; padding-bottom: 5px; margin-bottom: 10px; }
        .title { font-size: 16px; margin: 5px 0; letter-spacing: 1px; }
        .destaque { font-size: 20px; border: 2px solid #000; padding: 6px; margin: 8px 0; }
        .info-table { width: 100%; margin-bottom: 8px; font-size: 11px; }
        .info-table td { padding: 2px 0; }
        .divider { border-top: 1px dashed #000; margin: 10px 0; }
        .obs-geral { border: 1px solid #000; padding: 6px; margin-top: 10px; background-color: #fff; }
      </style>
    </head>
    <body>
      <div class="header text-center">
        <div class="bold">*** BRASA GOURMET ***</div>
        <div class="bold title">CUPOM DE COZINHA</div>
      </div>

      <div class="text-center bold destaque">${tipoPedido}</div>

      <table class="info-table">
        <tr><td class="bold" style="width: 35%;">CÓDIGO:</td><td>#${escapeHtml(pedido.codigo)}</td></tr>
        <tr><td class="bold">DATA/HORA:</td><td>${escapeHtml(dataCriacao)}</td></tr>
        ${pedido.garcom?.nome ? `<tr><td class="bold">GARÇOM:</td><td>${escapeHtml(pedido.garcom.nome)}</td></tr>` : ''}
        ${clienteNome ? `<tr><td class="bold">CLIENTE:</td><td>${escapeHtml(clienteNome)}</td></tr>` : ''}
      </table>

      <div class="divider"></div>
      <div class="bold text-center" style="font-size: 13px; margin-bottom: 8px; letter-spacing: 2px;">ITENS DO PEDIDO</div>
      <div class="divider"></div>

      <div class="itens-container">${itensHtml}</div>

      ${pedido.observacoes ? `
        <div class="obs-geral">
          <div class="bold">OBS. DO PEDIDO:</div>
          <div style="font-size: 12px; margin-top: 3px;">${escapeHtml(pedido.observacoes)}</div>
        </div>
      ` : ''}

      <div class="divider" style="margin-top: 20px;"></div>
      <div class="text-center" style="font-size: 9px; color: #333;">Impresso em: ${escapeHtml(new Date().toLocaleString('pt-BR'))}</div>
      <div style="height: 15mm;"></div>
    </body>
    </html>
  `;

  enviarIframePrint(htmlContent);
};

export const imprimirContaMesa = (mesa, pedidos, pagamentos = []) => {
  if (!mesa || !Array.isArray(pedidos) || pedidos.length === 0) return;

  const dataImpressao = new Date().toLocaleString('pt-BR');
  const tempoInicio = mesa.tempo_ocupacao_inicio || mesa.tempoOcupacao?.inicio;
  const tempoOcupacaoText = formatarData(tempoInicio);

  const itensAgrupados = [];
  let subtotal = 0;

  pedidos.filter((p) => p.status !== 'cancelado').forEach((pedido) => {
    const itens = Array.isArray(pedido.itens) ? pedido.itens : [];
    itens.forEach((item) => {
      const precoUnit = parseFloat(item.preco_unitario ?? item.precoUnitario ?? 0) || 0;
      const qtd = parseInt(item.quantidade, 10) || 1;
      const adicionais = Array.isArray(item.adicionais) ? item.adicionais : [];
      const precoAdicionais = adicionais.reduce((sum, ad) => sum + (parseFloat(ad.preco) || 0), 0);
      const precoTotalUnit = precoUnit + precoAdicionais;
      const valorItemTotal = precoTotalUnit * qtd;

      const prodId = item.produto?.id || item.produto_id || item.produto?._id || 'item';
      const adsKey = adicionais.map((a) => `${a.nome}:${toMoney(a.preco)}`).sort().join('|');
      const key = `${prodId}-${precoTotalUnit.toFixed(2)}-${adsKey}`;

      const existente = itensAgrupados.find((x) => x.key === key);
      if (existente) {
        existente.quantidade += qtd;
        existente.valorTotal += valorItemTotal;
      } else {
        itensAgrupados.push({
          key,
          produto: item.produto,
          quantidade: qtd,
          precoUnitario: precoTotalUnit,
          adicionais,
          valorTotal: valorItemTotal
        });
      }
      subtotal += valorItemTotal;
    });
  });

  const itensHtml = itensAgrupados.map((item) => {
    const adicionaisText = item.adicionais.length > 0
      ? `<div style="font-size: 10px; color: #444; padding-left: 15px;">
           ${item.adicionais.map((ad) => `+ ${escapeHtml(ad.nome)} (R$ ${toMoney(ad.preco)})`).join('<br/>')}
         </div>`
      : '';

    return `
      <div style="margin-bottom: 6px; font-size: 11px;">
        <div style="display: flex; justify-content: space-between;">
          <span style="font-weight: bold;">${escapeHtml(item.quantidade)}x ${escapeHtml(item.produto?.nome || 'Item')}</span>
          <span style="font-family: monospace;">R$ ${toMoney(item.valorTotal)}</span>
        </div>
        <div style="font-size: 10px; color: #555; padding-left: 15px;">Valor unit.: R$ ${toMoney(item.precoUnitario)}</div>
        ${adicionaisText}
      </div>
    `;
  }).join('');

  const listaPagamentos = Array.isArray(pagamentos) ? pagamentos : [];
  let pagamentosHtml = '';
  if (listaPagamentos.length > 0) {
    pagamentosHtml = `
      <div class="divider"></div>
      <div class="bold" style="font-size: 12px; margin-bottom: 5px;">PAGAMENTOS</div>
      ${listaPagamentos.map((p) => `
        <div style="display: flex; justify-content: space-between; font-size: 11px;">
          <span>${escapeHtml(p.nomeFormaPagamento || p.formaPagamento || 'Forma Pag.')}</span>
          <span style="font-family: monospace;">R$ ${toMoney(p.valor)}</span>
        </div>
      `).join('')}
    `;
  }

  const valorPagoTotal = listaPagamentos.reduce((soma, p) => soma + (parseFloat(p.valor) || 0), 0);
  const valorRestante = Math.max(0, subtotal - valorPagoTotal);

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Conta Mesa ${escapeHtml(mesa.numero)}</title>
      <style>
        @page { margin: 0; }
        body { font-family: 'Courier New', Courier, monospace; width: 80mm; margin: 0; padding: 4mm 5mm; box-sizing: border-box; color: #000; background-color: #fff; font-size: 12px; line-height: 1.3; }
        .text-center { text-align: center; }
        .bold { font-weight: bold; }
        .header { border-bottom: 2px solid #000; padding-bottom: 5px; margin-bottom: 10px; }
        .title { font-size: 15px; margin: 5px 0; letter-spacing: 1px; }
        .mesa-destaque { font-size: 18px; padding: 4px; margin: 6px 0; border: 1px solid #000; }
        .info-table { width: 100%; margin-bottom: 8px; font-size: 11px; }
        .info-table td { padding: 2px 0; }
        .divider { border-top: 1px dashed #000; margin: 8px 0; }
        .totais-table { width: 100%; margin-top: 8px; font-size: 12px; }
        .totais-table td { padding: 2px 0; }
        .total-geral { font-size: 14px; font-weight: bold; border-top: 1px double #000; border-bottom: 1px double #000; padding: 4px 0; }
      </style>
    </head>
    <body>
      <div class="header text-center">
        <div class="bold">*** BRASA GOURMET ***</div>
        <div class="bold title">EXTRATO DE CONTA</div>
        <div class="bold mesa-destaque">MESA ${escapeHtml(mesa.numero)}</div>
      </div>

      <table class="info-table">
        <tr><td class="bold" style="width: 35%;">ABERTURA:</td><td>${escapeHtml(tempoOcupacaoText)}</td></tr>
        <tr><td class="bold">IMPRESSÃO:</td><td>${escapeHtml(dataImpressao)}</td></tr>
        ${mesa.garcom?.nome ? `<tr><td class="bold">GARÇOM:</td><td>${escapeHtml(mesa.garcom.nome)}</td></tr>` : ''}
      </table>

      <div class="divider"></div>
      <div class="bold text-center" style="font-size: 12px; margin-bottom: 5px;">CONSUMO DETALHADO</div>
      <div class="divider"></div>

      <div class="itens-container">${itensHtml}</div>
      <div class="divider"></div>

      <table class="totais-table">
        <tr>
          <td>SUBTOTAL CONSUMO</td>
          <td style="text-align: right; font-family: monospace; font-weight: bold;">R$ ${toMoney(subtotal)}</td>
        </tr>
        <tr class="total-geral">
          <td>TOTAL DA CONTA</td>
          <td style="text-align: right; font-family: monospace; font-weight: bold;">R$ ${toMoney(subtotal)}</td>
        </tr>
      </table>

      ${pagamentosHtml}

      ${listaPagamentos.length > 0 ? `
        <table class="totais-table" style="margin-top: 6px;">
          <tr>
            <td>TOTAL PAGO</td>
            <td style="text-align: right; font-family: monospace; font-weight: bold;">R$ ${toMoney(valorPagoTotal)}</td>
          </tr>
          ${valorRestante > 0.01 ? `
          <tr>
            <td style="font-weight: bold; color: red;">SALDO RESTANTE</td>
            <td style="text-align: right; font-family: monospace; font-weight: bold; color: red;">R$ ${toMoney(valorRestante)}</td>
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
      <div class="text-center bold" style="font-size: 11px;">Obrigado pela preferência!</div>
      <div style="height: 15mm;"></div>
    </body>
    </html>
  `;

  enviarIframePrint(htmlContent);
};

export const imprimirContaPedido = (pedido) => {
  if (!pedido) return;

  const dataImpressao = new Date().toLocaleString('pt-BR');
  const dataPedido = formatarData(pedido.created_at || pedido.tempos?.criacao);
  const tipoPedido = pedido.tipo === 'online' ? 'DELIVERY' : `MESA ${escapeHtml(pedido.mesa?.numero || 'N/A')}`;
  const itens = Array.isArray(pedido.itens) ? pedido.itens : [];

  let subtotal = 0;

  const itensHtml = itens.map((item) => {
    const precoUnit = parseFloat(item.preco_unitario ?? item.precoUnitario ?? 0) || 0;
    const qtd = parseInt(item.quantidade, 10) || 1;
    const adicionais = Array.isArray(item.adicionais) ? item.adicionais : [];
    const precoAdicionais = adicionais.reduce((sum, ad) => sum + (parseFloat(ad.preco) || 0), 0);
    const precoTotalUnit = precoUnit + precoAdicionais;
    const valorItemTotal = precoTotalUnit * qtd;
    subtotal += valorItemTotal;

    const adicionaisText = adicionais.length > 0
      ? `<div style="font-size: 10px; color: #444; padding-left: 15px;">
           ${adicionais.map((ad) => `+ ${escapeHtml(ad.nome)} (R$ ${toMoney(ad.preco)})`).join('<br/>')}
         </div>`
      : '';

    const obsText = item.observacoes
      ? `<div style="font-size: 10px; font-style: italic; color: #c00; padding-left: 15px;">Obs: ${escapeHtml(item.observacoes)}</div>`
      : '';

    return `
      <div style="margin-bottom: 6px; font-size: 11px;">
        <div style="display: flex; justify-content: space-between;">
          <span style="font-weight: bold;">${escapeHtml(qtd)}x ${escapeHtml(item.produto?.nome || 'Item')}</span>
          <span style="font-family: monospace;">R$ ${toMoney(valorItemTotal)}</span>
        </div>
        <div style="font-size: 10px; color: #555; padding-left: 15px;">Valor unit.: R$ ${toMoney(precoTotalUnit)}</div>
        ${adicionaisText}
        ${obsText}
      </div>
    `;
  }).join('');

  const formaMap = {
    dinheiro: 'Dinheiro',
    cartao_credito: 'Cartão de Crédito',
    cartao_debito: 'Cartão de Débito',
    pix: 'PIX',
    vale_refeicao: 'Vale Refeição',
    pendente: 'Pendente'
  };
  const formaRaw = pedido.forma_pagamento || pedido.formaPagamento;
  const formaPagamentoText = formaMap[formaRaw] || formaRaw || 'Pendente';
  const clienteNome = typeof pedido.cliente === 'string' ? pedido.cliente : pedido.cliente?.nome;
  const endereco = pedido.cliente?.endereco;

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Pedido #${escapeHtml(pedido.codigo)}</title>
      <style>
        @page { margin: 0; }
        body { font-family: 'Courier New', Courier, monospace; width: 80mm; margin: 0; padding: 4mm 5mm; box-sizing: border-box; color: #000; background-color: #fff; font-size: 12px; line-height: 1.3; }
        .text-center { text-align: center; }
        .bold { font-weight: bold; }
        .header { border-bottom: 2px solid #000; padding-bottom: 5px; margin-bottom: 10px; }
        .title { font-size: 15px; margin: 5px 0; letter-spacing: 1px; }
        .destaque { font-size: 18px; padding: 4px; margin: 6px 0; border: 1px solid #000; }
        .info-table { width: 100%; margin-bottom: 8px; font-size: 11px; }
        .info-table td { padding: 2px 0; }
        .divider { border-top: 1px dashed #000; margin: 8px 0; }
        .totais-table { width: 100%; margin-top: 8px; font-size: 12px; }
        .totais-table td { padding: 2px 0; }
        .total-geral { font-size: 14px; font-weight: bold; border-top: 1px double #000; border-bottom: 1px double #000; padding: 4px 0; }
      </style>
    </head>
    <body>
      <div class="header text-center">
        <div class="bold">*** BRASA GOURMET ***</div>
        <div class="bold title">CUPOM DE PEDIDO</div>
        <div class="bold destaque">${tipoPedido}</div>
      </div>

      <table class="info-table">
        <tr><td class="bold" style="width: 35%;">PEDIDO:</td><td>#${escapeHtml(pedido.codigo)}</td></tr>
        <tr><td class="bold">DATA PEDIDO:</td><td>${escapeHtml(dataPedido)}</td></tr>
        <tr><td class="bold">IMPRESSÃO:</td><td>${escapeHtml(dataImpressao)}</td></tr>
        ${pedido.garcom?.nome ? `<tr><td class="bold">GARÇOM:</td><td>${escapeHtml(pedido.garcom.nome)}</td></tr>` : ''}
        ${clienteNome ? `<tr><td class="bold">CLIENTE:</td><td>${escapeHtml(clienteNome)}</td></tr>` : ''}
        ${pedido.cliente?.telefone ? `<tr><td class="bold">TELEFONE:</td><td>${escapeHtml(pedido.cliente.telefone)}</td></tr>` : ''}
        ${endereco?.rua ? `
        <tr>
          <td class="bold" valign="top">ENDEREÇO:</td>
          <td>
            ${escapeHtml(endereco.rua)}${endereco.numero ? `, ${escapeHtml(endereco.numero)}` : ''}<br/>
            ${escapeHtml([endereco.bairro, endereco.cidade].filter(Boolean).join(' - '))}
            ${endereco.complemento ? `<br/>Obs: ${escapeHtml(endereco.complemento)}` : ''}
          </td>
        </tr>` : ''}
      </table>

      <div class="divider"></div>
      <div class="bold text-center" style="font-size: 12px; margin-bottom: 5px;">CONSUMO</div>
      <div class="divider"></div>

      <div class="itens-container">${itensHtml}</div>
      <div class="divider"></div>

      <table class="totais-table">
        <tr>
          <td>SUBTOTAL</td>
          <td style="text-align: right; font-family: monospace; font-weight: bold;">R$ ${toMoney(subtotal)}</td>
        </tr>
        <tr class="total-geral">
          <td>TOTAL GERAL</td>
          <td style="text-align: right; font-family: monospace; font-weight: bold;">R$ ${toMoney(subtotal || pedido.valor_total)}</td>
        </tr>
        <tr>
          <td>FORMA PAGTO.</td>
          <td style="text-align: right; font-weight: bold;">${escapeHtml(formaPagamentoText)}</td>
        </tr>
      </table>

      ${pedido.observacoes ? `
        <div style="border: 1px dashed #000; padding: 6px; margin-top: 10px; font-size: 11px;">
          <div class="bold">OBS. DO PEDIDO:</div>
          <div style="margin-top: 3px;">${escapeHtml(pedido.observacoes)}</div>
        </div>
      ` : ''}

      <div class="divider" style="margin-top: 20px;"></div>
      <div class="text-center bold" style="font-size: 11px;">Obrigado pela preferência!</div>
      <div style="height: 15mm;"></div>
    </body>
    </html>
  `;

  enviarIframePrint(htmlContent);
};
