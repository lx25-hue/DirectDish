'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetClose,
} from '@/components/ui/sheet';
import { useCart, CartItem } from '@/lib/store/use-cart-store';
import { DietBadge } from './DietBadge';
import { Money } from '@/components/ui-kit/Money';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import {
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  X,
  AlertTriangle,
  Clock,
  WifiOff,
  Timer,
  Hourglass,
  CheckCircle2,
  UtensilsCrossed,
  ShieldAlert,
  Info,
  User,
  Phone,
} from 'lucide-react';
import { submitCustomerOrder, CustomerApiError } from '@/lib/api';

interface FriendlyErrorInfo {
  icon: React.ElementType;
  title: string;
  message: string;
}

interface CartDrawerProps {
  slug: string;
  tableToken: string;
  tableNumber: string;
  isOpen: boolean;
  onClose: () => void;
  showPrice: boolean;
  taxPercent: number;
  onOrderSuccess: (orderId: string, orderNo: number, accessToken: string) => void;
}

export function CartDrawer({
  slug,
  tableToken,
  tableNumber,
  isOpen,
  onClose,
  showPrice,
  taxPercent,
  onOrderSuccess,
}: CartDrawerProps) {
  const {
    items,
    orderNote,
    subtotalPaise,
    totalItems,
    getIdempotencyKey,
    updateQty,
    removeItem,
    removeItemByName,
    setItemNote,
    setOrderNote,
    clearCart,
  } = useCart(slug);

  const [activeNoteItemId, setActiveNoteItemId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorInfo, setErrorInfo] = useState<FriendlyErrorInfo | null>(null);
  const [showSuccessAnimation, setShowSuccessAnimation] = useState(false);
  const [placedOrderNo, setPlacedOrderNo] = useState<number | null>(null);

  // Mandatory Diner credentials (saved in localStorage for convenience across visits)
  const [customerName, setCustomerName] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('directdish_customer_name') || '';
    }
    return '';
  });
  const [customerPhone, setCustomerPhone] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('directdish_customer_phone') || '';
    }
    return '';
  });

  const cleanPhoneDigits = customerPhone.replace(/\D/g, '');
  const isDetailsValid = customerName.trim().length >= 2 && cleanPhoneDigits.length >= 10;

  // Price calculations
  const taxPaise = Math.round((subtotalPaise * taxPercent) / 100);
  const totalEstimatePaise = subtotalPaise + taxPaise;

  // Map backend errors to structured friendly messages with icons
  const parseBackendError = (err: unknown): FriendlyErrorInfo => {
    if (err instanceof CustomerApiError) {
      if (err.code === 'ITEM_UNAVAILABLE') {
        // Attempt to extract item name from "Item 'xyz' is currently unavailable"
        const match = err.message.match(/Item\s+'([^']+)'/i);
        const unavailableName = match ? match[1] : '';

        if (unavailableName) {
          removeItemByName(unavailableName);
        }

        return {
          icon: AlertTriangle,
          title: 'Dish Sold Out',
          message: unavailableName
            ? `"${unavailableName}" just ran out of stock and was removed from your cart. You can place the order for your remaining items or pick another dish.`
            : 'One of the items in your cart is currently sold out and was removed.',
        };
      }

      if (err.code === 'RESTAURANT_CLOSED') {
        return {
          icon: Clock,
          title: 'Restaurant Closed',
          message:
            'The kitchen is not accepting new orders at this moment. Please check with your server.',
        };
      }

      if (err.code === 'TOO_MANY_NEW_ORDERS') {
        return {
          icon: Hourglass,
          title: 'Orders Pending',
          message:
            'Please wait for the restaurant staff to accept your previous orders before placing another.',
        };
      }

      if (
        err.code === 'TABLE_RATE_LIMIT_EXCEEDED' ||
        err.code === 'RATE_LIMITED' ||
        err.statusCode === 429
      ) {
        return {
          icon: Timer,
          title: 'Please Wait a Moment',
          message:
            'Too many orders placed for this table recently. Please wait a minute before ordering again.',
        };
      }

      if (err.code === 'NO_INTERNET' || err.code === 'TIMEOUT' || err.statusCode === 0) {
        return {
          icon: WifiOff,
          title: 'Connection Issue',
          message:
            'Unable to communicate with the restaurant server. Your cart is preserved — tap "Place Order" again to safely retry.',
        };
      }

      return {
        icon: AlertTriangle,
        title: 'Could Not Place Order',
        message: err.message || 'An unexpected error occurred. Please try again.',
      };
    }

    return {
      icon: WifiOff,
      title: 'Network Error',
      message:
        'Unable to connect to the restaurant network. Your cart has been kept safe — please tap retry.',
    };
  };

  const handlePlaceOrder = async () => {
    if (items.length === 0 || isSubmitting) return;

    if (!isDetailsValid) {
      setErrorInfo({
        icon: AlertTriangle,
        title: 'Details Required',
        message: 'Please enter your Full Name and 10-digit Mobile Number before placing the order.',
      });
      return;
    }

    setIsSubmitting(true);
    setErrorInfo(null);

    // Persist in localStorage
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('directdish_customer_name', customerName.trim());
        localStorage.setItem('directdish_customer_phone', customerPhone.trim());
      } catch {}
    }

    // Retrieve stable idempotency key for this cart
    const idempotencyKey = getIdempotencyKey();

    try {
      const response = await submitCustomerOrder({
        slug,
        tableToken,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        items: items.map((i) => ({
          menuItemId: i.id,
          qty: i.qty,
          note: i.note,
        })),
        customerNote: orderNote,
        idempotencyKey,
      });

      // Show success animation & trigger haptic feedback
      setPlacedOrderNo(response.orderNo);
      setShowSuccessAnimation(true);

      // Trigger haptic vibration on supported devices
      if (typeof window !== 'undefined' && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([100, 50, 100]);
        } catch {}
      }

      // Clear the cart on successful transmission
      clearCart();

      // Wait 1.4s for the checkmark animation to complete, then navigate
      setTimeout(() => {
        setShowSuccessAnimation(false);
        setIsSubmitting(false);
        onClose();
        onOrderSuccess(response.orderId, response.orderNo, response.accessToken);
      }, 1400);
    } catch (err: unknown) {
      setIsSubmitting(false);
      const parsed = parseBackendError(err);
      setErrorInfo(parsed);
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && !isSubmitting && onClose()}>
      <SheetContent
        side="bottom"
        className="p-0 h-[100dvh] sm:h-auto sm:max-h-[92vh] flex flex-col rounded-none sm:rounded-t-3xl border-t border-border bg-card outline-hidden select-none"
      >
        {/* Success Modal Overlay */}
        <AnimatePresence>
          {showSuccessAnimation && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-50 bg-background/95 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center"
            >
              <motion.div
                initial={{ scale: 0, rotate: -20 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', damping: 15, stiffness: 300 }}
                className="w-20 h-20 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-4 shadow-soft-lg"
              >
                <CheckCircle2 className="w-12 h-12 stroke-[2.5]" />
              </motion.div>

              <motion.h3
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.15 }}
                className="text-2xl font-black text-foreground mb-1"
              >
                Order #{placedOrderNo} Placed!
              </motion.h3>

              <motion.p
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.25 }}
                className="text-sm text-muted-foreground max-w-xs"
              >
                Sent straight to the kitchen. View live preparation status on your screen.
              </motion.p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Top Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-border bg-card/80 backdrop-blur-xs flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold shadow-soft-xs">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <SheetTitle className="text-base sm:text-lg font-black text-foreground">
                Your Table Order
              </SheetTitle>
              <div className="text-xs text-muted-foreground flex items-center gap-1.5 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                Table #{tableNumber} · {totalItems} {totalItems === 1 ? 'item' : 'items'}
              </div>
            </div>
          </div>

          <SheetClose
            disabled={isSubmitting}
            className="w-9 h-9 rounded-full bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </SheetClose>
        </div>

        {/* Scrollable Items & Summary Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Friendly Error Alert Banner */}
          {errorInfo && (
            <motion.div
              initial={{ y: -8, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="p-3.5 rounded-2xl bg-destructive/10 border border-destructive/20 text-destructive text-xs space-y-1"
            >
              <div className="flex items-center gap-2 font-black text-sm">
                <errorInfo.icon className="w-4 h-4 flex-shrink-0" />
                <span>{errorInfo.title}</span>
              </div>
              <p className="leading-relaxed opacity-90 pl-6">{errorInfo.message}</p>
            </motion.div>
          )}

          {items.length === 0 ? (
            <div className="py-16 text-center">
              <ShoppingBag className="w-14 h-14 text-muted-foreground/30 mx-auto mb-3" />
              <h4 className="font-extrabold text-base text-foreground mb-1">
                Your cart is empty
              </h4>
              <p className="text-xs text-muted-foreground mb-5 max-w-xs mx-auto">
                Explore our menu and tap "Add" on any dish to place an order.
              </p>
              <Button onClick={onClose} variant="outline" className="rounded-xl font-bold">
                Browse Menu
              </Button>
            </div>
          ) : (
            <>
              {/* Item List */}
              <div className="space-y-3">
                {items.map((item: CartItem) => (
                  <div
                    key={item.id}
                    className="p-3 sm:p-3.5 rounded-2xl bg-muted/30 border border-border space-y-2.5 transition-all hover:border-border/80"
                  >
                    <div className="flex items-start gap-3">
                      {/* Image Thumbnail with fallback */}
                      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden bg-muted border border-border/80 flex-shrink-0 relative">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-muted/60 text-muted-foreground/40">
                            <UtensilsCrossed className="w-5 h-5 text-primary/40" />
                          </div>
                        )}
                      </div>

                      {/* Name & Pricing */}
                      <div className="flex-1 min-w-0 pr-1">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <DietBadge isVeg={item.isVeg ?? true} size="sm" />
                          <span className="font-bold text-sm text-foreground truncate">
                            {item.name}
                          </span>
                        </div>

                        {showPrice && (
                          <div className="font-extrabold text-xs sm:text-sm text-primary">
                            <Money paise={item.price * item.qty} />
                            {item.qty > 1 && (
                              <span className="text-[11px] font-normal text-muted-foreground ml-1.5">
                                (<Money paise={item.price} /> each)
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Stepper & Trash Icon */}
                      <div className="inline-flex items-center gap-1 bg-card border border-border rounded-xl p-1 shadow-soft-xs flex-shrink-0">
                        <button
                          onClick={() => {
                            if (item.qty <= 1) {
                              removeItem(item.id);
                            } else {
                              updateQty(item.id, -1);
                            }
                          }}
                          aria-label="Decrease quantity"
                          className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground active:scale-90 transition-all"
                        >
                          {item.qty <= 1 ? (
                            <Trash2 className="w-3.5 h-3.5 text-destructive" />
                          ) : (
                            <Minus className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <span className="font-black text-xs w-5 text-center text-foreground select-none">
                          {item.qty}
                        </span>
                        <button
                          onClick={() => updateQty(item.id, 1)}
                          aria-label="Increase quantity"
                          className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground active:scale-90 transition-all"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Per-Item Cooking Note Input / Display */}
                    <div className="pt-0.5">
                      {activeNoteItemId === item.id ? (
                        <div className="flex items-center gap-1.5 pt-1">
                          <Input
                            value={item.note || ''}
                            onChange={(e) => setItemNote(item.id, e.target.value)}
                            placeholder="e.g. Less spicy, extra sauce, well done..."
                            maxLength={100}
                            className="h-8 text-xs rounded-lg flex-1"
                            autoFocus
                          />
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setActiveNoteItemId(null)}
                            className="h-8 px-2.5 text-xs font-bold"
                          >
                            Done
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between text-xs">
                          <button
                            onClick={() => setActiveNoteItemId(item.id)}
                            className="text-[11px] font-semibold text-primary hover:underline flex items-center gap-1"
                          >
                            {item.note ? (
                              <span className="italic text-foreground">
                                Note: "{item.note}"
                              </span>
                            ) : (
                              <span>+ Add cooking note</span>
                            )}
                          </button>

                          {item.note && (
                            <button
                              onClick={() => setItemNote(item.id, '')}
                              className="text-[11px] text-muted-foreground hover:text-destructive p-0.5"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Mandatory Diner Details: Name & Mobile Number */}
              <div className="p-4 rounded-2xl bg-primary/5 border border-primary/20 space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                    <User className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-foreground">Diner Information (Required)</h4>
                    <p className="text-[10px] text-muted-foreground">Required for table bill & order confirmation</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <div>
                    <label className="text-[11px] font-bold text-foreground block mb-1">
                      Full Name <span className="text-destructive">*</span>
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
                      <Input
                        value={customerName}
                        onChange={(e) => {
                          setCustomerName(e.target.value);
                          if (typeof window !== 'undefined') {
                            localStorage.setItem('directdish_customer_name', e.target.value);
                          }
                        }}
                        placeholder="e.g. Rahul Sharma"
                        className="pl-9 h-9 text-xs rounded-xl"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-foreground block mb-1">
                      Mobile Number <span className="text-destructive">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
                      <Input
                        type="tel"
                        value={customerPhone}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^\d+]/g, '');
                          setCustomerPhone(val);
                          if (typeof window !== 'undefined') {
                            localStorage.setItem('directdish_customer_phone', val);
                          }
                        }}
                        placeholder="e.g. 9876543210"
                        maxLength={13}
                        className="pl-9 h-9 text-xs rounded-xl"
                      />
                    </div>
                  </div>
                </div>

                {!isDetailsValid && (
                  <p className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1">
                    <Info className="w-3 h-3 flex-shrink-0" />
                    Please enter your name and 10-digit mobile number to order.
                  </p>
                )}
              </div>

              {/* Order-Level Note ("Any special request for the kitchen?") */}
              <div className="space-y-1.5 pt-1">
                <label className="text-xs font-bold text-foreground block">
                  Any special request for the kitchen?
                </label>
                <Textarea
                  value={orderNote}
                  onChange={(e) => setOrderNote(e.target.value)}
                  placeholder="e.g. Bring water first, bring all starters together..."
                  rows={2}
                  maxLength={250}
                  className="text-xs rounded-xl resize-none"
                />
                <div className="text-[10px] text-muted-foreground text-right">
                  {orderNote.length}/250
                </div>
              </div>

              {/* Price Summary */}
              {showPrice && (
                <div className="p-4 rounded-2xl bg-muted/40 border border-border/80 space-y-2 text-xs">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Subtotal</span>
                    <span className="font-bold text-foreground">
                      <Money paise={subtotalPaise} />
                    </span>
                  </div>

                  {taxPercent > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>Taxes & Restaurant Charges ({taxPercent}%)</span>
                      <span className="font-bold text-foreground">
                        <Money paise={taxPaise} />
                      </span>
                    </div>
                  )}

                  <div className="pt-2 border-t border-border flex justify-between text-sm font-black text-foreground">
                    <span>Estimated Total</span>
                    <span className="text-base text-primary">
                      <Money paise={totalEstimatePaise} />
                    </span>
                  </div>

                  {/* Mandatory Operational Bill Disclaimer */}
                  <div className="pt-2 text-[11px] text-muted-foreground leading-relaxed flex items-start gap-1.5">
                    <Info className="w-3.5 h-3.5 flex-shrink-0 mt-0.5 text-primary" />
                    <span>
                      Estimated total. Your final bill will be given by the restaurant.
                    </span>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Large Primary "Place Order · ₹450" Button Fixed at Bottom */}
        {items.length > 0 && (
          <div className="p-4 sm:p-5 border-t border-border bg-card flex-shrink-0">
            <Button
              onClick={handlePlaceOrder}
              disabled={isSubmitting || !isDetailsValid}
              className={`w-full h-12 sm:h-14 rounded-2xl font-black text-sm sm:text-base shadow-soft-lg hover:shadow-soft-xl active:scale-[0.99] transition-all flex items-center justify-center gap-2 ${
                !isDetailsValid ? 'opacity-60 cursor-not-allowed' : ''
              }`}
            >
              {isSubmitting ? (
                <>
                  <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                  <span>Placing Order...</span>
                </>
              ) : !isDetailsValid ? (
                <span>Fill Name & Phone to Place Order</span>
              ) : (
                <>
                  <span>Place Order</span>
                  {showPrice && (
                    <span className="opacity-95 font-black">
                      · <Money paise={totalEstimatePaise} />
                    </span>
                  )}
                </>
              )}
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
