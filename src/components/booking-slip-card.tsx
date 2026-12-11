"use client";

import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import {
  CheckCircle2,
  Download,
  MapPin,
  PawPrint,
  Phone,
  Printer,
} from "lucide-react";
import { formatTime12h } from "@/lib/format";
import {
  buildBookingQrPayload,
  encodeCode39Modules,
  formatBookingRef,
  type BookingSlipData,
} from "@/lib/booking-slip";

export function BookingSlipCard({
  slip,
  title = "Booking Confirmation Slip",
  subtitle = "Keep this slip as proof of your booking and show the QR or barcode at the shop.",
}: {
  slip: BookingSlipData;
  title?: string;
  subtitle?: string;
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [downloading, setDownloading] = useState<boolean>(false);

  const bookingRef = useMemo(
    () => formatBookingRef(slip.bookingId),
    [slip.bookingId]
  );

  const scheduleLabel = useMemo(() => {
    if (slip.checkInDate && slip.checkOutDate) {
      const days = slip.totalDays ?? 1;
      return `${slip.checkInDate} → ${slip.checkOutDate} (${days} ${
        days === 1 ? "day" : "days"
      })`;
    }
    return `${slip.bookingDate}, ${formatTime12h(slip.startTime)} – ${formatTime12h(slip.endTime)}`;
  }, [
    slip.bookingDate,
    slip.startTime,
    slip.endTime,
    slip.checkInDate,
    slip.checkOutDate,
    slip.totalDays,
  ]);

  const qrPayload = useMemo(
    () => buildBookingQrPayload(slip, scheduleLabel),
    [slip, scheduleLabel]
  );

  const barcodeModules = useMemo(
    () => encodeCode39Modules(bookingRef),
    [bookingRef]
  );

  const totalBarcodeUnits = useMemo(
    () => barcodeModules.reduce((sum, m) => sum + m.width, 0),
    [barcodeModules]
  );

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrPayload, {
      width: 240,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#1c1917", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        // QR generation fallback ignored
      });
    return () => {
      active = false;
    };
  }, [qrPayload]);

  async function handleDownloadPng() {
    setDownloading(true);
    try {
      const width = 920;
      const rows: Array<[string, string]> = [
        ["Booking Ref", bookingRef],
        ["Service", slip.serviceName],
        ["Schedule", scheduleLabel],
      ];
      if (slip.roomLabel) rows.push(["Room & Cell", slip.roomLabel]);
      if (slip.serviceNote) rows.push(["Service Note", slip.serviceNote]);
      rows.push(["Client", slip.ownerName]);
      rows.push(["Pet", `${slip.petName} (${slip.petType})`]);
      rows.push(["Phone", slip.phone]);
      if (slip.address) rows.push(["Address", slip.address]);
      rows.push([
        "Payment",
        slip.paymentStatus === "paid" ? "PAID" : "Unpaid (Pay at shop)",
      ]);

      const headerHeight = 165;
      const rowHeight = 44;
      const detailsHeight = rows.length * rowHeight + 90;
      const footerHeight = 250;
      const height = headerHeight + detailsHeight + footerHeight;

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // White card background
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);

      // Top teal header bar
      ctx.fillStyle = "#0d9488";
      ctx.fillRect(0, 0, width, headerHeight);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 34px system-ui, -apple-system, sans-serif";
      ctx.fillText(slip.businessName, 44, 68);

      ctx.fillStyle = "#ccfbf1";
      ctx.font = "600 18px system-ui, -apple-system, sans-serif";
      ctx.fillText("OFFICIAL BOOKING PROOF • PAW&BOOK", 44, 102);

      const contactBits = [slip.businessPhone, slip.businessAddress]
        .filter(Boolean)
        .join("  •  ");
      if (contactBits) {
        ctx.fillStyle = "#f0fdfa";
        ctx.font = "500 15px system-ui, -apple-system, sans-serif";
        ctx.fillText(contactBits.slice(0, 75), 44, 134);
      }

      // Ref pill top-right
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      ctx.fillRect(width - 250, 42, 206, 56);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 22px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText(bookingRef, width - 147, 78);
      ctx.textAlign = "left";

      // Detail rows + QR on right
      const qrSize = 200;
      const qrX = width - qrSize - 48;
      const qrY = headerHeight + 34;

      let y = headerHeight + 52;
      const maxValWidth = qrX - 240;

      for (const [label, value] of rows) {
        ctx.fillStyle = "#78716c";
        ctx.font = "600 16px system-ui, -apple-system, sans-serif";
        ctx.fillText(label, 44, y);

        ctx.fillStyle = "#1c1917";
        ctx.font = "bold 17px system-ui, -apple-system, sans-serif";
        const clipped =
          value.length > 44 && maxValWidth < 460
            ? `${value.slice(0, 42)}…`
            : value;
        ctx.fillText(clipped, 195, y);

        ctx.strokeStyle = "#f5f5f4";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(44, y + 14);
        ctx.lineTo(qrX - 24, y + 14);
        ctx.stroke();

        y += rowHeight;
      }

      // Total price highlight box
      const totalY = Math.max(y + 12, qrY + qrSize + 24);
      ctx.fillStyle = "#f0fdfa";
      ctx.fillRect(44, totalY, width - 88, 62);
      ctx.strokeStyle = "#99f6e4";
      ctx.lineWidth = 2;
      ctx.strokeRect(44, totalY, width - 88, 62);

      ctx.fillStyle = "#115e59";
      ctx.font = "bold 20px system-ui, -apple-system, sans-serif";
      ctx.fillText("TOTAL AMOUNT", 66, totalY + 38);

      ctx.fillStyle = "#0f766e";
      ctx.font = "bold 28px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(slip.priceLabel, width - 66, totalY + 41);
      ctx.textAlign = "left";

      // Draw QR code image
      if (qrDataUrl) {
        await new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(qrX - 8, qrY - 8, qrSize + 16, qrSize + 16);
            ctx.strokeStyle = "#e7e5e4";
            ctx.lineWidth = 2;
            ctx.strokeRect(qrX - 8, qrY - 8, qrSize + 16, qrSize + 16);
            ctx.drawImage(img, qrX, qrY, qrSize, qrSize);
            ctx.fillStyle = "#57534e";
            ctx.font = "600 13px system-ui, -apple-system, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("SCAN TO VERIFY", qrX + qrSize / 2, qrY + qrSize + 26);
            ctx.textAlign = "left";
            resolve();
          };
          img.onerror = () => resolve();
          img.src = qrDataUrl;
        });
      }

      // Draw scannable Code-39 Barcode at the bottom
      const barcodeTop = totalY + 92;
      const barcodeHeight = 76;
      const barcodeMaxWidth = width - 160;
      const unitWidth = Math.min(3.2, barcodeMaxWidth / totalBarcodeUnits);
      const barcodeWidth = totalBarcodeUnits * unitWidth;
      let bx = (width - barcodeWidth) / 2;

      ctx.fillStyle = "#1c1917";
      for (const mod of barcodeModules) {
        const w = mod.width * unitWidth;
        if (mod.isBar) {
          ctx.fillRect(bx, barcodeTop, w, barcodeHeight);
        }
        bx += w;
      }

      ctx.fillStyle = "#44403c";
      ctx.font = "bold 18px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText(bookingRef, width / 2, barcodeTop + barcodeHeight + 28);

      ctx.fillStyle = "#a8a29e";
      ctx.font = "500 13px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        "Generated via Paw&Book • Present this slip at check-in",
        width / 2,
        barcodeTop + barcodeHeight + 56
      );

      // Trigger PNG file download
      const link = document.createElement("a");
      link.download = `PawAndBook-Slip-${bookingRef}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } finally {
      setDownloading(false);
    }
  }

  function handlePrint() {
    window.print();
  }

  // Compute SVG barcode rects
  let svgX = 0;
  const barcodeRects = barcodeModules.map((mod, idx) => {
    const x = svgX;
    svgX += mod.width;
    return mod.isBar ? (
      <rect key={idx} x={x} y={0} width={mod.width} height={46} fill="#1c1917" />
    ) : null;
  });

  return (
    <div className="bg-white rounded-2xl border border-emerald-200 shadow-sm overflow-hidden print:border-stone-300 print:shadow-none">
      {/* Header */}
      <div className="bg-gradient-to-r from-teal-700 to-teal-600 text-white px-5 sm:px-6 py-5 print:bg-teal-700">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {slip.businessLogoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={slip.businessLogoUrl}
                alt={slip.businessName}
                className="h-11 w-11 rounded-xl object-cover bg-white border border-white/30 shrink-0"
              />
            ) : (
              <div className="h-11 w-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <PawPrint className="h-5 w-5 text-white" />
              </div>
            )}
            <div className="text-left min-w-0">
              <div className="text-lg font-extrabold leading-tight truncate">
                {slip.businessName}
              </div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-teal-100">
                {title}
              </div>
            </div>
          </div>

          <div className="text-right">
            <div className="inline-block rounded-lg bg-white/15 px-3 py-1 font-mono text-sm font-bold tracking-wider">
              {bookingRef}
            </div>
            <div className="mt-1 text-[11px] text-teal-100 flex items-center justify-end gap-1">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {slip.bookingStatus === "cancelled"
                ? "Cancelled"
                : slip.bookingStatus === "completed"
                  ? "Completed"
                  : "Confirmed"}
            </div>
          </div>
        </div>

        {(slip.businessPhone || slip.businessAddress) && (
          <div className="mt-3 pt-2.5 border-t border-white/15 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-teal-50">
            {slip.businessPhone && (
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3 w-3" />
                {slip.businessPhone}
              </span>
            )}
            {slip.businessAddress && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {slip.businessAddress}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Body: Details + QR */}
      <div className="p-5 sm:p-6 space-y-5">
        <p className="text-xs text-stone-500 text-left print:hidden">
          {subtitle}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-start">
          {/* Booking details table */}
          <div className="sm:col-span-8 rounded-xl bg-stone-50 border border-stone-200/80 p-4 text-left text-sm space-y-2">
            <div className="flex justify-between gap-2">
              <span className="text-stone-500">Service</span>
              <span className="font-semibold text-stone-900 text-right">
                {slip.serviceName}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-stone-500">Schedule</span>
              <span className="font-semibold text-stone-900 text-right">
                {scheduleLabel}
              </span>
            </div>
            {slip.roomLabel && (
              <div className="flex justify-between gap-2">
                <span className="text-stone-500">Room &amp; Cell</span>
                <span className="font-semibold text-teal-800 text-right">
                  {slip.roomLabel}
                </span>
              </div>
            )}
            {slip.serviceNote && (
              <div className="flex justify-between gap-2">
                <span className="text-stone-500">Service note</span>
                <span className="font-semibold text-stone-900 text-right">
                  {slip.serviceNote}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-stone-500">Owner &amp; Pet</span>
              <span className="font-semibold text-stone-900 text-right">
                {slip.ownerName} ({slip.petName} — {slip.petType})
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-stone-500">Phone</span>
              <span className="font-semibold text-stone-900 text-right">
                {slip.phone}
              </span>
            </div>
            {slip.address && (
              <div className="flex justify-between gap-2">
                <span className="text-stone-500">Address</span>
                <span className="font-semibold text-stone-900 text-right">
                  {slip.address}
                </span>
              </div>
            )}
            <div className="flex justify-between items-center border-t border-stone-200 pt-2.5 mt-1">
              <span className="text-stone-600 font-semibold">
                {slip.paymentStatus === "paid"
                  ? "Total (Paid)"
                  : "Total (Pay at shop)"}
              </span>
              <span className="text-base font-extrabold text-teal-700">
                {slip.priceLabel}
              </span>
            </div>
          </div>

          {/* Scannable QR Code */}
          <div className="sm:col-span-4 flex flex-col items-center justify-center rounded-xl border border-stone-200 bg-white p-3.5">
            {qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrDataUrl}
                alt={`QR code for booking ${bookingRef}`}
                className="h-36 w-36 object-contain"
              />
            ) : (
              <div className="h-36 w-36 rounded-lg bg-stone-100 animate-pulse" />
            )}
            <span className="mt-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-500">
              Scan QR Proof
            </span>
          </div>
        </div>

        {/* Scannable Code-39 Barcode */}
        <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50/50 px-4 py-3 text-center">
          <svg
            viewBox={`0 0 ${totalBarcodeUnits} 46`}
            preserveAspectRatio="none"
            className="mx-auto h-12 w-full max-w-[340px]"
            role="img"
            aria-label={`Barcode ${bookingRef}`}
          >
            {barcodeRects}
          </svg>
          <div className="mt-1 font-mono text-xs font-bold tracking-[0.22em] text-stone-700">
            {bookingRef}
          </div>
        </div>

        {/* Download & Print Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1 print:hidden">
          <button
            type="button"
            disabled={downloading || !qrDataUrl}
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-bold transition shadow-xs cursor-pointer"
          >
            <Download className="h-4 w-4" />
            {downloading ? "Preparing Slip..." : "Download Slip (PNG)"}
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 text-sm font-semibold transition cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            Print / Save PDF
          </button>
        </div>
      </div>
    </div>
  );
}
