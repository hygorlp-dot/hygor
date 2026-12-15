export const SUPPLIER_CATEGORIES = Object.freeze([
  { v: "casa_construcao", l: "Casa de construção" }, { v: "cimento", l: "Cimento e argamassas" },
  { v: "areia_brita", l: "Areia, brita e aterro" }, { v: "concreto", l: "Concreto usinado" },
  { v: "aco", l: "Aço e vergalhões" }, { v: "metais", l: "Metais" }, { v: "madeira", l: "Madeira" },
  { v: "porcelanato", l: "Porcelanato e cerâmica" }, { v: "pedras", l: "Pedras, mármore e granito" },
  { v: "eletrico", l: "Material elétrico" }, { v: "hidraulico", l: "Material hidráulico" },
  { v: "louca_metal", l: "Louças e metais sanitários" }, { v: "tintas", l: "Tintas e vernizes" },
  { v: "gesso", l: "Gesso e drywall" }, { v: "esquadrias", l: "Esquadrias e vidros" }, { v: "cobertura", l: "Telhas e cobertura" },
  { v: "impermeabilizante", l: "Impermeabilizantes" }, { v: "ferragens", l: "Ferragens e fixação" },
  { v: "ferramentas", l: "Ferramentas" }, { v: "epi", l: "EPI e segurança" },
  { v: "locacao", l: "Locação de equipamentos" }, { v: "outros", l: "Outros" },
]);


// O insumo é classificado por uso na obra (CATS_MATERIAL: estrutural, alvenaria...) e o
// fornecedor pelo que vende (ramos acima). São listas diferentes; esta tabela diz quais
// ramos atendem cada categoria de insumo, para a sugestão "quem fornece este material".
// É só critério de sugestão: não restringe de quem se pode comprar.
const SUPPLIER_CATEGORIES_BY_MATERIAL = Object.freeze({
  estrutural: ["cimento", "areia_brita", "concreto", "aco", "madeira"],
  alvenaria: ["cimento", "areia_brita"],
  eletrico: ["eletrico"],
  hidraulico: ["hidraulico", "louca_metal"],
  acabamento: ["porcelanato", "pedras", "tintas", "gesso", "louca_metal"],
  cobertura: ["cobertura", "impermeabilizante", "madeira"],
  esquadria: ["esquadrias", "metais", "ferragens"],
  ferramenta: ["ferramentas", "epi"],
  outros: ["outros"],
});
// Casa de construção vende de tudo, menos o que é serviço (locação).
const GENERAL_SUPPLIER_CATEGORY = "casa_construcao";

/** Ramos de fornecedor que atendem uma categoria de insumo. */
export const supplierCategoriesForMaterial = materialCategory =>
  SUPPLIER_CATEGORIES_BY_MATERIAL[materialCategory] ? [...SUPPLIER_CATEGORIES_BY_MATERIAL[materialCategory], GENERAL_SUPPLIER_CATEGORY] : [];
