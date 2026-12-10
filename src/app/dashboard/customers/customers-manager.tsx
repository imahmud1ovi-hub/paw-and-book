"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  MapPin,
  MessageCircle,
  PawPrint,
  Pencil,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import type { Customer } from "@/types/database";
import { buildWhatsAppUrl } from "@/lib/format";
import { PET_TYPE_OPTIONS } from "@/lib/pet-types";
import {
  createCustomerAction,
  deleteCustomerAction,
  updateCustomerAction,
  type CustomerActionState,
} from "./actions";

const initialState: CustomerActionState = {};

export function CustomersManager({
  customers,
  isReadOnly,
}: {
  customers: Customer[];
  isReadOnly: boolean;
}) {
  const [createState, createFormAction, isCreating] = useActionState(
    createCustomerAction,
    initialState
  );
  const [query, setQuery] = useState("");
  const [petTypeFilter, setPetTypeFilter] = useState("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<CustomerActionState | null>(null);
  const [isPending, startTransition] = useTransition();

  const petTypeChoices = useMemo(() => {
    const set = new Set<string>(PET_TYPE_OPTIONS);
    for (const c of customers) {
      if (c.pet_type) set.add(c.pet_type);
    }
    return Array.from(set);
  }, [customers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, "");
    return customers.filter((c) => {
      if (
        petTypeFilter !== "all" &&
        (c.pet_type || "Dog").toLowerCase() !== petTypeFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      const hay = [
        c.owner_name,
        c.phone,
        c.address,
        c.pet_name,
        c.pet_type,
        c.vaccine_info,
        c.allergies,
        c.notes,
        c.contact_note,
      ]
        .join(" ")
        .toLowerCase();
      if (hay.includes(q)) return true;
      if (qDigits && c.phone.replace(/\D/g, "").includes(qDigits)) return true;
      return false;
    });
  }, [customers, query, petTypeFilter]);

  function handleDelete(customer: Customer) {
    if (isReadOnly) return;
    if (
      !confirm(
        `Delete record for ${customer.owner_name} (${customer.pet_name})? This also removes their bookings.`
      )
    ) {
      return;
    }
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteCustomerAction(customer.id);
      setFeedback(res);
    });
  }

  async function handleCopyPhone(id: string, phone: string) {
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard may be restricted
    }
  }

  return (
    <div className="space-y-6">
      {/* Add Customer + Pet Form */}
      {!isReadOnly && (
        <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs">
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <Plus className="h-4 w-4 text-teal-600" />
            Add customer &amp; pet record
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            Save customer contact details, pet type, vaccine history, allergies,
            and care notes privately for your shop.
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

          <form action={createFormAction} className="mt-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="ownerName"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Customer name *
                </label>
                <input
                  id="ownerName"
                  name="ownerName"
                  type="text"
                  required
                  placeholder="e.g. Amina Rahman"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="petName"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Pet name *
                </label>
                <input
                  id="petName"
                  name="petName"
                  type="text"
                  required
                  placeholder="e.g. Milo"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="petType"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Pet type *
                </label>
                <select
                  id="petType"
                  name="petType"
                  defaultValue="Dog"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                >
                  {PET_TYPE_OPTIONS.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="phone"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Phone (international format)
                </label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  placeholder="e.g. +351 912 345 678"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="address"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Address (optional)
                </label>
                <input
                  id="address"
                  name="address"
                  type="text"
                  placeholder="Street, City — for pickup / home service"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="vaccineInfo"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Vaccine info
                </label>
                <input
                  id="vaccineInfo"
                  name="vaccineInfo"
                  type="text"
                  placeholder="e.g. Rabies & DHPP up to date"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="allergies"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Allergies
                </label>
                <input
                  id="allergies"
                  name="allergies"
                  type="text"
                  placeholder="e.g. Chicken treats, scented shampoo"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="notes"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Care notes
              </label>
              <textarea
                id="notes"
                name="notes"
                rows={2}
                placeholder="e.g. Shy around loud dryers, prefers gentle brushing"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <button
              type="submit"
              disabled={isCreating}
              className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
            >
              {isCreating ? "Saving..." : "Save record"}
            </button>
          </form>
        </section>
      )}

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

      {/* Records List + Search */}
      <section className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-stone-900">
            Customer &amp; pet records ({filtered.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <select
              value={petTypeFilter}
              onChange={(e) => setPetTypeFilter(e.target.value)}
              aria-label="Filter by pet type"
              className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-sm text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
            >
              <option value="all">All pets</option>
              {petTypeChoices.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>

            <div className="relative flex-1 sm:w-64">
              <Search className="h-4 w-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, phone, pet, address..."
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-stone-500">
            {customers.length === 0
              ? "No customer & pet records yet. Add one above or wait for your first online booking."
              : "No records match your search."}
          </div>
        ) : (
          <ul className="divide-y divide-stone-100">
            {filtered.map((customer) => {
              const whatsappUrl = buildWhatsAppUrl(customer.phone);
              return (
                <li key={customer.id} className="px-5 sm:px-6 py-4">
                  {editingId === customer.id && !isReadOnly ? (
                    <EditCustomerRow
                      customer={customer}
                      onCancel={() => setEditingId(null)}
                      onDone={(res) => {
                        setEditingId(null);
                        setFeedback(res);
                      }}
                    />
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-2 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-stone-900">
                            {customer.owner_name}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-xs font-semibold text-teal-800">
                            <PawPrint className="h-3 w-3" />
                            {customer.pet_name}
                          </span>
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-stone-100 border border-stone-200 text-xs font-semibold text-stone-700">
                            {customer.pet_type || "Dog"}
                          </span>
                        </div>

                        {customer.phone && (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-stone-700">
                              <Phone className="h-3.5 w-3.5 text-stone-500" />
                              {customer.phone}
                            </span>

                            {whatsappUrl && (
                              <a
                                href={whatsappUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                              >
                                <MessageCircle className="h-3 w-3" />
                                WhatsApp
                              </a>
                            )}

                            <a
                              href={`tel:${customer.phone}`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-stone-200 text-stone-700 hover:bg-stone-50 text-xs font-medium"
                            >
                              <Phone className="h-3 w-3" />
                              Call
                            </a>

                            <button
                              type="button"
                              onClick={() =>
                                handleCopyPhone(customer.id, customer.phone)
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-stone-200 text-stone-700 hover:bg-stone-50 text-xs font-medium cursor-pointer"
                            >
                              {copiedId === customer.id ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-600" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  Copy
                                </>
                              )}
                            </button>
                          </div>
                        )}

                        {customer.address && (
                          <p className="text-xs text-stone-600 flex items-start gap-1">
                            <MapPin className="h-3.5 w-3.5 text-stone-400 shrink-0 mt-0.5" />
                            <span>{customer.address}</span>
                          </p>
                        )}

                        <div className="flex flex-wrap gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200/70">
                            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              <strong>Vaccine:</strong>{" "}
                              {customer.vaccine_info || "Not listed"}
                            </span>
                          </span>

                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border ${
                              customer.allergies
                                ? "bg-amber-50 text-amber-900 border-amber-200"
                                : "bg-stone-50 text-stone-600 border-stone-200/70"
                            }`}
                          >
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              <strong>Allergies:</strong>{" "}
                              {customer.allergies || "None listed"}
                            </span>
                          </span>
                        </div>

                        {customer.notes && (
                          <p className="text-sm text-stone-600 flex items-start gap-1.5">
                            <StickyNote className="h-4 w-4 text-stone-400 shrink-0 mt-0.5" />
                            <span>{customer.notes}</span>
                          </p>
                        )}
                      </div>

                      {!isReadOnly && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditingId(customer.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>

                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleDelete(customer)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-xs font-medium text-rose-700 hover:bg-rose-50 cursor-pointer"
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

function EditCustomerRow({
  customer,
  onCancel,
  onDone,
}: {
  customer: Customer;
  onCancel: () => void;
  onDone: (res: CustomerActionState) => void;
}) {
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const res = await updateCustomerAction({}, formData);
      onDone(res);
    });
  }

  return (
    <form
      action={handleSubmit}
      className="space-y-3 bg-stone-50/70 p-4 rounded-xl border border-stone-200"
    >
      <input type="hidden" name="id" value={customer.id} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Customer name *
          </label>
          <input
            name="ownerName"
            type="text"
            required
            defaultValue={customer.owner_name}
            className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Pet name *
          </label>
          <input
            name="petName"
            type="text"
            required
            defaultValue={customer.pet_name}
            className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Pet type *
          </label>
          <input
            name="petType"
            type="text"
            list="pet-type-list"
            required
            defaultValue={customer.pet_type || "Dog"}
            className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
          />
          <datalist id="pet-type-list">
            {PET_TYPE_OPTIONS.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Phone (international format)
          </label>
          <input
            name="phone"
            type="tel"
            defaultValue={customer.phone}
            placeholder="+351 912 345 678"
            className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Address
          </label>
          <input
            name="address"
            type="text"
            defaultValue={customer.address}
            placeholder="Street, City — for pickup / home service"
            className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Vaccine info
          </label>
          <input
            name="vaccineInfo"
            type="text"
            defaultValue={customer.vaccine_info}
            className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Allergies
          </label>
          <input
            name="allergies"
            type="text"
            defaultValue={customer.allergies}
            className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-stone-700 mb-1">
          Notes
        </label>
        <textarea
          name="notes"
          rows={2}
          defaultValue={customer.notes}
          className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
        />
      </div>

      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={isPending}
          className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
        >
          {isPending ? "Saving..." : "Save changes"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
          Cancel
        </button>
      </div>
    </form>
  );
}
