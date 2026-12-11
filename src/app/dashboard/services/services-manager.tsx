"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import {
  BedDouble,
  CalendarRange,
  Clock,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import type { PricingUnit, Service, ServiceType } from "@/types/database";
import { SUPPORTED_CURRENCIES, formatPrice } from "@/lib/format";
import {
  SERVICE_TYPE_OPTIONS,
  getServiceTypeLabel,
  hasRoomEligibleServices,
} from "@/lib/fostering";
import {
  createServiceAction,
  deleteServiceAction,
  toggleServiceActiveAction,
  updateCurrencyAction,
  updateServiceAction,
  type ServiceActionState,
} from "./actions";

const initialState: ServiceActionState = {};
const DURATION_OPTIONS = [30, 45, 60, 90, 120, 180, 240];

export function ServicesManager({
  services,
  currency,
  isReadOnly,
}: {
  services: Service[];
  currency: string;
  isReadOnly: boolean;
}) {
  const [createState, createFormAction, isCreating] = useActionState(
    createServiceAction,
    initialState
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedCurrency, setSelectedCurrency] = useState<string>(currency);
  const [feedback, setFeedback] = useState<ServiceActionState | null>(null);
  const [isPending, startTransition] = useTransition();

  // Controlled fields for dynamic Add form
  const [newType, setNewType] = useState<ServiceType>("grooming");
  const [newPricingUnit, setNewPricingUnit] =
    useState<PricingUnit>("per_session");

  const effectiveNewUnit: PricingUnit =
    newType === "fostering"
      ? "per_day"
      : newType === "sitting"
        ? newPricingUnit
        : "per_session";

  const roomsUnlocked = hasRoomEligibleServices(services);

  function handleCurrencyChange(nextCode: string) {
    if (isReadOnly) return;
    setSelectedCurrency(nextCode);
    setFeedback(null);
    startTransition(async () => {
      const res = await updateCurrencyAction(nextCode);
      setFeedback(res);
    });
  }

  function handleToggle(service: Service) {
    setFeedback(null);
    startTransition(async () => {
      await toggleServiceActiveAction(service.id, !service.is_active);
    });
  }

  function handleDelete(service: Service) {
    if (!confirm(`Delete "${service.name}"?`)) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteServiceAction(service.id);
      setFeedback(res);
    });
  }

  return (
    <div className="space-y-6">
      {/* Quick Shop Currency Switcher */}
      <section className="bg-white rounded-2xl border border-stone-200/80 px-5 py-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-bold text-stone-900">Shop currency</div>
          <p className="text-xs text-stone-500">
            Applies to all service prices, fostering rooms, dashboard totals,
            and your public booking page.
          </p>
        </div>
        <select
          aria-label="Shop currency"
          disabled={isReadOnly || isPending}
          value={selectedCurrency}
          onChange={(e) => handleCurrencyChange(e.target.value)}
          className="rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm font-semibold text-stone-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:opacity-50"
        >
          {SUPPORTED_CURRENCIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.label}
            </option>
          ))}
        </select>
      </section>

      {/* Fostering / Sitting Rooms Shortcut (only shown once fostering/sitting is added) */}
      {roomsUnlocked && (
        <section className="rounded-2xl border border-teal-200 bg-teal-50/70 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-9 w-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
              <BedDouble className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-teal-950">
                Fostering &amp; Sitting Rooms Unlocked
              </div>
              <p className="text-xs text-teal-900/80 mt-0.5">
                Set up AC / Non-AC &amp; Premium / Economy rooms, how many cells
                you have, and manage live cell availability on the hall-seat
                grid.
              </p>
            </div>
          </div>
          <Link
            href="/dashboard/rooms"
            className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition shrink-0"
          >
            Manage Rooms &amp; Cells →
          </Link>
        </section>
      )}

      {/* Add Service Form */}
      {!isReadOnly && (
        <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs">
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <Plus className="h-4 w-4 text-teal-600" />
            Add a new service
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            Offer grooming, walking, sitting, multi-day fostering/boarding (per
            day for 1 pet), or any custom &ldquo;Other&rdquo; service — with
            optional custom prices for Dogs, Cats, and Other pets.
          </p>

          {createState.error && (
            <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-800">
              {createState.error}
            </div>
          )}
          {createState.success && (
            <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">
              {createState.success}
            </div>
          )}

          <form action={createFormAction} className="mt-4 space-y-4">
            <input type="hidden" name="pricingUnit" value={effectiveNewUnit} />

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-4">
                <label
                  htmlFor="service-type"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Service category
                </label>
                <select
                  id="service-type"
                  name="serviceType"
                  value={newType}
                  onChange={(e) => {
                    const next = e.target.value as ServiceType;
                    setNewType(next);
                    if (next === "fostering") setNewPricingUnit("per_day");
                    else if (next !== "sitting")
                      setNewPricingUnit("per_session");
                  }}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900 bg-white focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                >
                  {SERVICE_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-5">
                <label
                  htmlFor="service-name"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Service name *
                </label>
                <input
                  id="service-name"
                  name="name"
                  type="text"
                  required
                  placeholder={
                    newType === "fostering"
                      ? "e.g. Pet Fostering / Overnight Stay"
                      : newType === "sitting"
                        ? "e.g. Home Pet Sitting"
                        : newType === "other"
                          ? "e.g. Nail Trim & Ear Cleaning"
                          : "e.g. Full Grooming, Bath & Brush"
                  }
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              {newType === "sitting" ? (
                <div className="sm:col-span-3">
                  <label
                    htmlFor="service-pricing-unit"
                    className="block text-xs font-semibold text-stone-700 mb-1"
                  >
                    Billing basis
                  </label>
                  <select
                    id="service-pricing-unit"
                    value={newPricingUnit}
                    onChange={(e) =>
                      setNewPricingUnit(e.target.value as PricingUnit)
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900 bg-white"
                  >
                    <option value="per_day">Per day (1 to many days)</option>
                    <option value="per_session">Single session</option>
                  </select>
                </div>
              ) : effectiveNewUnit === "per_day" ? (
                <div className="sm:col-span-3">
                  <div className="block text-xs font-semibold text-stone-700 mb-1">
                    Stay duration
                  </div>
                  <div className="rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs font-semibold text-teal-800 flex items-center gap-1.5">
                    <CalendarRange className="h-3.5 w-3.5 shrink-0" />
                    Custom (1 to many days)
                  </div>
                </div>
              ) : (
                <div className="sm:col-span-3">
                  <label
                    htmlFor="service-duration"
                    className="block text-xs font-semibold text-stone-700 mb-1"
                  >
                    Duration
                  </label>
                  <select
                    id="service-duration"
                    name="durationMinutes"
                    defaultValue={60}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900 bg-white focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  >
                    {DURATION_OPTIONS.map((mins) => (
                      <option key={mins} value={mins}>
                        {mins} min
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Service Note (required for Other, optional for all others) */}
            <div>
              <label
                htmlFor="service-note"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                {newType === "other"
                  ? "What type of service is this? (required for Other) *"
                  : "Service note / what's included (optional)"}
              </label>
              <input
                id="service-note"
                name="serviceNote"
                type="text"
                required={newType === "other"}
                placeholder={
                  newType === "other"
                    ? "e.g. Medicated bath, Vet pickup & drop-off, Dental cleaning"
                    : newType === "fostering"
                      ? "e.g. Includes 2 meals/day, daily walks, photo updates"
                      : "e.g. Includes bath, nail trim, and blow dry"
                }
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            {/* Base price + Custom Per-Pet Pricing (Dog / Cat / Other) */}
            <div className="rounded-xl bg-stone-50/70 border border-stone-200/80 p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-stone-800">
                Pricing ({selectedCurrency}) —{" "}
                {effectiveNewUnit === "per_day"
                  ? "per day for 1 pet"
                  : "per session"}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label
                    htmlFor="service-price"
                    className="block text-xs font-semibold text-stone-700 mb-1"
                  >
                    Default price *
                  </label>
                  <input
                    id="service-price"
                    name="price"
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    placeholder="25"
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="service-price-dog"
                    className="block text-xs font-semibold text-stone-700 mb-1"
                  >
                    Dog price (opt.)
                  </label>
                  <input
                    id="service-price-dog"
                    name="priceDog"
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Same as default"
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="service-price-cat"
                    className="block text-xs font-semibold text-stone-700 mb-1"
                  >
                    Cat price (opt.)
                  </label>
                  <input
                    id="service-price-cat"
                    name="priceCat"
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Same as default"
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="service-price-other"
                    className="block text-xs font-semibold text-stone-700 mb-1"
                  >
                    Other pet (opt.)
                  </label>
                  <input
                    id="service-price-other"
                    name="priceOther"
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Same as default"
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
                  />
                </div>
              </div>
              <p className="text-[11px] text-stone-500">
                Leave Dog, Cat, or Other blank to use the default price. For
                Fostering/Sitting, total cost is automatically calculated per
                day for 1 pet.
              </p>
            </div>

            <button
              type="submit"
              disabled={isCreating}
              className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
            >
              {isCreating ? "Adding..." : "Add service"}
            </button>
          </form>
        </section>
      )}

      {/* Feedback banner */}
      {feedback?.error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-800">
          {feedback.error}
        </div>
      )}
      {feedback?.success && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">
          {feedback.success}
        </div>
      )}

      {/* Existing services list */}
      <section className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-stone-100 flex items-center justify-between">
          <h2 className="text-base font-bold text-stone-900">
            Your services ({services.length})
          </h2>
        </div>

        {services.length === 0 ? (
          <div className="p-8 text-center text-sm text-stone-500">
            No services yet. Add your first grooming, fostering, or sitting
            service above.
          </div>
        ) : (
          <ul className="divide-y divide-stone-100">
            {services.map((service) => {
              const isPerDay = service.pricing_unit === "per_day";
              const unitSuffix = isPerDay ? "/day (1 pet)" : "";
              const hasCustomPetPrices =
                service.price_dog != null ||
                service.price_cat != null ||
                service.price_other != null;

              return (
                <li key={service.id} className="px-5 sm:px-6 py-4">
                  {editingId === service.id ? (
                    <EditServiceRow
                      service={service}
                      currency={selectedCurrency}
                      onCancel={() => setEditingId(null)}
                      onDone={(res) => {
                        setEditingId(null);
                        setFeedback(res);
                      }}
                    />
                  ) : (
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-semibold ${
                              service.is_active
                                ? "text-stone-900"
                                : "text-stone-400 line-through"
                            }`}
                          >
                            {service.name}
                          </span>
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200/70 font-semibold">
                            {getServiceTypeLabel(service.service_type)}
                          </span>
                          {!service.is_active && (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 font-medium">
                              Hidden
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-sm text-stone-600">
                          <span className="font-semibold text-teal-700">
                            {formatPrice(
                              Number(service.price),
                              selectedCurrency
                            )}
                            {unitSuffix}
                          </span>
                          {isPerDay ? (
                            <span className="inline-flex items-center gap-1 text-xs text-stone-500">
                              <CalendarRange className="h-3.5 w-3.5" />
                              Custom 1 to many days
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs text-stone-500">
                              <Clock className="h-3.5 w-3.5" />
                              {service.duration_minutes} min
                            </span>
                          )}
                        </div>

                        {hasCustomPetPrices && (
                          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600">
                            {service.price_dog != null && (
                              <span className="px-2 py-0.5 rounded-md bg-stone-100 font-medium">
                                Dog:{" "}
                                {formatPrice(
                                  Number(service.price_dog),
                                  selectedCurrency
                                )}
                                {isPerDay ? "/day" : ""}
                              </span>
                            )}
                            {service.price_cat != null && (
                              <span className="px-2 py-0.5 rounded-md bg-stone-100 font-medium">
                                Cat:{" "}
                                {formatPrice(
                                  Number(service.price_cat),
                                  selectedCurrency
                                )}
                                {isPerDay ? "/day" : ""}
                              </span>
                            )}
                            {service.price_other != null && (
                              <span className="px-2 py-0.5 rounded-md bg-stone-100 font-medium">
                                Other:{" "}
                                {formatPrice(
                                  Number(service.price_other),
                                  selectedCurrency
                                )}
                                {isPerDay ? "/day" : ""}
                              </span>
                            )}
                          </div>
                        )}

                        {service.service_note && (
                          <p className="text-xs text-stone-500 flex items-center gap-1">
                            <StickyNote className="h-3.5 w-3.5 text-stone-400 shrink-0" />
                            <span>{service.service_note}</span>
                          </p>
                        )}
                      </div>

                      {!isReadOnly && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleToggle(service)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-medium text-stone-700 hover:bg-stone-50 transition cursor-pointer"
                            title={
                              service.is_active
                                ? "Hide from booking page"
                                : "Show on booking page"
                            }
                          >
                            {service.is_active ? (
                              <>
                                <EyeOff className="h-3.5 w-3.5" />
                                Hide
                              </>
                            ) : (
                              <>
                                <Eye className="h-3.5 w-3.5" />
                                Show
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setEditingId(service.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-medium text-stone-700 hover:bg-stone-50 transition cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>

                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleDelete(service)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-xs font-medium text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function EditServiceRow({
  service,
  currency,
  onCancel,
  onDone,
}: {
  service: Service;
  currency: string;
  onCancel: () => void;
  onDone: (res: ServiceActionState) => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [editType, setEditType] = useState<ServiceType>(
    service.service_type ?? "grooming"
  );
  const [editPricingUnit, setEditPricingUnit] = useState<PricingUnit>(
    service.pricing_unit ?? "per_session"
  );

  const effectiveUnit: PricingUnit =
    editType === "fostering"
      ? "per_day"
      : editType === "sitting"
        ? editPricingUnit
        : "per_session";

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const res = await updateServiceAction({}, formData);
      onDone(res);
    });
  }

  return (
    <form action={handleSubmit} className="space-y-3">
      <input type="hidden" name="id" value={service.id} />
      <input type="hidden" name="pricingUnit" value={effectiveUnit} />

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-3">
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Category
          </label>
          <select
            name="serviceType"
            value={editType}
            onChange={(e) => {
              const next = e.target.value as ServiceType;
              setEditType(next);
              if (next === "fostering") setEditPricingUnit("per_day");
              else if (next !== "sitting") setEditPricingUnit("per_session");
            }}
            className="w-full rounded-xl border border-stone-300 px-2.5 py-2 text-sm bg-white"
          >
            {SERVICE_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-6">
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Service name
          </label>
          <input
            name="name"
            type="text"
            required
            defaultValue={service.name}
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
        </div>

        {editType === "sitting" ? (
          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Billing basis
            </label>
            <select
              value={editPricingUnit}
              onChange={(e) =>
                setEditPricingUnit(e.target.value as PricingUnit)
              }
              className="w-full rounded-xl border border-stone-300 px-2.5 py-2 text-sm bg-white"
            >
              <option value="per_day">Per day</option>
              <option value="per_session">Per session</option>
            </select>
          </div>
        ) : effectiveUnit === "per_session" ? (
          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Duration
            </label>
            <select
              name="durationMinutes"
              defaultValue={service.duration_minutes}
              className="w-full rounded-xl border border-stone-300 px-2.5 py-2 text-sm bg-white"
            >
              {DURATION_OPTIONS.map((mins) => (
                <option key={mins} value={mins}>
                  {mins} min
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="sm:col-span-3 flex items-end">
            <span className="w-full rounded-xl bg-teal-50 border border-teal-200 px-3 py-2 text-xs font-semibold text-teal-800 text-center">
              Per day (1–many days)
            </span>
          </div>
        )}
      </div>

      <div>
        <label className="block text-xs font-semibold text-stone-700 mb-1">
          {editType === "other" ? "Service type note *" : "Note (optional)"}
        </label>
        <input
          name="serviceNote"
          type="text"
          required={editType === "other"}
          defaultValue={service.service_note ?? ""}
          className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Default ({currency})
          </label>
          <input
            name="price"
            type="number"
            min={0}
            step="0.01"
            required
            defaultValue={service.price}
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Dog (opt.)
          </label>
          <input
            name="priceDog"
            type="number"
            min={0}
            step="0.01"
            defaultValue={service.price_dog ?? ""}
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Cat (opt.)
          </label>
          <input
            name="priceCat"
            type="number"
            min={0}
            step="0.01"
            defaultValue={service.price_cat ?? ""}
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Other pet (opt.)
          </label>
          <input
            name="priceOther"
            type="number"
            min={0}
            step="0.01"
            defaultValue={service.price_other ?? ""}
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={isPending}
          className="py-2 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
        >
          {isPending ? "Saving..." : "Save changes"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1 py-2 px-3 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-100 text-xs font-semibold cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
          Cancel
        </button>
      </div>
    </form>
  );
}
