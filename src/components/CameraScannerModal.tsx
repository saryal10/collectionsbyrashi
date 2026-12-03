import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ImageUp,
  RefreshCw,
  SwitchCamera,
  X,
} from 'lucide-react';
import {
  BrowserCodeReader,
  BrowserMultiFormatReader,
  HTMLCanvasElementLuminanceSource,
  IScannerControls,
} from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';

// Work around @zxing/browser bug where tempCanvasElement starts as undefined
// while getTempCanvasElement checks `null === this.tempCanvasElement`, which
// causes `rotate()` to throw "Could not create a Canvas element." under TRY_HARDER.
const luminanceProto = HTMLCanvasElementLuminanceSource.prototype as unknown as {
  getTempCanvasElement?: (this: {
    tempCanvasElement?: HTMLCanvasElement | null;
    canvas: HTMLCanvasElement;
  }) => HTMLCanvasElement;
};
if (luminanceProto.getTempCanvasElement) {
  luminanceProto.getTempCanvasElement = function () {
    if (!this.tempCanvasElement) {
      const tempCanvasElement = (this.canvas.ownerDocument || document).createElement('canvas');
      tempCanvasElement.width = this.canvas.width;
      tempCanvasElement.height = this.canvas.height;
      this.tempCanvasElement = tempCanvasElement;
    }
    return this.tempCanvasElement;
  };
}

interface CameraScannerModalProps {
  onCodeDetected: (code: string) => { matched: boolean; message: string };
  onClose: () => void;
}

function createBarcodeReader(): BrowserMultiFormatReader {
  const hints = new Map<DecodeHintType, unknown>();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.CODE_128,
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.CODE_39,
    BarcodeFormat.QR_CODE,
  ]);
  hints.set(DecodeHintType.TRY_HARDER, true);
  return new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 180 });
}

async function decodeImageFileWithOrientations(
  reader: BrowserMultiFormatReader,
  objectUrl: string
): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Unable to load image'));
    el.src = objectUrl;
  });

  const natW = img.naturalWidth || 400;
  const natH = img.naturalHeight || 200;
  const maxDim = Math.max(natW, natH);
  const scales = maxDim < 750 ? [2, 1] : [Math.min(1, 1400 / maxDim)];
  const pad = 28;

  // Fast-path with browser-native BarcodeDetector when supported (Android Chrome / Desktop Chrome)
  const BarcodeDetectorCtor = (
    window as unknown as {
      BarcodeDetector?: new (opts?: { formats?: string[] }) => {
        detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
      };
    }
  ).BarcodeDetector;

  for (const scale of scales) {
    const w = Math.max(1, Math.round(natW * scale));
    const h = Math.max(1, Math.round(natH * scale));

    for (const angleDeg of [0, 90]) {
      const canvas = document.createElement('canvas');
      const swap = angleDeg === 90;
      canvas.width = (swap ? h : w) + pad * 2;
      canvas.height = (swap ? w : h) + pad * 2;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = scale <= 1;
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      if (angleDeg !== 0) {
        ctx.rotate((angleDeg * Math.PI) / 180);
      }
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
      ctx.restore();

      if (BarcodeDetectorCtor && angleDeg === 0) {
        try {
          const detector = new BarcodeDetectorCtor({
            formats: ['code_128', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_39', 'qr_code'],
          });
          const detected = await detector.detect(canvas);
          const hit = detected.find((d) => d.rawValue?.trim())?.rawValue?.trim();
          if (hit) return hit;
        } catch {
          // Fall through to ZXing
        }
      }

      try {
        const res = reader.decodeFromCanvas(canvas);
        const text = res.getText().trim();
        if (text) return text;
      } catch {
        // Try center band crop (isolates 1D barcode away from hangtag text above/below)
        if (angleDeg === 0) {
          try {
            const bandCanvas = document.createElement('canvas');
            const bandH = Math.max(40, Math.round(h * 0.55));
            const srcY = Math.max(0, Math.round((natH - natH * 0.55) / 2));
            bandCanvas.width = w + pad * 2;
            bandCanvas.height = bandH + pad * 2;
            const bctx = bandCanvas.getContext('2d');
            if (bctx) {
              bctx.fillStyle = '#FFFFFF';
              bctx.fillRect(0, 0, bandCanvas.width, bandCanvas.height);
              bctx.imageSmoothingEnabled = scale <= 1;
              bctx.drawImage(
                img,
                0,
                srcY,
                natW,
                Math.round(natH * 0.55),
                pad,
                pad,
                w,
                bandH
              );
              const bandRes = reader.decodeFromCanvas(bandCanvas);
              const bandText = bandRes.getText().trim();
              if (bandText) return bandText;
            }
          } catch {
            // Continue to next orientation/scale
          }
        }
      }
    }
  }

  const fallback = await reader.decodeFromImageUrl(objectUrl);
  return fallback.getText().trim();
}

