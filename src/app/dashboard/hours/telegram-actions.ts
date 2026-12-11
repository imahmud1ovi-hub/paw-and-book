"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { checkBusinessWriteAccess } from "@/lib/business";
import {
  buildTelegramDeepLink,
  buildTelegramStartCommand,
  buildTelegramWebLink,
  sanitizeBotUsername,
} from "@/lib/telegram";

export type TelegramActionResult = {
  error?: string;
  success?: string;
  connectUrl?: string;
  webConnectUrl?: string;
  startCommand?: string;
  botUsername?: string;
  linkCode?: string;
};

export async function generateTelegramLinkAction(): Promise<TelegramActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please log in again." };

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed) return { error: access.error ?? "Account is read-only." };

  const botUsername = sanitizeBotUsername(
    process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME
  );
  if (!botUsername) {
    return {
      error:
        "Telegram bot username is not configured yet (set NEXT_PUBLIC_TELEGRAM_BOT_USERNAME in your host settings).",
    };
  }

  const code = `pb_${crypto.randomBytes(12).toString("hex")}`;
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  // Clear older unused link codes for this business and insert the new one-time code
  await supabase
    .from("telegram_link_codes")
    .delete()
    .eq("business_id", user.id)
    .is("used_at", null);

  const { error } = await supabase.from("telegram_link_codes").insert({
    code,
    business_id: user.id,
    expires_at: expiresAt,
  });

  if (error) {
    return { error: error.message };
  }

  const connectUrl = buildTelegramDeepLink(botUsername, code);
  const webConnectUrl = buildTelegramWebLink(botUsername, code);
  const startCommand = buildTelegramStartCommand(code);
  return {
    connectUrl,
    webConnectUrl,
    startCommand,
    botUsername,
    linkCode: code,
    success:
      "One-time link ready (valid for 15 minutes). Choose Telegram App (phone/desktop) or Telegram Web (PC browser) below!",
  };
}

export async function sendTelegramTestAction(): Promise<TelegramActionResult> {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    return { error: "Please log in again." };
  }

  const { data, error } = await supabase.functions.invoke("telegram-test", {
    headers: {
      Authorization: `Bearer ${session.access_token}`,
    },
  });

  if (error) {
    return {
      error: `Could not reach telegram-test function: ${error.message}`,
    };
  }

  const body = data as { ok?: boolean; error?: string } | null;
  if (!body?.ok) {
    return { error: body?.error || "Failed to send Telegram test message." };
  }

  revalidatePath("/dashboard/hours");
  revalidatePath("/admin");
  return { success: "Test message sent! Check your Telegram app." };
}

export async function disconnectTelegramAction(): Promise<TelegramActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please log in again." };

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed) return { error: access.error ?? "Account is read-only." };

  const { error } = await supabase
    .from("businesses")
    .update({
      telegram_chat_id: null,
      telegram_username: null,
      telegram_connected_at: null,
    })
    .eq("id", user.id);

  if (error) return { error: error.message };

  await supabase
    .from("telegram_link_codes")
    .delete()
    .eq("business_id", user.id);

  revalidatePath("/dashboard/hours");
  revalidatePath("/admin");
  return {
    success:
      "Telegram disconnected. You will no longer receive Telegram booking alerts.",
  };
}
