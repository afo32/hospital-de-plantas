import { currentLang } from '@hdp/shared';
import type { PlantCategory } from '@hdp/shared';

/**
 * Plantas populares por categoría, para que los botones de "Añadir planta" muestren
 * resultados al instante y la búsqueda por nombre común en español funcione sin red.
 * Añade aquí las que quieras: nombre científico (sin autor) + nombre común más usado en España.
 */
export type CatalogEntry = { scientificName: string; commonName: string; commonNameEn: string };

export const SPECIES_CATALOG: Record<PlantCategory, CatalogEntry[]> = {
  ferns: [
    { scientificName: 'Nephrolepis exaltata', commonName: 'Helecho de Boston', commonNameEn: 'Boston fern' },
    { scientificName: 'Asplenium nidus', commonName: 'Helecho nido de ave', commonNameEn: 'Bird\'s nest fern' },
    { scientificName: 'Adiantum raddianum', commonName: 'Culantrillo', commonNameEn: 'Maidenhair fern' },
    { scientificName: 'Platycerium bifurcatum', commonName: 'Cuerno de alce', commonNameEn: 'Staghorn fern' },
    { scientificName: 'Davallia canariensis', commonName: 'Pata de liebre', commonNameEn: 'Hare\'s-foot fern' },
    { scientificName: 'Pteris cretica', commonName: 'Helecho de Creta', commonNameEn: 'Cretan brake fern' },
    { scientificName: 'Polypodium vulgare', commonName: 'Polipodio', commonNameEn: 'Common polypody' },
    { scientificName: 'Blechnum gibbum', commonName: 'Helecho palmera', commonNameEn: 'Silver lady fern' },
  ],
  cacti: [
    { scientificName: 'Echinocactus grusonii', commonName: 'Asiento de suegra', commonNameEn: 'Golden barrel cactus' },
    { scientificName: 'Opuntia ficus-indica', commonName: 'Chumbera', commonNameEn: 'Prickly pear' },
    { scientificName: 'Schlumbergera truncata', commonName: 'Cactus de Navidad', commonNameEn: 'Christmas cactus' },
    { scientificName: 'Mammillaria elongata', commonName: 'Mamilaria dedos de dama', commonNameEn: 'Ladyfinger cactus' },
    { scientificName: 'Cereus peruvianus', commonName: 'Cactus candelabro', commonNameEn: 'Peruvian apple cactus' },
    { scientificName: 'Gymnocalycium mihanovichii', commonName: 'Cactus luna', commonNameEn: 'Moon cactus' },
    { scientificName: 'Astrophytum myriostigma', commonName: 'Mitra de obispo', commonNameEn: 'Bishop\'s cap cactus' },
    { scientificName: 'Rhipsalis baccifera', commonName: 'Cactus muérdago', commonNameEn: 'Mistletoe cactus' },
  ],
  succulents: [
    { scientificName: 'Aloe vera', commonName: 'Aloe vera', commonNameEn: 'Aloe vera' },
    { scientificName: 'Crassula ovata', commonName: 'Árbol de jade', commonNameEn: 'Jade plant' },
    { scientificName: 'Echeveria elegans', commonName: 'Echeveria', commonNameEn: 'Mexican snowball' },
    { scientificName: 'Haworthiopsis attenuata', commonName: 'Haworthia cebra', commonNameEn: 'Zebra haworthia' },
    { scientificName: 'Sedum morganianum', commonName: 'Cola de burro', commonNameEn: 'Burro\'s tail' },
    { scientificName: 'Kalanchoe blossfeldiana', commonName: 'Kalanchoe', commonNameEn: 'Flaming Katy' },
    { scientificName: 'Dracaena trifasciata', commonName: 'Sansevieria, lengua de suegra', commonNameEn: 'Snake plant' },
    { scientificName: 'Senecio rowleyanus', commonName: 'Rosario', commonNameEn: 'String of pearls' },
    { scientificName: 'Zamioculcas zamiifolia', commonName: 'Zamioculca', commonNameEn: 'ZZ plant' },
  ],
  aroids: [
    { scientificName: 'Monstera deliciosa', commonName: 'Costilla de Adán', commonNameEn: 'Swiss cheese plant' },
    { scientificName: 'Epipremnum aureum', commonName: 'Potos', commonNameEn: 'Golden pothos' },
    { scientificName: 'Philodendron hederaceum', commonName: 'Filodendro corazón', commonNameEn: 'Heartleaf philodendron' },
    { scientificName: 'Spathiphyllum wallisii', commonName: 'Espatifilo, cuna de Moisés', commonNameEn: 'Peace lily' },
    { scientificName: 'Anthurium andraeanum', commonName: 'Anturio', commonNameEn: 'Flamingo flower' },
    { scientificName: 'Alocasia amazonica', commonName: 'Alocasia', commonNameEn: 'Elephant ear' },
    { scientificName: 'Aglaonema commutatum', commonName: 'Aglaonema', commonNameEn: 'Chinese evergreen' },
    { scientificName: 'Syngonium podophyllum', commonName: 'Singonio', commonNameEn: 'Arrowhead plant' },
    { scientificName: 'Dieffenbachia seguine', commonName: 'Difenbaquia', commonNameEn: 'Dumb cane' },
    { scientificName: 'Zantedeschia aethiopica', commonName: 'Cala', commonNameEn: 'Calla lily' },
  ],
  palms: [
    { scientificName: 'Dypsis lutescens', commonName: 'Palmera areca', commonNameEn: 'Areca palm' },
    { scientificName: 'Chamaedorea elegans', commonName: 'Palmera de salón', commonNameEn: 'Parlour palm' },
    { scientificName: 'Howea forsteriana', commonName: 'Kentia', commonNameEn: 'Kentia palm' },
    { scientificName: 'Rhapis excelsa', commonName: 'Palmera bambú', commonNameEn: 'Lady palm' },
    { scientificName: 'Phoenix canariensis', commonName: 'Palmera canaria', commonNameEn: 'Canary Island date palm' },
    { scientificName: 'Chamaerops humilis', commonName: 'Palmito', commonNameEn: 'European fan palm' },
    { scientificName: 'Trachycarpus fortunei', commonName: 'Palmera de Fortune', commonNameEn: 'Chinese windmill palm' },
    { scientificName: 'Cycas revoluta', commonName: 'Cica', commonNameEn: 'Sago palm' },
  ],
  orchids: [
    { scientificName: 'Phalaenopsis amabilis', commonName: 'Orquídea mariposa', commonNameEn: 'Moth orchid' },
    { scientificName: 'Dendrobium nobile', commonName: 'Dendrobium', commonNameEn: 'Noble dendrobium' },
    { scientificName: 'Cattleya labiata', commonName: 'Cattleya', commonNameEn: 'Cattleya orchid' },
    { scientificName: 'Oncidium flexuosum', commonName: 'Oncidium, bailarina', commonNameEn: 'Dancing lady orchid' },
    { scientificName: 'Cymbidium eburneum', commonName: 'Cymbidium', commonNameEn: 'Cymbidium orchid' },
    { scientificName: 'Vanilla planifolia', commonName: 'Vainilla', commonNameEn: 'Vanilla orchid' },
    { scientificName: 'Paphiopedilum insigne', commonName: 'Zapatito de Venus', commonNameEn: 'Lady\'s slipper orchid' },
  ],
  herbs: [
    { scientificName: 'Salvia rosmarinus', commonName: 'Romero', commonNameEn: 'Rosemary' },
    { scientificName: 'Ocimum basilicum', commonName: 'Albahaca', commonNameEn: 'Basil' },
    { scientificName: 'Mentha spicata', commonName: 'Hierbabuena', commonNameEn: 'Spearmint' },
    { scientificName: 'Thymus vulgaris', commonName: 'Tomillo', commonNameEn: 'Thyme' },
    { scientificName: 'Lavandula angustifolia', commonName: 'Lavanda', commonNameEn: 'Lavender' },
    { scientificName: 'Origanum vulgare', commonName: 'Orégano', commonNameEn: 'Oregano' },
    { scientificName: 'Petroselinum crispum', commonName: 'Perejil', commonNameEn: 'Parsley' },
    { scientificName: 'Coriandrum sativum', commonName: 'Cilantro', commonNameEn: 'Coriander' },
    { scientificName: 'Salvia officinalis', commonName: 'Salvia', commonNameEn: 'Sage' },
    { scientificName: 'Melissa officinalis', commonName: 'Melisa, toronjil', commonNameEn: 'Lemon balm' },
    { scientificName: 'Aloysia citrodora', commonName: 'Hierba luisa', commonNameEn: 'Lemon verbena' },
    { scientificName: 'Matricaria chamomilla', commonName: 'Manzanilla', commonNameEn: 'Chamomile' },
    { scientificName: 'Laurus nobilis', commonName: 'Laurel', commonNameEn: 'Bay laurel' },
    { scientificName: 'Allium schoenoprasum', commonName: 'Cebollino', commonNameEn: 'Chives' },
  ],
  vegetables: [
    { scientificName: 'Solanum lycopersicum', commonName: 'Tomatera', commonNameEn: 'Tomato' },
    { scientificName: 'Capsicum annuum', commonName: 'Pimiento', commonNameEn: 'Pepper' },
    { scientificName: 'Lactuca sativa', commonName: 'Lechuga', commonNameEn: 'Lettuce' },
    { scientificName: 'Cucurbita pepo', commonName: 'Calabacín', commonNameEn: 'Courgette' },
    { scientificName: 'Cucumis sativus', commonName: 'Pepino', commonNameEn: 'Cucumber' },
    { scientificName: 'Solanum melongena', commonName: 'Berenjena', commonNameEn: 'Aubergine' },
    { scientificName: 'Phaseolus vulgaris', commonName: 'Judía verde', commonNameEn: 'Green bean' },
    { scientificName: 'Spinacia oleracea', commonName: 'Espinaca', commonNameEn: 'Spinach' },
    { scientificName: 'Daucus carota', commonName: 'Zanahoria', commonNameEn: 'Carrot' },
    { scientificName: 'Allium cepa', commonName: 'Cebolla', commonNameEn: 'Onion' },
    { scientificName: 'Raphanus sativus', commonName: 'Rábano', commonNameEn: 'Radish' },
  ],
  fruit: [
    { scientificName: 'Citrus limon', commonName: 'Limonero', commonNameEn: 'Lemon tree' },
    { scientificName: 'Citrus × sinensis', commonName: 'Naranjo', commonNameEn: 'Orange tree' },
    { scientificName: 'Fragaria × ananassa', commonName: 'Fresa', commonNameEn: 'Strawberry' },
    { scientificName: 'Ficus carica', commonName: 'Higuera', commonNameEn: 'Fig tree' },
    { scientificName: 'Olea europaea', commonName: 'Olivo', commonNameEn: 'Olive tree' },
    { scientificName: 'Punica granatum', commonName: 'Granado', commonNameEn: 'Pomegranate' },
    { scientificName: 'Vaccinium corymbosum', commonName: 'Arándano', commonNameEn: 'Blueberry' },
    { scientificName: 'Prunus persica', commonName: 'Melocotonero', commonNameEn: 'Peach tree' },
    { scientificName: 'Musa acuminata', commonName: 'Platanera', commonNameEn: 'Banana plant' },
    { scientificName: 'Persea americana', commonName: 'Aguacate', commonNameEn: 'Avocado' },
  ],
  seasonal_flowers: [
    { scientificName: 'Pelargonium zonale', commonName: 'Geranio', commonNameEn: 'Geranium' },
    { scientificName: 'Petunia × atkinsiana', commonName: 'Petunia', commonNameEn: 'Petunia' },
    { scientificName: 'Tagetes erecta', commonName: 'Clavel de moro', commonNameEn: 'African marigold' },
    { scientificName: 'Viola × wittrockiana', commonName: 'Pensamiento', commonNameEn: 'Pansy' },
    { scientificName: 'Euphorbia pulcherrima', commonName: 'Flor de Pascua', commonNameEn: 'Poinsettia' },
    { scientificName: 'Cyclamen persicum', commonName: 'Ciclamen', commonNameEn: 'Cyclamen' },
    { scientificName: 'Begonia semperflorens', commonName: 'Begonia', commonNameEn: 'Wax begonia' },
    { scientificName: 'Impatiens walleriana', commonName: 'Alegría de la casa', commonNameEn: 'Busy Lizzie' },
    { scientificName: 'Dianthus caryophyllus', commonName: 'Clavel', commonNameEn: 'Carnation' },
    { scientificName: 'Chrysanthemum × morifolium', commonName: 'Crisantemo', commonNameEn: 'Chrysanthemum' },
    { scientificName: 'Rosa chinensis', commonName: 'Rosal', commonNameEn: 'China rose' },
  ],
  bonsai: [
    { scientificName: 'Ficus retusa', commonName: 'Ficus retusa (bonsái)', commonNameEn: 'Ficus retusa (bonsai)' },
    { scientificName: 'Carmona retusa', commonName: 'Carmona, árbol del té', commonNameEn: 'Fukien tea' },
    { scientificName: 'Juniperus procumbens', commonName: 'Junípero', commonNameEn: 'Japanese garden juniper' },
    { scientificName: 'Ulmus parvifolia', commonName: 'Olmo chino', commonNameEn: 'Chinese elm' },
    { scientificName: 'Acer palmatum', commonName: 'Arce japonés', commonNameEn: 'Japanese maple' },
    { scientificName: 'Serissa japonica', commonName: 'Serissa', commonNameEn: 'Snow rose' },
    { scientificName: 'Zelkova serrata', commonName: 'Zelkova', commonNameEn: 'Japanese zelkova' },
    { scientificName: 'Portulacaria afra', commonName: 'Árbol de la abundancia', commonNameEn: 'Elephant bush' },
  ],
  carnivorous: [
    { scientificName: 'Dionaea muscipula', commonName: 'Venus atrapamoscas', commonNameEn: 'Venus flytrap' },
    { scientificName: 'Sarracenia purpurea', commonName: 'Sarracenia', commonNameEn: 'Purple pitcher plant' },
    { scientificName: 'Drosera capensis', commonName: 'Drosera, rocío del sol', commonNameEn: 'Cape sundew' },
    { scientificName: 'Nepenthes alata', commonName: 'Nepenthes, planta jarra', commonNameEn: 'Tropical pitcher plant' },
    { scientificName: 'Pinguicula moranensis', commonName: 'Pinguícula', commonNameEn: 'Mexican butterwort' },
  ],
  bulbs: [
    { scientificName: 'Tulipa gesneriana', commonName: 'Tulipán', commonNameEn: 'Tulip' },
    { scientificName: 'Narcissus pseudonarcissus', commonName: 'Narciso', commonNameEn: 'Daffodil' },
    { scientificName: 'Hyacinthus orientalis', commonName: 'Jacinto', commonNameEn: 'Hyacinth' },
    { scientificName: 'Hippeastrum × hybridum', commonName: 'Amarilis', commonNameEn: 'Amaryllis' },
    { scientificName: 'Crocus sativus', commonName: 'Azafrán', commonNameEn: 'Saffron crocus' },
    { scientificName: 'Lilium candidum', commonName: 'Azucena', commonNameEn: 'Madonna lily' },
    { scientificName: 'Gladiolus × hortulanus', commonName: 'Gladiolo', commonNameEn: 'Gladiolus' },
    { scientificName: 'Dahlia pinnata', commonName: 'Dalia', commonNameEn: 'Dahlia' },
  ],
  climbers: [
    { scientificName: 'Hedera helix', commonName: 'Hiedra', commonNameEn: 'English ivy' },
    { scientificName: 'Jasminum officinale', commonName: 'Jazmín', commonNameEn: 'Common jasmine' },
    { scientificName: 'Bougainvillea spectabilis', commonName: 'Buganvilla', commonNameEn: 'Bougainvillea' },
    { scientificName: 'Wisteria sinensis', commonName: 'Glicinia', commonNameEn: 'Chinese wisteria' },
    { scientificName: 'Passiflora caerulea', commonName: 'Pasionaria', commonNameEn: 'Blue passionflower' },
    { scientificName: 'Trachelospermum jasminoides', commonName: 'Falso jazmín', commonNameEn: 'Star jasmine' },
    { scientificName: 'Ipomoea purpurea', commonName: 'Campanilla', commonNameEn: 'Morning glory' },
    { scientificName: 'Hoya carnosa', commonName: 'Flor de cera', commonNameEn: 'Wax plant' },
    { scientificName: 'Mandevilla sanderi', commonName: 'Dipladenia', commonNameEn: 'Mandevilla' },
  ],
  trees_shrubs: [
    { scientificName: 'Ficus elastica', commonName: 'Árbol del caucho, gomero', commonNameEn: 'Rubber plant' },
    { scientificName: 'Ficus lyrata', commonName: 'Ficus lira', commonNameEn: 'Fiddle-leaf fig' },
    { scientificName: 'Ficus benjamina', commonName: 'Ficus benjamina', commonNameEn: 'Weeping fig' },
    { scientificName: 'Dracaena marginata', commonName: 'Drácena', commonNameEn: 'Dragon tree' },
    { scientificName: 'Strelitzia reginae', commonName: 'Ave del paraíso', commonNameEn: 'Bird of paradise' },
    { scientificName: 'Hibiscus rosa-sinensis', commonName: 'Hibisco', commonNameEn: 'Chinese hibiscus' },
    { scientificName: 'Gardenia jasminoides', commonName: 'Gardenia', commonNameEn: 'Gardenia' },
    { scientificName: 'Nerium oleander', commonName: 'Adelfa', commonNameEn: 'Oleander' },
    { scientificName: 'Hydrangea macrophylla', commonName: 'Hortensia', commonNameEn: 'Bigleaf hydrangea' },
    { scientificName: 'Camellia japonica', commonName: 'Camelia', commonNameEn: 'Camellia' },
    { scientificName: 'Schefflera arboricola', commonName: 'Chefflera', commonNameEn: 'Dwarf umbrella tree' },
    { scientificName: 'Pachira aquatica', commonName: 'Pachira, árbol del dinero', commonNameEn: 'Money tree' },
  ],
  bromeliads: [
    { scientificName: 'Guzmania lingulata', commonName: 'Guzmania', commonNameEn: 'Scarlet star' },
    { scientificName: 'Aechmea fasciata', commonName: 'Aechmea', commonNameEn: 'Urn plant' },
    { scientificName: 'Vriesea splendens', commonName: 'Espada de fuego', commonNameEn: 'Flaming sword' },
    { scientificName: 'Tillandsia ionantha', commonName: 'Clavel del aire', commonNameEn: 'Air plant' },
    { scientificName: 'Ananas comosus', commonName: 'Piña', commonNameEn: 'Pineapple' },
    { scientificName: 'Neoregelia carolinae', commonName: 'Neoregelia', commonNameEn: 'Blushing bromeliad' },
    { scientificName: 'Cryptanthus bivittatus', commonName: 'Estrella de tierra', commonNameEn: 'Earth star' },
  ],
};

