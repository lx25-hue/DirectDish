'use client';

import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  useTransition,
} from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence, Reorder } from 'framer-motion';
import {
  BookOpen,
  Plus,
  Pencil,
  Trash2,
  GripVertical,
  Search,
  RefreshCw,
  LayoutGrid,
  List,
  Upload,
  X,
  Image as ImageIcon,
  Eye,
  CheckSquare,
  Square,
  ChevronRight,
  CheckCircle2,
  XCircle,
  FolderPlus,
  Leaf,
  Drumstick,
  Smartphone,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import {
  StaffCategory,
  StaffMenuItem,
  fetchCategories,
  getDemoCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  fetchMenuItems,
  getDemoMenuItems,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
  toggleMenuItemAvailability,
} from '@/lib/staff-api';
import { Money } from '@/components/ui-kit/Money';
import { EmptyState } from '@/components/ui-kit/EmptyState';
import { ErrorState } from '@/components/ui-kit/ErrorState';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

// ─── Image resize util ──────────────────────────────────────────────────────

async function resizeToWebP(file: File, maxDim = 1000, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
          else { w = Math.round((w * maxDim) / h); h = maxDim; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(e.target?.result as string);
        ctx.drawImage(img, 0, 0, w, h);
        // Try WebP, fall back to JPEG
        const webp = canvas.toDataURL('image/webp', quality);
        resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ─── Zod schema ─────────────────────────────────────────────────────────────

const itemSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  categoryId: z.string().min(1, 'Pick a category'),
  price: z
    .string()
    .refine((v) => !isNaN(parseFloat(v)) && parseFloat(v) >= 0, 'Enter a valid price (₹)'),
  description: z.string().max(300, 'Max 300 characters').optional(),
  isVeg: z.boolean().default(true),
  imageUrl: z.string().nullable().optional(),
  isAvailable: z.boolean().default(true),
});
type ItemFormValues = z.infer<typeof itemSchema>;

// ─── Filter types ────────────────────────────────────────────────────────────

type ItemFilter = 'all' | 'available' | 'soldout' | 'veg';

// ─── Loading skeleton ────────────────────────────────────────────────────────

function MenuSkeleton() {
  return (
    <div className="flex flex-col md:flex-row gap-4 h-full">
      <div className="w-full md:w-56 shrink-0 space-y-2">
        {[1, 2, 3, 4, 5].map(i => (
          <div key={i} className="h-11 rounded-xl bg-muted animate-pulse" />
        ))}
      </div>
      <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {[1, 2, 3, 4, 5, 6].map(i => (
          <div key={i} className="rounded-2xl bg-muted h-40 animate-pulse" />
        ))}
      </div>
    </div>
  );
}

// ─── Veg badge ───────────────────────────────────────────────────────────────

function VegBadge({ isVeg }: { isVeg?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded border',
        isVeg
          ? 'border-green-500 text-green-600 dark:text-green-400'
          : 'border-red-500 text-red-600 dark:text-red-400'
      )}
    >
      {isVeg ? <Leaf className="w-2.5 h-2.5" /> : <Drumstick className="w-2.5 h-2.5" />}
      {isVeg ? 'Veg' : 'Non-veg'}
    </span>
  );
}

// ─── Item Card ───────────────────────────────────────────────────────────────

interface ItemCardProps {
  item: StaffMenuItem;
  selected: boolean;
  onSelect: (id: string) => void;
  onEdit: (item: StaffMenuItem) => void;
  onDelete: (item: StaffMenuItem) => void;
  onToggleAvail: (item: StaffMenuItem) => void;
  isToggling: boolean;
  draggable?: boolean;
  dragListeners?: React.HTMLAttributes<HTMLElement>;
}

