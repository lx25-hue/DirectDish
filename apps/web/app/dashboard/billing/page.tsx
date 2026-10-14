'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Receipt,
  Plus,
  Trash2,
  Search,
  Printer,
  CheckCircle2,
  Calculator,
  CreditCard,
  QrCode,
  Banknote,
  RefreshCw,
  UtensilsCrossed,
  Clock,
  Sparkles,
  X,
  ShoppingBag,
  Check,
  Hash,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import {
  fetchStaffOrders,
  fetchMenuItems,
  fetchRestaurantSettings,
  closeTableSession,
  clearLiveTable,
  markStaffOrderPaid,
  StaffOrder,
  StaffMenuItem,
  RestaurantSettingsData,
} from '@/lib/staff-api';
import { Money } from '@/components/ui-kit/Money';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

interface BillItem {
  id: string;
  name: string;
  pricePaise: number; // in integer paise (e.g. 15000 = ₹150)
  quantity: number;
  isCustom?: boolean;
  notes?: string;
}

type PaymentMethod = 'CASH' | 'UPI' | 'CARD';

export default function BillingPage() {
  const { user, token } = useAuth();
  const queryClient = useQueryClient();
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Mode: 'ACTIVE_ORDERS' | 'TAKEAWAY'
  const [billingMode, setBillingMode] = useState<'ACTIVE_ORDERS' | 'TAKEAWAY'>('ACTIVE_ORDERS');

  // Currently selected active order tracking
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedOrderNo, setSelectedOrderNo] = useState<number | null>(null);
  const [selectedTableName, setSelectedTableName] = useState<string>('');
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  // Deciphered / Settled order IDs (cleared from active section only after bill is generated & printed)
  const [decipheredOrderIds, setDecipheredOrderIds] = useState<Set<string>>(new Set());

  // Active Bill State
  const [billItems, setBillItems] = useState<BillItem[]>([]);
  const [invoiceNumber, setInvoiceNumber] = useState('');

  // Discount & Tax
  const [discountType, setDiscountType] = useState<'PERCENT' | 'FLAT'>('PERCENT');
  const [discountValue, setDiscountValue] = useState<number>(0); // e.g. 10% or ₹50
  const [applyGst, setApplyGst] = useState<boolean>(true);

  // Payment
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [cashTendered, setCashTendered] = useState<string>('');

  // Search & Custom Item Dialog
  const [menuSearch, setMenuSearch] = useState('');
  const [isCustomItemOpen, setIsCustomItemOpen] = useState(false);
  const [customItemName, setCustomItemName] = useState('');
  const [customItemPriceRupees, setCustomItemPriceRupees] = useState('');
  const [customItemQty, setCustomItemQty] = useState('1');

  // Success Settlement Modal
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [settledBillData, setSettledBillData] = useState<any>(null);

  // Initialize Invoice Number
  useEffect(() => {
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const dateStr = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    setInvoiceNumber(`INV-${dateStr}-${randomSuffix}`);
  }, []);

  // Fetch Live Orders
  const { data: orders = [], isLoading: isLoadingOrders, refetch: refetchOrders } = useQuery<StaffOrder[]>({
    queryKey: ['billing-orders'],
    queryFn: () => fetchStaffOrders(token ?? ''),
    enabled: !!token,
    refetchInterval: 6000,
  });

  // Fetch Menu Items
  const { data: menuItems = [] } = useQuery<StaffMenuItem[]>({
    queryKey: ['billing-menu-items'],
    queryFn: () => fetchMenuItems(token ?? ''),
    enabled: !!token,
  });

  // Fetch Restaurant Settings
  const { data: settings } = useQuery<RestaurantSettingsData>({
    queryKey: ['billing-settings'],
    queryFn: () => fetchRestaurantSettings(token ?? ''),
    enabled: !!token,
  });

  // Restaurant name for header (Particular restaurant name only)
  const restaurantName = useMemo(() => {
    return (user?.restaurantName || settings?.restaurantName || 'RESTAURANT').trim();
  }, [user, settings]);

  // Active (unbilled / pending) orders arranged with unique order code
  const activeOrders = useMemo(() => {
    return orders
      .filter((o) => {
        const isNotCancelled = o.status !== 'REJECTED' && o.status !== 'CANCELLED';
        const isUnpaid = !o.isPaid;
        const notDeciphered = !decipheredOrderIds.has(o.id);
        return isNotCancelled && isUnpaid && notDeciphered;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [orders, decipheredOrderIds]);

  // When cashier clicks directly on an Order Code:
  const handleSelectOrder = (order: StaffOrder) => {
    setSelectedOrderId(order.id);
    setSelectedOrderNo(order.orderNo);
    setSelectedTableName(order.table?.tableNumber || 'Table');
    setSelectedTableId(order.table?.id || order.tableId || null);
    setSelectedSessionId(order.sessionId || null);
    setBillingMode('ACTIVE_ORDERS');

    // Aggregate items directly into bill
    const items: BillItem[] = order.items.map((item) => ({
      id: item.id || `order-item-${Math.random()}`,
      name: item.name,
      pricePaise: item.price,
      quantity: item.quantity,
      notes: item.notes || undefined,
    }));

    setBillItems(items);
    toast.success(`Loaded Order Code #${order.orderNo} (${order.table?.tableNumber || 'Table'})`);
  };

  // Add Item from Live Menu
  const handleAddMenuItem = (item: StaffMenuItem) => {
    setBillItems((prev) => {
      const existing = prev.find((i) => i.name === item.name && !i.isCustom);
      if (existing) {
        return prev.map((i) =>
          i.name === item.name && !i.isCustom
            ? { ...i, quantity: i.quantity + 1 }
            : i
        );
      }
      return [
        ...prev,
        {
          id: `menu-${item.id}-${Date.now()}`,
          name: item.name,
          pricePaise: item.price,
          quantity: 1,
        },
      ];
    });
    toast.success(`Added ${item.name}`);
  };

  // Add Custom Item
  const handleAddCustomItem = (e: React.FormEvent) => {
    e.preventDefault();
    const name = customItemName.trim();
    const rupees = parseFloat(customItemPriceRupees);
    const qty = parseInt(customItemQty, 10) || 1;

    if (!name) {
      toast.error('Please enter an item name');
      return;
    }
    if (isNaN(rupees) || rupees < 0) {
      toast.error('Please enter a valid price in ₹');
      return;
    }

    const pricePaise = Math.round(rupees * 100);
    const newItem: BillItem = {
      id: `custom-${Date.now()}`,
      name,
      pricePaise,
      quantity: qty,
      isCustom: true,
    };

    setBillItems((prev) => [...prev, newItem]);
    setCustomItemName('');
    setCustomItemPriceRupees('');
    setCustomItemQty('1');
    setIsCustomItemOpen(false);
    toast.success(`Added custom item: ${name}`);
  };

  // Update Item Qty
  const handleUpdateQty = (index: number, delta: number) => {
    setBillItems((prev) => {
      const copy = [...prev];
      const newQty = copy[index].quantity + delta;
      if (newQty <= 0) {
        return copy.filter((_, i) => i !== index);
      }
      copy[index] = { ...copy[index], quantity: newQty };
      return copy;
    });
  };

  // Remove Item
  const handleRemoveItem = (index: number) => {
    setBillItems((prev) => prev.filter((_, i) => i !== index));
  };

  // Clear / Reset Bill
  const handleResetBill = () => {
    setBillItems([]);
    setSelectedOrderId(null);
    setSelectedOrderNo(null);
    setSelectedTableName('');
    setSelectedTableId(null);
    setSelectedSessionId(null);
    setDiscountValue(0);
    setCashTendered('');
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const dateStr = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    setInvoiceNumber(`INV-${dateStr}-${randomSuffix}`);
  };

  // Financial Calculations
  const calculations = useMemo(() => {
    const subtotalPaise = billItems.reduce((acc, item) => acc + item.pricePaise * item.quantity, 0);

    // Discount
    let discountPaise = 0;
    if (discountValue > 0) {
      if (discountType === 'PERCENT') {
        discountPaise = Math.round((subtotalPaise * Math.min(100, discountValue)) / 100);
      } else {
        discountPaise = Math.min(subtotalPaise, Math.round(discountValue * 100));
      }
    }

    const netBeforeTaxPaise = Math.max(0, subtotalPaise - discountPaise);

    // GST (Default 5% = 2.5% CGST + 2.5% SGST)
    const taxRatePercent = applyGst ? (settings?.taxPercent ?? 5) : 0;
    const totalTaxPaise = Math.round((netBeforeTaxPaise * taxRatePercent) / 100);
    const cgstPaise = Math.round(totalTaxPaise / 2);
    const sgstPaise = totalTaxPaise - cgstPaise;

    const rawTotalPaise = netBeforeTaxPaise + totalTaxPaise;

    // Standard Indian restaurant round-off
    const grandTotalRupees = Math.round(rawTotalPaise / 100);
    const grandTotalPaise = grandTotalRupees * 100;
    const roundOffPaise = grandTotalPaise - rawTotalPaise;

    // Cash Change calculation
    const tenderedRupees = parseFloat(cashTendered) || 0;
    const changeDueRupees = Math.max(0, tenderedRupees - grandTotalRupees);

    return {
      subtotalPaise,
      discountPaise,
      netBeforeTaxPaise,
      taxRatePercent,
      totalTaxPaise,
      cgstPaise,
      sgstPaise,
      rawTotalPaise,
      roundOffPaise,
      grandTotalPaise,
      grandTotalRupees,
      tenderedRupees,
      changeDueRupees,
    };
  }, [billItems, discountType, discountValue, applyGst, settings, cashTendered]);

  // Settle Bill (Prepares bill snapshot)
  const handleSettleBill = async () => {
    if (billItems.length === 0) {
      toast.error('Cannot settle an empty bill. Add items first.');
      return;
    }

    const billSnapshot = {
      orderId: selectedOrderId,
      orderNo: selectedOrderNo,
      invoiceNumber,
      tableName: selectedTableName || (selectedOrderNo ? `Order #${selectedOrderNo}` : 'Takeaway / Quick Bill'),
      items: [...billItems],
      ...calculations,
      paymentMethod,
      timestamp: new Date().toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
      cashier: user?.name || 'Counter Staff',
    };

    setSettledBillData(billSnapshot);
    setIsSuccessModalOpen(true);
  };

  // Print Receipt & Decipher Order Code
  const handlePrint = (shouldReset = true) => {
    if (billItems.length === 0 && !settledBillData) {
      toast.error('No items to print.');
      return;
    }

    // 1. Trigger Print Dialog
    window.print();

    // 2. AFTER printing is done: Decipher (remove) the code from active orders and reset
    if (shouldReset) {
      const orderIdToDecipher = selectedOrderId || settledBillData?.orderId;
      const tableIdToClose = selectedTableId || selectedTableName;
      const sessionIdToClose = selectedSessionId;

      if (orderIdToDecipher) {
        setDecipheredOrderIds((prev) => new Set(prev).add(orderIdToDecipher));
        if (token) {
          markStaffOrderPaid(token, orderIdToDecipher, tableIdToClose || undefined).catch(() => {});
        }
      }

      if (tableIdToClose && token) {
        clearLiveTable(token, tableIdToClose).catch(() => {});
      }

      if (sessionIdToClose && token) {
        closeTableSession(token, sessionIdToClose, tableIdToClose || undefined).catch(() => {});
      }

      setTimeout(() => {
        handleResetBill();
        setBillingMode('TAKEAWAY'); // Change to menu view
        setIsSuccessModalOpen(false);
        queryClient.invalidateQueries({ queryKey: ['billing-orders'] });
        queryClient.invalidateQueries({ queryKey: ['staff-orders'] });
        queryClient.invalidateQueries({ queryKey: ['live-tables'] });
        queryClient.invalidateQueries({ queryKey: ['staff-tables'] });
        toast.success('Receipt printed! Order code deciphered and table cleared.');
      }, 300);
    }
  };

  // Filtered menu items for quick add
  const filteredMenuItems = useMemo(() => {
    if (!menuSearch.trim()) return menuItems.slice(0, 8);
    const q = menuSearch.toLowerCase();
    return menuItems.filter((i) => i.name.toLowerCase().includes(q)).slice(0, 10);
  }, [menuItems, menuSearch]);

  // Printable receipt snapshot data
  const receiptData = useMemo(() => {
    return {
      restaurantName,
      invoiceNumber: settledBillData?.invoiceNumber || invoiceNumber,
      tableName:
        settledBillData?.tableName ||
        (selectedOrderNo ? `Order #${selectedOrderNo} (${selectedTableName})` : selectedTableName || 'Takeaway'),
      dateStr:
        settledBillData?.timestamp ||
        new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
      cashier: settledBillData?.cashier || (user?.name || 'Staff'),
      items: settledBillData?.items || billItems,
      subtotalPaise: settledBillData?.subtotalPaise ?? calculations.subtotalPaise,
      discountPaise: settledBillData?.discountPaise ?? calculations.discountPaise,
      cgstPaise: settledBillData?.cgstPaise ?? calculations.cgstPaise,
      sgstPaise: settledBillData?.sgstPaise ?? calculations.sgstPaise,
      roundOffPaise: settledBillData?.roundOffPaise ?? calculations.roundOffPaise,
      grandTotalRupees: settledBillData?.grandTotalRupees ?? calculations.grandTotalRupees,
      paymentMethod: settledBillData?.paymentMethod || paymentMethod,
      tenderedRupees: settledBillData?.tenderedRupees || calculations.tenderedRupees,
      changeDueRupees: settledBillData?.changeDueRupees || calculations.changeDueRupees,
    };
  }, [
    settledBillData,
    invoiceNumber,
    selectedOrderNo,
    selectedTableName,
    user,
    billItems,
    calculations,
    paymentMethod,
    restaurantName,
  ]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
      {/* ─── Page Header ─── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold">
              <Receipt className="w-5 h-5" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Billing & Counter POS
            </h1>
            <Badge variant="outline" className="border-primary/30 text-primary font-bold text-xs uppercase">
              Terminal
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Click any active order code to generate and print invoice. Settling deciphers the code automatically.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleResetBill}
            className="text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
            New Bill
          </Button>

          <Button
            variant="default"
            size="sm"
            onClick={() => setIsCustomItemOpen(true)}
            className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs shadow-sm"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Add Custom Item
          </Button>
        </div>
      </div>

      {/* ─── Main POS Layout (2 Columns) ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ─── Left Panel: Active Order Codes & Quick Menu Add (5 Cols) ─── */}
        <div className="lg:col-span-5 space-y-5">
          {/* Mode Switcher */}
          <div className="p-1 rounded-xl bg-card border border-border flex items-center shadow-soft-xs">
            <button
              onClick={() => setBillingMode('ACTIVE_ORDERS')}
              className={cn(
                'flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5',
                billingMode === 'ACTIVE_ORDERS'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Hash className="w-3.5 h-3.5" />
              Active Orders ({activeOrders.length})
            </button>
            <button
              onClick={() => {
                setBillingMode('TAKEAWAY');
                setSelectedOrderId(null);
                setSelectedOrderNo(null);
                setSelectedTableName('');
              }}
              className={cn(
                'flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5',
                billingMode === 'TAKEAWAY'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Takeaway / Menu
            </button>
          </div>

          {/* ACTIVE ORDER CODES SUBSECTION (Replaced Select Occupied Table) */}
          {billingMode === 'ACTIVE_ORDERS' && (
            <div className="bg-card border border-border rounded-2xl p-4 shadow-soft-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <Hash className="w-3.5 h-3.5 text-primary" />
                  Active Order Codes
                </span>
                <span className="text-[11px] font-semibold text-muted-foreground">
                  {activeOrders.length} pending billing
                </span>
              </div>

              {isLoadingOrders ? (
                <div className="space-y-2 animate-pulse">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="h-14 rounded-xl bg-muted" />
                  ))}
                </div>
              ) : activeOrders.length === 0 ? (
                <div className="text-center py-8 text-xs text-muted-foreground border border-dashed border-border rounded-xl p-4">
                  <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-1.5 opacity-80" />
                  <span className="font-bold text-foreground block">All Orders Billed!</span>
                  <span>New kitchen orders will automatically show up here with their order codes.</span>
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {activeOrders.map((order) => {
                    const isSelected = selectedOrderId === order.id;
                    return (
                      <button
                        key={order.id}
                        onClick={() => handleSelectOrder(order)}
                        className={cn(
                          'w-full p-3 rounded-xl border text-left flex items-center justify-between transition-all group',
                          isSelected
                            ? 'border-primary bg-primary/10 shadow-sm'
                            : 'border-border bg-background hover:border-primary/60 hover:bg-card'
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={cn(
                              'w-10 h-10 rounded-xl flex flex-col items-center justify-center font-black text-xs transition-colors',
                              isSelected
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-muted text-foreground group-hover:bg-primary/20 group-hover:text-primary'
                            )}
                          >
                            <span className="text-[9px] uppercase font-bold opacity-70">CODE</span>
                            <span>#{order.orderNo}</span>
                          </div>

                          <div>
                            <div className="font-bold text-xs text-foreground flex items-center gap-2">
                              <span>{order.table?.tableNumber || 'Table'}</span>
                              <Badge
                                variant="outline"
                                className={cn(
                                  'text-[9px] px-1.5 py-0 uppercase font-bold',
                                  order.status === 'READY'
                                    ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
                                    : order.status === 'PREPARING'
                                    ? 'border-amber-500 text-amber-600 dark:text-amber-400 bg-amber-500/10'
                                    : 'border-border text-muted-foreground'
                                )}
                              >
                                {order.status}
                              </Badge>
                            </div>
                            <div className="text-[11px] text-muted-foreground mt-0.5">
                              {order.items.length} items • {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </div>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="font-black text-xs text-foreground block">
                            <Money paise={order.total} />
                          </span>
                          <span className="text-[10px] text-primary font-bold group-hover:underline">
                            {isSelected ? 'Loaded' : 'Load Bill ➔'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Quick Menu Item Adder */}
          <div className="bg-card border border-border rounded-2xl p-4 shadow-soft-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground uppercase tracking-wider">
                Quick Menu Items
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsCustomItemOpen(true)}
                className="text-primary hover:text-primary/90 text-xs font-bold h-7 px-2"
              >
                + Custom Item
              </Button>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Search dishes to add..."
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                className="pl-8 text-xs h-9 rounded-xl border-border bg-background"
              />
              {menuSearch && (
                <button
                  onClick={() => setMenuSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Menu Items Grid */}
            <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
              {filteredMenuItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleAddMenuItem(item)}
                  className="p-2.5 rounded-xl border border-border bg-background hover:border-primary hover:bg-primary/5 transition-all text-left flex flex-col justify-between group"
                >
                  <span className="font-bold text-xs text-foreground group-hover:text-primary transition-colors line-clamp-1">
                    {item.name}
                  </span>
                  <div className="flex items-center justify-between mt-1 text-[11px]">
                    <span className="font-semibold text-muted-foreground">
                      <Money paise={item.price} />
                    </span>
                    <span className="text-primary font-black text-xs opacity-0 group-hover:opacity-100 transition-opacity">
                      +
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ─── Right Panel: Itemized Bill & Calculation (7 Cols) ─── */}
        <div className="lg:col-span-7 bg-card border border-border rounded-2xl p-5 sm:p-6 shadow-soft-xs space-y-6">
          {/* Bill Receipt Header */}
          <div className="flex items-start justify-between pb-4 border-b border-border">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base sm:text-lg font-black text-foreground">
                  {selectedOrderNo
                    ? `Order Code #${selectedOrderNo} (${selectedTableName})`
                    : selectedTableName || 'Takeaway / Quick Bill'}
                </span>
                <Badge variant="outline" className="text-[10px] font-mono border-border">
                  {invoiceNumber}
                </Badge>
              </div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                <span>Restaurant: {restaurantName}</span>
                <span>•</span>
                <span>Cashier: {user?.name || 'Staff'}</span>
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={handleResetBill}
              className="text-xs h-8 text-rose-500 hover:text-rose-600 border-rose-500/20 hover:bg-rose-500/5 font-semibold"
            >
              Clear Bill
            </Button>
          </div>

          {/* Itemized Table */}
          {billItems.length === 0 ? (
            <div className="py-12 flex flex-col items-center justify-center text-center text-muted-foreground space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center text-muted-foreground">
                <Calculator className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-foreground">No items on this bill</h4>
                <p className="text-xs text-muted-foreground mt-0.5 max-w-xs">
                  Click on an active order code on the left or add menu items to generate a bill.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="grid grid-cols-12 text-[10px] font-black uppercase text-muted-foreground pb-1 border-b border-border">
                <span className="col-span-6">Item</span>
                <span className="col-span-3 text-center">Qty</span>
                <span className="col-span-2 text-right">Price</span>
                <span className="col-span-1 text-right">Del</span>
              </div>

              <div className="divide-y divide-border/50 max-h-64 overflow-y-auto pr-1">
                {billItems.map((item, idx) => (
                  <div key={item.id} className="grid grid-cols-12 items-center py-2 text-xs">
                    <div className="col-span-6 pr-2">
                      <div className="font-semibold text-foreground flex items-center gap-1.5">
                        {item.name}
                        {item.isCustom && (
                          <Badge variant="secondary" className="text-[9px] px-1 py-0 bg-primary/10 text-primary">
                            Custom
                          </Badge>
                        )}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        <Money paise={item.pricePaise} /> each
                      </div>
                    </div>

                    <div className="col-span-3 flex items-center justify-center gap-1.5">
                      <button
                        onClick={() => handleUpdateQty(idx, -1)}
                        className="w-5 h-5 rounded bg-muted hover:bg-muted-foreground/20 text-foreground font-bold flex items-center justify-center text-xs"
                      >
                        -
                      </button>
                      <span className="font-bold text-xs w-5 text-center">{item.quantity}</span>
                      <button
                        onClick={() => handleUpdateQty(idx, 1)}
                        className="w-5 h-5 rounded bg-muted hover:bg-muted-foreground/20 text-foreground font-bold flex items-center justify-center text-xs"
                      >
                        +
                      </button>
                    </div>

                    <div className="col-span-2 text-right font-bold text-foreground">
                      <Money paise={item.pricePaise * item.quantity} />
                    </div>

                    <div className="col-span-1 text-right">
                      <button
                        onClick={() => handleRemoveItem(idx)}
                        className="text-muted-foreground hover:text-rose-500 transition-colors p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5 ml-auto" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Discount & Tax Row */}
          {billItems.length > 0 && (
            <div className="p-3 rounded-xl bg-background border border-border space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                {/* Discount Select */}
                <div className="flex items-center gap-2">
                  <span className="font-bold text-muted-foreground">Discount:</span>
                  <div className="flex items-center gap-1">
                    {[0, 5, 10, 15].map((pct) => (
                      <button
                        key={pct}
                        onClick={() => {
                          setDiscountType('PERCENT');
                          setDiscountValue(pct);
                        }}
                        className={cn(
                          'px-2 py-0.5 rounded text-[11px] font-bold border transition-all',
                          discountType === 'PERCENT' && discountValue === pct
                            ? 'bg-primary text-primary-foreground border-primary'
                            : 'bg-card border-border text-muted-foreground hover:text-foreground'
                        )}
                      >
                        {pct === 0 ? 'None' : `${pct}%`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* GST Toggle */}
                <div className="flex items-center gap-2">
                  <span className="font-bold text-muted-foreground">GST (5%):</span>
                  <button
                    onClick={() => setApplyGst(!applyGst)}
                    className={cn(
                      'px-2 py-0.5 rounded text-[11px] font-bold border transition-all',
                      applyGst
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-card border-border text-muted-foreground'
                    )}
                  >
                    {applyGst ? 'Applied' : 'Exempt'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Calculations Summary */}
          {billItems.length > 0 && (
            <div className="space-y-1.5 text-xs pt-2 border-t border-border">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span className="font-semibold text-foreground">
                  <Money paise={calculations.subtotalPaise} />
                </span>
              </div>

              {calculations.discountPaise > 0 && (
                <div className="flex justify-between text-rose-500 font-semibold">
                  <span>Discount ({discountValue}{discountType === 'PERCENT' ? '%' : '₹'})</span>
                  <span>- <Money paise={calculations.discountPaise} /></span>
                </div>
              )}

              {applyGst && (
                <>
                  <div className="flex justify-between text-muted-foreground text-[11px]">
                    <span>CGST (2.5%)</span>
                    <span><Money paise={calculations.cgstPaise} /></span>
                  </div>
                  <div className="flex justify-between text-muted-foreground text-[11px]">
                    <span>SGST (2.5%)</span>
                    <span><Money paise={calculations.sgstPaise} /></span>
                  </div>
                </>
              )}

              {calculations.roundOffPaise !== 0 && (
                <div className="flex justify-between text-muted-foreground text-[11px]">
                  <span>Round Off</span>
                  <span>
                    {calculations.roundOffPaise > 0 ? '+' : ''}
                    <Money paise={calculations.roundOffPaise} />
                  </span>
                </div>
              )}

              <div className="flex justify-between items-baseline pt-3 border-t border-border font-black text-base sm:text-lg text-foreground">
                <span>Grand Total</span>
                <span className="text-xl sm:text-2xl text-primary font-black">
                  ₹{calculations.grandTotalRupees.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          )}

          {/* Payment Method Selector */}
          {billItems.length > 0 && (
            <div className="space-y-3 pt-2">
              <span className="text-xs font-bold text-foreground uppercase tracking-wider block">
                Payment Method
              </span>

              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => setPaymentMethod('CASH')}
                  className={cn(
                    'p-2.5 rounded-xl border flex flex-col items-center gap-1.5 text-xs font-bold transition-all',
                    paymentMethod === 'CASH'
                      ? 'border-emerald-600 bg-emerald-600/10 text-emerald-600 dark:text-emerald-400'
                      : 'border-border bg-card text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Banknote className="w-4 h-4" />
                  Cash
                </button>

                <button
                  onClick={() => setPaymentMethod('UPI')}
                  className={cn(
                    'p-2.5 rounded-xl border flex flex-col items-center gap-1.5 text-xs font-bold transition-all',
                    paymentMethod === 'UPI'
                      ? 'border-blue-600 bg-blue-600/10 text-blue-600 dark:text-blue-400'
                      : 'border-border bg-card text-muted-foreground hover:text-foreground'
                  )}
                >
                  <QrCode className="w-4 h-4" />
                  UPI / QR
                </button>

                <button
                  onClick={() => setPaymentMethod('CARD')}
                  className={cn(
                    'p-2.5 rounded-xl border flex flex-col items-center gap-1.5 text-xs font-bold transition-all',
                    paymentMethod === 'CARD'
                      ? 'border-indigo-600 bg-indigo-600/10 text-indigo-600 dark:text-indigo-400'
                      : 'border-border bg-card text-muted-foreground hover:text-foreground'
                  )}
                >
                  <CreditCard className="w-4 h-4" />
                  Card Swipe
                </button>
              </div>

              {/* Cash Calculator */}
              {paymentMethod === 'CASH' && (
                <div className="p-3 rounded-xl bg-background border border-border space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
                    <span>Cash Tendered:</span>
                    <div className="flex gap-1.5">
                      {[calculations.grandTotalRupees, 500, 1000, 2000].map((amt) => (
                        <button
                          key={amt}
                          onClick={() => setCashTendered(amt.toString())}
                          className="px-2 py-0.5 rounded text-[11px] font-bold bg-muted hover:bg-muted-foreground/20 text-foreground"
                        >
                          ₹{amt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-3 items-center">
                    <Input
                      type="number"
                      placeholder="Enter cash given by customer..."
                      value={cashTendered}
                      onChange={(e) => setCashTendered(e.target.value)}
                      className="text-xs h-9 rounded-xl border-border bg-card"
                    />
                    {calculations.tenderedRupees > 0 && (
                      <div className="text-right whitespace-nowrap">
                        <span className="text-[10px] text-muted-foreground block">Change Due</span>
                        <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                          ₹{calculations.changeDueRupees.toLocaleString('en-IN')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Action Buttons: Settle & Print */}
              <div className="grid grid-cols-2 gap-3 pt-3">
                <Button
                  variant="outline"
                  onClick={() => handlePrint(true)}
                  disabled={billItems.length === 0}
                  className="font-bold text-xs h-11 rounded-xl border-border"
                >
                  <Printer className="w-4 h-4 mr-2" />
                  Print Receipt
                </Button>

                <Button
                  variant="default"
                  onClick={handleSettleBill}
                  disabled={billItems.length === 0}
                  className="font-bold text-xs h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                >
                  <CheckCircle2 className="w-4 h-4 mr-2" />
                  Settle Bill
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ─── Add Custom Item Dialog ─── */}
      <Dialog open={isCustomItemOpen} onOpenChange={setIsCustomItemOpen}>
        <DialogContent className="sm:max-w-md bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-foreground">Add Custom Item</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Add any special dish, chef item, or custom fee not in the standard menu.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddCustomItem} className="space-y-4 py-2">
            <div>
              <label className="text-xs font-bold text-foreground mb-1 block">Item Name</label>
              <Input
                placeholder="e.g. Special Chef Salad, Extra Gravy, Delivery Pack"
                value={customItemName}
                onChange={(e) => setCustomItemName(e.target.value)}
                className="text-xs h-9 rounded-xl"
                autoFocus
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-foreground mb-1 block">Price (₹)</label>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="e.g. 150"
                  value={customItemPriceRupees}
                  onChange={(e) => setCustomItemPriceRupees(e.target.value)}
                  className="text-xs h-9 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-foreground mb-1 block">Quantity</label>
                <Input
                  type="number"
                  min="1"
                  value={customItemQty}
                  onChange={(e) => setCustomItemQty(e.target.value)}
                  className="text-xs h-9 rounded-xl"
                />
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsCustomItemOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" className="bg-primary hover:bg-primary/90 text-xs font-bold">
                Add to Bill
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── Settlement Success Modal ─── */}
      <Dialog open={isSuccessModalOpen} onOpenChange={setIsSuccessModalOpen}>
        <DialogContent className="sm:max-w-md bg-card border-border text-center">
          <div className="py-4 flex flex-col items-center space-y-3">
            <div className="w-14 h-14 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div>
              <DialogTitle className="text-lg font-black text-foreground">
                Bill Ready for Settle!
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-1">
                Invoice {settledBillData?.invoiceNumber} prepared. Print receipt to complete and decipher code.
              </DialogDescription>
            </div>

            {settledBillData && (
              <div className="w-full p-4 rounded-xl bg-background border border-border text-left text-xs space-y-2 font-mono">
                <div className="flex justify-between text-muted-foreground">
                  <span>Order / Table:</span>
                  <span className="font-bold text-foreground">{settledBillData.tableName}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Total Payable:</span>
                  <span className="font-bold text-emerald-600 text-sm">
                    ₹{settledBillData.grandTotalRupees.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Method:</span>
                  <span className="font-bold text-foreground">{settledBillData.paymentMethod}</span>
                </div>
                {settledBillData.changeDueRupees > 0 && (
                  <div className="flex justify-between text-emerald-600 font-bold">
                    <span>Change Returned:</span>
                    <span>₹{settledBillData.changeDueRupees.toLocaleString('en-IN')}</span>
                  </div>
                )}
              </div>
            )}

            <div className="flex gap-2 w-full pt-2">
              <Button
                variant="default"
                onClick={() => handlePrint(true)}
                className="flex-1 text-xs font-bold rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                <Printer className="w-4 h-4 mr-1.5" />
                Print & Decipher Code
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ─── DEDICATED 80MM THERMAL RECEIPT PORTAL (Appended to document.body for strictly 1-page print) ─── */}
      {isMounted &&
        typeof document !== 'undefined' &&
        createPortal(
          <div id="thermal-receipt-print-portal">
            {/* Header: Particular Restaurant Name Only */}
            <div style={{ textAlign: 'center', marginBottom: '6px' }}>
              <div
                style={{
                  fontSize: '15px',
                  fontWeight: '900',
                  margin: '0 0 2px 0',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                  lineHeight: '1.2',
                }}
              >
                {receiptData.restaurantName.toUpperCase()}
              </div>
              <div style={{ fontSize: '10px', fontWeight: 'bold', letterSpacing: '0.5px', textTransform: 'uppercase' }}>
                TAX INVOICE / DINING RECEIPT
              </div>
              <div style={{ borderBottom: '1px dashed #000', margin: '4px 0' }} />
            </div>

            {/* Metadata */}
            <div style={{ fontSize: '10px', marginBottom: '4px', lineHeight: '1.3' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Bill: {receiptData.invoiceNumber}</span>
                <span style={{ fontWeight: 'bold' }}>{receiptData.tableName}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Date: {receiptData.dateStr}</span>
                <span>Staff: {receiptData.cashier}</span>
              </div>
            </div>

            <div style={{ borderBottom: '1px dashed #000', margin: '4px 0' }} />

            {/* Itemized Table */}
            <div style={{ fontSize: '10px', marginBottom: '4px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', marginBottom: '3px' }}>
                <span style={{ flex: 1 }}>ITEM</span>
                <span style={{ width: '30px', textAlign: 'center' }}>QTY</span>
                <span style={{ width: '48px', textAlign: 'right' }}>RATE</span>
                <span style={{ width: '52px', textAlign: 'right' }}>AMT</span>
              </div>
              <div style={{ borderBottom: '1px dotted #000', marginBottom: '3px' }} />

              {receiptData.items.map((item: any, i: number) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2.5px' }}>
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingRight: '4px' }}>
                    {item.name} {item.isCustom ? '(*)' : ''}
                  </span>
                  <span style={{ width: '30px', textAlign: 'center' }}>{item.quantity}</span>
                  <span style={{ width: '48px', textAlign: 'right' }}>₹{(item.pricePaise / 100).toFixed(0)}</span>
                  <span style={{ width: '52px', textAlign: 'right', fontWeight: 'bold' }}>
                    ₹{((item.pricePaise * item.quantity) / 100).toFixed(0)}
                  </span>
                </div>
              ))}
            </div>

            <div style={{ borderBottom: '1px dashed #000', margin: '4px 0' }} />

            {/* Financial Totals */}
            <div style={{ fontSize: '10px', lineHeight: '1.3' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Subtotal:</span>
                <span>₹{(receiptData.subtotalPaise / 100).toFixed(2)}</span>
              </div>

              {receiptData.discountPaise > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
                  <span>Discount:</span>
                  <span>-₹{(receiptData.discountPaise / 100).toFixed(2)}</span>
                </div>
              )}

              {applyGst && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>CGST (2.5%):</span>
                    <span>₹{(receiptData.cgstPaise / 100).toFixed(2)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>SGST (2.5%):</span>
                    <span>₹{(receiptData.sgstPaise / 100).toFixed(2)}</span>
                  </div>
                </>
              )}

              {receiptData.roundOffPaise !== 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Round Off:</span>
                  <span>
                    {receiptData.roundOffPaise > 0 ? '+' : ''}
                    ₹{(receiptData.roundOffPaise / 100).toFixed(2)}
                  </span>
                </div>
              )}

              <div style={{ borderBottom: '1px solid #000', margin: '3px 0' }} />

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: '900', margin: '3px 0' }}>
                <span>TOTAL PAYABLE:</span>
                <span>₹{receiptData.grandTotalRupees.toLocaleString('en-IN')}</span>
              </div>

              <div style={{ borderBottom: '1px dashed #000', margin: '3px 0' }} />

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Payment:</span>
                <span style={{ fontWeight: 'bold' }}>{receiptData.paymentMethod} (PAID)</span>
              </div>

              {receiptData.paymentMethod === 'CASH' && receiptData.tenderedRupees > 0 && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Tendered:</span>
                    <span>₹{receiptData.tenderedRupees}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
                    <span>Change Returned:</span>
                    <span>₹{receiptData.changeDueRupees}</span>
                  </div>
                </>
              )}
            </div>

            <div style={{ borderBottom: '1px dashed #000', margin: '6px 0' }} />

            {/* Footer */}
            <div style={{ textAlign: 'center', fontSize: '10px', marginTop: '4px', lineHeight: '1.3' }}>
              <div style={{ fontWeight: 'bold' }}>Thank you for dining with us!</div>
              <div>Please visit again!</div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