/** Quita tildes y pasa a minúsculas para comparar ("Albahaca" == "albahaca", "Jazmín" == "jazmin"). */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

type FlatEntry = CatalogEntry & { category: PlantCategory };

const FLAT: FlatEntry[] = Object.entries(SPECIES_CATALOG).flatMap(([category, list]) =>
  list.map((e) => ({ ...e, category: category as PlantCategory })),
);

/** Busca en el catálogo por nombre común o científico. */
export function searchCatalog(query: string): FlatEntry[] {
  const q = normalize(query);
  if (q.length < 2) return [];
  return FLAT.filter(
    (e) => normalize(e.commonName).includes(q) || normalize(e.commonNameEn).includes(q) || normalize(e.scientificName).includes(q),
  );
}

/** Categoría del catálogo para un nombre científico, si la conocemos. */
export function catalogCategoryOf(scientificName: string): PlantCategory | null {
  const n = normalize(scientificName);
  return FLAT.find((e) => normalize(e.scientificName) === n)?.category ?? null;
}

export function catalogEntryOf(scientificName: string): FlatEntry | null {
  const n = normalize(scientificName);
  return FLAT.find((e) => normalize(e.scientificName) === n) ?? null;
}

/** Nombre común del catálogo en el idioma actual. */
export function catalogName(e: CatalogEntry): string {
  return currentLang() === 'en' ? e.commonNameEn : e.commonName;
}
