'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { motion, useReducedMotion } from 'framer-motion';
import { Plus, Minus, UtensilsCrossed } from 'lucide-react';
import { ApiMenuItem } from '@/lib/types';
import { DietBadge } from './DietBadge';
import { Money } from '@/components/ui-kit/Money';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function isItemVegetarian(item: ApiMenuItem): boolean {
  if (typeof item.isVeg === 'boolean') return item.isVeg;
  const text = `${item.name} ${item.description || ''}`.toLowerCase();
  const nonVegKeywords = [
    'chicken',
    'mutton',
    'fish',
    'prawn',
    'egg',
    'pork',
    'beef',
    'bacon',
    'lamb',
    'seafood',
    'crab',
    'meat',
    'ham',
    'duck',
    'turkey',
    'calamari',
    'salami',
    'pepperoni',
  ];
  return !nonVegKeywords.some((kw) => text.includes(kw));
}

interface MenuItemCardProps {
  item: ApiMenuItem;
  qtyInCart: number;
  showPrice: boolean;
  priority?: boolean;
  onAdd: () => void;
  onUpdateQty: (delta: number) => void;
  onSelect: () => void;
}

export function MenuItemCard({
  item,
  qtyInCart,
  showPrice,
  priority = false,
  onAdd,
  onUpdateQty,
  onSelect,
}: MenuItemCardProps) {
  const [imageError, setImageError] = useState(false);
  const shouldReduceMotion = useReducedMotion();
  const isVeg = isItemVegetarian(item);
  const isAvailable = item.isAvailable !== false;

  return (
    <motion.div
      onClick={onSelect}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
      transition={{ duration: 0.1 }}
      className={cn(
        'group relative flex items-center justify-between gap-3.5 p-3.5 sm:p-4 rounded-2xl border border-border bg-card shadow-soft hover:shadow-soft-md transition-all cursor-pointer',
        !isAvailable && 'opacity-60 bg-muted/30 grayscale-[35%] cursor-not-allowed'
      )}
    >
      {/* Left: Rounded Lazy-Loaded Image with next/image or Tasteful Placeholder */}
      <div className="relative w-24 h-24 sm:w-28 sm:h-28 flex-shrink-0 rounded-xl overflow-hidden bg-muted border border-border/60">
        {item.imageUrl && !imageError ? (
          <Image
            src={item.imageUrl}
            alt={item.name}
            fill
            sizes="(max-width: 640px) 96px, 112px"
            priority={priority}
            onError={() => setImageError(true)}
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-muted/50 to-muted text-muted-foreground p-2 text-center">
            <UtensilsCrossed className="w-6 h-6 mb-1 opacity-40 text-primary" />
            <span className="text-[10px] font-medium tracking-tight opacity-50 line-clamp-1">
              DirectDish
            </span>
          </div>
        )}
      </div>

      {/* Middle: Name, Diet Badge, Short Description, Price */}
      <div className="flex-1 min-w-0 pr-1 flex flex-col justify-between self-stretch py-0.5">
        <div>
          <div className="flex items-center gap-1.5 mb-1">
            <DietBadge isVeg={isVeg} />
            <h3 className="font-bold text-sm sm:text-base text-foreground truncate group-hover:text-primary transition-colors">
              {item.name}
            </h3>
          </div>

          {item.description ? (
            <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed mb-2 font-normal">
              {item.description}
            </p>
          ) : (
            <div className="h-2 mb-2" />
          )}
        </div>

        <div className="flex items-center justify-between mt-auto">
          {showPrice ? (
            <div className="font-extrabold text-sm sm:text-base text-foreground">
              <Money paise={item.price} />
            </div>
          ) : (
            <div />
          )}
        </div>
      </div>

      {/* Right: Add Button or - qty + Stepper or Sold Out */}
      <div
        className="flex-shrink-0 self-end"
        onClick={(e) => e.stopPropagation() /* Prevent modal open on stepper clicks */}
      >
        {!isAvailable ? (
          <div className="px-3 py-1.5 rounded-xl bg-muted text-muted-foreground text-xs font-semibold border border-border/80">
            Sold out
          </div>
        ) : qtyInCart === 0 ? (
          <motion.div whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}>
            <Button
              size="sm"
              onClick={onAdd}
              className="h-11 px-4 min-w-[70px] rounded-xl font-bold text-xs sm:text-sm shadow-soft hover:shadow-soft-md transition-all"
            >
              Add
            </Button>
          </motion.div>
        ) : (
          <motion.div
            key={qtyInCart}
            animate={shouldReduceMotion ? undefined : { scale: [1, 1.15, 1] }}
            transition={{ duration: 0.18 }}
            className="inline-flex items-center gap-1.5 bg-primary text-primary-foreground rounded-xl p-1 shadow-soft"
          >
            <button
              onClick={() => onUpdateQty(-1)}
              aria-label="Decrease quantity"
              className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-black/15 active:scale-90 transition-transform"
            >
              <Minus className="w-4 h-4 stroke-[2.5]" />
            </button>
            <span className="font-extrabold text-sm w-5 text-center select-none">
              {qtyInCart}
            </span>
            <button
              onClick={() => onUpdateQty(1)}
              aria-label="Increase quantity"
              className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-black/15 active:scale-90 transition-transform"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
            </button>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}
