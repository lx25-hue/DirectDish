'use client';

import React from 'react';
import { StaffOrder } from '@/lib/staff-api';
import { formatRupees } from '@/lib/cart';

interface KitchenTicketPrintProps {
  order: StaffOrder | null;
  restaurantName?: string;
  showPrices?: boolean;
}

export function KitchenTicketPrint({
  order,
  restaurantName = 'DIRECTDISH KITCHEN',
  showPrices = false,
}: KitchenTicketPrintProps) {
  if (!order) return null;

  return (
    <div id="thermal-receipt-print-portal" className="hidden print:block">
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #thermal-receipt-print-portal, #thermal-receipt-print-portal * {
            visibility: visible !important;
          }
          #thermal-receipt-print-portal {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 72mm !important;
            max-width: 80mm !important;
            margin: 0 !important;
            padding: 3mm !important;
            background: #fff !important;
            color: #000 !important;
            font-family: 'Courier New', Courier, monospace !important;
            display: block !important;
            z-index: 999999 !important;
          }
          @page {
            size: 80mm auto;
            margin: 0mm;
          }
        }
      `}</style>
      <div style={{ textAlign: 'center', marginBottom: '8px' }}>
        <h2 style={{ fontSize: '16px', fontWeight: 'bold', margin: '0 0 2px 0' }}>
          {restaurantName.toUpperCase()}
        </h2>
        <div style={{ fontSize: '11px', letterSpacing: '1px' }}>KITCHEN ORDER TICKET</div>
        <div style={{ borderBottom: '1px dashed #000', margin: '6px 0' }}></div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
        <span style={{ fontSize: '18px', fontWeight: '900' }}>
          TABLE: {order.table?.tableNumber || '?'}
        </span>
        <span style={{ fontSize: '16px', fontWeight: 'bold' }}>
          #{order.orderNo}
        </span>
      </div>

      <div style={{ fontSize: '11px', color: '#333', marginBottom: '4px' }}>
        Time: {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })} ({new Date(order.createdAt).toLocaleDateString()})
      </div>

      {(order.customerName || order.customerPhone) && (
        <div style={{ fontSize: '12px', fontWeight: 'bold', marginBottom: '6px' }}>
          GUEST: {order.customerName || 'Walk-in'}{order.customerPhone ? ` [${order.customerPhone}]` : ''}
        </div>
      )}

      <div style={{ borderBottom: '2px solid #000', marginBottom: '6px' }}></div>

      {/* Item List */}
      <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '8px' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid #000', textAlign: 'left', fontSize: '12px' }}>
            <th style={{ padding: '2px 0', width: '20%' }}>QTY</th>
            <th style={{ padding: '2px 0', width: showPrices ? '55%' : '80%' }}>ITEM</th>
            {showPrices && <th style={{ padding: '2px 0', width: '25%', textAlign: 'right' }}>AMT</th>}
          </tr>
        </thead>
        <tbody>
          {(order.items || []).map((item, idx) => (
            <tr key={idx} style={{ borderBottom: '1px dotted #ccc', verticalAlign: 'top' }}>
              <td style={{ padding: '4px 0', fontSize: '15px', fontWeight: 'bold' }}>
                {item.quantity}×
              </td>
              <td style={{ padding: '4px 0', fontSize: '14px', fontWeight: 'bold' }}>
                {item.name}
                {item.notes && (
                  <div style={{ fontSize: '12px', fontWeight: 'normal', fontStyle: 'italic', marginTop: '2px' }}>
                    ** NOTE: {item.notes} **
                  </div>
                )}
              </td>
              {showPrices && (
                <td style={{ padding: '4px 0', fontSize: '13px', textAlign: 'right' }}>
                  {formatRupees(item.price * item.quantity)}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      {/* Customer Note */}
      {order.customerNote && (
        <div style={{ border: '1px dashed #000', padding: '4px', margin: '6px 0', fontSize: '12px' }}>
          <strong>CUSTOMER NOTE:</strong> {order.customerNote}
        </div>
      )}

      {showPrices && (
        <>
          <div style={{ borderTop: '1px dashed #000', margin: '6px 0' }}></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', fontWeight: 'bold' }}>
            <span>ESTIMATED TOTAL:</span>
            <span>{formatRupees(order.total)}</span>
          </div>
        </>
      )}

      <div style={{ borderBottom: '1px dashed #000', margin: '8px 0' }}></div>
      <div style={{ textAlign: 'center', fontSize: '10px', textTransform: 'uppercase' }}>
        *** DIRECTDISH POS TICKET ***
      </div>
    </div>
  );
}

/**
 * Triggers standard browser print dialog for an order
 */
export function triggerOrderPrint(order: StaffOrder, setPrintingOrder: (o: StaffOrder | null) => void) {
  setPrintingOrder(order);
  // Short delay to allow DOM to render before print dialog
  setTimeout(() => {
    window.print();
  }, 100);
}
