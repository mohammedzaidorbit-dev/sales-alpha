import { demoStore, generateDemoId } from "@/lib/demo-store";
import type { CategoryRow } from "@/types/database";

export interface CategoryInput {
  name: string;
  description?: string | null;
}

export interface CategoryWithCount extends CategoryRow {
  productCount: number;
}

/**
 * Future Supabase integration: replace demoStore calls with
 * supabase.from("categories") queries scoped by RLS.
 */
export async function listCategories(): Promise<CategoryRow[]> {
  const { categories } = demoStore.getState();
  return [...categories].sort((a, b) => a.name.localeCompare(b.name));
}

export async function listCategoriesWithCounts(): Promise<CategoryWithCount[]> {
  const { categories, products } = demoStore.getState();
  return categories
    .map((cat) => ({
      ...cat,
      productCount: products.filter((p) => p.category_id === cat.id).length,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function createCategory(input: CategoryInput): Promise<CategoryRow> {
  const name = input.name.trim();
  const state = demoStore.getState();

  const duplicate = state.categories.some(
    (c) => c.name.toLowerCase() === name.toLowerCase()
  );
  if (duplicate) {
    throw new Error(`Category "${name}" already exists.`);
  }

  const created: CategoryRow = {
    id: generateDemoId("cat"),
    business_id: state.business.id,
    name,
    description: input.description?.trim() || null,
    created_at: new Date().toISOString(),
  };

  demoStore.setState((prev) => ({
    ...prev,
    categories: [created, ...prev.categories],
  }));

  return created;
}

export async function updateCategory(
  id: string,
  input: CategoryInput
): Promise<CategoryRow> {
  const name = input.name.trim();
  const state = demoStore.getState();

  const duplicate = state.categories.some(
    (c) => c.id !== id && c.name.toLowerCase() === name.toLowerCase()
  );
  if (duplicate) {
    throw new Error(`Category "${name}" already exists.`);
  }

  let updatedRow: CategoryRow | null = null;
  demoStore.setState((prev) => ({
    ...prev,
    categories: prev.categories.map((cat) => {
      if (cat.id !== id) return cat;
      updatedRow = {
        ...cat,
        name,
        description: input.description?.trim() || null,
      };
      return updatedRow;
    }),
  }));

  if (!updatedRow) {
    throw new Error("Category not found.");
  }
  return updatedRow;
}

export async function deleteCategory(id: string): Promise<void> {
  const state = demoStore.getState();
  const category = state.categories.find((c) => c.id === id);
  const assignedCount = state.products.filter(
    (prod) => prod.category_id === id
  ).length;

  if (assignedCount > 0) {
    throw new Error(
      `Cannot delete category "${category?.name ?? "this category"}" because ${assignedCount} product(s) belong to it. Reassign or remove those products first.`
    );
  }

  demoStore.setState((prev) => ({
    ...prev,
    categories: prev.categories.filter((cat) => cat.id !== id),
  }));
}
