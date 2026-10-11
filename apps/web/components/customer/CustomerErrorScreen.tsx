'use client';

import React from 'react';
import { Clock, QrCode, RotateCcw, HelpCircle, UtensilsCrossed } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { RestaurantThemeProvider } from '@/components/RestaurantThemeProvider';

interface CustomerErrorScreenProps {
  type: 'closed' | 'invalid_qr' | 'generic';
  restaurantName?: string;
  tableNumber?: string;
  brandColor?: string | null;
  customMessage?: string;
  onRetry: () => void;
}

export function CustomerErrorScreen({
  type,
  restaurantName = 'DirectDish Dining',
  tableNumber,
  brandColor,
  customMessage,
  onRetry,
}: CustomerErrorScreenProps) {
  const isClosed = type === 'closed';
  const isInvalidQr = type === 'invalid_qr';

  return (
    <RestaurantThemeProvider brandColor={brandColor}>
      <div className="min-h-screen bg-background text-foreground flex flex-col justify-between p-6 sm:p-8 font-sans">
        {/* Top Minimal Restaurant Header */}
        <div className="flex items-center justify-between pb-6 border-b border-border">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-primary text-primary-foreground font-black text-base flex items-center justify-center shadow-soft-xs">
              {restaurantName.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="font-extrabold text-base text-foreground leading-tight">
                {restaurantName}
              </h2>
              {tableNumber && (
                <span className="text-xs text-muted-foreground font-medium">
                  Table #{tableNumber}
                </span>
              )}
            </div>
          </div>

          <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
            <UtensilsCrossed className="w-4 h-4 opacity-50" />
          </div>
        </div>

        {/* Center Card Content */}
        <div className="max-w-md w-full mx-auto py-12 text-center space-y-6 animate-in fade-in zoom-in-95 duration-300">
          {/* Circular Badge Icon */}
          <div
            className={`w-24 h-24 rounded-3xl mx-auto flex items-center justify-center shadow-soft-lg ${
              isClosed
                ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                : 'bg-destructive/10 text-destructive border border-destructive/20'
            }`}
          >
            {isClosed ? (
              <Clock className="w-12 h-12 stroke-[2.2]" />
            ) : (
              <QrCode className="w-12 h-12 stroke-[2.2]" />
            )}
          </div>

          {/* Heading & Friendly Subtitle */}
          <div className="space-y-2.5">
            <h1 className="text-2xl sm:text-3xl font-black text-foreground tracking-tight">
              {isClosed
                ? 'Kitchen Not Accepting Orders'
                : isInvalidQr
                ? 'Invalid Table QR Code'
                : 'Unable to Load Menu'}
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-sm mx-auto font-normal">
              {customMessage ||
                (isClosed
                  ? 'This restaurant is currently closed or has temporarily paused incoming orders.'
                  : isInvalidQr
                  ? 'This table QR code is inactive, expired, or was scanned incorrectly.'
                  : 'We were unable to reach the restaurant server at this moment.')}
            </p>
          </div>

          {/* Advice to Ask Staff Box */}
          <div className="p-4 rounded-2xl bg-card border border-border shadow-soft-xs text-left flex items-start gap-3">
            <HelpCircle className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <span className="font-extrabold text-foreground block">
                What should you do?
              </span>
              <p className="text-muted-foreground leading-relaxed">
                {isClosed
                  ? 'Please check with your server or a restaurant staff member for operating hours and manual ordering.'
                  : 'Please call your waiter or a staff member to provide an updated QR sheet or place your table order directly.'}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-2">
            <Button
              onClick={onRetry}
              className="w-full sm:w-auto px-8 h-12 rounded-2xl font-black text-sm shadow-soft-md gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Check Again</span>
            </Button>
          </div>
        </div>

        {/* Bottom Footer Note */}
        <div className="text-center text-xs text-muted-foreground/60 pt-6">
          Powered by DirectDish · Contact restaurant staff for immediate service
        </div>
      </div>
    </RestaurantThemeProvider>
  );
}
