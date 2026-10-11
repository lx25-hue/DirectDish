'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import jsQR from 'jsqr';
import {
  QrCode,
  Camera,
  X,
  AlertCircle,
  CheckCircle2,
  Users,
  UtensilsCrossed,
  ArrowRight,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { fetchPublicMenu, PublicMenuResponse } from '@/lib/api';

interface ScanResultData {
  slug: string;
  token: string;
  url: string;
  restaurantName: string;
  tableNumber: string;
  capacity?: number;
  isOccupied: boolean;
  status: 'FILLED' | 'BLANK';
}

export function QrScannerModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameIdRef = useRef<number | null>(null);

  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [scannedResult, setScannedResult] = useState<ScanResultData | null>(null);

  const stopCamera = useCallback(() => {
    if (animationFrameIdRef.current) {
      cancelAnimationFrame(animationFrameIdRef.current);
      animationFrameIdRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsScanning(false);
  }, []);

  const parseQrText = (text: string): { slug: string; token: string } | null => {
    try {
      const clean = text.trim();
      // Format 1: full URL https://domain/r/:slug/t/:token
      // Format 2: relative path /r/:slug/t/:token
      const path = clean.startsWith('http') ? new URL(clean).pathname : clean;
      const match = path.match(/\/r\/([^/]+)\/t\/([^/?#]+)/i);
      if (match && match[1] && match[2]) {
        return { slug: match[1], token: match[2] };
      }

      // Format 3: direct key string slug:token
      if (clean.includes(':')) {
        const parts = clean.split(':');
        if (parts.length === 2 && parts[0] && parts[1]) {
          return { slug: parts[0].trim(), token: parts[1].trim() };
        }
      }

      return null;
    } catch {
      return null;
    }
  };

  const verifyScannedQr = useCallback(
    async (slug: string, token: string, originalUrl: string) => {
      setIsVerifying(true);
      try {
        const menuData: PublicMenuResponse = await fetchPublicMenu(slug, token);
        const isOccupied =
          menuData.table.isOccupied !== undefined
            ? Boolean(menuData.table.isOccupied)
            : menuData.table.status === 'FILLED';

        setScannedResult({
          slug,
          token,
          url: `/r/${slug}/t/${token}`,
          restaurantName: menuData.restaurant.name || slug,
          tableNumber: menuData.table.tableNumber || 'Table',
          capacity: menuData.table.capacity || 4,
          isOccupied,
          status: isOccupied ? 'FILLED' : 'BLANK',
        });
        toast.success(
          `Detected: ${menuData.restaurant.name} • ${menuData.table.tableNumber}`
        );
      } catch (err: any) {
        toast.error(
          err?.message || 'Invalid or unrecognized DirectDish table QR code.'
        );
        // Restart scanning after brief pause
        setTimeout(() => {
          setIsVerifying(false);
          scanFrame();
        }, 1800);
      } finally {
        setIsVerifying(false);
      }
    },
    []
  );

  const scanFrame = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d', { willReadFrequently: true });

    if (video.readyState === video.HAVE_ENOUGH_DATA && context) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'dontInvert',
      });

      if (code && code.data) {
        const parsed = parseQrText(code.data);
        if (parsed) {
          stopCamera();
          verifyScannedQr(parsed.slug, parsed.token, code.data);
          return;
        }
      }
    }

    animationFrameIdRef.current = requestAnimationFrame(scanFrame);
  }, [stopCamera, verifyScannedQr]);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setScannedResult(null);
    setIsVerifying(false);

    try {
      if (!navigator?.mediaDevices?.getUserMedia) {
        throw new Error('Camera access is not supported by your browser.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 } },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        await videoRef.current.play();
      }

      setHasCameraPermission(true);
      setIsScanning(true);
      animationFrameIdRef.current = requestAnimationFrame(scanFrame);
    } catch (err: any) {
      setHasCameraPermission(false);
      setCameraError(
        err.name === 'NotAllowedError'
          ? 'Camera permission was denied. Please allow camera permissions to scan table QR codes.'
          : err.message || 'Unable to access camera.'
      );
    }
  }, [scanFrame]);

  useEffect(() => {
    if (isOpen) {
      startCamera();
    } else {
      stopCamera();
      setScannedResult(null);
      setCameraError(null);
    }

    return () => {
      stopCamera();
    };
  }, [isOpen, startCamera, stopCamera]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col relative animate-in fade-in zoom-in-95 duration-200">
        {/* Modal Top Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-orange-500/10 border border-orange-500/20 text-orange-400 flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-black text-sm text-white flex items-center gap-2">
                Scan Table QR Code
              </h3>
              <p className="text-[11px] text-slate-400">
                Point your camera at any table stand QR code
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Viewport & Camera Section */}
        <div className="relative aspect-square sm:aspect-[4/3] bg-black flex items-center justify-center overflow-hidden">
          <video
            ref={videoRef}
            className={`w-full h-full object-cover ${
              scannedResult ? 'filter blur-sm brightness-50' : ''
            }`}
          />
          <canvas ref={canvasRef} className="hidden" />

          {/* Scanner Overlay Guide */}
          {!scannedResult && isScanning && (
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none p-6">
              <div className="relative w-56 h-56 sm:w-64 sm:h-64 border-2 border-orange-500/50 rounded-2xl flex items-center justify-center overflow-hidden shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]">
                {/* Laser animation bar */}
                <div className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-orange-400 to-transparent shadow-[0_0_12px_#ea580c] animate-pulse top-1/2 -translate-y-1/2" />
                {/* Corner Accents */}
                <span className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-orange-400" />
                <span className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-orange-400" />
                <span className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-orange-400" />
                <span className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-orange-400" />
              </div>
              <p className="mt-4 text-xs font-semibold text-white/90 bg-slate-900/80 px-3 py-1 rounded-full border border-slate-700 backdrop-blur">
                Align QR inside the box
              </p>
            </div>
          )}

          {/* Verifying / Loading Overlay */}
          {isVerifying && (
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-6 text-center z-10">
              <RefreshCw className="w-8 h-8 text-orange-400 animate-spin" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-white">Verifying Table QR...</p>
                <p className="text-xs text-slate-400">
                  Checking restaurant & table occupancy status
                </p>
              </div>
            </div>
          )}

          {/* Camera Permission / Error message */}
          {cameraError && (
            <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center gap-3 p-6 text-center">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-xs">
                <p className="text-sm font-bold text-white">Camera Unavailable</p>
                <p className="text-xs text-slate-400">{cameraError}</p>
              </div>
              <Button
                size="sm"
                onClick={startCamera}
                className="mt-2 bg-slate-800 hover:bg-slate-700 text-white text-xs rounded-xl"
              >
                Try Again
              </Button>
            </div>
          )}

          {/* Scanned Result Card Overlay */}
          {scannedResult && (
            <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-md flex flex-col justify-between p-5 z-20 animate-in fade-in duration-200">
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                      Table Verified
                    </span>
                  </div>
                  <Badge
                    className={
                      scannedResult.status === 'FILLED'
                        ? 'bg-rose-500/20 text-rose-300 border-rose-500/30 text-[11px] font-bold'
                        : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30 text-[11px] font-bold'
                    }
                  >
                    {scannedResult.status === 'FILLED'
                      ? '● FILLED (Active Diners)'
                      : '○ BLANK (Ready for Diners)'}
                  </Badge>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-orange-400 uppercase tracking-wider block">
                        Restaurant
                      </span>
                      <h4 className="text-lg font-black text-white">
                        {scannedResult.restaurantName}
                      </h4>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        Table
                      </span>
                      <span className="text-base font-black text-white font-mono">
                        {scannedResult.tableNumber}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      <span>Capacity: {scannedResult.capacity} Guests</span>
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      slug: {scannedResult.slug}
                    </span>
                  </div>
                </div>

                {scannedResult.status === 'FILLED' ? (
                  <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-amber-300">
                    ⚠️ This table has an active dining session in progress. You can add more dishes or view existing orders.
                  </div>
                ) : (
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-xs text-emerald-300">
                    ✨ Table is blank and ready. Tap below to browse menu and order.
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-4">
                <Button
                  onClick={() => {
                    onClose();
                    router.push(scannedResult.url);
                  }}
                  className="w-full h-11 bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-orange-600/20 flex items-center justify-center gap-2"
                >
                  <span>Open Menu for {scannedResult.tableNumber}</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setScannedResult(null);
                    startCamera();
                  }}
                  className="w-full bg-slate-900 border-slate-800 text-slate-300 text-xs hover:bg-slate-800"
                >
                  <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                  <span>Scan Another Table</span>
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Note */}
        <div className="p-3.5 bg-slate-950 border-t border-slate-800 text-center text-[11px] text-slate-500">
          Camera stream processed locally in real time &bull; No image uploads
        </div>
      </div>
    </div>
  );
}
