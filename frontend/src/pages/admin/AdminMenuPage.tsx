import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ImagePlus, Plus, Trash2 } from 'lucide-react';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/useAuthStore';
import type { Category, MenuItem, SpiceLevel } from '@/types';
import { formatCurrency } from '@/utils/format';

async function uploadDishImageFile(file: File, accessToken: string | null): Promise<string> {
  const res = await fetch(`${api.baseUrl}/admin/menu/upload-image`, {
    method: 'POST',
    headers: {
      'Content-Type': file.type,
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    credentials: 'include',
    body: file,
  });
  const json = (await res.json()) as {
    success: boolean;
    message?: string;
    data?: { imageUrl: string };
  };
  if (!res.ok || !json.success || !json.data?.imageUrl) {
    throw new Error(json.message || 'Image upload failed');
  }
  return json.data.imageUrl;
}

export function AdminMenuPage() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);

  const { data: categories = [] } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () => api.get<Category[]>('/categories?includeInactive=true'),
  });

  const { data: items = [] } = useQuery({
    queryKey: ['admin-menu'],
    queryFn: () => api.get<MenuItem[]>('/menu'),
  });

  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [uploadingFor, setUploadingFor] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [dishForm, setDishForm] = useState({
    name: '',
    categoryId: '',
    description: '',
    price: 250,
    portionSize: 'Standard Portion',
    imageUrl: '/images/dishes/paneer-tikka.webp',
    imageAlt: 'Prepared Indian dish served on warm stoneware',
    isVeg: true,
    spiceLevel: 'medium' as SpiceLevel,
    ingredients: '',
    allergens: '',
    prepTimeMinutes: 15,
    trackInventory: false,
    stockCount: 25,
    isChefRecommended: false,
  });

  const createCategoryMut = useMutation({
    mutationFn: () =>
      api.post('/admin/categories', {
        name: catName,
        description: catDesc,
        displayOrder: categories.length + 1,
      }),
    onSuccess: () => {
      setCatName('');
      setCatDesc('');
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
  });

  const createItemMut = useMutation({
    mutationFn: () =>
      api.post('/admin/menu', {
        ...dishForm,
        categoryId: dishForm.categoryId || categories[0]?._id,
        stockCount: dishForm.trackInventory ? dishForm.stockCount : null,
        ingredients: dishForm.ingredients
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        allergens: dishForm.allergens
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        customizationOptions: [],
        addOns: [],
        tags: [],
      }),
    onSuccess: () => {
      setDishForm((prev) => ({
        ...prev,
        name: '',
        description: '',
        ingredients: '',
        allergens: '',
      }));
      queryClient.invalidateQueries({ queryKey: ['admin-menu'] });
      queryClient.invalidateQueries({ queryKey: ['menu-items'] });
    },
  });

  const updateItemMut = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<MenuItem> }) =>
      api.patch(`/admin/menu/${id}`, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-menu'] });
      queryClient.invalidateQueries({ queryKey: ['menu-items'] });
    },
  });

  const deleteItemMut = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/menu/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-menu'] });
    },
  });

  const handleNewDishImage = async (file?: File) => {
    if (!file) return;
    setUploadError(null);
    setUploadingFor('new');
    try {
      const url = await uploadDishImageFile(file, accessToken);
      setDishForm((prev) => ({ ...prev, imageUrl: url }));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploadingFor(null);
    }
  };

  const handleReplaceDishImage = async (dishId: string, file?: File) => {
    if (!file) return;
    setUploadError(null);
    setUploadingFor(dishId);
    try {
      const url = await uploadDishImageFile(file, accessToken);
      await updateItemMut.mutateAsync({ id: dishId, patch: { imageUrl: url } });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Image replacement failed');
    } finally {
      setUploadingFor(null);
    }
  };

  return (
    <div className="space-y-8">
      <h1 className="font-serif text-3xl font-bold text-ink">
        Menu, Image &amp; Inventory Management
      </h1>

      {uploadError && (
        <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900">
          {uploadError}
        </div>
      )}

      {/* Category Creation */}
      <section className="rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Categories ({categories.length})
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createCategoryMut.mutate();
          }}
          className="mt-4 flex flex-wrap gap-3"
        >
          <input
            type="text"
            required
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="Category Name"
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={catDesc}
            onChange={(e) => setCatDesc(e.target.value)}
            placeholder="Short description"
            className="flex-1 min-w-[200px] rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-md bg-earth px-4 py-2 text-sm font-semibold text-ivory"
          >
            <Plus className="h-4 w-4" /> Add Category
          </button>
        </form>

        <div className="mt-4 flex flex-wrap gap-2">
          {categories.map((cat) => (
            <span
              key={cat._id}
              className="rounded-md border border-earth/20 bg-ivory px-3 py-1.5 text-xs font-semibold text-ink"
            >
              {cat.name}
            </span>
          ))}
        </div>
      </section>

      {/* Add Dish */}
      <section className="rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card">
        <h2 className="font-serif text-xl font-semibold text-ink">Add New Dish</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createItemMut.mutate();
          }}
          className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <input
            type="text"
            required
            placeholder="Dish Name"
            value={dishForm.name}
            onChange={(e) => setDishForm({ ...dishForm, name: e.target.value })}
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
          <select
            value={dishForm.categoryId || categories[0]?._id || ''}
            onChange={(e) => setDishForm({ ...dishForm, categoryId: e.target.value })}
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          >
            {categories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            required
            placeholder="Price (₹)"
            value={dishForm.price}
            onChange={(e) => setDishForm({ ...dishForm, price: Number(e.target.value) })}
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Portion Size (e.g. 300g Bowl)"
            value={dishForm.portionSize}
            onChange={(e) => setDishForm({ ...dishForm, portionSize: e.target.value })}
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />

          <div className="flex items-center gap-2">
            <input
              type="text"
              required
              placeholder="Image URL"
              value={dishForm.imageUrl}
              onChange={(e) => setDishForm({ ...dishForm, imageUrl: e.target.value })}
              className="flex-1 rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
            />
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-earth/30 bg-ivory px-3 py-2 text-xs font-semibold text-earth hover:bg-ivory-200">
              <ImagePlus className="h-4 w-4" />
              <span>{uploadingFor === 'new' ? 'Uploading...' : 'Upload'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleNewDishImage(e.target.files?.[0])}
              />
            </label>
          </div>

          <input
            type="text"
            required
            placeholder="Descriptive image alt text"
            value={dishForm.imageAlt}
            onChange={(e) => setDishForm({ ...dishForm, imageAlt: e.target.value })}
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
          <select
            value={dishForm.spiceLevel}
            onChange={(e) => setDishForm({ ...dishForm, spiceLevel: e.target.value as SpiceLevel })}
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          >
            <option value="none">Non-Spicy</option>
            <option value="mild">Mild</option>
            <option value="medium">Medium</option>
            <option value="hot">Hot</option>
          </select>
          <input
            type="text"
            placeholder="Ingredients (comma-separated)"
            value={dishForm.ingredients}
            onChange={(e) => setDishForm({ ...dishForm, ingredients: e.target.value })}
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Allergens (comma-separated)"
            value={dishForm.allergens}
            onChange={(e) => setDishForm({ ...dishForm, allergens: e.target.value })}
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />

          <div className="flex flex-wrap items-center gap-4 text-xs sm:col-span-2 lg:col-span-3">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={dishForm.isVeg}
                onChange={(e) => setDishForm({ ...dishForm, isVeg: e.target.checked })}
              />
              Vegetarian
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={dishForm.isChefRecommended}
                onChange={(e) =>
                  setDishForm({ ...dishForm, isChefRecommended: e.target.checked })
                }
              />
              Chef&apos;s Pick
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={dishForm.trackInventory}
                onChange={(e) =>
                  setDishForm({ ...dishForm, trackInventory: e.target.checked })
                }
              />
              Track Stock Quantity
            </label>
            {dishForm.trackInventory && (
              <input
                type="number"
                min={0}
                value={dishForm.stockCount}
                onChange={(e) => setDishForm({ ...dishForm, stockCount: Number(e.target.value) })}
                className="w-24 rounded border border-earth/25 bg-ivory px-2 py-1"
                aria-label="Initial stock count"
              />
            )}
          </div>

          <textarea
            required
            minLength={10}
            rows={2}
            placeholder="Editorial dish description..."
            value={dishForm.description}
            onChange={(e) => setDishForm({ ...dishForm, description: e.target.value })}
            className="sm:col-span-2 lg:col-span-3 rounded-md border border-earth/25 bg-ivory p-3 text-sm"
          />
          <button
            type="submit"
            className="w-fit rounded-md bg-earth px-5 py-2.5 text-sm font-semibold text-ivory hover:bg-earth-dark"
          >
            Create Dish
          </button>
        </form>
      </section>

      {/* Menu Inventory Table */}
      <section className="rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Menu Items &amp; Stock ({items.length})
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-earth/15 text-xs uppercase text-ink-subtle">
                <th className="py-2 pr-4">Dish &amp; Image</th>
                <th className="py-2 pr-4">Category</th>
                <th className="py-2 pr-4">Price</th>
                <th className="py-2 pr-4">Stock</th>
                <th className="py-2 pr-4">Available</th>
                <th className="py-2 pr-4">Chef Pick</th>
                <th className="py-2">Delete</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-earth/10">
              {items.map((item) => (
                <tr key={item._id}>
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={item.imageUrl}
                        alt={item.imageAlt}
                        className="h-10 w-12 shrink-0 rounded object-cover"
                      />
                      <div>
                        <span className="block font-semibold text-ink">{item.name}</span>
                        <label className="cursor-pointer text-[11px] font-medium text-amber-dark underline">
                          {uploadingFor === item._id ? 'Uploading...' : 'Replace Photo'}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e) => handleReplaceDishImage(item._id, e.target.files?.[0])}
                          />
                        </label>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-xs text-ink-muted">{item.categoryName}</td>
                  <td className="py-3 pr-4">
                    <input
                      type="number"
                      min={1}
                      defaultValue={item.price}
                      onBlur={(e) => {
                        const val = Number(e.target.value);
                        if (val > 0 && val !== item.price) {
                          updateItemMut.mutate({ id: item._id, patch: { price: val } });
                        }
                      }}
                      className="w-20 rounded border border-earth/20 bg-ivory px-2 py-1 font-mono text-xs"
                      aria-label={`Price for ${item.name}`}
                    />
                    <span className="sr-only">{formatCurrency(item.price)}</span>
                  </td>
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-1.5 text-xs">
                      <input
                        type="checkbox"
                        checked={Boolean(item.trackInventory)}
                        onChange={(e) =>
                          updateItemMut.mutate({
                            id: item._id,
                            patch: {
                              trackInventory: e.target.checked,
                              stockCount: e.target.checked ? item.stockCount ?? 20 : null,
                            },
                          })
                        }
                        title="Track inventory"
                        aria-label={`Track stock for ${item.name}`}
                      />
                      {item.trackInventory ? (
                        <input
                          type="number"
                          min={0}
                          defaultValue={item.stockCount ?? 0}
                          onBlur={(e) =>
                            updateItemMut.mutate({
                              id: item._id,
                              patch: { stockCount: Math.max(0, Number(e.target.value)) },
                            })
                          }
                          className="w-16 rounded border border-earth/20 bg-ivory px-1.5 py-0.5 font-mono text-xs"
                          aria-label={`Stock count for ${item.name}`}
                        />
                      ) : (
                        <span className="text-[11px] text-ink-subtle">Unlim.</span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 pr-4">
                    <input
                      type="checkbox"
                      checked={item.isAvailable}
                      onChange={(e) =>
                        updateItemMut.mutate({
                          id: item._id,
                          patch: { isAvailable: e.target.checked },
                        })
                      }
                      aria-label={`Availability for ${item.name}`}
                    />
                  </td>
                  <td className="py-3 pr-4">
                    <input
                      type="checkbox"
                      checked={item.isChefRecommended}
                      onChange={(e) =>
                        updateItemMut.mutate({
                          id: item._id,
                          patch: { isChefRecommended: e.target.checked },
                        })
                      }
                      aria-label={`Chef recommendation for ${item.name}`}
                    />
                  </td>
                  <td className="py-3">
                    <button
                      type="button"
                      onClick={() => deleteItemMut.mutate(item._id)}
                      aria-label={`Delete ${item.name}`}
                      className="text-ink-subtle hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