export const CameraScannerModal: React.FC<CameraScannerModalProps> = ({
  onCodeDetected,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const lastScanRef = useRef<{ code: string; timestamp: number }>({
    code: '',
    timestamp: 0,
  });

  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceIndex, setSelectedDeviceIndex] = useState<number>(0);
  const [useExplicitDevice, setUseExplicitDevice] = useState(false);
  const [continuousMode, setContinuousMode] = useState(true);
  const [cameraState, setCameraState] = useState<'starting' | 'active' | 'error'>('starting');
  const [errorMessage, setErrorMessage] = useState('');
  const [scanStatus, setScanStatus] = useState<{
    matched: boolean;
    message: string;
  } | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const stopActiveStream = () => {
    try {
      controlsRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
    controlsRef.current = null;
    const videoEl = videoRef.current;
    if (videoEl?.srcObject instanceof MediaStream) {
      for (const track of videoEl.srcObject.getTracks()) {
        track.stop();
      }
      videoEl.srcObject = null;
    }
  };

  useEffect(() => {
    let cancelled = false;
    const reader = createBarcodeReader();

    const startCamera = async () => {
      stopActiveStream();
      setCameraState('starting');
      setErrorMessage('');

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraState('error');
        setErrorMessage(
          'Live camera streaming is not supported in this browser context. You can snap a barcode photo below or use a USB/Bluetooth BCR.'
        );
        return;
      }

      try {
        const availableDevices = await BrowserCodeReader.listVideoInputDevices().catch(
          () => []
        );
        if (!cancelled && availableDevices.length > 0) {
          setDevices(availableDevices);
        }

        const videoEl = videoRef.current;
        if (!videoEl || cancelled) return;

        const onDecode = (result?: { getText: () => string }) => {
          if (!result || cancelled) return;
          const code = result.getText().trim();
          if (!code) return;

          const now = Date.now();
          if (
            lastScanRef.current.code === code &&
            now - lastScanRef.current.timestamp < 1500
          ) {
            return;
          }
          lastScanRef.current = { code, timestamp: now };

          const outcome = onCodeDetected(code);
          setScanStatus(outcome);

          if (!continuousMode && outcome.matched) {
            stopActiveStream();
            onClose();
          }
        };

        let controls: IScannerControls;
        if (useExplicitDevice && availableDevices[selectedDeviceIndex]?.deviceId) {
          controls = await reader.decodeFromVideoDevice(
            availableDevices[selectedDeviceIndex].deviceId,
            videoEl,
            onDecode
          );
        } else {
          controls = await reader.decodeFromConstraints(
            {
              video: {
                facingMode: { ideal: 'environment' },
                width: { ideal: 1280 },
                height: { ideal: 720 },
              },
              audio: false,
            },
            videoEl,
            onDecode
          );
        }

        if (cancelled) {
          controls.stop();
          return;
        }

        controlsRef.current = controls;
        setCameraState('active');
      } catch (err) {
        if (cancelled) return;
        setCameraState('error');
        setErrorMessage(
          err instanceof Error && err.message
            ? `Camera unavailable: ${err.message}. Allow camera permissions or upload a barcode photo below.`
            : 'Unable to access camera. Allow camera permissions or upload a barcode photo below.'
        );
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopActiveStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDeviceIndex, useExplicitDevice, retryCount, continuousMode]);

  const handleSwitchCamera = () => {
    if (devices.length <= 1) return;
    setUseExplicitDevice(true);
    setSelectedDeviceIndex((prev) => (prev + 1) % devices.length);
  };

  const handlePhotoScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    try {
      const reader = createBarcodeReader();
      const code = await decodeImageFileWithOrientations(reader, objectUrl);
      const outcome = onCodeDetected(code);
      setScanStatus(outcome);
      if (!continuousMode && outcome.matched) {
        stopActiveStream();
        onClose();
      }
    } catch {
      setScanStatus({
        matched: false,
        message: 'No readable Code-128 barcode detected in that photo. Try a clearer close-up.',
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
      e.target.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-scanner-title"
    >
      <div className="w-full max-w-lg bg-white border border-[#EAE4DC] rounded-xl overflow-hidden my-8">
        <div className="px-5 py-3.5 border-b border-[#EAE4DC] flex items-center justify-between bg-[#FAF8F5]">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-[#991B1B]" />
            <h3 id="camera-scanner-title" className="text-sm font-semibold text-[#1C1917]">
              Cell Phone / Tablet Camera Barcode Scanner
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              stopActiveStream();
              onClose();
            }}
            aria-label="Close camera scanner"
            className="p-1.5 rounded-lg text-[#57534E] hover:bg-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#1C1917] border border-[#EAE4DC] flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`w-full h-full object-cover ${
                cameraState === 'active' ? 'opacity-100' : 'opacity-20'
              }`}
            />

            {/* Target Aiming Guide */}
            {cameraState === 'active' && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-8 top-1/2 -translate-y-1/2 h-24 border-2 border-[#F5C67A]/85 rounded-lg shadow-[0_0_0_9999px_rgba(0,0,0,0.28)]"
              >
                <div className="absolute inset-x-3 top-1/2 h-0.5 bg-[#991B1B]/80" />
              </div>
            )}

            {cameraState === 'starting' && (
              <p className="absolute text-xs font-medium text-[#FAF8F5] px-4 text-center">
                Starting rear camera for Code-128 scanning...
              </p>
            )}

            {cameraState === 'error' && (
              <div className="absolute inset-0 p-5 flex flex-col items-center justify-center text-center bg-[#1C1917]/90 text-[#FAF8F5] space-y-3">
                <p className="text-xs leading-relaxed text-[#E7D7C9] max-w-xs">
                  {errorMessage}
                </p>
                <button
                  type="button"
                  onClick={() => setRetryCount((c) => c + 1)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#991B1B] text-white text-xs font-semibold"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Camera</span>
                </button>
              </div>
            )}
          </div>

          {scanStatus && (
            <div
              role="status"
              className={`px-3.5 py-2.5 rounded-lg text-xs font-medium flex items-center gap-2 ${
                scanStatus.matched
                  ? 'bg-[#16A34A]/10 text-[#15803D]'
                  : 'bg-[#991B1B]/10 text-[#991B1B]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{scanStatus.message}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-[#57534E] cursor-pointer">
              <input
                type="checkbox"
                checked={continuousMode}
                onChange={(e) => setContinuousMode(e.target.checked)}
                className="rounded border-[#D6CFC5] text-[#991B1B]"
              />
              <span>Keep camera open for multiple scans</span>
            </label>

            <div className="flex items-center gap-2">
              {devices.length > 1 && (
                <button
                  type="button"
                  onClick={handleSwitchCamera}
                  className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-lg border border-[#EAE4DC] bg-[#FAF8F5] hover:bg-[#F3EFE9] text-xs font-medium text-[#1C1917] whitespace-nowrap"
                >
                  <SwitchCamera className="w-3.5 h-3.5 text-[#991B1B]" />
                  <span>Switch Camera</span>
                </button>
              )}

              <label className="cursor-pointer inline-flex items-center gap-1.5 py-1.5 px-3 rounded-lg border border-[#EAE4DC] bg-white hover:bg-[#FAF8F5] text-xs font-medium text-[#1C1917] whitespace-nowrap">
                <ImageUp className="w-3.5 h-3.5 text-[#991B1B]" />
                <span>Scan Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoScan}
                  className="sr-only"
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
