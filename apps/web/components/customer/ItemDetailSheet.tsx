'use client';

import React, { useState, useEffect } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetClose,
} from '@/components/ui/sheet';
import { ApiMenuItem } from '@/lib/types';
import { DietBadge } from './DietBadge';
import { isItemVegetarian } from './MenuItemCard';
import { Money } from '@/components/ui-kit/Money';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, Minus, UtensilsCrossed, X } from 'lucide-react';

interface ItemDetailSheetProps {
  item: ApiMenuItem | null;
  isOpen: boolean;
  onClose: () => void;
  currentQty: number;
  initialNote?: string;
  showPrice: boolean;
  onSave: (qty: number, note: string) => void;
}

export function ItemDetailSheet({
  item,
  isOpen,
  onClose,
  currentQty,
  initialNote = '',
  showPrice,
  onSave,
}: ItemDetailSheetProps) {
  const [qty, setQty] = useState(currentQty > 0 ? currentQty : 1);
  const [note, setNote] = useState(initialNote);
  const [imageLoaded, setImageLoaded] = useState(false);

  useEffect(() => {
    if (item) {
      setQty(currentQty > 0 ? currentQty : 1);
      setNote(initialNote || '');
      setImageLoaded(false);
    }
  }, [item, currentQty, initialNote, isOpen]);

  if (!item) return null;

  const isVeg = isItemVegetarian(item);
  const isAvailable = item.isAvailable !== false;

  const handleConfirm = () => {
    onSave(qty, note);
    onClose();
  };

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="bottom"
        className="p-0 max-h-[90vh] overflow-y-auto rounded-t-3xl border-t border-border bg-card outline-hidden"
      >
        <div className="relative">
          {/* Top Image or Hero Placeholder */}
          <div className="relative w-full h-56 sm:h-64 bg-muted overflow-hidden">
            {item.imageUrl ? (
              <img
                src={item.imageUrl}
                alt={item.name}
                loading="lazy"
                onLoad={() => setImageLoaded(true)}
                className={`w-full h-full object-cover transition-all duration-300 ${
                  imageLoaded ? 'blur-0 opacity-100 scale-100' : 'blur-xs opacity-60 scale-105'
                }`}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-muted/60 via-muted to-muted/80 text-muted-foreground">
                <UtensilsCrossed className="w-12 h-12 mb-2 text-primary/40" />
                <span className="text-xs font-semibold tracking-wider uppercase opacity-60">
                  DirectDish Menu
                </span>
              </div>
            )}

            {/* Close Button */}
            <SheetClose className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-black/60 text-white backdrop-blur-md flex items-center justify-center hover:bg-black/80 transition-all">
              <X className="w-4 h-4" />
            </SheetClose>
          </div>

          {/* Content Body */}
          <div className="p-5 sm:p-6 space-y-4">
            <SheetHeader className="text-left space-y-1.5">
              <div className="flex items-center gap-2">
                <DietBadge isVeg={isVeg} size="md" />
                <SheetTitle className="text-xl sm:text-2xl font-black text-foreground">
                  {item.name}
                </SheetTitle>
              </div>

              {showPrice && (
                <div className="font-black text-lg text-primary">
                  <Money paise={item.price} />
                </div>
              )}
            </SheetHeader>

            {/* Full Description */}
            {item.description && (
              <p className="text-sm text-muted-foreground leading-relaxed font-normal">
                {item.description}
              </p>
            )}

            {/* Note Field */}
            {isAvailable && (
              <div className="space-y-2 pt-2">
                <label className="text-xs font-bold text-foreground block">
                  Cooking instructions or special notes
                </label>
                <Input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Less spicy, make it extra crispy, no onions..."
                  maxLength={150}
                  className="h-11 rounded-xl text-sm"
                />
                <span className="text-[11px] text-muted-foreground block text-right">
                  {note.length}/150
                </span>
              </div>
            )}

            {/* Stepper & Confirm Button */}
            <div className="pt-3 border-t border-border flex items-center justify-between gap-4">
              {isAvailable ? (
                <>
                  <div className="inline-flex items-center gap-2 bg-muted rounded-xl p-1 border border-border">
                    <button
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      disabled={qty <= 1}
                      aria-label="Decrease quantity"
                      className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-background disabled:opacity-30 active:scale-95 transition-all"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="font-extrabold text-base w-7 text-center select-none text-foreground">
                      {qty}
                    </span>
                    <button
                      onClick={() => setQty((q) => Math.min(20, q + 1))}
                      aria-label="Increase quantity"
                      className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-background active:scale-95 transition-all"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <Button
                    onClick={handleConfirm}
                    className="flex-1 h-12 rounded-xl font-bold text-sm shadow-soft hover:shadow-soft-md"
                  >
                    {currentQty > 0 ? 'Update Cart' : 'Add to Cart'}
                    {showPrice && (
                      <span className="ml-2 opacity-90">
                        · <Money paise={item.price * qty} />
                      </span>
                    )}
                  </Button>
                </>
              ) : (
                <div className="w-full py-3 bg-muted text-muted-foreground rounded-xl text-center text-sm font-bold border border-border">
                  This item is currently sold out
                </div>
              )}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
