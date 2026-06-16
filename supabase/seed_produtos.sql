-- =============================================
-- SEED DE PRODUTOS GOURMET
-- =============================================

-- Inserir os produtos gourmet na tabela
INSERT INTO public.produtos (id, nome, descricao, preco, categoria, imagem, ingredientes, disponivel, destaque)
VALUES 
  (uuid_generate_v4(), 'Smash Burger Duplo', 'Dois suculentos blends smash de 90g grelhados, queijo cheddar duplo derretido, cebola caramelizada artesanal e molho especial da casa no pão brioche.', 26.00, 'hamburger', '/images/smash_burger_duplo.png', ARRAY['Blend Bovino', 'Queijo Cheddar', 'Cebola Caramelizada', 'Molho Especial', 'Pão Brioche'], true, true),
  (uuid_generate_v4(), 'Bacon Supreme', 'Blend bovino grelhado de 150g, generosas tiras de bacon crocante premium, queijo prato derretido, picles artesanal, alface, tomate e maionese defumada no pão australiano.', 29.00, 'hamburger', '/images/bacon_supreme.png', ARRAY['Blend Bovino', 'Bacon', 'Queijo Prato', 'Picles', 'Alface', 'Tomate', 'Maionese Defumada', 'Pão Australiano'], true, true),
  (uuid_generate_v4(), 'Monster Cheese Burger', 'Blend bovino alto de 200g, queijo cheddar cremoso e uma sensacional rodela de queijo provolone empanada e super crocante, com maionese de alho no pão brioche.', 34.00, 'hamburger', '/images/monster_cheese.png', ARRAY['Blend Bovino', 'Queijo Cheddar', 'Provolone Empanado', 'Maionese de Alho', 'Pão Brioche'], true, false),
  (uuid_generate_v4(), 'Batata Frita Crinkle', 'Batatas fritas de corte ondulado crinkle super douradas e crocantes, temperadas com páprica defumada especial e alecrim fresco.', 14.00, 'acompanhamento', '/images/batata_crinkle.png', ARRAY['Batata', 'Páprica Defumada', 'Alecrim', 'Sal'], true, false),
  (uuid_generate_v4(), 'Anéis de Cebola Crocantes', 'Anéis de cebola gigantes selecionados, empanados em farinha panko crocante, fritos no ponto perfeito, acompanhados de molho barbecue.', 16.00, 'acompanhamento', '/images/aneis_cebola.png', ARRAY['Cebola', 'Empanamento Panko', 'Molho Barbecue'], true, false),
  (uuid_generate_v4(), 'Soda Italiana de Frutas Vermelhas', 'Bebida gaseificada extremamente refrescante elaborada com xarope artesanal de morango, amora e framboesa, água com gás e gelo.', 12.00, 'bebida', '/images/soda_frutas_vermelhas.png', ARRAY['Água com Gás', 'Xarope de Morango', 'Xarope de Amora', 'Xarope de Framboesa', 'Gelo', 'Hortelã'], true, false),
  (uuid_generate_v4(), 'Milkshake de Ninho com Nutella', 'Milkshake premium batido com leite Ninho integral bem cremoso, borda e interior do copo repletos de Nutella pura e cobertura de chantilly.', 18.00, 'bebida', '/images/milkshake_nutella.png', ARRAY['Sorvete de Creme', 'Leite Ninho', 'Nutella', 'Chantilly'], true, true),
  (uuid_generate_v4(), 'Brownie com Sorvete', 'Brownie caseiro morno de chocolate belga meio amargo e nozes, servido com uma bola generosa de sorvete de creme e calda quente de chocolate.', 19.00, 'sobremesa', '/images/brownie_sorvete.png', ARRAY['Brownie de Chocolate', 'Nozes', 'Sorvete de Creme', 'Calda de Chocolate'], true, false),
  (uuid_generate_v4(), 'Combo Smash Completo', 'O combo campeão de vendas! 1 Smash Burger Duplo + 1 Batata Frita Crinkle Individual + 1 Soda Lata 350ml à sua escolha.', 42.00, 'combo', '/images/combo_smash.png', ARRAY['Smash Burger Duplo', 'Batata Frita Crinkle', 'Refrigerante Lata'], true, true)
ON CONFLICT DO NOTHING;
