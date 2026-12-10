"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import {
  AlertCircle,
  PawPrint,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import type { Customer } from "@/types/database";
import {
  createCustomerAction,
  deleteCustomerAction,
  updateCustomerAction,
  type CustomerActionState,
} from "./actions";

const initialState: CustomerActionState = {};

export function CustomersManager({ customers }: { customers: Customer[] }) {
  const [createState, createFormAction, isCreating] = useActionState(
    createCustomerAction,
    initialState
  );
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<CustomerActionState | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) =>
      [c.owner_name, c.pet_name, c.vaccine_info, c.allergies, c.notes, c.contact_note]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [customers, query]);

  function handleDelete(customer: Customer) {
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

  return (
    <div className="space-y-6">
      {/* Add Customer + Pet Form */}
      <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs">
        <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
          <Plus className="h-4 w-4 text-teal-600" />
          Add customer &amp; pet record
        </h2>
        <p className="mt-1 text-sm text-stone-600">
          Use sample or fake data while testing (never real customer phone numbers).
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
                placeholder="e.g. Amina Rahman (Sample)"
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
                htmlFor="contactNote"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Contact note (optional)
              </label>
              <input
                id="contactNote"
                name="contactNote"
                type="text"
                placeholder="e.g. Sample ID #101"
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

          <div className="relative w-full sm:w-64">
            <Search className="h-4 w-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search owner, pet, allergy..."
              className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:border-teal-600 focus:outline-none"
            />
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
            {filtered.map((customer) => (
              <li key={customer.id} className="px-5 sm:px-6 py-4">
                {editingId === customer.id ? (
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
                        {customer.contact_note && (
                          <span className="text-xs text-stone-500">
                            {customer.contact_note}
                          </span>
                        )}
                      </div>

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
    <form action={handleSubmit} className="space-y-3 bg-stone-50/70 p-4 rounded-xl border border-stone-200">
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
            Contact note
          </label>
          <input
            name="contactNote"
            type="text"
            defaultValue={customer.contact_note}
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
