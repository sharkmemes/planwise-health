import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface NotifyPayload {
  appointment_id: string;
  event: "booked" | "confirmed" | "rejected";
  client_id: string;
  nutritionist_id: string;
  scheduled_at: string;
  client_name?: string;
  nutritionist_name?: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey);

    const payload: NotifyPayload = await req.json();
    const { appointment_id, event, client_id, nutritionist_id, scheduled_at, client_name, nutritionist_name } = payload;

    const dateStr = new Date(scheduled_at).toLocaleDateString("en-US", {
      weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
    });

    const doctorLabel = nutritionist_name || "your nutritionist";
    const patientLabel = client_name || "a patient";

    // Determine who gets notified and what the message says
    const notifications: { user_id: string; title: string; body: string }[] = [];

    if (event === "booked") {
      // Notify the nutritionist that a patient booked
      notifications.push({
        user_id: nutritionist_id,
        title: "New Appointment Request",
        body: `${patientLabel} has requested an appointment on ${dateStr}. Please confirm or decline.`,
      });
      // Confirm to client
      notifications.push({
        user_id: client_id,
        title: "Appointment Requested",
        body: `Your appointment with ${doctorLabel} on ${dateStr} has been submitted. Awaiting confirmation.`,
      });
    } else if (event === "confirmed") {
      // Notify client their appointment is confirmed
      notifications.push({
        user_id: client_id,
        title: "Appointment Confirmed ✅",
        body: `Your appointment with ${doctorLabel} on ${dateStr} has been confirmed!`,
      });
    } else if (event === "rejected") {
      // Notify client their appointment was declined
      notifications.push({
        user_id: client_id,
        title: "Appointment Declined",
        body: `Your appointment with ${doctorLabel} on ${dateStr} was declined. Please try a different time.`,
      });
    }

    // Insert all notifications
    if (notifications.length > 0) {
      const rows = notifications.map((n) => ({
        user_id: n.user_id,
        title: n.title,
        body: n.body,
        type: "appointment",
        reference_id: appointment_id,
      }));

      const { error } = await supabase.from("notifications").insert(rows);
      if (error) {
        console.error("Failed to insert notifications:", error);
      }
    }

    // Try sending push notifications via stored subscriptions
    for (const notif of notifications) {
      try {
        const { data: subs } = await supabase
          .from("push_subscriptions")
          .select("subscription")
          .eq("user_id", notif.user_id);

        if (subs?.length) {
          // For now, push is handled by the browser via realtime subscription
          // The in-app notification insert above triggers the realtime channel
          // which shows the browser Notification API push
          console.log(`Notification created for user ${notif.user_id}: ${notif.title}`);
        }
      } catch (pushErr) {
        console.error("Push notification error:", pushErr);
      }
    }

    return new Response(
      JSON.stringify({ success: true, notifications_sent: notifications.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Error:", err);
    return new Response(
      JSON.stringify({ error: "Failed to send notifications" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
