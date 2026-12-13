"use client";

import * as React from "react";
import toast from "react-hot-toast";
import { z } from "zod";
import { FolderPlus, Pencil, Tag, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  EmptyState,
  Input,
  LoadingSkeleton,
  ModalDialog,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { useDemoStoreVersion } from "@/lib/demo-store";
import {
  createCategory,
  deleteCategory,
  listCategoriesWithCounts,
  updateCategory,
  type CategoryWithCount,
} from "@/lib/services/categories";

const categorySchema = z.object({
  name: z.string().trim().min(2, "Category name must be at least 2 characters."),
  description: z.string().optional(),
});

interface CategoriesWorkspaceProps {
  embedded?: boolean;
}

export function CategoriesWorkspace({
  embedded = false,
}: CategoriesWorkspaceProps) {
  const storeVersion = useDemoStoreVersion();
  const [categories, setCategories] = React.useState<CategoryWithCount[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CategoryWithCount | null>(null);
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [error, setError] = React.useState<string | undefined>();
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState<CategoryWithCount | null>(
    null
  );

  React.useEffect(() => {
    let active = true;
    listCategoriesWithCounts().then((rows) => {
      if (!active) return;
      setCategories(rows);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [storeVersion]);

  const openAdd = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setError(undefined);
    setModalOpen(true);
  };

  const openEdit = (cat: CategoryWithCount) => {
    setEditing(cat);
    setName(cat.name);
    setDescription(cat.description ?? "");
    setError(undefined);
    setModalOpen(true);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(undefined);
    const parsed = categorySchema.safeParse({ name, description });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateCategory(editing.id, parsed.data);
        toast.success(`Updated category "${parsed.data.name}"`);
      } else {
        await createCategory(parsed.data);
        toast.success(`Created category "${parsed.data.name}"`);
      }
      setModalOpen(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save category."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRequestDelete = (cat: CategoryWithCount) => {
    if (cat.productCount > 0) {
      toast.error(
        `Cannot delete "${cat.name}" because ${cat.productCount} product(s) are assigned to it.`
      );
      return;
    }
    setDeleting(cat);
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteCategory(deleting.id);
      toast.success(`Deleted category "${deleting.name}"`);
      setDeleting(null);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Unable to delete category."
      );
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-4">
      {!embedded && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Product Categories
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Organize products into categories. Categories with assigned products cannot be deleted.
            </p>
          </div>
          <Button
            onClick={openAdd}
            leftIcon={<FolderPlus className="h-4 w-4" />}
          >
            Add Category
          </Button>
        </div>
      )}

      <Card>
        <CardContent className="pt-6 space-y-4">
          {embedded && (
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Categories with assigned products are protected from accidental deletion.
              </p>
              <Button
                size="sm"
                onClick={openAdd}
                leftIcon={<FolderPlus className="h-3.5 w-3.5" />}
              >
                Add Category
              </Button>
            </div>
          )}

          {loading ? (
            <LoadingSkeleton className="h-48 w-full" />
          ) : categories.length === 0 ? (
            <EmptyState
              icon={<Tag className="h-6 w-6" />}
              title="No categories yet"
              description="Create categories to organize your products and sales reports."
              action={<Button onClick={openAdd}>Create Category</Button>}
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category Name</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Products</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((cat) => (
                  <TableRow key={cat.id}>
                    <TableCell className="font-semibold text-slate-900 dark:text-white">
                      {cat.name}
                    </TableCell>
                    <TableCell className="text-sm text-slate-500">
                      {cat.description ?? "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={cat.productCount > 0 ? "primary" : "default"}>
                        {cat.productCount} SKUs
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEdit(cat)}
                          aria-label={`Edit ${cat.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRequestDelete(cat)}
                          aria-label={`Delete ${cat.name}`}
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Category" : "Add Category"}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="cat-form" isLoading={saving}>
              {editing ? "Save Category" : "Create Category"}
            </Button>
          </>
        }
      >
        <form id="cat-form" onSubmit={handleSave} className="space-y-4">
          <Input
            label="Category Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={error}
            required
          />
          <Input
            label="Description (Optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Category?"
        description={`Delete "${deleting?.name}"? This category has 0 products and can be safely removed.`}
        confirmLabel="Delete Category"
      />
    </div>
  );
}
