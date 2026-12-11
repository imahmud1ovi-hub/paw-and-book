import assert from "node:assert/strict";
import test from "node:test";
import {
  buildAdminClientsCsv,
  filterPublicDirectoryProviders,
  formatAggregateCountLabel,
  groupClientsByLocationAndProvider,
  maskEmail,
  maskPhone,
  type AdminClientRow,
} from "./directory-privacy.ts";

test("maskPhone and maskEmail redact sensitive contact fields cleanly", () => {
  assert.equal(maskPhone("+880 1712 345678"), "+880 •••• ••78");
  assert.equal(maskPhone(""), "—");
  assert.equal(maskEmail("amina.rahman@gmail.com"), "am•••@gmail.com");
  assert.equal(maskEmail(""), "—");
});

test("filterPublicDirectoryProviders hides opt-out providers and hides phone when publish_phone_opt_in is OFF", () => {
  const result = filterPublicDirectoryProviders([
    {
      id: "1",
      name: "Opted-In Public Shop (Phone Hidden)",
      slug: "public-no-phone",
      country: "Bangladesh",
      region_city: "Dhaka",
      area: "Banani",
      shop_phone: "+8801712345678",
      owner_email: "private@gmail.com",
      map_address: "House 12, Exact Home St",
      public_listing_opt_in: true,
      publish_phone_opt_in: false,
    },
    {
      id: "2",
      name: "Opted-In Public Shop (Phone Visible)",
      slug: "public-with-phone",
      country: "Portugal",
      region_city: "Lisbon",
      area: "Chiado",
      shop_phone: "+351912345678",
      owner_email: "lisbon@outlook.com",
      public_listing_opt_in: true,
      publish_phone_opt_in: true,
    },
    {
      id: "3",
      name: "Private Opt-Out Shop",
      slug: "private-shop",
      country: "Bangladesh",
      region_city: "Dhaka",
      shop_phone: "+8801999999999",
      public_listing_opt_in: false,
      publish_phone_opt_in: true,
    },
  ]);

  assert.equal(result.length, 2);
  assert.equal(result[0].slug, "public-no-phone");
  assert.equal(result[0].public_phone, "");
  assert.equal("owner_email" in result[0], false);
  assert.equal("map_address" in result[0], false);

  assert.equal(result[1].slug, "public-with-phone");
  assert.equal(result[1].public_phone, "+351912345678");
});

test("groupClientsByLocationAndProvider groups by Country > Region/City > Provider with accurate counts", () => {
  const sampleClients: AdminClientRow[] = [
    {
      customer_id: "c1",
      client_name: "Amina",
      phone: "+8801712345678",
      email: "amina@gmail.com",
      country: "Bangladesh",
      region_city: "Dhaka",
      area: "Banani",
      provider_id: "p1",
      provider_name: "Happy Paws",
      provider_slug: "happy-paws",
      pet_name: "Milo",
      pet_type: "Cat",
      total_bookings: 3,
      last_booking_date: "2026-12-12",
      created_at: "2026-12-10T00:00:00Z",
    },
    {
      customer_id: "c2",
      client_name: "Rafi",
      phone: "+8801812345679",
      email: "",
      country: "Bangladesh",
      region_city: "Dhaka",
      area: "Gulshan",
      provider_id: "p1",
      provider_name: "Happy Paws",
      provider_slug: "happy-paws",
      pet_name: "Buddy",
      pet_type: "Dog",
      total_bookings: 1,
      last_booking_date: "2026-12-11",
      created_at: "2026-12-11T00:00:00Z",
    },
    {
      customer_id: "c3",
      client_name: "Sofia",
      phone: "+351912345678",
      email: "sofia@icloud.com",
      country: "Portugal",
      region_city: "Lisbon",
      area: "Baixa",
      provider_id: "p2",
      provider_name: "Lisbon Paws",
      provider_slug: "lisbon-paws",
      pet_name: "Luna",
      pet_type: "Dog",
      total_bookings: 2,
      last_booking_date: "2026-12-12",
      created_at: "2026-12-10T00:00:00Z",
    },
  ];

  const tree = groupClientsByLocationAndProvider(sampleClients);
  assert.equal(tree.length, 2);
  assert.equal(tree[0].country, "Bangladesh");
  assert.equal(tree[0].totalClients, 2);
  assert.equal(tree[0].regions[0].regionCity, "Dhaka");
  assert.equal(tree[0].regions[0].providers[0].clients.length, 2);
  assert.equal(tree[1].country, "Portugal");
  assert.equal(tree[1].totalClients, 1);

  const csvMasked = buildAdminClientsCsv(sampleClients, {
    includeFullContact: false,
  });
  assert.match(csvMasked, /\+880 •••• ••78/);
  assert.match(csvMasked, /am•••@gmail\.com/);
  assert.equal(
    formatAggregateCountLabel({
      count: 4,
      regionCity: "Dhaka",
      country: "Bangladesh",
    }),
    "4 providers in Dhaka, Bangladesh"
  );
});
