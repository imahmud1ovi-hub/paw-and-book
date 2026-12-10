"use client";

import { useActionState, useState, useTransition } from "react";
import { Clock, Eye, EyeOff, Pencil, Plus, Trash2, X } from "lucide-react";
import type { Service } from "@/types/database";
import { SUPPORTED_CURRENCIES, formatPrice } from "@/lib/format";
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
            Applies to all service prices, your dashboard totals, and your
            public booking page.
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

      {/* Add Service Form */}
      {!isReadOnly && (
        <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs">
        <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
          <Plus className="h-4 w-4 text-teal-600" />
          Add a new service
        </h2>
        <p className="mt-1 text-sm text-stone-600">
          Services appear on your public booking page for pet owners to choose from.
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

        <form
          action={createFormAction}
          className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-5">
            <label
              htmlFor="service-name"
              className="block text-xs font-semibold text-stone-700 mb-1"
            >
              Service name
            </label>
            <input
              id="service-name"
              name="name"
              type="text"
              required
              placeholder="e.g. Full Grooming, Bath & Brush"
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="service-price"
              className="block text-xs font-semibold text-stone-700 mb-1"
            >
              Price ({selectedCurrency})
            </label>
            <input
              id="service-price"
              name="price"
              type="number"
              min={0}
              step="1"
              required
              placeholder="45"
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="sm:col-span-2">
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

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={isCreating}
              className="w-full py-2 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
            >
              {isCreating ? "Adding..." : "Add"}
            </button>
          </div>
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
            No services yet. Add your first grooming or sitting service above.
          </div>
        ) : (
          <ul className="divide-y divide-stone-100">
            {services.map((service) => (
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
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-semibold ${
                            service.is_active
                              ? "text-stone-900"
                              : "text-stone-400 line-through"
                          }`}
                        >
                          {service.name}
                        </span>
                        {!service.is_active && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 font-medium">
                            Hidden
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-3 text-sm text-stone-600">
                        <span className="font-semibold text-teal-700">
                          {formatPrice(Number(service.price), selectedCurrency)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-stone-500">
                          <Clock className="h-3.5 w-3.5" />
                          {service.duration_minutes} min
                        </span>
                      </div>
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
            ))}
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

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const res = await updateServiceAction({}, formData);
      onDone(res);
    });
  }

  return (
    <form
      action={handleSubmit}
      className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
    >
      <input type="hidden" name="id" value={service.id} />

      <div className="sm:col-span-5">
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

      <div className="sm:col-span-2">
        <label className="block text-xs font-semibold text-stone-700 mb-1">
          Price ({currency})
        </label>
        <input
          name="price"
          type="number"
          min={0}
          step="1"
          required
          defaultValue={service.price}
          className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
        />
      </div>

      <div className="sm:col-span-2">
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

      <div className="sm:col-span-3 flex items-center gap-2">
        <button
          type="submit"
          disabled={isPending}
          className="flex-1 py-2 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
        >
          {isPending ? "Saving..." : "Save"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="p-2 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-100 cursor-pointer"
          title="Cancel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </form>
  );
}
