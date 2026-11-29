-- ============================================================================
-- MIGRATION P0 - AUDITORIA DE SEGURANÇA E INTEGRIDADE FINANCEIRA
-- Execute este script no SQL Editor do projeto Supabase oficial.
-- É seguro executar múltiplas vezes (idempotente).
-- ============================================================================

-- 1. REMOVER POLÍTICAS RLS ABERTAS (CRÍTICO - EXPUNHA DADOS À ROLE ANON)
-- Nota: O backend usa SUPABASE_SERVICE_KEY (service_role), que já ignora RLS nativamente.
DROP POLICY IF EXISTS "Permitir todas operações via service role" ON public.usuarios;
DROP POLICY IF EXISTS "Permitir todas operações via service role" ON public.categorias_financeiras;
DROP POLICY IF EXISTS "Permitir todas operações via service role" ON public.formas_pagamento;
DROP POLICY IF EXISTS "Permitir todas operações via service role" ON public.caixa;
DROP POLICY IF EXISTS "Permitir todas operações via service role" ON public.movimentacoes_caixa;
DROP POLICY IF EXISTS "Permitir todas operações via service role" ON public.contas_pagar;
DROP POLICY IF EXISTS "Permitir todas operações via service role" ON public.contas_receber;

-- Garantir RLS ativado (deny-by-default para anon/authenticated sem policy)
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categorias_financeiras ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.formas_pagamento ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.caixa ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movimentacoes_caixa ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contas_pagar ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contas_receber ENABLE ROW LEVEL SECURITY;

-- 2. ADICIONAR STATUS 'pago' EM PEDIDOS PARA EVITAR RECOBRANÇA DE PEDIDOS HISTÓRICOS
DO $$
DECLARE
  v_constraint TEXT;
BEGIN
  SELECT conname INTO v_constraint
  FROM pg_constraint
  WHERE conrelid = 'public.pedidos'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) ILIKE '%status%';

  IF v_constraint IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.pedidos DROP CONSTRAINT %I', v_constraint);
  END IF;
END $$;

ALTER TABLE public.pedidos
  ADD CONSTRAINT pedidos_status_check
  CHECK (status IN ('pendente', 'em_preparo', 'pronto', 'entregue', 'pago', 'cancelado'));

-- 3. CORRIGIR TRIGGER update_pedido_valor_total (SUPORTA DELETE + SOMA ADICIONAIS)
CREATE OR REPLACE FUNCTION public.update_pedido_valor_total()
RETURNS TRIGGER AS $$
DECLARE
  v_pedido_id UUID;
BEGIN
  v_pedido_id := COALESCE(NEW.pedido_id, OLD.pedido_id);

  UPDATE public.pedidos
  SET valor_total = COALESCE((
    SELECT SUM(
      ip.quantidade * (
        ip.preco_unitario + COALESCE((
          SELECT SUM(COALESCE((ad->>'preco')::NUMERIC, 0))
          FROM jsonb_array_elements(COALESCE(ip.adicionais, '[]'::jsonb)) AS ad
        ), 0)
      )
    )
    FROM public.itens_pedido ip
    WHERE ip.pedido_id = v_pedido_id
  ), 0)
  WHERE id = v_pedido_id;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_pedido_valor_after_item_change ON public.itens_pedido;
CREATE TRIGGER update_pedido_valor_after_item_change
AFTER INSERT OR UPDATE OR DELETE ON public.itens_pedido
FOR EACH ROW
EXECUTE FUNCTION public.update_pedido_valor_total();

-- 4. CORRIGIR TRIGGER update_caixa_valor_sistema (SUPORTA DELETE)
CREATE OR REPLACE FUNCTION public.update_caixa_valor_sistema()
RETURNS TRIGGER AS $$
DECLARE
  v_caixa_id UUID;
BEGIN
  v_caixa_id := COALESCE(NEW.caixa_id, OLD.caixa_id);

  UPDATE public.caixa
  SET valor_sistema = valor_abertura + COALESCE((
    SELECT SUM(
      CASE
        WHEN tipo IN ('entrada', 'reforco') THEN valor
        WHEN tipo IN ('saida', 'sangria') THEN -valor
        ELSE 0
      END
    )
    FROM public.movimentacoes_caixa
    WHERE caixa_id = v_caixa_id
  ), 0)
  WHERE id = v_caixa_id;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_caixa_after_movimentacao ON public.movimentacoes_caixa;
CREATE TRIGGER update_caixa_after_movimentacao
AFTER INSERT OR UPDATE OR DELETE ON public.movimentacoes_caixa
FOR EACH ROW
EXECUTE FUNCTION public.update_caixa_valor_sistema();

-- 5. CORRIGIR TRIGGER generate_pedido_codigo (ELIMINAR RACE CONDITION COM SEQUENCE)
CREATE SEQUENCE IF NOT EXISTS public.pedido_codigo_seq START 1;

CREATE OR REPLACE FUNCTION public.generate_pedido_codigo()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.codigo IS NULL OR NEW.codigo = '' THEN
    NEW.codigo := 'PED-' || to_char(NOW() AT TIME ZONE 'America/Sao_Paulo', 'YYYYMMDD') || '-' || lpad(nextval('public.pedido_codigo_seq')::TEXT, 4, '0');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS generate_pedido_codigo_before_insert ON public.pedidos;
CREATE TRIGGER generate_pedido_codigo_before_insert
BEFORE INSERT ON public.pedidos
FOR EACH ROW
EXECUTE FUNCTION public.generate_pedido_codigo();
