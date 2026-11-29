import { Categoria } from '@taan/comun/api';

export interface GrupoCategorias {
  categoria: Categoria;
  subcategorias: Categoria[];
}

/** Agrupa el catálogo en categorías principales con sus subcategorías (la subcategoría tiene padre). */
export function agruparCategorias(categorias: Categoria[], soloActivas = false): GrupoCategorias[] {
  const lista = soloActivas ? categorias.filter((c) => c.activa) : categorias;
  return lista
    .filter((c) => !c.categoriaPadreId)
    .map((categoria) => ({ categoria, subcategorias: lista.filter((s) => s.categoriaPadreId === categoria.id) }));
}