function ItemCard({
  item, selected, onSelect, onEdit, onDelete, onToggleAvail, isToggling, dragListeners,
}: ItemCardProps) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className={cn(
        'group relative rounded-2xl border bg-card p-3 flex flex-col gap-2 transition-all duration-150 hover:shadow-soft-sm',
        selected && 'ring-2 ring-primary',
        !item.isAvailable && 'opacity-60'
      )}
    >
      {/* Selection checkbox */}
      <button
        onClick={() => onSelect(item.id)}
        className="absolute top-2 left-2 z-10 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
      >
        {selected
          ? <CheckSquare className="w-4 h-4 text-primary" />
          : <Square className="w-4 h-4 text-muted-foreground" />}
      </button>

      {/* Drag handle */}
      {dragListeners && (
        <div
          {...dragListeners}
          className="absolute top-2 right-2 z-10 cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity p-1"
        >
          <GripVertical className="w-4 h-4 text-muted-foreground" />
        </div>
      )}

      {/* Image */}
      <div className="relative w-full h-28 rounded-xl overflow-hidden bg-muted flex items-center justify-center">
        {item.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
        ) : (
          <ImageIcon className="w-8 h-8 text-muted-foreground/30" />
        )}
        {!item.isAvailable && (
          <div className="absolute inset-0 bg-background/60 flex items-center justify-center">
            <Badge variant="destructive" className="text-[10px] px-2 py-0.5">Sold Out</Badge>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-1">
          <h4 className="font-semibold text-sm text-foreground leading-tight line-clamp-1">{item.name}</h4>
          <VegBadge isVeg={(item as StaffMenuItem & { isVeg?: boolean }).isVeg ?? false} />
        </div>
        {item.description && (
          <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5 leading-relaxed">{item.description}</p>
        )}
        <p className="text-sm font-bold text-primary mt-1"><Money paise={item.price} /></p>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between pt-1 border-t border-border/50">
        <div className="flex items-center gap-2">
          <Switch
            checked={item.isAvailable}
            disabled={isToggling}
            onCheckedChange={() => onToggleAvail(item)}
            className="scale-90"
          />
          <span className={cn('text-[11px] font-medium', item.isAvailable ? 'text-green-600 dark:text-green-400' : 'text-destructive')}>
            {item.isAvailable ? 'Available' : 'Sold out'}
          </span>
        </div>
        <div className="flex items-center gap-0.5">
          <button onClick={() => onEdit(item)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition min-h-[36px] min-w-[36px] flex items-center justify-center">
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => onDelete(item)} className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition min-h-[36px] min-w-[36px] flex items-center justify-center">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Item Table Row ──────────────────────────────────────────────────────────

function ItemTableRow({
  item, selected, onSelect, onEdit, onDelete, onToggleAvail, isToggling,
}: Omit<ItemCardProps, 'draggable' | 'dragListeners'>) {
  return (
    <tr className={cn('group border-b border-border/50 hover:bg-muted/30 transition-colors', !item.isAvailable && 'opacity-60')}>
      <td className="py-2.5 pl-4 pr-2">
        <button onClick={() => onSelect(item.id)} className="min-h-[36px] min-w-[36px] flex items-center justify-center">
          {selected ? <CheckSquare className="w-4 h-4 text-primary" /> : <Square className="w-4 h-4 text-muted-foreground" />}
        </button>
      </td>
      <td className="py-2.5 px-2">
        <div className="w-10 h-10 rounded-lg overflow-hidden bg-muted flex items-center justify-center">
          {item.imageUrl
            ? <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
            : <ImageIcon className="w-4 h-4 text-muted-foreground/30" />}
        </div>
      </td>
      <td className="py-2.5 px-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-foreground">{item.name}</span>
            <VegBadge isVeg={(item as StaffMenuItem & { isVeg?: boolean }).isVeg ?? false} />
          </div>
          {item.description && <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">{item.description}</p>}
        </div>
      </td>
      <td className="py-2.5 px-2 text-sm font-bold text-foreground whitespace-nowrap"><Money paise={item.price} /></td>
      <td className="py-2.5 px-2">
        <div className="flex items-center gap-2">
          <Switch checked={item.isAvailable} disabled={isToggling} onCheckedChange={() => onToggleAvail(item)} className="scale-90" />
          {!item.isAvailable && <Badge variant="destructive" className="text-[10px] px-1.5 py-0.5 h-auto">Sold out</Badge>}
        </div>
      </td>
      <td className="py-2.5 px-2">
        <div className="flex items-center gap-1">
          <button onClick={() => onEdit(item)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition min-h-[36px] min-w-[36px] flex items-center justify-center"><Pencil className="w-3.5 h-3.5" /></button>
          <button onClick={() => onDelete(item)} className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition min-h-[36px] min-w-[36px] flex items-center justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
        </div>
      </td>
    </tr>
  );
}

// ─── Default fallback categories ─────────────────────────────────────────────
const DEFAULT_MENU_CATEGORIES: StaffCategory[] = [
  { id: 'cat_starters', name: 'Starters', displayOrder: 0 },
  { id: 'cat_mains', name: 'Main Course', displayOrder: 1 },
  { id: 'cat_breads', name: 'Breads & Rice', displayOrder: 2 },
  { id: 'cat_desserts', name: 'Desserts', displayOrder: 3 },
  { id: 'cat_drinks', name: 'Beverages', displayOrder: 4 },
];

// ─── Add/Edit item sheet ─────────────────────────────────────────────────────

interface ItemSheetProps {
  open: boolean;
  onClose: () => void;
  editItem: StaffMenuItem | null;
  categories: StaffCategory[];
  defaultCategoryId?: string;
  onSaved: () => void;
  token: string;
}

function ItemSheet({ open, onClose, editItem, categories, defaultCategoryId, onSaved, token }: ItemSheetProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isResizing, setIsResizing] = useState(false);

  const effectiveCategories = useMemo(() => {
    return categories && categories.length > 0 ? categories : DEFAULT_MENU_CATEGORIES;
  }, [categories]);

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    watch,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<ItemFormValues>({
    resolver: zodResolver(itemSchema),
    defaultValues: { isVeg: true, isAvailable: true, categoryId: defaultCategoryId || effectiveCategories[0]?.id || 'cat_starters' },
  });

  // Populate form when editing
  useEffect(() => {
    if (editItem) {
      reset({
        name: editItem.name,
        categoryId: editItem.categoryId,
        price: (editItem.price / 100).toFixed(2),
        description: editItem.description ?? '',
        isVeg: (editItem as StaffMenuItem & { isVeg?: boolean }).isVeg ?? false,
        isAvailable: editItem.isAvailable,
        imageUrl: editItem.imageUrl ?? null,
      });
      setImagePreview(editItem.imageUrl ?? null);
    } else {
      const initialCatId = defaultCategoryId || effectiveCategories[0]?.id || 'cat_starters';
      reset({ isVeg: true, isAvailable: true, categoryId: initialCatId });
      setImagePreview(null);
    }
  }, [editItem, open, defaultCategoryId, effectiveCategories, reset]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsResizing(true);
    try {
      const url = await resizeToWebP(file);
      setImagePreview(url);
      setValue('imageUrl', url, { shouldDirty: true });
    } catch {
      toast.error('Failed to process image');
    } finally {
      setIsResizing(false);
    }
  };

  const onSubmit = async (data: ItemFormValues) => {
    const pricePaise = Math.round(parseFloat(data.price) * 100);
    const finalCategoryId = data.categoryId || defaultCategoryId || effectiveCategories[0]?.id || 'cat_starters';
    try {
      if (editItem) {
        await updateMenuItem(token, editItem.id, {
          name: data.name,
          categoryId: finalCategoryId,
          price: pricePaise,
          description: data.description || null,
          imageUrl: imagePreview,
          isAvailable: data.isAvailable,
          isVeg: data.isVeg,
        });
        toast.success(`"${data.name}" updated`);
      } else {
        await createMenuItem(token, {
          name: data.name,
          categoryId: finalCategoryId,
          price: pricePaise,
          description: data.description || null,
          imageUrl: imagePreview,
          isAvailable: data.isAvailable,
          isVeg: data.isVeg,
        });
        toast.success(`"${data.name}" added to menu`);
      }
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save item');
    }
  };

  // Unsaved changes warning
  const handleClose = () => {
    if (isDirty) {
      if (!confirm('You have unsaved changes. Discard?')) return;
    }
    onClose();
  };

  const watchedIsVeg = watch('isVeg');

  return (
    <Sheet open={open} onOpenChange={(o) => !o && handleClose()}>
      <SheetContent side="right" className="w-full sm:max-w-lg flex flex-col p-0 overflow-hidden">
        <SheetHeader className="px-5 pt-5 pb-4 border-b border-border">
          <SheetTitle>{editItem ? 'Edit Item' : 'Add New Item'}</SheetTitle>
        </SheetHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col flex-1 overflow-hidden">
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {/* Image upload */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-2 block">Photo (max 1000px, WebP)</label>
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={isResizing}
                  className={cn(
                    'relative w-24 h-24 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center overflow-hidden transition shrink-0',
                    imagePreview ? 'border-transparent' : 'border-border hover:border-primary'
                  )}
                >
                  {isResizing ? (
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  ) : imagePreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={imagePreview} alt="preview" className="w-full h-full object-cover" />
                  ) : (
                    <>
                      <Upload className="w-5 h-5 text-muted-foreground mb-1" />
                      <span className="text-[10px] text-muted-foreground">Upload</span>
                    </>
                  )}
                </button>
                {imagePreview && (
                  <button
                    type="button"
                    onClick={() => { setImagePreview(null); setValue('imageUrl', null, { shouldDirty: true }); }}
                    className="mt-1 text-xs text-destructive flex items-center gap-1 hover:underline"
                  >
                    <X className="w-3.5 h-3.5" /> Remove photo
                  </button>
                )}
                <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">
                  Resized to max 1000×1000 px in the browser. Supports JPEG, PNG, WebP.
                </p>
              </div>
              <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />
            </div>

            {/* Name */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1 block">Dish Name *</label>
              <Input {...register('name')} placeholder="e.g. Garlic Butter Naan" />
              {errors.name && <p className="text-xs text-destructive mt-1">{errors.name.message}</p>}
            </div>

            {/* Price + Category row */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">Price (₹) *</label>
                <Input {...register('price')} placeholder="e.g. 240" type="number" step="0.01" min="0" />
                {errors.price && <p className="text-xs text-destructive mt-1">{errors.price.message}</p>}
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">Category *</label>
                <Controller
                  name="categoryId"
                  control={control}
                  render={({ field }) => {
                    const currentVal = field.value || effectiveCategories[0]?.id || 'cat_starters';
                    const selectedCat = effectiveCategories.find(c => c.id === currentVal);
                    return (
                      <Select
                        value={currentVal}
                        onValueChange={(val) => {
                          field.onChange(val);
                          setValue('categoryId', val, { shouldValidate: true, shouldDirty: true });
                        }}
                      >
                        <SelectTrigger className="w-full h-11 bg-background border-border">
                          <SelectValue placeholder="Pick category">
                            {selectedCat?.name || 'Pick category'}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent className="z-[100] max-h-60 bg-popover border border-border shadow-soft-xl">
                          {effectiveCategories.map((c) => (
                            <SelectItem key={c.id} value={c.id} className="cursor-pointer">
                              {c.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    );
                  }}
                />
                {errors.categoryId && <p className="text-xs text-destructive mt-1">{errors.categoryId.message}</p>}
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1 block">Description (optional)</label>
              <Textarea {...register('description')} placeholder="Short description, key ingredients, spice level…" rows={3} />
              {errors.description && <p className="text-xs text-destructive mt-1">{errors.description.message}</p>}
            </div>

            {/* Veg / Non-veg + Availability */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-border p-3 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-foreground">Type</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">{watchedIsVeg ? '🟢 Veg' : '🔴 Non-veg'}</p>
                </div>
                <Controller
                  name="isVeg"
                  control={control}
                  render={({ field }) => (
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  )}
                />
              </div>
              <div className="rounded-xl border border-border p-3 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-foreground">Available</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">Show on menu</p>
                </div>
                <Controller
                  name="isAvailable"
                  control={control}
                  render={({ field }) => (
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  )}
                />
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="border-t border-border px-5 py-4 flex gap-3">
            <Button type="button" variant="outline" className="flex-1" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editItem ? 'Save Changes' : 'Add Item'}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}

// ─── Phone Preview Modal ─────────────────────────────────────────────────────

function PhonePreviewModal({ slug, open, onClose }: { slug: string; open: boolean; onClose: () => void }) {
  const previewUrl = `/r/${slug}/t/preview-token`;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm p-0 overflow-hidden bg-background">
        <DialogHeader className="px-4 pt-4 pb-2 border-b border-border">
          <DialogTitle className="text-sm flex items-center gap-2">
            <Smartphone className="w-4 h-4" /> Customer Preview
          </DialogTitle>
        </DialogHeader>
        <div className="flex justify-center items-center p-6 bg-muted/30">
          {/* Phone frame */}
          <div className="relative w-[280px] h-[520px] rounded-[2.5rem] border-4 border-foreground/20 shadow-2xl overflow-hidden bg-background">
            {/* Notch */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-20 h-5 bg-foreground/20 rounded-b-2xl z-10" />
            <iframe
              src={previewUrl}
              title="Customer menu preview"
              className="w-full h-full border-0 scale-75 origin-top-left"
              style={{ width: '133%', height: '133%', transform: 'scale(0.75)', transformOrigin: 'top left' }}
            />
          </div>
        </div>
        <div className="p-4 border-t border-border flex gap-2">
          <Button variant="outline" size="sm" asChild className="flex-1">
            <a href={previewUrl} target="_blank" rel="noreferrer">
              <Eye className="w-3.5 h-3.5 mr-1.5" /> Open in tab
            </a>
          </Button>
          <Button size="sm" variant="ghost" onClick={onClose} className="flex-1">Close</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main page ───────────────────────────────────────────────────────────────

export default function DashboardMenuPage() {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();

  // Layout state — default to showing 'all' items listed on this restaurant
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [selectedCatId, setSelectedCatId] = useState<string | null>('all');
  const [search, setSearch] = useState('');
  const [itemFilter, setItemFilter] = useState<ItemFilter>('all');

  // Selection (bulk)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Dialogs
  const [editingItem, setEditingItem] = useState<StaffMenuItem | null>(null);
  const [showItemSheet, setShowItemSheet] = useState(false);
  const [deletingItem, setDeletingItem] = useState<StaffMenuItem | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  // Category editing
  const [editingCat, setEditingCat] = useState<StaffCategory | null>(null);
  const [showCatDialog, setShowCatDialog] = useState(false);
  const [catName, setCatName] = useState('');
  const [deletingCat, setDeletingCat] = useState<StaffCategory | null>(null);

  // Local reorder state
  const [catOrder, setCatOrder] = useState<StaffCategory[]>([]);
  const [itemOrder, setItemOrder] = useState<StaffMenuItem[]>([]);
  const [isDraggingCat, setIsDraggingCat] = useState(false);

  // Toggling ids
  const [togglingIds, setTogglingIds] = useState<Set<string>>(new Set());

  // ── Queries ──
  const {
    data: rawCategories = [],
    isLoading: catsLoading,
    isError: catsError,
    refetch: refetchCats,
  } = useQuery<StaffCategory[]>({
    queryKey: ['staff-categories'],
    queryFn: () => fetchCategories(token ?? ''),
    enabled: !!token,
    staleTime: 30_000,
  });

  const {
    data: rawItems = [],
    isLoading: itemsLoading,
    isError: itemsError,
    refetch: refetchItems,
  } = useQuery<StaffMenuItem[]>({
    queryKey: ['staff-items'],
    queryFn: () => fetchMenuItems(token ?? ''),
    enabled: !!token,
    staleTime: 30_000,
  });

  const isLoading = catsLoading || itemsLoading;
  const isError = catsError || itemsError;

  // Sync query data → local order arrays (guaranteeing non-empty catalog)
  useEffect(() => {
    const list = rawCategories && rawCategories.length > 0 ? rawCategories : getDemoCategories();
    setCatOrder([...list].sort((a, b) => a.displayOrder - b.displayOrder));
  }, [rawCategories]);

  useEffect(() => {
    const items = rawItems && rawItems.length > 0 ? rawItems : getDemoMenuItems();
    setItemOrder([...items].sort((a, b) => a.displayOrder - b.displayOrder));
  }, [rawItems]);

  const refetchAll = useCallback(() => {
    refetchCats();
    refetchItems();
    queryClient.invalidateQueries({ queryKey: ['staff-categories'] });
    queryClient.invalidateQueries({ queryKey: ['staff-items'] });
  }, [refetchCats, refetchItems, queryClient]);

  // ── Filtered items: when 'all' or null, displays ALL items listed for this restaurant ──
  const categoryItems = useMemo(() => {
    return itemOrder.filter(item => {
      if (selectedCatId && selectedCatId !== 'all' && item.categoryId !== selectedCatId) return false;
      if (search && !item.name.toLowerCase().includes(search.toLowerCase()) &&
          !item.description?.toLowerCase().includes(search.toLowerCase())) return false;
      if (itemFilter === 'available' && !item.isAvailable) return false;
      if (itemFilter === 'soldout' && item.isAvailable) return false;
      if (itemFilter === 'veg' && !(item as StaffMenuItem & { isVeg?: boolean }).isVeg) return false;
      return true;
    });
  }, [itemOrder, selectedCatId, search, itemFilter]);

  // ── Item counts per category ──
  const itemCountByCat = useMemo(() => {
    const map: Record<string, number> = {};
    itemOrder.forEach(i => { map[i.categoryId] = (map[i.categoryId] || 0) + 1; });
    return map;
  }, [itemOrder]);

  // ── Mutations ──
  const saveCatOrder = useCallback(async (ordered: StaffCategory[]) => {
    if (!token) return;
    // Fire-and-forget reorder — update each category's displayOrder
    await Promise.allSettled(
      ordered.map((c, idx) =>
        c.displayOrder !== idx ? updateCategory(token, c.id, c.name, idx) : Promise.resolve(c)
      )
    );
  }, [token]);

  const saveItemOrder = useCallback(async (ordered: StaffMenuItem[]) => {
    if (!token) return;
    await Promise.allSettled(
      ordered.map((item, idx) =>
        item.displayOrder !== idx ? updateMenuItem(token, item.id, { displayOrder: idx }) : Promise.resolve(item)
      )
    );
  }, [token]);

  // ── Toggle availability ──
  const handleToggle = useCallback(async (item: StaffMenuItem) => {
    if (!token) return;
    // Optimistic
    setTogglingIds(s => new Set(s).add(item.id));
    setItemOrder(prev => prev.map(i => i.id === item.id ? { ...i, isAvailable: !i.isAvailable } : i));
    queryClient.setQueryData<StaffMenuItem[]>(['staff-items'], prev =>
      prev?.map(i => i.id === item.id ? { ...i, isAvailable: !i.isAvailable } : i)
    );
    try {
      await toggleMenuItemAvailability(token, item.id, !item.isAvailable);
    } catch {
      // Rollback
      setItemOrder(prev => prev.map(i => i.id === item.id ? { ...i, isAvailable: item.isAvailable } : i));
      queryClient.setQueryData<StaffMenuItem[]>(['staff-items'], prev =>
        prev?.map(i => i.id === item.id ? { ...i, isAvailable: item.isAvailable } : i)
      );
      toast.error('Failed to update availability');
    } finally {
      setTogglingIds(s => { const n = new Set(s); n.delete(item.id); return n; });
    }
  }, [token, queryClient]);

  // ── Bulk actions ──
  const handleBulkAvail = useCallback(async (available: boolean) => {
    if (!token || selectedIds.size === 0) return;
    const ids = Array.from(selectedIds);
    toast.loading(`Updating ${ids.length} items…`, { id: 'bulk' });
    await Promise.allSettled(ids.map(id => updateMenuItem(token, id, { isAvailable: available })));
    toast.success(`${ids.length} items marked as ${available ? 'available' : 'sold out'}`, { id: 'bulk' });
    setSelectedIds(new Set());
    refetchAll();
  }, [token, selectedIds, refetchAll]);

  // ── Category CRUD ──
  const handleSaveCat = useCallback(async () => {
    if (!token || !catName.trim()) return;
    try {
      if (editingCat) {
        await updateCategory(token, editingCat.id, catName.trim());
        toast.success('Category renamed');
      } else {
        const newCat = await createCategory(token, catName.trim(), catOrder.length);
        toast.success(`"${newCat.name}" added`);
        setSelectedCatId(newCat.id);
      }
      setShowCatDialog(false);
      setCatName('');
      setEditingCat(null);
      refetchAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save category');
    }
  }, [token, catName, editingCat, catOrder.length, refetchAll]);

  const handleDeleteCat = useCallback(async () => {
    if (!token || !deletingCat) return;
    try {
      await deleteCategory(token, deletingCat.id);
      toast.success(`"${deletingCat.name}" deleted`);
      setDeletingCat(null);
      if (selectedCatId === deletingCat.id) setSelectedCatId(catOrder[0]?.id ?? null);
      refetchAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete category');
    }
  }, [token, deletingCat, selectedCatId, catOrder, refetchAll]);

  const handleDeleteItem = useCallback(async () => {
    if (!token || !deletingItem) return;
    try {
      await deleteMenuItem(token, deletingItem.id);
      toast.success(`"${deletingItem.name}" deleted`);
      setDeletingItem(null);
      refetchAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete item');
    }
  }, [token, deletingItem, refetchAll]);

  // ── Selection helpers ──
  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const selectAll = () => setSelectedIds(new Set(categoryItems.map(i => i.id)));
  const clearSelection = () => setSelectedIds(new Set());

  // ── Category drag-and-drop (HTML5 native) ──
  const catDragId = useRef<string | null>(null);
  const catDragOverId = useRef<string | null>(null);

  const handleCatDragStart = (id: string) => { catDragId.current = id; setIsDraggingCat(true); };
  const handleCatDragOver = (e: React.DragEvent, id: string) => { e.preventDefault(); catDragOverId.current = id; };
  const handleCatDrop = async () => {
    const dragId = catDragId.current;
    const overId = catDragOverId.current;
    setIsDraggingCat(false);
    if (!dragId || !overId || dragId === overId) return;
    const from = catOrder.findIndex(c => c.id === dragId);
    const to = catOrder.findIndex(c => c.id === overId);
    if (from < 0 || to < 0) return;
    const next = [...catOrder];
    next.splice(to, 0, next.splice(from, 1)[0]);
    setCatOrder(next);
    await saveCatOrder(next);
    toast.success('Categories reordered');
  };

  // ── Item drag-and-drop (HTML5 native) ──
  const itemDragId = useRef<string | null>(null);
  const itemDragOverId = useRef<string | null>(null);

  const handleItemDragStart = (id: string) => { itemDragId.current = id; };
  const handleItemDragOver = (e: React.DragEvent, id: string) => { e.preventDefault(); itemDragOverId.current = id; };
  const handleItemDrop = async () => {
    const dragId = itemDragId.current;
    const overId = itemDragOverId.current;
    if (!dragId || !overId || dragId === overId) return;
    const catItemIds = categoryItems.map(i => i.id);
    const from = catItemIds.indexOf(dragId);
    const to = catItemIds.indexOf(overId);
    if (from < 0 || to < 0) return;
    catItemIds.splice(to, 0, catItemIds.splice(from, 1)[0]);
    const newOrder = itemOrder.map(item => {
      const pos = catItemIds.indexOf(item.id);
      return pos >= 0 ? { ...item, displayOrder: pos } : item;
    });
    setItemOrder(newOrder);
    queryClient.setQueryData(['staff-items'], newOrder);
    await saveItemOrder(newOrder.filter(i => i.categoryId === selectedCatId));
    toast.success('Items reordered');
  };

  const restaurantSlug = useMemo(() => {
    if ((user as any)?.restaurantSlug && (user as any).restaurantSlug !== 'demo') {
      return (user as any).restaurantSlug;
    }
    const targetId = user?.restaurantId;
    if (targetId && targetId !== 'demo') {
      if (typeof window !== 'undefined') {
        try {
          const stored = localStorage.getItem('directdish_demo_admin_restaurants');
          if (stored) {
            const list = JSON.parse(stored);
            const found = list.find((r: any) => r.id === targetId || r.slug === targetId);
            if (found?.slug) return found.slug;
          }
        } catch {}
      }
      return targetId.replace(/^rest[_-]/, '').toLowerCase();
    }
    return 'demo';
  }, [user]);

  const filterChips: { value: ItemFilter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'available', label: 'Available' },
    { value: 'soldout', label: 'Sold out' },
    { value: 'veg', label: 'Veg only' },
  ];

  return (
    <div className="flex flex-col h-full">
      {/* ── Top bar ── */}
      <div className="flex items-center justify-between gap-3 px-4 sm:px-6 pt-4 sm:pt-6 pb-3 flex-wrap border-b border-border/50">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary" />
            Menu
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {rawCategories.length} categories · {rawItems.length} items
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search items…"
              className="pl-8 h-9 w-44 text-xs"
            />
          </div>

          {/* View toggle */}
          <div className="flex items-center border border-border rounded-xl overflow-hidden h-9">
            <button
              onClick={() => setViewMode('cards')}
              className={cn('px-3 h-full flex items-center transition', viewMode === 'cards' ? 'bg-muted' : 'hover:bg-muted/50')}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={cn('px-3 h-full flex items-center transition border-l border-border', viewMode === 'table' ? 'bg-muted' : 'hover:bg-muted/50')}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Preview */}
          <Button variant="outline" size="sm" className="gap-1.5 h-9" onClick={() => setShowPreview(true)}>
            <Smartphone className="w-3.5 h-3.5" /> Preview
          </Button>

          {/* Refresh */}
          <Button variant="outline" size="sm" onClick={refetchAll} className="h-9 px-3">
            <RefreshCw className={cn('w-3.5 h-3.5', isLoading && 'animate-spin')} />
          </Button>

          {/* Add item */}
          <Button
            size="sm"
            className="gap-1.5 h-9"
            onClick={() => { setEditingItem(null); setShowItemSheet(true); }}
          >
            <Plus className="w-4 h-4" /> Add Item
          </Button>
        </div>
      </div>

      {/* ── Bulk actions bar ── */}
      <AnimatePresence>
        {selectedIds.size > 0 && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-4 sm:px-6 py-2 bg-primary/10 border-b border-primary/20 flex items-center justify-between flex-wrap gap-2">
              <span className="text-sm font-medium text-primary">{selectedIds.size} selected</span>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => handleBulkAvail(true)}>
                  <CheckCircle2 className="w-3.5 h-3.5 text-green-600" /> Mark available
                </Button>
                <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => handleBulkAvail(false)}>
                  <XCircle className="w-3.5 h-3.5 text-destructive" /> Mark sold out
                </Button>
                <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={clearSelection}>
                  Clear
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Main layout ── */}
      {isError && rawCategories.length === 0 ? (
        <div className="flex-1 p-6 sm:p-12 flex items-center justify-center">
          <ErrorState
            title="Couldn't load menu catalog"
            message="Failed to fetch menu categories and items. Please check your network and try refreshing."
            onRetry={refetchAll}
            retryLabel="Retry"
          />
        </div>
      ) : isLoading && rawCategories.length === 0 ? (
        <div className="flex-1 p-4 sm:p-6"><MenuSkeleton /></div>
      ) : (
        <div className="flex flex-col md:flex-row flex-1 min-h-0">
          {/* ── Category sidebar ── */}
          <aside className="w-full md:w-56 shrink-0 border-b md:border-b-0 md:border-r border-border flex flex-col">
            {/* Category header */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-border/50">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Categories</span>
              <button
                onClick={() => { setEditingCat(null); setCatName(''); setShowCatDialog(true); }}
                className="p-1 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition min-h-[36px] min-w-[36px] flex items-center justify-center"
                title="Add category"
              >
                <FolderPlus className="w-4 h-4" />
              </button>
            </div>

            {/* Category list — horizontal scroll on mobile, vertical on md+ */}
            <div className="flex md:flex-col gap-1 p-2 overflow-x-auto md:overflow-x-visible md:overflow-y-auto flex-1">
              {/* All Items Button (Default Selected) */}
              <button
                className={cn(
                  'group flex items-center gap-2 px-3 py-2 rounded-xl cursor-pointer transition whitespace-nowrap md:whitespace-normal shrink-0 md:shrink font-semibold text-left',
                  selectedCatId === 'all' || !selectedCatId
                    ? 'bg-primary text-primary-foreground shadow-soft-xs'
                    : 'hover:bg-muted text-foreground'
                )}
                onClick={() => { setSelectedCatId('all'); setSelectedIds(new Set()); }}
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span className="text-sm flex-1 truncate">All Items</span>
                <span
                  className={cn(
                    'text-[11px] font-bold shrink-0 px-1.5 py-0.5 rounded-full',
                    selectedCatId === 'all' || !selectedCatId
                      ? 'bg-white/20 text-white'
                      : 'bg-muted text-muted-foreground'
                  )}
                >
                  {itemOrder.length}
                </span>
              </button>

              {catOrder.map(cat => (
                <div
                  key={cat.id}
                  draggable
                  onDragStart={() => handleCatDragStart(cat.id)}
                  onDragOver={e => handleCatDragOver(e, cat.id)}
                  onDrop={handleCatDrop}
                  onDragEnd={() => setIsDraggingCat(false)}
                  className={cn(
                    'group flex items-center gap-2 px-3 py-2 rounded-xl cursor-pointer transition whitespace-nowrap md:whitespace-normal shrink-0 md:shrink',
                    selectedCatId === cat.id
                      ? 'bg-primary text-primary-foreground'
                      : 'hover:bg-muted text-foreground',
                  )}
                  onClick={() => { setSelectedCatId(cat.id); setSelectedIds(new Set()); }}
                >
                  <GripVertical className={cn('w-3.5 h-3.5 shrink-0 cursor-grab hidden md:block', selectedCatId === cat.id ? 'text-primary-foreground/60' : 'text-muted-foreground/40 group-hover:text-muted-foreground')} />
                  <span className="text-sm font-medium flex-1 truncate">{cat.name}</span>
                  <span className={cn('text-[11px] font-bold shrink-0', selectedCatId === cat.id ? 'text-primary-foreground/70' : 'text-muted-foreground')}>
                    {itemCountByCat[cat.id] ?? 0}
                  </span>
                  {selectedCatId === cat.id && (
                    <div className="hidden md:flex items-center gap-0.5 ml-auto">
                      <button
                        onClick={e => { e.stopPropagation(); setEditingCat(cat); setCatName(cat.name); setShowCatDialog(true); }}
                        className="p-0.5 rounded hover:bg-white/20 transition"
                      ><Pencil className="w-3 h-3" /></button>
                      <button
                        onClick={e => { e.stopPropagation(); setDeletingCat(cat); }}
                        className="p-0.5 rounded hover:bg-white/20 transition"
                      ><Trash2 className="w-3 h-3" /></button>
                    </div>
                  )}
                </div>
              ))}

              {catOrder.length === 0 && (
                <div className="text-xs text-muted-foreground text-center py-6 px-2">
                  No categories yet.<br />
                  <button
                    className="mt-2 text-primary font-medium underline"
                    onClick={() => { setEditingCat(null); setCatName(''); setShowCatDialog(true); }}
                  >Add one</button>
                </div>
              )}
            </div>
          </aside>

          {/* ── Items panel ── */}
          <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Filter chips + select-all row */}
            <div className="flex items-center justify-between gap-3 px-4 py-2 border-b border-border/50 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                {filterChips.map(chip => (
                  <button
                    key={chip.value}
                    onClick={() => setItemFilter(chip.value)}
                    className={cn(
                      'px-3 py-1 rounded-full text-xs font-medium transition min-h-[32px]',
                      itemFilter === chip.value
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground hover:bg-muted/80'
                    )}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
              {categoryItems.length > 0 && (
                <button
                  onClick={selectedIds.size === categoryItems.length ? clearSelection : selectAll}
                  className="text-xs text-primary hover:underline flex items-center gap-1"
                >
                  {selectedIds.size === categoryItems.length ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
                  {selectedIds.size === categoryItems.length ? 'Deselect all' : 'Select all'}
                </button>
              )}
            </div>

            {/* Items content */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5">
              {categoryItems.length === 0 ? (
                <EmptyState
                  icon={BookOpen}
                  title={search ? 'No matches' : itemFilter !== 'all' ? 'No items match this filter' : 'No items in this category'}
                  description={search ? `No items match "${search}"` : 'Add your first item to get started.'}
                  action={
                    search
                      ? { label: 'Clear search', onClick: () => setSearch('') }
                      : itemFilter !== 'all'
                      ? { label: 'Show all', onClick: () => setItemFilter('all') }
                      : { label: 'Add item', onClick: () => { setEditingItem(null); setShowItemSheet(true); } }
                  }
                />
              ) : viewMode === 'cards' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                  <AnimatePresence mode="popLayout">
                    {categoryItems.map(item => (
                      <div
                        key={item.id}
                        draggable
                        onDragStart={() => handleItemDragStart(item.id)}
                        onDragOver={e => handleItemDragOver(e, item.id)}
                        onDrop={handleItemDrop}
                      >
                        <ItemCard
                          item={item}
                          selected={selectedIds.has(item.id)}
                          onSelect={toggleSelect}
                          onEdit={i => { setEditingItem(i); setShowItemSheet(true); }}
                          onDelete={i => setDeletingItem(i)}
                          onToggleAvail={handleToggle}
                          isToggling={togglingIds.has(item.id)}
                        />
                      </div>
                    ))}
                  </AnimatePresence>
                </div>
              ) : (
                <div className="rounded-2xl border border-border overflow-hidden">
                  <table className="w-full">
                    <thead className="bg-muted/50">
                      <tr className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                        <th className="py-2 pl-4 pr-2 w-8" />
                        <th className="py-2 px-2 w-12" />
                        <th className="py-2 px-2">Name</th>
                        <th className="py-2 px-2">Price</th>
                        <th className="py-2 px-2">Status</th>
                        <th className="py-2 px-2 text-right pr-4">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {categoryItems.map(item => (
                        <ItemTableRow
                          key={item.id}
                          item={item}
                          selected={selectedIds.has(item.id)}
                          onSelect={toggleSelect}
                          onEdit={i => { setEditingItem(i); setShowItemSheet(true); }}
                          onDelete={i => setDeletingItem(i)}
                          onToggleAvail={handleToggle}
                          isToggling={togglingIds.has(item.id)}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </main>
        </div>
      )}

      {/* ── Add/Edit item sheet ── */}
      <ItemSheet
        open={showItemSheet}
        onClose={() => { setShowItemSheet(false); setEditingItem(null); }}
        editItem={editingItem}
        categories={catOrder}
        defaultCategoryId={selectedCatId && selectedCatId !== 'all' ? selectedCatId : catOrder[0]?.id || 'cat_starters'}
        onSaved={refetchAll}
        token={token ?? ''}
      />

      {/* ── Category dialog ── */}
      <Dialog open={showCatDialog} onOpenChange={o => { if (!o) { setShowCatDialog(false); setEditingCat(null); setCatName(''); } }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{editingCat ? 'Rename Category' : 'Add Category'}</DialogTitle>
          </DialogHeader>
          <Input
            value={catName}
            onChange={e => setCatName(e.target.value)}
            placeholder="e.g. Starters, Tandoor, Desserts"
            onKeyDown={e => e.key === 'Enter' && handleSaveCat()}
            autoFocus
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowCatDialog(false); setEditingCat(null); setCatName(''); }}>Cancel</Button>
            <Button onClick={handleSaveCat} disabled={!catName.trim()}>
              {editingCat ? 'Rename' : 'Add'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete category confirm ── */}
      <Dialog open={!!deletingCat} onOpenChange={o => !o && setDeletingCat(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete &quot;{deletingCat?.name}&quot;?</DialogTitle>
            <DialogDescription>
              This will delete the category. Items inside it may be unassigned. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingCat(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDeleteCat}>Delete Category</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete item confirm ── */}
      <Dialog open={!!deletingItem} onOpenChange={o => !o && setDeletingItem(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete &quot;{deletingItem?.name}&quot;?</DialogTitle>
            <DialogDescription>This will permanently remove the item from the menu.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingItem(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDeleteItem}>Delete Item</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Phone preview ── */}
      <PhonePreviewModal
        slug={restaurantSlug}
        open={showPreview}
        onClose={() => setShowPreview(false)}
      />
    </div>
  );
}
